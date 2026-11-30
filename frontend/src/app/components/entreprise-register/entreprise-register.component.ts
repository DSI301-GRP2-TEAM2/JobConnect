import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { RegisterEntreprisePayload } from '../../models/auth.model';

@Component({
  selector: 'app-entreprise-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './entreprise-register.component.html',
  styleUrls: ['./entreprise-register.component.css']
})
export class EntrepriseRegisterComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);

  submitting = signal(false);
  errorMsg = signal<string | null>(null);
  successMsg = signal<string | null>(null);

  secteurs = [
    "Technologies de l'Information (IT)",
    'Finance / Banque',
    'Santé / Pharmacie',
    'Commerce / Retail',
    'Industrie / Manufacturing'
  ];

  form: FormGroup = this.fb.group({
    nomEntreprise: ['', [Validators.required, Validators.pattern(/\S/)]],
    secteur: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    mdp: ['', [Validators.required, Validators.minLength(8), Validators.maxLength(72)]],
    mdpConfirmation: ['', [Validators.required]]
  });

  submit(): void {
    this.errorMsg.set(null);
    this.successMsg.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.value as RegisterEntreprisePayload & { mdpConfirmation: string };
    if (v.mdp !== v.mdpConfirmation) {
      this.errorMsg.set('Les deux mots de passe ne correspondent pas.');
      return;
    }

    this.submitting.set(true);
    const { mdpConfirmation, ...payload } = v;
    this.auth.registerEntreprise(payload).subscribe({
      next: (res) => {
        this.successMsg.set(res.message);
        this.submitting.set(false);
        this.form.reset();
      },
      error: (err) => {
        this.submitting.set(false);
        if (err.status === 0) {
          this.errorMsg.set('Service indisponible. Vérifiez votre connexion.');
          return;
        }
        const apiErr = err?.error;
        if (apiErr?.errors && Array.isArray(apiErr.errors)) {
          this.errorMsg.set(apiErr.errors.join(', '));
        } else {
          this.errorMsg.set(apiErr?.error || 'Impossible de créer le compte. Vérifiez vos informations.');
        }
      }
    });
  }

  goToLogin(): void {
    this.auth.openLoginModal();
    this.router.navigate(['/']);
  }
}