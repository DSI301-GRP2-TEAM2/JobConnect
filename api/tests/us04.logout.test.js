const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "us04-test-secret";
process.env.CORS_ORIGIN = "http://localhost:4200";

const db = require("../src/db");
db.connect = async () => {};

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

function request(method, path, { headers = {} } = {}) {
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

function agentCookie() {
  const token = jwt.sign(
    { id: "507f1f77bcf86cd799439011", email: "agent@jobconnect.fr", role: "agent" },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
  return `token=${token}`;
}

test("POST /logout redirige vers /login", async () => {
  const res = await request("POST", "/logout", { headers: { cookie: agentCookie() } });
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, "/login");
});

test("POST /logout supprime le cookie de session token", async () => {
  const res = await request("POST", "/logout", { headers: { cookie: agentCookie() } });
  const cookies = res.headers["set-cookie"] || [];
  const tokenCookie = cookies.find((c) => c.startsWith("token="));
  assert.ok(tokenCookie, "le cookie token doit être renvoyé pour suppression");
  assert.match(tokenCookie, /token=;/);
  assert.match(tokenCookie, /Expires=Thu, 01 Jan 1970/i);
  assert.match(tokenCookie, /HttpOnly/i);
});

test("POST /logout supprime aussi les cookies agent_token et jwt", async () => {
  const res = await request("POST", "/logout");
  const cookies = res.headers["set-cookie"] || [];
  assert.ok(cookies.some((c) => c.startsWith("agent_token=")));
  assert.ok(cookies.some((c) => c.startsWith("jwt=")));
});

test("POST /logout interdit la mise en cache de la réponse", async () => {
  const res = await request("POST", "/logout");
  assert.match(res.headers["cache-control"], /no-store/i);
});

test("POST /logout sans session redirige quand même vers /login", async () => {
  const res = await request("POST", "/logout");
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, "/login");
});

test("après la déconnexion, /me n'est plus accessible sans cookie", async () => {
  const res = await request("GET", "/me");
  assert.notEqual(res.status, 200);
  assert.ok(!res.text.includes("Bienvenue"));
});

test("après la déconnexion, /agent/offres n'est plus accessible sans cookie", async () => {
  const res = await request("GET", "/agent/offres");
  assert.notEqual(res.status, 200);
});

test("la page agent affiche le bouton et le modal de confirmation", async () => {
  const res = await request("GET", "/me", { headers: { cookie: agentCookie() } });
  assert.equal(res.status, 200);
  assert.match(res.text, /Se déconnecter/);
  assert.match(res.text, /Confirmation de déconnexion/);
  assert.match(res.text, /action="\/logout"/);
});

test("le modal propose Annuler qui ferme sans soumettre le formulaire", async () => {
  const res = await request("GET", "/me", { headers: { cookie: agentCookie() } });
  assert.match(res.text, /Annuler/);
  assert.match(res.text, /type="button" class="btn-cancel" onclick="closeLogoutModal\(\)"/);
});