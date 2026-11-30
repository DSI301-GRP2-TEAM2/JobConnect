import { Routes } from '@angular/router';
import { HomeComponent } from './components/home/home.component';
import { CandidatRegisterComponent } from './components/candidat-register/candidat-register.component';
import { DetailOffreComponent } from './components/detail-offre/detail-offre.component';

export const routes: Routes = [
  { path: '', component: HomeComponent, title: 'JobConnect' },
  { path: 'offres/:id', component: DetailOffreComponent, title: "Détail de l'offre" },
  { path: 'register-candidat', component: CandidatRegisterComponent, title: 'Inscription - Candidat' },
  { path: '**', redirectTo: '' }
];
