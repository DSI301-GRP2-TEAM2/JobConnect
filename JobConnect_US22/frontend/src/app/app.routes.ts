import { Routes } from '@angular/router';
import { HomeComponent } from './components/home/home.component';
import { CandidatRegisterComponent } from './components/candidat-register/candidat-register.component';
import { EntrepriseRegisterComponent } from './components/entreprise-register/entreprise-register.component';
import { DetailOffreComponent } from './components/detail-offre/detail-offre.component';
import { ProfilComponent } from './components/profil/profil.component';
import { MesCandidaturesComponent } from './components/mes-candidatures/mes-candidatures.component';

export const routes: Routes = [
  { path: '', component: HomeComponent, title: 'JobConnect' },
  { path: 'offres/:id', component: DetailOffreComponent, title: "Détail de l'offre" },
  { path: 'profil', component: ProfilComponent, title: 'Mon profil - JobConnect' },
  { path: 'mes-candidatures', component: MesCandidaturesComponent, title: 'Mes candidatures - JobConnect' },
  { path: 'register-candidat', component: CandidatRegisterComponent, title: 'Inscription - Candidat' },
  { path: 'register-entreprise', component: EntrepriseRegisterComponent, title: 'Inscription - Entreprise' },
  { path: '**', redirectTo: '' }
];
