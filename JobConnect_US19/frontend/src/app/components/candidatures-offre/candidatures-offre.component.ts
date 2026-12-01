import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CandidatureService } from '../../services/candidature.service';
import { AuthService } from '../../services/auth.service';
import { CandidatResume, Candidature, OffreResume } from '../../models/candidature.model';

@Component({
  selector: 'app-candidatures-offre',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './candidatures-offre.component.html',
  styleUrls: ['./candidatures-offre.component.css']
})
export class CandidaturesOffreComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private candidatureService = inject(CandidatureService);
  authService = inject(AuthService);

  offre: OffreResume | null = null;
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
    this.load();
  }

  load(): void {
    const offreId = this.route.snapshot.paramMap.get('id');
    if (!offreId) {
      this.error = "Identifiant d'offre manquant.";
      return;
    }

    this.loading = true;
    this.error = '';
    this.candidatureService.getCandidaturesByOffre(offreId).subscribe({
      next: (res) => {
        this.offre = res.offre;
        this.candidatures = res.candidatures || [];
        this.loading = false;
      },
      error: (err) => {
        this.error = err.error?.error || 'Impossible de charger les candidatures.';
        this.loading = false;
      }
    });
  }

  getCandidat(c: Candidature): CandidatResume | null {
    return typeof c.candidat === 'object' && c.candidat !== null ? c.candidat : null;
  }

  getInitials(c: Candidature): string {
    const cand = this.getCandidat(c);
    if (!cand) return '??';
    const p = cand.prenom ? cand.prenom[0].toUpperCase() : '';
    const n = cand.nom ? cand.nom[0].toUpperCase() : '';
    return p + n || 'C';
  }

  getFullName(c: Candidature): string {
    const cand = this.getCandidat(c);
    if (!cand) return 'Candidat';
    return [cand.prenom, cand.nom].filter(Boolean).join(' ');
  }

  statutLabel(statut: string): string {
    const labels: Record<string, string> = {
      en_attente: 'En attente',
      acceptee: 'Acceptée',
      refusee: 'Refusée'
    };
    return labels[statut] || statut;
  }

  exportCsv(): void {
    const headers = ['Candidat', 'Email', 'Date de candidature', 'Statut'];
    const rows = this.filteredCandidatures.map((c) => {
      const cand = this.getCandidat(c);
      const date = c.datePostulation ? new Date(c.datePostulation).toLocaleDateString('fr-FR') : '';
      return [this.getFullName(c), cand?.email || '', date, this.statutLabel(c.statut)]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `candidatures-${this.offre?._id || 'offre'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
}
