import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../services/auth.service';
import { DetailOffreComponent } from './detail-offre.component';

describe('DetailOffreComponent', () => {
  const api = environment.apiUrl + '/api/offres/offre-1';
  let fixture: ComponentFixture<DetailOffreComponent>;
  let http: HttpTestingController;
  let routerSpy: jasmine.SpyObj<Router>;
  let page: HTMLElement;

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    await TestBed.configureTestingModule({
      imports: [DetailOffreComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { currentToken: 'candidate-token' } },
        { provide: Router, useValue: routerSpy },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: 'offre-1' }) } }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DetailOffreComponent);
    http = TestBed.inject(HttpTestingController);
    page = fixture.nativeElement;
  });

  afterEach(() => http.verify());

  it('displays US-08 missionsPrincipales, profilRecherche and real company information', () => {
    fixture.detectChanges();
    http.expectOne({ method: 'GET', url: api }).flush({
      _id: 'offre-1',
      titre: 'Développeur Fullstack',
      description: 'Description générale du poste',
      missionsPrincipales: 'Concevoir les APIs\nDévelopper le frontend',
      profilRecherche: '2 ans d expérience en Angular et Node.js',
      localisation: 'Paris (75008)',
      typeContrat: 'CDI',
      salaire: 48000,
      dateCreation: '2026-01-15',
      statut: 'publiee',
      categorie: { _id: 'cat-1', libelle: 'Informatique' },
      entreprise: {
        id: {
          _id: 'ent-1',
          nomEntreprise: 'TechCorp',
          secteur: 'Logiciels',
          siteWeb: 'https://techcorp.test',
          email: 'recrutement@techcorp.test'
        },
        nomEntreprise: 'TechCorp'
      }
    });
    fixture.detectChanges();

    expect(page.querySelector('.detail-title')?.textContent).toContain('Développeur Fullstack');
    expect(page.textContent).toContain('Concevoir les APIs');
    expect(page.textContent).toContain('Développer le frontend');
    expect(page.textContent).toContain('2 ans d expérience en Angular et Node.js');
    expect(page.textContent).toContain('TechCorp');
    expect(page.textContent).toContain('Logiciels');
    expect(page.textContent).toContain('https://techcorp.test');
    expect(page.textContent).toContain('recrutement@techcorp.test');
    expect(page.querySelector<HTMLButtonElement>('.btn-postuler')?.disabled).toBeTrue();
  });

  it('shows not found error when offer is missing or unpublished', () => {
    fixture.detectChanges();
    http.expectOne({ method: 'GET', url: api }).flush({ error: 'Offre introuvable' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    expect(page.querySelector('.error-box')?.textContent).toContain('Offre introuvable ou non publiée');
  });

  it('emits retour and navigates home when back button is clicked', () => {
    const retourSpy = spyOn(fixture.componentInstance.retour, 'emit');
    fixture.detectChanges();
    http.expectOne({ method: 'GET', url: api }).flush({
      _id: 'offre-1',
      titre: 'Test',
      description: 'Desc',
      dateCreation: '2026-01-15',
      statut: 'publiee'
    });
    fixture.detectChanges();

    page.querySelector<HTMLButtonElement>('.back-link')!.click();
    expect(retourSpy).toHaveBeenCalled();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/']);
  });
});
