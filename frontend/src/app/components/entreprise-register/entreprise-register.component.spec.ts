import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../services/auth.service';
import { EntrepriseRegisterComponent } from './entreprise-register.component';

describe('EntrepriseRegisterComponent', () => {
  const url = environment.apiUrl + '/api/auth/register/entreprise';
  const payload = {
    nomEntreprise: 'TechCorp Solutions',
    secteur: "Technologies de l'Information (IT)",
    email: 'rh@techcorp.fr',
    mdp: 'securepass2023'
  };
  let fixture: ComponentFixture<EntrepriseRegisterComponent>;
  let component: EntrepriseRegisterComponent;
  let http: HttpTestingController;
  let page: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EntrepriseRegisterComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EntrepriseRegisterComponent);
    component = fixture.componentInstance;
    page = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('shows required-field errors and sends no request for an empty form', () => {
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(component.form.invalid).toBeTrue();
    expect(page.textContent).toContain("Le nom de l'entreprise est obligatoire.");
    expect(page.textContent).toContain("Le secteur d'activité est obligatoire.");
    expect(page.textContent).toContain("L'e-mail est obligatoire.");
    expect(page.textContent).toContain('La confirmation est obligatoire.');
    http.expectNone(url);
  });

  it('requires a business sector before sending the form', () => {
    component.form.setValue({ ...payload, secteur: '', mdpConfirmation: payload.mdp });
    component.submit();
    fixture.detectChanges();

    expect(component.form.get('secteur')?.hasError('required')).toBeTrue();
    expect(page.textContent).toContain("Le secteur d'activité est obligatoire.");
    http.expectNone(url);
  });

  it('rejects a whitespace-only company name, malformed email and out-of-range passwords', () => {
    component.form.setValue({
      nomEntreprise: '  ',
      secteur: payload.secteur,
      email: 'invalid',
      mdp: 'short',
      mdpConfirmation: 'short'
    });
    component.submit();

    expect(component.form.get('nomEntreprise')?.hasError('pattern')).toBeTrue();
    expect(component.form.get('email')?.hasError('email')).toBeTrue();
    expect(component.form.get('mdp')?.hasError('minlength')).toBeTrue();

    component.form.get('mdp')?.setValue('a'.repeat(73));
    expect(component.form.get('mdp')?.hasError('maxlength')).toBeTrue();
    http.expectNone(url);
  });

  it('rejects a password confirmation that does not match', () => {
    component.form.setValue({ ...payload, mdpConfirmation: 'different123' });
    component.submit();

    expect(component.errorMsg()).toBe('Les deux mots de passe ne correspondent pas.');
    http.expectNone(url);
  });

  it('registers the company, shows the success message and offers a Se connecter button', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    component.form.setValue({ ...payload, mdpConfirmation: payload.mdp });
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const request = http.expectOne({ method: 'POST', url });
    expect(request.request.body).toEqual({ ...payload, nom: payload.nomEntreprise });
    expect(page.querySelector<HTMLButtonElement>('button[type=submit]')?.disabled).toBeTrue();
    request.flush({
      message: 'Compte entreprise créé avec succès',
      user: {
        id: '1',
        nom: payload.nomEntreprise,
        nomEntreprise: payload.nomEntreprise,
        email: payload.email,
        role: 'entreprise'
      }
    });
    fixture.detectChanges();

    expect(component.submitting()).toBeFalse();
    expect(component.form.pristine).toBeTrue();
    expect(page.querySelector('.form-success')?.textContent).toContain('Compte entreprise créé avec succès');
    expect(TestBed.inject(AuthService).showModal).toBeFalse();

    page.querySelector<HTMLButtonElement>('.success-block button')!.click();
    expect(TestBed.inject(AuthService).showModal).toBeTrue();
    expect(navigate).toHaveBeenCalledWith(['/']);
  });

  it('opens the login modal from the "Déjà inscrit ?" link', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);

    page.querySelector<HTMLButtonElement>('.auth-foot button')!.click();

    expect(TestBed.inject(AuthService).showModal).toBeTrue();
    expect(navigate).toHaveBeenCalledWith(['/']);
  });

  it('shows the API error and keeps the form available after a duplicate email', () => {
    component.form.setValue({ ...payload, mdpConfirmation: payload.mdp });
    component.submit();
    http.expectOne(url).flush(
      { error: 'Un compte avec cet email existe déjà' },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();

    expect(page.textContent).toContain('Un compte avec cet email existe déjà');
    expect(component.form.get('email')?.value).toBe(payload.email);
    expect(page.querySelector<HTMLButtonElement>('button[type=submit]')?.disabled).toBeFalse();
  });

  it('joins the validation errors returned by the API', () => {
    component.form.setValue({ ...payload, mdpConfirmation: payload.mdp });
    component.submit();
    http.expectOne(url).flush(
      { errors: ['secteur est obligatoire pour le rôle entreprise', 'siteWeb doit être une URL valide (http ou https)'] },
      { status: 400, statusText: 'Bad Request' }
    );

    expect(component.errorMsg()).toBe(
      'secteur est obligatoire pour le rôle entreprise, siteWeb doit être une URL valide (http ou https)'
    );
    expect(component.submitting()).toBeFalse();
  });

  it('shows a connection error when the registration API is unreachable', () => {
    component.form.setValue({ ...payload, mdpConfirmation: payload.mdp });
    component.submit();
    http.expectOne(url).error(new ProgressEvent('error'));

    expect(component.errorMsg()).toBe('Service indisponible. Vérifiez votre connexion.');
    expect(component.submitting()).toBeFalse();
  });
});