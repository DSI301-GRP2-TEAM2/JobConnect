const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "us05-test-secret";
process.env.CORS_ORIGIN = "http://localhost:4200";

const db = require("../src/db");
db.connect = async () => {};

const { authorizeRoles, requireRole } = require("../src/middleware/auth");
const app = require("../src/server");

let server, port;

test.before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  port = server.address().port;
});

test.after(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

function tokenFor(role) {
  return jwt.sign(
    { id: "507f1f77bcf86cd799439011", email: `${role}@jobconnect.fr`, role },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
}

function request(method, path, { token, cookie } = {}) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (cookie) headers.cookie = cookie;
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: "127.0.0.1", port, path, method, agent: false, headers },
      (res) => {
        let text = "";
        res.on("data", (chunk) => (text += chunk));
        res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, text }));
      }
    );
    req.on("error", reject);
    req.end();
  });
}

function runMiddleware(middleware, user) {
  let statusCode = null;
  let nextCalled = false;
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json() {
      return this;
    },
  };
  middleware({ user }, res, () => {
    nextCalled = true;
  });
  return { statusCode, nextCalled };
}

test("authorizeRoles est le même middleware que requireRole", () => {
  assert.equal(authorizeRoles, requireRole);
});

test("authorizeRoles laisse passer un rôle autorisé", () => {
  const result = runMiddleware(authorizeRoles("agent", "entreprise"), { role: "Entreprise" });
  assert.equal(result.nextCalled, true);
  assert.equal(result.statusCode, null);
});

test("authorizeRoles renvoie 403 pour un rôle non autorisé", () => {
  const result = runMiddleware(authorizeRoles("agent"), { role: "candidat" });
  assert.equal(result.nextCalled, false);
  assert.equal(result.statusCode, 403);
});

test("authorizeRoles renvoie 401 sans utilisateur authentifié", () => {
  const result = runMiddleware(authorizeRoles("agent"), undefined);
  assert.equal(result.nextCalled, false);
  assert.equal(result.statusCode, 401);
});

const apiRoutes = [
  { method: "GET", path: "/api/candidats/me", allowed: "candidat" },
  { method: "GET", path: "/api/offres/mes-offres", allowed: "entreprise" },
  { method: "GET", path: "/api/offres/en-attente", allowed: "agent" },
  { method: "GET", path: "/api/categories", allowed: "agent" },
];

for (const route of apiRoutes) {
  test(`${route.method} ${route.path} sans token -> 401`, async () => {
    const res = await request(route.method, route.path);
    assert.equal(res.status, 401);
  });

  test(`${route.method} ${route.path} avec un token invalide -> 401`, async () => {
    const res = await request(route.method, route.path, { token: "token-invalide" });
    assert.equal(res.status, 401);
  });

  for (const role of ["candidat", "entreprise", "agent"].filter((r) => r !== route.allowed)) {
    test(`${route.method} ${route.path} avec le rôle ${role} -> 403`, async () => {
      const res = await request(route.method, route.path, { token: tokenFor(role) });
      assert.equal(res.status, 403);
    });
  }
}

test("l'espace Agent (/me) est accessible avec une session Agent", async () => {
  const res = await request("GET", "/me", { cookie: `token=${tokenFor("agent")}` });
  assert.equal(res.status, 200);
  assert.match(res.text, /Bienvenue/);
});

test("l'espace Agent (/me) n'est pas accessible avec une session Candidat", async () => {
  const res = await request("GET", "/me", { cookie: `token=${tokenFor("candidat")}` });
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, "/login");
});

test("l'espace Agent (/me) n'est pas accessible avec une session Entreprise", async () => {
  const res = await request("GET", "/me", { cookie: `token=${tokenFor("entreprise")}` });
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, "/login");
});

test("les pages EJS /agent/categories refusent un Candidat avec 403", async () => {
  const res = await request("GET", "/agent/categories", { cookie: `token=${tokenFor("candidat")}` });
  assert.equal(res.status, 403);
});

test("les pages EJS /agent/offres refusent une Entreprise avec 403", async () => {
  const res = await request("GET", "/agent/offres", { cookie: `token=${tokenFor("entreprise")}` });
  assert.equal(res.status, 403);
});

test("les pages EJS /agent/offres refusent l'absence de cookie avec 401", async () => {
  const res = await request("GET", "/agent/offres");
  assert.equal(res.status, 401);
});