const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const TEST_URI = process.env.TEST_MONGODB_URI;
const skip = TEST_URI ? false : "TEST_MONGODB_URI non défini : tests BDD ignorés";

const testUploadDir = fs.mkdtempSync(path.join(os.tmpdir(), "jobconnect-us17-"));
process.env.UPLOAD_DIR = testUploadDir;
process.env.CORS_ORIGIN = "https://front.test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-key-12345";
if (TEST_URI) {
  process.env.MONGODB_URI = TEST_URI;
}

const app = require("../src/server");
const User = require("../src/models/User");
const adapt = require("../src/middleware/adapt");
const { validateCvFile } = require("../src/validators");
const { getUploadDir } = require("../src/controllers/candidatController");

let server;
let port;

const SAMPLE_PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n",
  "ascii"
);

function request(method, reqPath, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const data =
      body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body);
    const options = {
      host: "127.0.0.1",
      port,
      path: reqPath,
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

async function uploadMultipart(reqPath, fileBuffer, filename, mimetype, token) {
  const form = new FormData();
  const blob = new Blob([fileBuffer], { type: mimetype });
  form.append("cv", blob, filename);

  const res = await fetch(`http://127.0.0.1:${port}${reqPath}`, {
    method: "POST",
    headers: token ? { authorization: `Bearer ${token}` } : {},
    body: form,
  });

  const json = await res.json().catch(() => undefined);
  return { status: res.status, json };
}

function makeToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET);
}

const fakeCandidatId = new mongoose.Types.ObjectId().toString();
const candidatToken = makeToken({ id: fakeCandidatId, role: "candidat" });
const agentToken = makeToken({ id: new mongoose.Types.ObjectId().toString(), role: "agent" });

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
  fs.rmSync(testUploadDir, { recursive: true, force: true });
});

test("US-17 Middleware adapt : transmet req.file au contrôleur", async () => {
  let receivedFile = null;
  const middleware = adapt(async (req) => {
    receivedFile = req.file;
    return { status: 200, jsonBody: { ok: true } };
  });

  let statusCode;
  let body;
  const fakeReq = {
    body: {},
    params: {},
    query: {},
    headers: {},
    method: "POST",
    file: { originalname: "cv.pdf", filename: "cv-1.pdf", size: 123 },
  };
  const fakeRes = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
    },
  };

  await middleware(fakeReq, fakeRes);
  assert.equal(statusCode, 200);
  assert.deepEqual(body, { ok: true });
  assert.deepEqual(receivedFile, fakeReq.file);
});

test("US-17 Stockage Azure : getUploadDir utilise /home/uploads quand WEBSITE_SITE_NAME est défini", () => {
  const prevUploadDir = process.env.UPLOAD_DIR;
  const prevSiteName = process.env.WEBSITE_SITE_NAME;
  delete process.env.UPLOAD_DIR;
  process.env.WEBSITE_SITE_NAME = "jobconnect-team2-api";

  assert.equal(getUploadDir(), "/home/uploads");

  if (prevUploadDir !== undefined) process.env.UPLOAD_DIR = prevUploadDir;
  if (prevSiteName !== undefined) process.env.WEBSITE_SITE_NAME = prevSiteName;
  else delete process.env.WEBSITE_SITE_NAME;
});

test("US-17 Sécurité : POST /api/candidats/me/cv sans token -> 401", async () => {
  const res = await uploadMultipart("/api/candidats/me/cv", SAMPLE_PDF, "mon_cv.pdf", "application/pdf");
  assert.equal(res.status, 401);
});

test("US-17 Sécurité : POST /api/candidats/me/cv avec rôle non candidat -> 403", async () => {
  const res = await uploadMultipart(
    "/api/candidats/me/cv",
    SAMPLE_PDF,
    "mon_cv.pdf",
    "application/pdf",
    agentToken
  );
  assert.equal(res.status, 403);
});

test("US-17 Validation : POST /api/candidats/me/cv sans fichier multipart (JSON simulé refusé) -> 400", async () => {
  const res = await request(
    "POST",
    "/api/candidats/me/cv",
    { filename: "mon_cv.pdf" },
    { authorization: `Bearer ${candidatToken}` }
  );
  assert.equal(res.status, 400);
});

