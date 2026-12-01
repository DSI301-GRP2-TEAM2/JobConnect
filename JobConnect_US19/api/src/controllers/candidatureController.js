const mongoose = require("mongoose");
const { connect } = require("../db");
const Candidature = require("../models/Candidature");
const Offer = require("../models/Offer");

// US-19 : Consulter la liste des candidatures reçues pour une de mes offres (Entreprise)
async function getCandidaturesByOffreHandler(request, context) {
  try {
    const userId = request.user?.id;
    if (!mongoose.isValidObjectId(userId)) {
      return { status: 401, jsonBody: { error: "Session invalide" } };
    }

    const offreId = request.params?.id;
    if (!mongoose.isValidObjectId(offreId)) {
      return { status: 400, jsonBody: { error: "Identifiant d'offre invalide" } };
    }

    await connect();

    const offre = await Offer.findById(offreId).select("titre lieu localisation typeContrat entreprise statut");
    if (!offre) {
      return { status: 404, jsonBody: { error: "Offre introuvable" } };
    }

    if (String(offre.entreprise?.id) !== String(userId)) {
      return { status: 403, jsonBody: { error: "Accès refusé : cette offre ne vous appartient pas" } };
    }

    const candidatures = await Candidature.find({ offre: offreId })
      .populate("candidat", "nom prenom email telephone ville titre competences cv")
      .sort({ datePostulation: -1 });

    return {
      status: 200,
      jsonBody: {
        offre: {
          _id: offre._id,
          titre: offre.titre,
          lieu: offre.lieu || offre.localisation || null,
          typeContrat: offre.typeContrat || null,
        },
        candidatures,
      },
    };
  } catch (err) {
    context?.error?.(err);
    return { status: 500, jsonBody: { error: "Erreur serveur" } };
  }
}

module.exports = {
  getCandidaturesByOffreHandler,
};
