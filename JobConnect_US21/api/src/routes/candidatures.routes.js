const express = require("express");
const { authMiddleware, requireRole } = require("../middleware/auth");
const adapt = require("../middleware/adapt");
const {
  getDossierCandidatHandler,
  updateCandidatureStatutHandler,
} = require("../controllers/candidatureController");

const router = express.Router();

// Consultation du dossier
router.get(
  "/api/candidatures/:id",
  authMiddleware,
  requireRole("entreprise"),
  adapt(getDossierCandidatHandler)
);

// US-21 : Accepter ou refuser une candidature reçue (Entreprise)
router.patch(
  "/api/candidatures/:id/statut",
  authMiddleware,
  requireRole("entreprise"),
  adapt(updateCandidatureStatutHandler)
);

module.exports = router;
