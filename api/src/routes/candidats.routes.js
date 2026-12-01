const express = require("express");
const { authMiddleware, requireRole } = require("../middleware/auth");
const adapt = require("../middleware/adapt");
const {
  updateProfilCandidatHandler,
  getProfilCandidatHandler,
  uploadMiddleware,
  uploadCvHandler,
  deleteCvHandler,
} = require("../controllers/candidatController");

const router = express.Router();

router.get("/api/candidats/me", authMiddleware, requireRole("candidat"), adapt(getProfilCandidatHandler));
router.put("/api/candidats/me", authMiddleware, requireRole("candidat"), adapt(updateProfilCandidatHandler));
router.post(
  "/api/candidats/me/cv",
  authMiddleware,
  requireRole("candidat"),
  uploadMiddleware,
  adapt(uploadCvHandler)
);
router.delete(
  "/api/candidats/me/cv",
  authMiddleware,
  requireRole("candidat"),
  adapt(deleteCvHandler)
);

module.exports = router;
