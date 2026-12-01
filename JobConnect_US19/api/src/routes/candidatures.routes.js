const express = require("express");
const { authMiddleware, requireRole } = require("../middleware/auth");
const adapt = require("../middleware/adapt");
const { getCandidaturesByOffreHandler } = require("../controllers/candidatureController");

const router = express.Router();

// US-19 : Liste des candidatures reçues pour une offre (Entreprise)
router.get(
  "/api/offres/:id/candidatures",
  authMiddleware,
  requireRole("entreprise"),
  adapt(getCandidaturesByOffreHandler)
);

module.exports = router;
