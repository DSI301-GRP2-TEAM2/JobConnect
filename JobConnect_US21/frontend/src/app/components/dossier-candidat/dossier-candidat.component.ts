import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CandidatureService } from '../../services/candidature.service';
import { CandidatResume, Candidature, OffreResume } from '../../models/candidature.model';

@Component({
  selector: 'app-dossier-candidat',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './dossier-candidat.component.html',
  styleUrls: ['./dossier-candidat.component.css']
})
export class DossierCandidatComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private candidatureService = inject(CandidatureService);

  dossier: Candidature | null = null;
  loading = false;
  updating = false;
  error = '';
  feedback = '';

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.error = 'Identifiant de candidature manquant.';
      return;
    }

    this.loading = true;
    this.error = '';
    this.candidatureService.getDossierCandidat(id).subscribe({
      next: (res) => {
        this.dossier = res.candidature;
        this.loading = false;
      },
      error: (err) => {
        this.error = err.error?.error || 'Impossible de charger le dossier du candidat.';
        this.loading = false;
      }
    });
  }

  get candidat(): CandidatResume | null {
    if (!this.dossier || typeof this.dossier.candidat !== 'object') return null;
    return this.dossier.candidat;
  }

  get offre(): OffreResume | null {
    if (!this.dossier || typeof this.dossier.offre !== 'object') return null;
    return this.dossier.offre;
  }

  get fullName(): string {
    if (!this.candidat) return 'Candidat';
    return [this.candidat.prenom, this.candidat.nom].filter(Boolean).join(' ');
  }

  get initials(): string {
    if (!this.candidat) return 'C';
    const p = this.candidat.prenom ? this.candidat.prenom[0].toUpperCase() : '';
    const n = this.candidat.nom ? this.candidat.nom[0].toUpperCase() : '';
    return p + n || 'C';
  }

  get cvUrl(): string | null {
    return this.dossier?.cvFichier || this.candidat?.cv || null;
  }

  statutLabel(statut?: string): string {
    const labels: Record<string, string> = {
      en_attente: 'En attente',
      acceptee: 'Acceptée',
      refusee: 'Refusée'
    };
    return (statut && labels[statut]) || statut || '';
  }

  changerStatut(nouveauStatut: 'acceptee' | 'refusee'): void {
    if (!this.dossier || this.updating) return;
    this.updating = true;
    this.feedback = '';
    this.error = '';

    this.candidatureService.updateCandidatureStatut(this.dossier._id, nouveauStatut).subscribe({
      next: (res) => {
        if (this.dossier) {
          this.dossier.statut = res.candidature.statut;
        }
        this.feedback =
          nouveauStatut === 'acceptee'
            ? 'Candidature acceptée avec succès.'
            : 'Candidature refusée.';
        this.updating = false;
      },
      error: (err) => {
        this.error = err.error?.error || 'Erreur lors de la mise à jour du statut.';
        this.updating = false;
      }
    });
  }
}
