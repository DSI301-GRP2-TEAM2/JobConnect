const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

const TEST_URI = process.env.TEST_MONGODB_URI;
const skip = TEST_URI ? false : "TEST_MONGODB_URI non défini : tests ignorés";

if (TEST_URI) {
  process.env.MONGODB_URI = TEST_URI;
  process.env.JWT_SECRET = "test-secret";
  process.env.CORS_ORIGIN = "http://localhost:4200";
}

const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("../src/models/User");
const app = require("../src/server");

const PASSWORD = "password123";
const agent = { nom: "Agent US03", email: "us03.agent@us03.local", role: "agent" };
const candidat = { nom: "Dupont", prenom: "Jean", email: "us03.candidat@us03.local", role: "candidat" };
const entreprise = {
  nom: "Dupont",
  nomEntreprise: "TechCorp",
  secteur: "IT",
  email: "us03.entreprise@us03.local",
  role: "entreprise",
};

let server, port;

function request(method, path, { form, json, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const data = form
      ? new URLSearchParams(form).toString()
      : json
        ? JSON.stringify(json)
        : undefined;
    const type = form ? "application/x-www-form-urlencoded" : "application/json";
    const req = http.request(
      {
        host: "127.0.0.1",
        port,
        path,
        method,
        agent: false,
        headers: {
          ...(data ? { "content-type": type, "content-length": Buffer.byteLength(data) } : {}),
          ...headers,
        },
      },
      (res) => {
        let text = "";
        res.on("data", (chunk) => (text += chunk));
        res.on("end", () => {
          let body;
          try { body = JSON.parse(text); } catch { body = undefined; }
          resolve({ status: res.statusCode, headers: res.headers, text, json: body });
        });
      }
    );
    req.on("error", reject);
    if (data) req.write(data);
    req.end();
  });
}

const tokenCookie = (res) => (res.headers["set-cookie"] || []).find((c) => c.startsWith("token="));

async function cleanup() {
  await User.deleteMany({ email: /^us03\./i });
}

test.before(async () => {
  if (!TEST_URI) return;
  await mongoose.connect(TEST_URI);
  await cleanup();
  const mdp = await bcrypt.hash(PASSWORD, 10);
  await User.create([agent, candidat, entreprise].map((u) => ({ ...u, mdp })));
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  port = server.address().port;
});

test.after(async () => {
  if (!TEST_URI) return;
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  await cleanup();
  await mongoose.disconnect();
});

test("US-03 EJS : parcours Agent complet (login -> /me -> / -> page Agent)", { skip }, async () => {
  const login = await request("POST", "/login", { form: { email: agent.email, mdp: PASSWORD } });
  assert.equal(login.status, 302);
  assert.equal(login.headers.location, "/me");
  const cookie = tokenCookie(login).split(";")[0];

  const me = await request("GET", "/me", { headers: { cookie } });
  assert.equal(me.status, 200);
  assert.ok(me.text.includes(agent.email));

  const home = await request("GET", "/", { headers: { cookie } });
  assert.equal(home.status, 302);
  assert.equal(home.headers.location, "/me");

  const offres = await request("GET", "/agent/offres", { headers: { cookie } });
  assert.equal(offres.status, 200);
});

test("US-03 EJS : un candidat ne peut pas se connecter (403, pas de cookie)", { skip }, async () => {
  const res = await request("POST", "/login", { form: { email: candidat.email, mdp: PASSWORD } });
  assert.equal(res.status, 403);
  assert.equal(tokenCookie(res), undefined);
  const me = await request("GET", "/me");
  assert.equal(me.status, 302);
});

test("US-03 EJS : une entreprise ne peut pas se connecter (403, pas de cookie)", { skip }, async () => {
  const res = await request("POST", "/login", { form: { email: entreprise.email, mdp: PASSWORD } });
  assert.equal(res.status, 403);
  assert.equal(tokenCookie(res), undefined);
});

test("US-03 EJS : mauvais mot de passe Agent -> 401", { skip }, async () => {
  const res = await request("POST", "/login", { form: { email: agent.email, mdp: "MauvaisMdp1" } });
  assert.equal(res.status, 401);
});

test("US-03 EJS : Agent bloqué -> 403 'Compte bloqué'", { skip }, async () => {
  await User.updateOne({ email: agent.email }, { statut: "bloque" });
  const res = await request("POST", "/login", { form: { email: agent.email, mdp: PASSWORD } });
  assert.equal(res.status, 403);
  assert.ok(res.text.includes("Compte bloqué"));
  await User.updateOne({ email: agent.email }, { statut: "actif" });
});

test("US-03 API : login candidat valide -> 200 + role=candidat", { skip }, async () => {
  const res = await request("POST", "/api/auth/login", { json: { email: candidat.email, mdp: PASSWORD } });
  assert.equal(res.status, 200);
  assert.equal(res.json.user.role, "candidat");
  assert.ok(res.json.token);
});

test("US-03 API : login entreprise valide -> 200 + role=entreprise", { skip }, async () => {
  const res = await request("POST", "/api/auth/login", { json: { email: entreprise.email, mdp: PASSWORD } });
  assert.equal(res.status, 200);
  assert.equal(res.json.user.role, "entreprise");
});