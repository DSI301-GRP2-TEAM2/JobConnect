const mongoose = require("mongoose");
const { connect } = require("../db");
const Candidature = require("../models/Candidature");

// Chargement du dossier pour afficher les actions (US-20)
async function getDossierCandidatHandler(request, context) {
  try {
    const userId = request.user?.id;
    if (!mongoose.isValidObjectId(userId)) {
      return { status: 401, jsonBody: { error: "Session invalide" } };
    }

    const candidatureId = request.params?.id;
    if (!mongoose.isValidObjectId(candidatureId)) {
      return { status: 400, jsonBody: { error: "Identifiant de candidature invalide" } };
    }

    await connect();

    const candidature = await Candidature.findById(candidatureId)
      .populate("offre", "titre lieu localisation typeContrat entreprise statut")
      .populate("candidat", "nom prenom email telephone adresse ville titre competences bio cv");

    if (!candidature) {
      return { status: 404, jsonBody: { error: "Candidature introuvable" } };
    }

    if (!candidature.offre || String(candidature.offre.entreprise?.id) !== String(userId)) {
      return { status: 403, jsonBody: { error: "Accès refusé : ce dossier n'appartient pas à vos offres" } };
    }

    return {
      status: 200,
      jsonBody: { candidature },
    };
  } catch (err) {
    context?.error?.(err);
    return { status: 500, jsonBody: { error: "Erreur serveur" } };
  }
}

// US-21 : Accepter ou refuser une candidature reçue (Entreprise)
async function updateCandidatureStatutHandler(request, context) {
  try {
    const userId = request.user?.id;
    if (!mongoose.isValidObjectId(userId)) {
      return { status: 401, jsonBody: { error: "Session invalide" } };
    }

    const candidatureId = request.params?.id;
    if (!mongoose.isValidObjectId(candidatureId)) {
      return { status: 400, jsonBody: { error: "Identifiant de candidature invalide" } };
    }

    const rawStatut = request.body?.statut;
    const statut = typeof rawStatut === "string" ? rawStatut.trim().toLowerCase() : "";
    if (!["acceptee", "refusee"].includes(statut)) {
      return {
        status: 400,
        jsonBody: { error: "Statut invalide : 'acceptee' ou 'refusee' requis" },
      };
    }

    await connect();

    const candidature = await Candidature.findById(candidatureId).populate("offre", "titre entreprise");
    if (!candidature) {
      return { status: 404, jsonBody: { error: "Candidature introuvable" } };
    }

    if (!candidature.offre || String(candidature.offre.entreprise?.id) !== String(userId)) {
      return { status: 403, jsonBody: { error: "Accès refusé : action non autorisée sur cette candidature" } };
    }

    candidature.statut = statut;
    await candidature.save();

    return {
      status: 200,
      jsonBody: {
        message: "Statut de la candidature mis à jour",
        candidature,
      },
    };
  } catch (err) {
    context?.error?.(err);
    return { status: 500, jsonBody: { error: "Erreur serveur" } };
  }
}

module.exports = {
  getDossierCandidatHandler,
  updateCandidatureStatutHandler,
};
