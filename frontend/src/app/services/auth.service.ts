import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { User, AuthResponse, RegisterCandidatPayload, RegisterCandidatResponse } from '../models/auth.model';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = environment.apiUrl;
  currentUser: User | null = null;
  currentToken: string | null = null;
  showModal = false;
  showEntrepriseModal = false;
  authState$ = new BehaviorSubject<User | null>(null);

  constructor(private http: HttpClient) {
    this.loadToken();
  }

  loadToken(): void {
    this.currentToken = localStorage.getItem('jobconnect_token');
    const u = localStorage.getItem('jobconnect_user');
    if (this.currentToken && u) {
      try {
        this.currentUser = JSON.parse(u);
        this.authState$.next(this.currentUser);
      } catch {
        this.logout();
      }
    }
  }

  isAuthenticated(): boolean {
    return !!this.currentToken && this.currentUser?.role === 'candidat';
  }

  isEntreprise(): boolean {
    return !!this.currentToken && this.currentUser?.role === 'entreprise';
  }

  login(email: string, mdp: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/api/auth/login`, { email, mdp }).pipe(
      tap((res) => {
        this.currentToken = res.token;
        this.currentUser = res.user;
        localStorage.setItem('jobconnect_token', res.token);
        localStorage.setItem('jobconnect_user', JSON.stringify(res.user));
        this.showModal = false;
        this.authState$.next(res.user);
      })
    );
  }

  registerEntreprise(data: { nomEntreprise: string; secteur?: string; siteWeb?: string; email: string; mdp: string }): Observable<unknown> {
    return this.http.post<unknown>(`${this.apiUrl}/api/auth/register/entreprise`, {
      nom: data.nomEntreprise,
      ...data
    });
  }

  registerCandidat(payload: RegisterCandidatPayload): Observable<RegisterCandidatResponse> {
    return this.http.post<RegisterCandidatResponse>(`${this.apiUrl}/api/auth/register/candidat`, payload);
  }

  logout(): void {
    this.currentToken = null;
    this.currentUser = null;
    localStorage.removeItem('jobconnect_token');
    localStorage.removeItem('jobconnect_user');
    this.authState$.next(null);
  }

  openLoginModal(): void {
    this.showEntrepriseModal = false;
    this.showModal = true;
  }

  closeLoginModal(): void {
    this.showModal = false;
  }

  openEntrepriseModal(): void {
    this.showModal = false;
    this.showEntrepriseModal = true;
  }

  closeEntrepriseModal(): void {
    this.showEntrepriseModal = false;
  }
}