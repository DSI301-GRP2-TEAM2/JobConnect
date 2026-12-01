const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const TEST_URI = process.env.TEST_MONGODB_URI;
const skip = TEST_URI ? false : "TEST_MONGODB_URI non défini : tests BDD ignorés";

process.env.CORS_ORIGIN = "https://front.test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-key-12345";
if (TEST_URI) {
  process.env.MONGODB_URI = TEST_URI;
}

const app = require("../src/server");
const User = require("../src/models/User");
const Category = require("../src/models/Category");
const Offer = require("../src/models/Offer");
const Candidature = require("../src/models/Candidature");

let server;
let port;

function request(method, path, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const data =
      body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body);
    const options = {
      host: "127.0.0.1",
      port,
      path,
      method,
      agent: false,
      headers: {
        ...(data
          ? { "content-type": "application/json", "content-length": Buffer.byteLength(data) }
          : {}),
        ...headers,
      },
    };
    const req = http.request(options, (res) => {
      let raw = "";
      res.on("data", (chunk) => (raw += chunk));
      res.on("end", () => {
        let json;
        try {
          json = JSON.parse(raw);
        } catch {
          json = undefined;
        }
        resolve({ status: res.statusCode, headers: res.headers, raw, json });
      });
    });
    req.on("error", reject);
    if (data) req.write(data);
    req.end();
  });
}

function makeToken(id, role) {
  return jwt.sign({ id: String(id), role }, process.env.JWT_SECRET);
}

test.before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  port = server.address().port;
  if (TEST_URI) {
    await mongoose.connect(TEST_URI);
  }
});

test.after(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  if (TEST_URI) {
    await mongoose.disconnect();
  }
});

test("US-22 Sécurité : GET /api/candidatures/mes-candidatures sans token -> 401", async () => {
  const res = await request("GET", "/api/candidatures/mes-candidatures");
  assert.equal(res.status, 401);
});

test("US-22 Sécurité : GET /api/candidatures/mes-candidatures avec rôle entreprise -> 403", async () => {
  const token = makeToken(new mongoose.Types.ObjectId(), "entreprise");
  const res = await request("GET", "/api/candidatures/mes-candidatures", undefined, {
    authorization: `Bearer ${token}`,
  });
  assert.equal(res.status, 403);
});

test("US-22 Fonctionnel : le candidat voit uniquement ses propres candidatures et leur statut", { skip }, async () => {
  const entrepriseId = new mongoose.Types.ObjectId();
  const cand1Id = new mongoose.Types.ObjectId();
  const cand2Id = new mongoose.Types.ObjectId();
  const catId = new mongoose.Types.ObjectId();
  let offreId;

  try {
    await User.create([
      { _id: entrepriseId, nom: "Ent22", nomEntreprise: "TechCorp", email: `us22-ent-${entrepriseId}@test.com`, mdp: "Test12345", role: "entreprise" },
      { _id: cand1Id, nom: "Cand1", prenom: "Ali", email: `us22-c1-${cand1Id}@test.com`, mdp: "Test12345", role: "candidat" },
      { _id: cand2Id, nom: "Cand2", prenom: "Sami", email: `us22-c2-${cand2Id}@test.com`, mdp: "Test12345", role: "candidat" },
    ]);
    await Category.create({ _id: catId, libelle: `Cat US22 ${catId}`, description: "Desc" });
    const offre = await Offer.create({
      titre: "Stage PFE US22",
      description: "Stage développement",
      statut: "publiee",
      entreprise: { id: entrepriseId, nomEntreprise: "TechCorp" },
      categorie: catId,
    });
    offreId = offre._id;

    await Candidature.create([
      { candidat: cand1Id, offre: offreId, lettreMotivation: "Lettre 1", statut: "acceptee" },
      { candidat: cand2Id, offre: offreId, lettreMotivation: "Lettre 2", statut: "en_attente" },
    ]);

    const res = await request("GET", "/api/candidatures/mes-candidatures", undefined, {
      authorization: `Bearer ${makeToken(cand1Id, "candidat")}`,
    });
    assert.equal(res.status, 200);
    assert.equal(res.json.candidatures.length, 1);
    assert.equal(res.json.candidatures[0].statut, "acceptee");
    assert.equal(res.json.candidatures[0].offre.titre, "Stage PFE US22");
  } finally {
    if (offreId) {
      await Candidature.deleteMany({ offre: offreId });
      await Offer.deleteOne({ _id: offreId });
    }
    await Category.deleteOne({ _id: catId });
    await User.deleteMany({ _id: { $in: [entrepriseId, cand1Id, cand2Id] } });
  }
});
