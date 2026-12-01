import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import {
  CandidaturesOffreResponse,
  DossierCandidatResponse,
  MesCandidaturesResponse,
  UpdateStatutResponse
} from '../models/candidature.model';

@Injectable({
  providedIn: 'root'
})
export class CandidatureService {
  private apiUrl = environment.apiUrl;

  constructor(private http: HttpClient, private authService: AuthService) {}

  private authHeaders(): HttpHeaders {
    return new HttpHeaders({
      Authorization: `Bearer ${this.authService.currentToken || ''}`
    });
  }

  // US-19 : Liste des candidatures reçues pour une offre (Entreprise)
  getCandidaturesByOffre(offreId: string): Observable<CandidaturesOffreResponse> {
    return this.http.get<CandidaturesOffreResponse>(
      `${this.apiUrl}/api/offres/${encodeURIComponent(offreId)}/candidatures`,
      { headers: this.authHeaders() }
    );
  }

  // US-20 : Dossier complet d'un candidat (Entreprise)
  getDossierCandidat(candidatureId: string): Observable<DossierCandidatResponse> {
    return this.http.get<DossierCandidatResponse>(
      `${this.apiUrl}/api/candidatures/${encodeURIComponent(candidatureId)}`,
      { headers: this.authHeaders() }
    );
  }

  // US-21 : Accepter ou refuser une candidature (Entreprise)
  updateCandidatureStatut(
    candidatureId: string,
    statut: 'acceptee' | 'refusee'
  ): Observable<UpdateStatutResponse> {
    return this.http.patch<UpdateStatutResponse>(
      `${this.apiUrl}/api/candidatures/${encodeURIComponent(candidatureId)}/statut`,
      { statut },
      { headers: this.authHeaders() }
    );
  }

  // US-22 : Mes candidatures (Candidat)
  getMesCandidatures(): Observable<MesCandidaturesResponse> {
    return this.http.get<MesCandidaturesResponse>(
      `${this.apiUrl}/api/candidatures/mes-candidatures`,
      { headers: this.authHeaders() }
    );
  }
}
