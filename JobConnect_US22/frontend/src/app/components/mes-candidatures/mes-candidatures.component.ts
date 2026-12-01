import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { CandidatureService } from '../../services/candidature.service';
import { AuthService } from '../../services/auth.service';
import { Candidature, OffreResume } from '../../models/candidature.model';

@Component({
  selector: 'app-mes-candidatures',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './mes-candidatures.component.html',
  styleUrls: ['./mes-candidatures.component.css']
})
export class MesCandidaturesComponent implements OnInit {
  private candidatureService = inject(CandidatureService);
  authService = inject(AuthService);

  candidatures: Candidature[] = [];
  selectedStatut = '';
  loading = false;
  error = '';

  filters = [
    { label: 'Toutes', value: '' },
    { label: 'En attente', value: 'en_attente' },
    { label: 'Acceptées', value: 'acceptee' },
    { label: 'Refusées', value: 'refusee' }
  ];

  get filteredCandidatures(): Candidature[] {
    if (!this.selectedStatut) return this.candidatures;
    return this.candidatures.filter((c) => c.statut === this.selectedStatut);
  }

  ngOnInit(): void {
    if (this.authService.isAuthenticated()) {
      this.load();
    }
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.candidatureService.getMesCandidatures().subscribe({
      next: (res) => {
        this.candidatures = res.candidatures || [];
        this.loading = false;
      },
      error: (err) => {
        this.error = err.error?.error || 'Impossible de charger vos candidatures.';
        this.loading = false;
      }
    });
  }

  getOffre(c: Candidature): OffreResume | null {
    return typeof c.offre === 'object' && c.offre !== null ? c.offre : null;
  }

  statutLabel(statut: string): string {
    const labels: Record<string, string> = {
      en_attente: 'En attente',
      acceptee: 'Acceptée',
      refusee: 'Refusée'
    };
    return labels[statut] || statut;
  }
}
