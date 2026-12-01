const express = require("express");
const { authMiddleware, requireRole } = require("../middleware/auth");
const adapt = require("../middleware/adapt");
const { getMesCandidaturesHandler } = require("../controllers/candidatureController");

const router = express.Router();

// US-22 : Liste des candidatures du candidat connecté (Candidat)
router.get(
  "/api/candidatures/mes-candidatures",
  authMiddleware,
  requireRole("candidat"),
  adapt(getMesCandidaturesHandler)
);

module.exports = router;
