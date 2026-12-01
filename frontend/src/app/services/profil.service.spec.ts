import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { ProfilService } from './profil.service';

describe('ProfilService', () => {
  const api = environment.apiUrl + '/api/candidats/me';
  let http: HttpTestingController;
  let service: ProfilService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { currentToken: 'candidate-token' } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(ProfilService);
  });

  afterEach(() => http.verify());

  it('sends bearer token when fetching candidate profile', () => {
    const profile = {
      _id: '1',
      nom: 'Jérôme',
      prenom: 'Sarah',
      email: 'sarah@test.com',
      telephone: '06 12 34 56 78',
      ville: 'Paris',
      titre: 'Développeuse',
      competences: ['Angular'],
      bio: 'Bio'
    };
    const result = jasmine.createSpy('profile');
    service.getProfil().subscribe(result);

    const req = http.expectOne({ method: 'GET', url: api });
    expect(req.request.headers.get('Authorization')).toBe('Bearer candidate-token');
    req.flush(profile);

    expect(result).toHaveBeenCalledWith(profile);
  });

  it('sends bearer token when updating candidate profile', () => {
    const payload = { nom: 'Jérôme', prenom: 'Sarah', telephone: '06 12 34 56 78' };
    const response = { message: 'Profil mis à jour avec succès', user: { ...payload, email: 'sarah@test.com' } };
    const result = jasmine.createSpy('update');
    service.updateProfil(payload).subscribe(result);

    const req = http.expectOne({ method: 'PUT', url: api });
    expect(req.request.headers.get('Authorization')).toBe('Bearer candidate-token');
    expect(req.request.body).toEqual(payload);
    req.flush(response);

    expect(result).toHaveBeenCalledWith(response);
  });

  it('uploads a CV file with bearer token', () => {
    const file = new File(['%PDF-1.4'], 'cv_sarah.pdf', { type: 'application/pdf' });
    const response = { message: 'CV téléversé avec succès', cv: '/uploads/cv-1.pdf' };
    const result = jasmine.createSpy('upload');
    service.uploadCv(file).subscribe(result);

    const req = http.expectOne({ method: 'POST', url: api + '/cv' });
    expect(req.request.headers.get('Authorization')).toBe('Bearer candidate-token');
    expect(req.request.body instanceof FormData).toBeTrue();
    req.flush(response);

    expect(result).toHaveBeenCalledWith(response);
  });

  it('deletes the candidate CV with bearer token', () => {
    const response = { message: 'CV supprimé avec succès' };
    const result = jasmine.createSpy('delete');
    service.deleteCv().subscribe(result);

    const req = http.expectOne({ method: 'DELETE', url: api + '/cv' });
    expect(req.request.headers.get('Authorization')).toBe('Bearer candidate-token');
    req.flush(response);

    expect(result).toHaveBeenCalledWith(response);
  });
});
