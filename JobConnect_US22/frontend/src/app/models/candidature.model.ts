export type StatutCandidature = 'en_attente' | 'acceptee' | 'refusee';

export interface CandidatResume {
  _id: string;
  nom: string;
  prenom?: string;
  email: string;
  telephone?: string;
  adresse?: string;
  ville?: string;
  titre?: string;
  competences?: string[];
  bio?: string;
  cv?: string;
}

export interface OffreResume {
  _id: string;
  titre: string;
  lieu?: string;
  localisation?: string;
  typeContrat?: string;
  statut?: string;
  entreprise?: {
    id: string;
    nomEntreprise: string;
  };
}

export interface Candidature {
  _id: string;
  candidat: CandidatResume | string;
  offre: OffreResume | string;
  datePostulation: string;
  lettreMotivation?: string;
  cvFichier?: string;
  statut: StatutCandidature;
}

export interface CandidaturesOffreResponse {
  offre: OffreResume;
  candidatures: Candidature[];
}

export interface DossierCandidatResponse {
  candidature: Candidature;
}

export interface UpdateStatutResponse {
  message: string;
  candidature: Candidature;
}

export interface MesCandidaturesResponse {
  candidatures: Candidature[];
}