test("US-17 Validation : POST /api/candidats/me/cv avec format non autorisé (.exe, .png, .doc) -> 400", async () => {
  const resExe = await uploadMultipart(
    "/api/candidats/me/cv",
    Buffer.from("MZ"),
    "virus.exe",
    "application/octet-stream",
    candidatToken
  );
  assert.equal(resExe.status, 400);

  const resPng = await uploadMultipart(
    "/api/candidats/me/cv",
    Buffer.from("PNG"),
    "portfolio.png",
    "image/png",
    candidatToken
  );
  assert.equal(resPng.status, 400);

  const resDoc = await uploadMultipart(
    "/api/candidats/me/cv",
    Buffer.from("DOC"),
    "ancien_cv.doc",
    "application/msword",
    candidatToken
  );
  assert.equal(resDoc.status, 400);
});

test("US-17 Validation : POST /api/candidats/me/cv avec faux PDF (contenu non PDF) -> 400", async () => {
  const res = await uploadMultipart(
    "/api/candidats/me/cv",
    Buffer.from("not-a-real-pdf"),
    "faux_cv.pdf",
    "application/pdf",
    candidatToken
  );
  assert.equal(res.status, 400);
});

test("US-17 Validation : POST /api/candidats/me/cv avec fichier trop volumineux (> 5 Mo) -> 400", async () => {
  const bigPdf = Buffer.concat([SAMPLE_PDF, Buffer.alloc(5 * 1024 * 1024 + 100)]);
  const res = await uploadMultipart(
    "/api/candidats/me/cv",
    bigPdf,
    "cv_lourd.pdf",
    "application/pdf",
    candidatToken
  );
  assert.equal(res.status, 400);
});

test("US-17 Sécurité : DELETE /api/candidats/me/cv sans token -> 401", async () => {
  const res = await request("DELETE", "/api/candidats/me/cv");
  assert.equal(res.status, 401);
});

test("US-17 Sécurité : DELETE /api/candidats/me/cv avec rôle non candidat -> 403", async () => {
  const res = await request("DELETE", "/api/candidats/me/cv", undefined, {
    authorization: `Bearer ${agentToken}`,
  });
  assert.equal(res.status, 403);
});

test("US-17 Validation : validateCvFile accepte uniquement PDF et DOCX <= 5 Mo", () => {
  assert.deepEqual(validateCvFile({ originalname: "cv.pdf", mimetype: "application/pdf", size: 1024 }), {
    valid: true,
  });
  assert.deepEqual(
    validateCvFile({
      originalname: "cv.docx",
      mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      size: 2 * 1024 * 1024,
    }),
    { valid: true }
  );

  const badDoc = validateCvFile({ originalname: "cv.doc", mimetype: "application/msword", size: 1024 });
  assert.ok(badDoc.errors && badDoc.errors.length > 0);

  const badExt = validateCvFile({ originalname: "portfolio.png", mimetype: "image/png", size: 1024 });
  assert.ok(badExt.errors && badExt.errors.length > 0);

  const tooBig = validateCvFile({ originalname: "cv.pdf", mimetype: "application/pdf", size: 6 * 1024 * 1024 });
  assert.ok(tooBig.errors && tooBig.errors.length > 0);
});

test("US-17 Fonctionnel : upload d'un vrai fichier PDF sur disque et suppression", { skip }, async () => {
  await User.deleteMany({ email: "cv-us17@test.com" });

  const candidat = await User.create({
    nom: "Martin",
    prenom: "Sophie",
    email: "cv-us17@test.com",
    mdp: "Test12345",
    role: "candidat",
  });

  const token = makeToken({ id: candidat._id.toString(), role: "candidat" });

  const res = await uploadMultipart(
    "/api/candidats/me/cv",
    SAMPLE_PDF,
    "cv_sophie_martin.pdf",
    "application/pdf",
    token
  );

  assert.equal(res.status, 200);
  assert.ok(res.json.cv && res.json.cv.startsWith("/uploads/cv-"));
  assert.equal(res.json.user.cvNomOriginal, "cv_sophie_martin.pdf");

  const storedFilePath = path.join(testUploadDir, path.basename(res.json.cv));
  assert.equal(fs.existsSync(storedFilePath), true);

  const userWithCv = await User.findById(candidat._id);
  assert.equal(userWithCv.cv, res.json.cv);

  const delRes = await request("DELETE", "/api/candidats/me/cv", undefined, {
    authorization: `Bearer ${token}`,
  });

  assert.equal(delRes.status, 200);
  assert.equal(fs.existsSync(storedFilePath), false);

  const userAfterDelete = await User.findById(candidat._id);
  assert.equal(userAfterDelete.cv ?? null, null);

  await User.deleteMany({ email: "cv-us17@test.com" });
});
