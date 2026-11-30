const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "us03-test-secret";
process.env.CORS_ORIGIN = "http://localhost:4200";

const db = require("../src/db");
db.connect = async () => {};

const User = require("../src/models/User");
const app = require("../src/server");

const PASSWORD = "password123";
let server, port, passwordHash;

test.before(async () => {
  passwordHash = await bcrypt.hash(PASSWORD, 4);
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  port = server.address().port;
});

test.after(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

function request(method, path, { form, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const data = form ? new URLSearchParams(form).toString() : undefined;
    const req = http.request(
      {
        host: "127.0.0.1",
        port,
        path,
        method,
        agent: false,
        headers: {
          ...(data
            ? {
                "content-type": "application/x-www-form-urlencoded",
                "content-length": Buffer.byteLength(data),
              }
            : {}),
          ...headers,
        },
      },
      (res) => {
        let text = "";
        res.on("data", (chunk) => (text += chunk));
        res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, text }));
      }
    );
    req.on("error", reject);
    if (data) req.write(data);
    req.end();
  });
}

const sessionCookie = (role) =>
  `token=${jwt.sign({ id: "64b000000000000000000001", role, email: `us03.${role}@us03.local` }, process.env.JWT_SECRET)}`;

const fakeUser = (role, extra = {}) => ({
  _id: "64b000000000000000000001",
  nom: "Test",
  email: `us03.${role}@us03.local`,
  mdp: passwordHash,
  role,
  statut: "actif",
  ...extra,
});

function stubUser(t, user) {
  t.mock.method(User, "findOne", () => ({ select: async () => user }));
}

async function withNodeEnv(value, fn) {
  const previous = process.env.NODE_ENV;
  process.env.NODE_ENV = value;
  try {
    return await fn();
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
}

const tokenCookie = (res) => (res.headers["set-cookie"] || []).find((c) => c.startsWith("token="));

test("GET /login affiche le formulaire Agent, sans liens d'inscription ni CSS inline", async () => {
  const res = await request("GET", "/login");
  assert.equal(res.status, 200);
  assert.ok(res.text.includes('name="email"'));
  assert.ok(res.text.includes('name="mdp"'));
  assert.ok(res.text.includes("Se connecter"));
  assert.ok(res.text.includes("Espace Agent"));
  assert.ok(res.text.includes('href="/css/login.css"'));
  assert.ok(!res.text.includes("Créer un compte"));
  assert.ok(!res.text.includes("style="));
});

test("GET /css/login.css est servi", async () => {
  const res = await request("GET", "/css/login.css");
  assert.equal(res.status, 200);
});

test("GET / sans cookie -> 302 /login", async () => {
  const res = await request("GET", "/");
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, "/login");
});

test("GET / avec une session Agent valide -> 302 /me", async () => {
  const res = await request("GET", "/", { headers: { cookie: sessionCookie("agent") } });
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, "/me");
});

test("GET / avec un cookie non Agent -> 302 /login", async () => {
  const res = await request("GET", "/", { headers: { cookie: sessionCookie("candidat") } });
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, "/login");
});

test("GET / avec un cookie invalide -> 302 /login", async () => {
  const res = await request("GET", "/", { headers: { cookie: "token=pas-un-jwt" } });
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, "/login");
});

test("GET /me sans cookie -> 302 /login", async () => {
  const res = await request("GET", "/me");
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, "/login");
});

test("GET /me avec un cookie candidat -> 302 /login", async () => {
  const res = await request("GET", "/me", { headers: { cookie: sessionCookie("candidat") } });
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, "/login");
});

test("GET /me avec une session Agent -> 200 et affiche l'e-mail", async () => {
  const res = await request("GET", "/me", { headers: { cookie: sessionCookie("agent") } });
  assert.equal(res.status, 200);
  assert.ok(res.text.includes("us03.agent@us03.local"));
  assert.ok(res.text.includes("Agent Modérateur"));
});

