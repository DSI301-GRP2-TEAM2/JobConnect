const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const multer = require("multer");
const { connect } = require("../db");
const User = require("../models/User");
const { validateUpdateProfil, validateCvFile } = require("../validators");

function getUploadDir() {
  if (process.env.UPLOAD_DIR) {
    return process.env.UPLOAD_DIR;
  }
  if (process.env.WEBSITE_SITE_NAME) {
    return "/home/uploads";
  }
  return path.join(__dirname, "../../uploads");
}

function ensureUploadDir() {
  const dir = getUploadDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function hasValidCvMagicBytes(filePath, ext) {
  try {
    const fd = fs.openSync(filePath, "r");
    const buffer = Buffer.alloc(5);
    const bytesRead = fs.readSync(fd, buffer, 0, 5, 0);
    fs.closeSync(fd);
    if (bytesRead < 4) return false;
    if (ext === ".pdf") {
      return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
    }
    if (ext === ".docx") {
      return buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
    }
    return false;
  } catch {
    return false;
  }
}

function removeFileIfExists(filePath) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {}
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, ensureUploadDir());
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `cv-${Date.now()}-${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const check = validateCvFile({
      originalname: file.originalname,
      mimetype: file.mimetype,
    });
    if (check.errors) {
      cb(new Error(check.errors[0]));
    } else {
      cb(null, true);
    }
  },
});

function uploadMiddleware(req, res, next) {
  const single = upload.single("cv");
  single(req, res, (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res
          .status(400)
          .json({ errors: ["Le fichier dépasse la taille maximale autorisée (5 Mo)"] });
      }
      return res.status(400).json({ errors: [err.message] });
    }
    next();
  });
}

async function updateProfilCandidatHandler(request, context) {
  try {
    const userId = request.user?.id;
    if (!userId) {
      return { status: 401, jsonBody: { error: "Non authentifié" } };
    }

    let body;
    try {
      body = request.body || (await request.json?.());
    } catch {
      return { status: 400, jsonBody: { error: "JSON invalide" } };
    }

    const { errors, data } = validateUpdateProfil(body);
    if (errors) {
      return { status: 400, jsonBody: { errors } };
    }

    await connect();

    const user = await User.findByIdAndUpdate(userId, data, {
      new: true,
      runValidators: true,
    }).select("-mdp");

    if (!user) {
      return { status: 404, jsonBody: { error: "Candidat introuvable" } };
    }

    return {
      status: 200,
      jsonBody: {
        message: "Profil mis à jour avec succès",
        user,
      },
    };
  } catch (err) {
    context?.error?.(err);
    return { status: 500, jsonBody: { error: "Erreur serveur" } };
  }
}

async function getProfilCandidatHandler(request, context) {
  try {
    const userId = request.user?.id;
    if (!userId) {
      return { status: 401, jsonBody: { error: "Non authentifié" } };
    }

    await connect();

    const user = await User.findById(userId).select("-mdp");
    if (!user) {
      return { status: 404, jsonBody: { error: "Candidat introuvable" } };
    }

    return {
      status: 200,
      jsonBody: user,
    };
  } catch (err) {
    context?.error?.(err);
    return { status: 500, jsonBody: { error: "Erreur serveur" } };
  }
}

async function uploadCvHandler(request, context) {
  const uploadedFile = request.file;
  try {
    const userId = request.user?.id;
    if (!userId) {
      removeFileIfExists(uploadedFile?.path);
      return { status: 401, jsonBody: { error: "Non authentifié" } };
    }

    if (!uploadedFile) {
      return { status: 400, jsonBody: { errors: ["Aucun fichier CV fourni"] } };
    }

    const check = validateCvFile({
      originalname: uploadedFile.originalname,
      mimetype: uploadedFile.mimetype,
      size: uploadedFile.size,
    });

    if (check.errors) {
      removeFileIfExists(uploadedFile.path);
      return { status: 400, jsonBody: { errors: check.errors } };
    }

    const ext = path.extname(uploadedFile.originalname).toLowerCase();
    if (uploadedFile.path && !hasValidCvMagicBytes(uploadedFile.path, ext)) {
      removeFileIfExists(uploadedFile.path);
      return {
        status: 400,
        jsonBody: { errors: ["Contenu de fichier invalide. Veuillez utiliser un vrai fichier PDF ou DOCX"] },
      };
    }

    await connect();

    const existingUser = await User.findById(userId);
    if (!existingUser) {
      removeFileIfExists(uploadedFile.path);
      return { status: 404, jsonBody: { error: "Candidat introuvable" } };
    }

    if (existingUser.cv) {
      const oldFilename = path.basename(existingUser.cv);
      removeFileIfExists(path.join(getUploadDir(), oldFilename));
    }

    const cvPath = `/uploads/${uploadedFile.filename}`;
    const user = await User.findByIdAndUpdate(
      userId,
      {
        cv: cvPath,
        cvNomOriginal: uploadedFile.originalname,
        cvTaille: uploadedFile.size,
        cvDateUpload: new Date(),
      },
      { new: true }
    ).select("-mdp");

    return {
      status: 200,
      jsonBody: {
        message: "CV téléversé avec succès",
        cv: user.cv,
        user,
      },
    };
  } catch (err) {
    removeFileIfExists(uploadedFile?.path);
    context?.error?.(err);
    return { status: 500, jsonBody: { error: "Erreur serveur" } };
  }
}

async function deleteCvHandler(request, context) {
  try {
    const userId = request.user?.id;
    if (!userId) {
      return { status: 401, jsonBody: { error: "Non authentifié" } };
    }

    await connect();

    const existingUser = await User.findById(userId);
    if (!existingUser) {
      return { status: 404, jsonBody: { error: "Candidat introuvable" } };
    }

    if (existingUser.cv) {
      const filename = path.basename(existingUser.cv);
      removeFileIfExists(path.join(getUploadDir(), filename));
    }

    const user = await User.findByIdAndUpdate(
      userId,
      {
        $unset: {
          cv: 1,
          cvNomOriginal: 1,
          cvTaille: 1,
          cvDateUpload: 1,
        },
      },
      { new: true }
    ).select("-mdp");

    return {
      status: 200,
      jsonBody: {
        message: "CV supprimé avec succès",
        user,
      },
    };
  } catch (err) {
    context?.error?.(err);
    return { status: 500, jsonBody: { error: "Erreur serveur" } };
  }
}

module.exports = {
  getUploadDir,
  updateProfilCandidatHandler,
  getProfilCandidatHandler,
  uploadMiddleware,
  uploadCv: uploadCvHandler,
  uploadCvHandler,
  deleteCvHandler,
};
