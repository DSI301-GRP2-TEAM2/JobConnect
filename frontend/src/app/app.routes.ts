import { Routes } from '@angular/router';
import { HomeComponent } from './components/home/home.component';
import { CandidatRegisterComponent } from './components/candidat-register/candidat-register.component';
import { EntrepriseRegisterComponent } from './components/entreprise-register/entreprise-register.component';
import { DetailOffreComponent } from './components/detail-offre/detail-offre.component';
import { ProfilComponent } from './components/profil/profil.component';
import { roleGuard } from './guards/role.guard';

export const routes: Routes = [
  { path: '', component: HomeComponent, title: 'JobConnect' },
{ path: 'offres/:id', component: DetailOffreComponent, canActivate: [roleGuard('candidat')], title: "Détail de l'offre" },  { path: 'profil', component: ProfilComponent, canActivate: [roleGuard('candidat')], title: 'Mon profil - JobConnect' },
  { path: 'register-candidat', component: CandidatRegisterComponent, title: 'Inscription - Candidat' },
  { path: 'register-entreprise', component: EntrepriseRegisterComponent, title: 'Inscription - Entreprise' },
  { path: '**', redirectTo: '' }
];