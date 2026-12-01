const mongoose = require("mongoose");
const { connect } = require("../db");
const Candidature = require("../models/Candidature");
const User = require("../models/User");

// US-22 : Consulter la liste de mes candidatures avec leur statut (Candidat)
async function getMesCandidaturesHandler(request, context) {
  try {
    const userId = request.user?.id;
    if (!mongoose.isValidObjectId(userId)) {
      return { status: 401, jsonBody: { error: "Session invalide" } };
    }

    await connect();

    const candidat = await User.findById(userId).select("role statut");
    if (!candidat || candidat.role !== "candidat" || candidat.statut !== "actif") {
      return { status: 403, jsonBody: { error: "Compte candidat non autorisé" } };
    }

    const candidatures = await Candidature.find({ candidat: userId })
      .populate("offre", "titre lieu localisation typeContrat entreprise statut")
      .sort({ datePostulation: -1 });

    return {
      status: 200,
      jsonBody: { candidatures },
    };
  } catch (err) {
    context?.error?.(err);
    return { status: 500, jsonBody: { error: "Erreur serveur" } };
  }
}

module.exports = {
  getMesCandidaturesHandler,
};
