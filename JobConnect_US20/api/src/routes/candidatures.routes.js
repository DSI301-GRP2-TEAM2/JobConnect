const express = require("express");
const { authMiddleware, requireRole } = require("../middleware/auth");
const adapt = require("../middleware/adapt");
const { getDossierCandidatHandler } = require("../controllers/candidatureController");

const router = express.Router();

// US-20 : Dossier complet d'un candidat (Entreprise)
router.get(
  "/api/candidatures/:id",
  authMiddleware,
  requireRole("entreprise"),
  adapt(getDossierCandidatHandler)
);

module.exports = router;
