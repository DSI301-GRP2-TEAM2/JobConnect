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

test("US-21 Sécurité : PATCH /api/candidatures/:id/statut sans token -> 401", async () => {
  const id = new mongoose.Types.ObjectId();
  const res = await request("PATCH", `/api/candidatures/${id}/statut`, { statut: "acceptee" });
  assert.equal(res.status, 401);
});

test("US-21 Sécurité : PATCH /api/candidatures/:id/statut avec rôle candidat -> 403", async () => {
  const id = new mongoose.Types.ObjectId();
  const token = makeToken(new mongoose.Types.ObjectId(), "candidat");
  const res = await request("PATCH", `/api/candidatures/${id}/statut`, { statut: "acceptee" }, {
    authorization: `Bearer ${token}`,
  });
  assert.equal(res.status, 403);
});

test("US-21 Validation : statut invalide -> 400", async () => {
  const id = new mongoose.Types.ObjectId();
  const token = makeToken(new mongoose.Types.ObjectId(), "entreprise");
  const res = await request("PATCH", `/api/candidatures/${id}/statut`, { statut: "invalide" }, {
    authorization: `Bearer ${token}`,
  });
  assert.equal(res.status, 400);
});

test("US-21 Fonctionnel : l'entreprise accepte puis refuse une candidature, une autre entreprise est refusée (403)", { skip }, async () => {
  const ownerId = new mongoose.Types.ObjectId();
  const otherId = new mongoose.Types.ObjectId();
  const candidatId = new mongoose.Types.ObjectId();
  const catId = new mongoose.Types.ObjectId();
  let offreId;
  let candidatureId;

  try {
    await User.create([
      { _id: ownerId, nom: "Owner21", nomEntreprise: "TechCorp", email: `us21-owner-${ownerId}@test.com`, mdp: "Test12345", role: "entreprise" },
      { _id: otherId, nom: "Other21", nomEntreprise: "OtherCorp", email: `us21-other-${otherId}@test.com`, mdp: "Test12345", role: "entreprise" },
      { _id: candidatId, nom: "Moreau", prenom: "Thomas", email: `us21-cand-${candidatId}@test.com`, mdp: "Test12345", role: "candidat" },
    ]);
    await Category.create({ _id: catId, libelle: `Cat US21 ${catId}`, description: "Desc" });
    const offre = await Offer.create({
      titre: "Développeur Angular US21",
      description: "Poste front-end",
      statut: "publiee",
      entreprise: { id: ownerId, nomEntreprise: "TechCorp" },
      categorie: catId,
    });
    offreId = offre._id;

    const cand = await Candidature.create({
      candidat: candidatId,
      offre: offreId,
      lettreMotivation: "Motivation US21",
      statut: "en_attente",
    });
    candidatureId = cand._id;

    const accepted = await request("PATCH", `/api/candidatures/${candidatureId}/statut`, { statut: "acceptee" }, {
      authorization: `Bearer ${makeToken(ownerId, "entreprise")}`,
    });
    assert.equal(accepted.status, 200);
    assert.equal(accepted.json.candidature.statut, "acceptee");

    const refused = await request("PATCH", `/api/candidatures/${candidatureId}/statut`, { statut: "refusee" }, {
      authorization: `Bearer ${makeToken(ownerId, "entreprise")}`,
    });
    assert.equal(refused.status, 200);
    assert.equal(refused.json.candidature.statut, "refusee");

    const forbidden = await request("PATCH", `/api/candidatures/${candidatureId}/statut`, { statut: "acceptee" }, {
      authorization: `Bearer ${makeToken(otherId, "entreprise")}`,
    });
    assert.equal(forbidden.status, 403);
  } finally {
    if (candidatureId) await Candidature.deleteOne({ _id: candidatureId });
    if (offreId) await Offer.deleteOne({ _id: offreId });
    await Category.deleteOne({ _id: catId });
    await User.deleteMany({ _id: { $in: [ownerId, otherId, candidatId] } });
  }
});