test("POST /login sans identifiants -> 400 et re-rend le formulaire", async () => {
  const res = await request("POST", "/login", { form: { email: "", mdp: "" } });
  assert.equal(res.status, 400);
  assert.ok(res.text.includes("obligatoires"));
  assert.ok(res.text.includes('name="email"'));
  assert.equal(tokenCookie(res), undefined);
});

test("POST /login Agent valide -> 302 /me + cookie httpOnly sameSite=lax, sans Secure hors production", async (t) => {
  stubUser(t, fakeUser("agent"));
  const res = await withNodeEnv("test", () =>
    request("POST", "/login", { form: { email: "us03.agent@us03.local", mdp: PASSWORD } })
  );
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, "/me");
  const cookie = tokenCookie(res);
  assert.ok(cookie);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
  assert.doesNotMatch(cookie, /Secure/i);
});

test("POST /login Agent valide en production -> cookie Secure", async (t) => {
  stubUser(t, fakeUser("agent"));
  const res = await withNodeEnv("production", () =>
    request("POST", "/login", { form: { email: "us03.agent@us03.local", mdp: PASSWORD } })
  );
  assert.equal(res.status, 302);
  assert.match(tokenCookie(res), /Secure/i);
});

test("le cookie posé par POST /login ouvre /me", async (t) => {
  stubUser(t, fakeUser("agent"));
  const loginRes = await request("POST", "/login", {
    form: { email: "us03.agent@us03.local", mdp: PASSWORD },
  });
  const cookie = tokenCookie(loginRes).split(";")[0];
  const me = await request("GET", "/me", { headers: { cookie } });
  assert.equal(me.status, 200);
  assert.ok(me.text.includes("us03.agent@us03.local"));
  const home = await request("GET", "/", { headers: { cookie } });
  assert.equal(home.headers.location, "/me");
});

test("POST /login : un candidat avec le bon mot de passe est refusé (403), sans cookie", async (t) => {
  stubUser(t, fakeUser("candidat"));
  const res = await request("POST", "/login", {
    form: { email: "us03.candidat@us03.local", mdp: PASSWORD },
  });
  assert.equal(res.status, 403);
  assert.ok(res.text.includes("réservé aux agents"));
  assert.equal(tokenCookie(res), undefined);
});

test("POST /login : une entreprise avec le bon mot de passe est refusée (403), sans cookie", async (t) => {
  stubUser(t, fakeUser("entreprise"));
  const res = await request("POST", "/login", {
    form: { email: "us03.entreprise@us03.local", mdp: PASSWORD },
  });
  assert.equal(res.status, 403);
  assert.ok(res.text.includes("réservé aux agents"));
  assert.equal(tokenCookie(res), undefined);
});

test("POST /login : mauvais mot de passe -> 401", async (t) => {
  stubUser(t, fakeUser("agent"));
  const res = await request("POST", "/login", {
    form: { email: "us03.agent@us03.local", mdp: "MauvaisMdp1" },
  });
  assert.equal(res.status, 401);
  assert.ok(res.text.includes("incorrect"));
  assert.equal(tokenCookie(res), undefined);
});

test("POST /login : e-mail inconnu -> 401", async (t) => {
  stubUser(t, null);
  const res = await request("POST", "/login", {
    form: { email: "us03.inconnu@us03.local", mdp: PASSWORD },
  });
  assert.equal(res.status, 401);
  assert.equal(tokenCookie(res), undefined);
});

test("POST /login : Agent bloqué -> 403 'Compte bloqué', sans cookie", async (t) => {
  stubUser(t, fakeUser("agent", { statut: "bloque" }));
  const res = await request("POST", "/login", {
    form: { email: "us03.agent@us03.local", mdp: PASSWORD },
  });
  assert.equal(res.status, 403);
  assert.ok(res.text.includes("Compte bloqué"));
  assert.equal(tokenCookie(res), undefined);
});