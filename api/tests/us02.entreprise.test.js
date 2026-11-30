const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

const TEST_URI = process.env.TEST_MONGODB_URI;
const skip = TEST_URI ? false : "TEST_MONGODB_URI non défini : tests ignorés";

if (TEST_URI) {
  process.env.MONGODB_URI = TEST_URI;
  process.env.JWT_SECRET = "test-secret";
}

const mongoose = require("mongoose");
const User = require("../src/models/User");
const app = require("../src/server");

const REGISTER = "/api/auth/register/entreprise";
const SECTEUR = "Technologies de l'Information (IT)";

function entreprise(tag, overrides = {}) {
  return {
    nom: "TechCorp Solutions",
    nomEntreprise: "TechCorp Solutions",
    secteur: SECTEUR,
    email: `us02.${tag}@us02.local`,
    mdp: "securepass2023",
    ...overrides,
  };
}

let server, port;

function request(method, path, body) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? undefined : JSON.stringify(body);
    const options = {
      host: "127.0.0.1",
      port,
      path,
      method,
      agent: false,
      headers: data
        ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) }
        : {},
    };
    const req = http.request(options, (res) => {
      let raw = "";
      res.on("data", (c) => (raw += c));
      res.on("end", () => {
        let json;
        try { json = JSON.parse(raw); } catch { json = undefined; }
        resolve({ status: res.statusCode, json });
      });
    });
    req.on("error", reject);
    if (data) req.write(data);
    req.end();
  });
}

async function cleanup() {
  await User.deleteMany({ email: /^us02\./i });
}

function dbTest(name, fn) {
  test(name, { skip }, async () => {
    await cleanup();
    await fn();
  });
}

test.before(async () => {
  if (!TEST_URI) return;
  await mongoose.connect(TEST_URI);
  await cleanup();
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  port = server.address().port;
});

test.after(async () => {
  if (!TEST_URI) return;
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
  await cleanup();
  await mongoose.disconnect();
});

dbTest("US-02 HTTP : POST /api/auth/register/entreprise crée un compte (201)", async () => {
  const body = entreprise("creation");
  const res = await request("POST", REGISTER, body);
  assert.equal(res.status, 201);
  assert.equal(res.json.message, "Compte entreprise créé avec succès");
  assert.equal(res.json.user.role, "entreprise");
  assert.equal(res.json.user.nomEntreprise, "TechCorp Solutions");
  assert.equal(res.json.user.email, body.email);
  assert.equal(res.json.user.mdp, undefined);
});

dbTest("US-02 HTTP : le compte est enregistré avec nomEntreprise et secteur", async () => {
  const body = entreprise("stockage");
  const res = await request("POST", REGISTER, body);
  assert.equal(res.status, 201);
  const dbUser = await User.findOne({ email: body.email });
  assert.ok(dbUser);
  assert.equal(dbUser.role, "entreprise");
  assert.equal(dbUser.nomEntreprise, "TechCorp Solutions");
  assert.equal(dbUser.secteur, SECTEUR);
});

dbTest("US-02 HTTP : le mot de passe est hashé avec bcrypt", async () => {
  const body = entreprise("hash");
  const res = await request("POST", REGISTER, body);
  assert.equal(res.status, 201);
  const withPassword = await User.findOne({ email: body.email }).select("+mdp");
  assert.ok(withPassword);
  assert.notEqual(withPassword.mdp, body.mdp);
  assert.ok(withPassword.mdp.startsWith("$2"));
});

dbTest("US-02 HTTP : l'entreprise peut se connecter après inscription", async () => {
  const body = entreprise("login");
  const created = await request("POST", REGISTER, body);
  assert.equal(created.status, 201);
  const res = await request("POST", "/api/auth/login", { email: body.email, mdp: body.mdp });
  assert.equal(res.status, 200);
  assert.ok(res.json.token);
  assert.equal(res.json.user.role, "entreprise");
});

dbTest("US-02 HTTP : refuse un email déjà utilisé (409)", async () => {
  const body = entreprise("doublon");
  const first = await request("POST", REGISTER, body);
  assert.equal(first.status, 201);
  const res = await request("POST", REGISTER, body);
  assert.equal(res.status, 409);
  assert.ok(res.json.error.includes("existe déjà"));
});

dbTest("US-02 HTTP : refuse une entreprise sans nomEntreprise (400)", async () => {
  const res = await request("POST", REGISTER, entreprise("sansnom", { nomEntreprise: "" }));
  assert.equal(res.status, 400);
  assert.ok(Array.isArray(res.json.errors));
  assert.ok(res.json.errors.some((e) => e.includes("nomEntreprise")));
});

dbTest("US-02 HTTP : refuse une entreprise sans secteur (400)", async () => {
  const body = entreprise("sanssecteur");
  delete body.secteur;
  const res = await request("POST", REGISTER, body);
  assert.equal(res.status, 400);
  assert.ok(res.json.errors.some((e) => e.includes("secteur") && e.includes("obligatoire")));
});

dbTest("US-02 HTTP : refuse un secteur vide ou avec seulement des espaces (400)", async () => {
  const vide = await request("POST", REGISTER, entreprise("secteurvide", { secteur: "" }));
  assert.equal(vide.status, 400);
  assert.ok(vide.json.errors.some((e) => e.includes("secteur")));

  const espaces = await request("POST", REGISTER, entreprise("secteurespaces", { secteur: "   " }));
  assert.equal(espaces.status, 400);
  assert.ok(espaces.json.errors.some((e) => e.includes("secteur")));
});

dbTest("US-02 HTTP : un refus de validation ne crée aucun compte", async () => {
  const body = entreprise("rejet", { secteur: "" });
  const res = await request("POST", REGISTER, body);
  assert.equal(res.status, 400);
  assert.equal(await User.findOne({ email: body.email }), null);
});

dbTest("US-02 HTTP : accepte un siteWeb optionnel", async () => {
  const body = entreprise("siteweb", { siteWeb: "https://techcorp.fr" });
  const res = await request("POST", REGISTER, body);
  assert.equal(res.status, 201);
  const dbUser = await User.findOne({ email: body.email });
  assert.equal(dbUser.siteWeb, "https://techcorp.fr");
});

dbTest("US-02 HTTP : refuse un siteWeb invalide (400)", async () => {
  const res = await request("POST", REGISTER, entreprise("badurl", { siteWeb: "not-a-url" }));
  assert.equal(res.status, 400);
  assert.ok(res.json.errors.some((e) => e.includes("siteWeb")));
});

dbTest("US-02 HTTP : refuse un mot de passe trop court (400)", async () => {
  const res = await request("POST", REGISTER, entreprise("court", { mdp: "1234567" }));
  assert.equal(res.status, 400);
  assert.ok(res.json.errors.some((e) => e.includes("8 caractères")));
});

dbTest("US-02 HTTP : l'email est stocké en minuscules", async () => {
  const res = await request("POST", REGISTER, entreprise("x", { email: "US02.Mixed@US02.LOCAL" }));
  assert.equal(res.status, 201);
  const dbUser = await User.findOne({ email: "us02.mixed@us02.local" });
  assert.ok(dbUser);
});

dbTest("US-02 HTTP : refuse si le client envoie role=candidat (400)", async () => {
  const res = await request("POST", REGISTER, entreprise("role", { role: "candidat" }));
  assert.equal(res.status, 400);
  assert.ok(res.json.errors.some((e) => e.includes("rôle")));
});