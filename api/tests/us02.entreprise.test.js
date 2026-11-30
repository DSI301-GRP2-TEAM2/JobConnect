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

const entreprise = {
  nom: "TechCorp Solutions",
  nomEntreprise: "TechCorp Solutions",
  email: "us02.entreprise@us02.local",
  mdp: "securepass2023",
};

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

test("US-02 HTTP : POST /api/auth/register/entreprise crée un compte (201)", { skip }, async () => {
  const res = await request("POST", "/api/auth/register/entreprise", entreprise);
  assert.equal(res.status, 201);
  assert.equal(res.json.message, "Compte entreprise créé avec succès");
  assert.equal(res.json.user.role, "entreprise");
  assert.equal(res.json.user.nomEntreprise, "TechCorp Solutions");
  assert.equal(res.json.user.email, entreprise.email.toLowerCase());
  assert.equal(res.json.user.mdp, undefined);
});

test("US-02 HTTP : le mot de passe est hashé avec bcrypt", { skip }, async () => {
  const withPassword = await User.findOne({ email: entreprise.email }).select("+mdp");
  assert.ok(withPassword);
  assert.notEqual(withPassword.mdp, entreprise.mdp);
  assert.ok(withPassword.mdp.startsWith("$2"));
});

test("US-02 HTTP : l'entreprise peut se connecter après inscription", { skip }, async () => {
  const res = await request("POST", "/api/auth/login", { email: entreprise.email, mdp: entreprise.mdp });
  assert.equal(res.status, 200);
  assert.ok(res.json.token);
  assert.equal(res.json.user.role, "entreprise");
});

test("US-02 HTTP : refuse un email déjà utilisé (409)", { skip }, async () => {
  const res = await request("POST", "/api/auth/register/entreprise", entreprise);
  assert.equal(res.status, 409);
  assert.ok(res.json.error.includes("existe déjà"));
});

test("US-02 HTTP : refuse une entreprise sans nomEntreprise (400)", { skip }, async () => {
  const res = await request("POST", "/api/auth/register/entreprise", {
    ...entreprise,
    email: "us02.sansnom@us02.local",
    nomEntreprise: "",
  });
  assert.equal(res.status, 400);
  assert.ok(Array.isArray(res.json.errors));
  assert.ok(res.json.errors.some((e) => e.includes("nomEntreprise")));
});

test("US-02 HTTP : accepte un secteur optionnel", { skip }, async () => {
  const res = await request("POST", "/api/auth/register/entreprise", {
    ...entreprise,
    email: "us02.secteur@us02.local",
    secteur: "Technologies de l'Information (IT)",
  });
  assert.equal(res.status, 201);
  const dbUser = await User.findOne({ email: "us02.secteur@us02.local" });
  assert.equal(dbUser.secteur, "Technologies de l'Information (IT)");
});

test("US-02 HTTP : accepte un siteWeb optionnel", { skip }, async () => {
  const res = await request("POST", "/api/auth/register/entreprise", {
    ...entreprise,
    email: "us02.siteweb@us02.local",
    siteWeb: "https://techcorp.fr",
  });
  assert.equal(res.status, 201);
  const dbUser = await User.findOne({ email: "us02.siteweb@us02.local" });
  assert.equal(dbUser.siteWeb, "https://techcorp.fr");
});

test("US-02 HTTP : refuse un siteWeb invalide (400)", { skip }, async () => {
  const res = await request("POST", "/api/auth/register/entreprise", {
    ...entreprise,
    email: "us02.badurl@us02.local",
    siteWeb: "not-a-url",
  });
  assert.equal(res.status, 400);
  assert.ok(res.json.errors.some((e) => e.includes("siteWeb")));
});

test("US-02 HTTP : refuse un mot de passe trop court (400)", { skip }, async () => {
  const res = await request("POST", "/api/auth/register/entreprise", {
    ...entreprise,
    email: "us02.court@us02.local",
    mdp: "1234567",
  });
  assert.equal(res.status, 400);
  assert.ok(res.json.errors.some((e) => e.includes("8 caractères")));
});

test("US-02 HTTP : l'email est stocké en minuscules", { skip }, async () => {
  const res = await request("POST", "/api/auth/register/entreprise", {
    ...entreprise,
    email: "US02.Mixed@US02.LOCAL",
  });
  assert.equal(res.status, 201);
  const dbUser = await User.findOne({ email: "us02.mixed@us02.local" });
  assert.ok(dbUser);
});

test("US-02 HTTP : refuse si le client envoie role=candidat (400)", { skip }, async () => {
  const res = await request("POST", "/api/auth/register/entreprise", {
    ...entreprise,
    email: "us02.role@us02.local",
    role: "candidat",
  });
  assert.equal(res.status, 400);
  assert.ok(res.json.errors.some((e) => e.includes("rôle")));
});