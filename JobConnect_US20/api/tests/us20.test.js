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

test("US-20 Sécurité : GET /api/candidatures/:id sans token -> 401", async () => {
  const id = new mongoose.Types.ObjectId();
  const res = await request("GET", `/api/candidatures/${id}`);
  assert.equal(res.status, 401);
});

test("US-20 Sécurité : GET /api/candidatures/:id avec rôle candidat -> 403", async () => {
  const id = new mongoose.Types.ObjectId();
  const token = makeToken(new mongoose.Types.ObjectId(), "candidat");
  const res = await request("GET", `/api/candidatures/${id}`, undefined, {
    authorization: `Bearer ${token}`,
  });
  assert.equal(res.status, 403);
});

test("US-20 Validation : identifiant de candidature invalide -> 400", async () => {
  const token = makeToken(new mongoose.Types.ObjectId(), "entreprise");
  const res = await request("GET", "/api/candidatures/id-invalide", undefined, {
    authorization: `Bearer ${token}`,
  });
  assert.equal(res.status, 400);
});

test("US-20 Fonctionnel : l'entreprise propriétaire accède au dossier complet (profil, CV, lettre)", { skip }, async () => {
  const ownerId = new mongoose.Types.ObjectId();
  const otherId = new mongoose.Types.ObjectId();
  const candidatId = new mongoose.Types.ObjectId();
  const catId = new mongoose.Types.ObjectId();
  let offreId;
  let candidatureId;

  try {
    await User.create([
      { _id: ownerId, nom: "Owner20", nomEntreprise: "TechCorp", email: `us20-owner-${ownerId}@test.com`, mdp: "Test12345", role: "entreprise" },
      { _id: otherId, nom: "Other20", nomEntreprise: "OtherCorp", email: `us20-other-${otherId}@test.com`, mdp: "Test12345", role: "entreprise" },
      {
        _id: candidatId,
        nom: "Benali",
        prenom: "Sarah",
        email: `us20-cand-${candidatId}@test.com`,
        mdp: "Test12345",
        role: "candidat",
        telephone: "0612345678",
        ville: "Tunis",
        competences: ["Angular", "Node.js"],
        cv: "CV_Sarah_Benali.pdf",
      },
    ]);
    await Category.create({ _id: catId, libelle: `Cat US20 ${catId}`, description: "Desc" });
    const offre = await Offer.create({
      titre: "Développeur Node.js US20",
      description: "Poste back-end",
      statut: "publiee",
      entreprise: { id: ownerId, nomEntreprise: "TechCorp" },
      categorie: catId,
    });
    offreId = offre._id;

    const cand = await Candidature.create({
      candidat: candidatId,
      offre: offreId,
      lettreMotivation: "Ma lettre de motivation complète.",
      cvFichier: "CV_Sarah_Benali.pdf",
      statut: "en_attente",
    });
    candidatureId = cand._id;

    const ok = await request("GET", `/api/candidatures/${candidatureId}`, undefined, {
      authorization: `Bearer ${makeToken(ownerId, "entreprise")}`,
    });
    assert.equal(ok.status, 200);
    assert.equal(ok.json.candidature.lettreMotivation, "Ma lettre de motivation complète.");
    assert.equal(ok.json.candidature.candidat.cv, "CV_Sarah_Benali.pdf");
    assert.equal(ok.json.candidature.candidat.ville, "Tunis");

    const forbidden = await request("GET", `/api/candidatures/${candidatureId}`, undefined, {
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
