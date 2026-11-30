import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../services/auth.service';
import { ProfilComponent } from './profil.component';

describe('ProfilComponent', () => {
  const api = environment.apiUrl + '/api/candidats/me';
  let fixture: ComponentFixture<ProfilComponent>;
  let auth: AuthService;
  let http: HttpTestingController;
  let page: HTMLElement;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ProfilComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(ProfilComponent);
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    page = fixture.nativeElement;
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('hides the profile form and prompts login when unauthenticated', () => {
    fixture.detectChanges();

    expect(page.querySelector('.auth-warning')).not.toBeNull();
    expect(page.querySelector('.card-profil')).toBeNull();
    http.expectNone(api);
  });

  it('loads profile only once when already authenticated on init', () => {
    auth.currentToken = 'candidate-token';
    auth.currentUser = { _id: '1', nom: 'Jérôme', prenom: 'Sarah', email: 'sarah@test.com', role: 'candidat' };
    auth.authState$.next(auth.currentUser);

    fixture.detectChanges();

    const requests = http.match({ method: 'GET', url: api });
    expect(requests.length).toBe(1);
    requests[0].flush({
      nom: 'Jérôme',
      prenom: 'Sarah',
      email: 'sarah@test.com',
      telephone: '06 12 34 56 78',
      ville: 'Paris',
      titre: 'Développeuse',
      competences: ['Angular'],
      bio: 'Bio'
    });
    fixture.detectChanges();

    expect(page.querySelector('.card-profil')).not.toBeNull();
    expect(page.querySelector('.auth-warning')).toBeNull();
  });

  it('automatically loads profile when candidate connects after opening Mon profil', () => {
    fixture.detectChanges();
    expect(page.querySelector('.card-profil')).toBeNull();
    http.expectNone(api);

    auth.currentToken = 'candidate-token';
    auth.currentUser = { _id: '1', nom: 'Jérôme', prenom: 'Sarah', email: 'sarah@test.com', role: 'candidat' };
    auth.authState$.next(auth.currentUser);
    fixture.detectChanges();

    const req = http.expectOne({ method: 'GET', url: api });
    req.flush({
      nom: 'Jérôme',
      prenom: 'Sarah',
      email: 'sarah@test.com',
      competences: ['TypeScript']
    });
    fixture.detectChanges();

    expect(page.querySelector('.card-profil')).not.toBeNull();
    expect(fixture.componentInstance.profil.nom).toBe('Jérôme');
    expect(fixture.componentInstance.profil.prenom).toBe('Sarah');
  });

  it('requires prenom and updates profile with tags when valid', () => {
    auth.currentToken = 'candidate-token';
    auth.currentUser = { _id: '1', nom: 'Jérôme', prenom: 'Sarah', email: 'sarah@test.com', role: 'candidat' };
    auth.authState$.next(auth.currentUser);
    fixture.detectChanges();

    http.expectOne({ method: 'GET', url: api }).flush({
      nom: 'Jérôme',
      prenom: 'Sarah',
      email: 'sarah@test.com',
      competences: []
    });
    fixture.detectChanges();

    const comp = fixture.componentInstance;
    comp.profil.prenom = '   ';
    comp.onSubmit();
    fixture.detectChanges();
    expect(page.querySelector('.alert-danger')?.textContent).toContain('Le prénom est obligatoire');

    comp.profil.prenom = 'Sarah';
    comp.newTag = 'Node.js';
    comp.addTag();
    comp.onSubmit();

    const putReq = http.expectOne({ method: 'PUT', url: api });
    expect(putReq.request.body.competences).toEqual(['Node.js']);
    putReq.flush({
      message: 'Profil mis à jour avec succès',
      user: { nom: 'Jérôme', prenom: 'Sarah', email: 'sarah@test.com', competences: ['Node.js'] }
    });
    fixture.detectChanges();

    expect(page.querySelector('.alert-success')?.textContent).toContain('Profil mis à jour avec succès');
  });
});
