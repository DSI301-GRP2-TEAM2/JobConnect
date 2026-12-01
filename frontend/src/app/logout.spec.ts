import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AppComponent } from './app.component';
import { routes } from './app.routes';
import { AuthService } from './services/auth.service';

const user = { _id: '1', nom: 'Dupont', prenom: 'Jean', email: 'jean@example.com', role: 'candidat' };

function clearSession(): void {
  localStorage.removeItem('jobconnect_token');
  localStorage.removeItem('jobconnect_user');
}

function signIn(auth: AuthService): void {
  auth.currentToken = 'candidate-token';
  auth.currentUser = user;
  localStorage.setItem('jobconnect_token', 'candidate-token');
  localStorage.setItem('jobconnect_user', JSON.stringify(user));
}

describe('US-04 AuthService logout', () => {
  let auth: AuthService;

  beforeEach(() => {
    clearSession();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(AuthService);
  });

  afterEach(clearSession);

  it('opens and closes the logout confirmation modal', () => {
    expect(auth.showLogoutModal).toBeFalse();
    auth.openLogoutModal();
    expect(auth.showLogoutModal).toBeTrue();
    auth.closeLogoutModal();
    expect(auth.showLogoutModal).toBeFalse();
  });

  it('removes the token and user from memory and localStorage', () => {
    signIn(auth);
    auth.logout();

    expect(auth.currentToken).toBeNull();
    expect(auth.currentUser).toBeNull();
    expect(auth.isAuthenticated()).toBeFalse();
    expect(localStorage.getItem('jobconnect_token')).toBeNull();
    expect(localStorage.getItem('jobconnect_user')).toBeNull();
  });

  it('emits a signed-out state to subscribers', () => {
    signIn(auth);
    const states: unknown[] = [];
    auth.authState$.subscribe((s) => states.push(s));
    auth.logout();
    expect(states[states.length - 1]).toBeNull();
  });
});

describe('US-04 logout flow in the header', () => {
  let fixture: ComponentFixture<AppComponent>;
  let auth: AuthService;
  let page: HTMLElement;

  beforeEach(async () => {
    clearSession();
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();
    auth = TestBed.inject(AuthService);
    signIn(auth);
    fixture = TestBed.createComponent(AppComponent);
    page = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(clearSession);

  function logoutModal(): HTMLElement {
    return page.querySelectorAll<HTMLElement>('.modal-overlay')[1];
  }

  function openModal(): void {
    page.querySelector<HTMLButtonElement>('.user-badge button')!.click();
    fixture.detectChanges();
  }

  it('shows the logout button only when signed in', () => {
    expect(page.querySelector('.user-badge button')?.textContent).toContain('Déconnexion');
    expect(logoutModal().classList.contains('active')).toBeFalse();
  });

  it('opens the confirmation modal with the expected message', () => {
    openModal();

    expect(logoutModal().classList.contains('active')).toBeTrue();
    expect(logoutModal().textContent).toContain('Confirmation de déconnexion');
    expect(logoutModal().textContent).toContain('Voulez-vous vraiment vous déconnecter de JobConnect ?');
  });

  it('keeps the session when the user cancels', () => {
    openModal();
    const cancel = Array.from(logoutModal().querySelectorAll<HTMLButtonElement>('button'))
      .find((b) => b.textContent?.includes('Annuler'))!;
    cancel.click();
    fixture.detectChanges();

    expect(logoutModal().classList.contains('active')).toBeFalse();
    expect(auth.currentToken).toBe('candidate-token');
    expect(localStorage.getItem('jobconnect_token')).toBe('candidate-token');
    expect(page.querySelector('.user-badge')).not.toBeNull();
  });

  it('keeps the session when the modal is closed with the cross', () => {
    openModal();
    logoutModal().querySelector<HTMLButtonElement>('.modal-close')!.click();
    fixture.detectChanges();

    expect(logoutModal().classList.contains('active')).toBeFalse();
    expect(auth.currentToken).toBe('candidate-token');
  });

  it('removes the session and redirects to the home page on confirmation', async () => {
    openModal();
    const confirm = Array.from(logoutModal().querySelectorAll<HTMLButtonElement>('button'))
      .find((b) => b.textContent?.includes('Se déconnecter'))!;

    await fixture.ngZone!.run(async () => {
      confirm.click();
      await fixture.whenStable();
    });
    fixture.detectChanges();

    expect(auth.currentToken).toBeNull();
    expect(auth.currentUser).toBeNull();
    expect(localStorage.getItem('jobconnect_token')).toBeNull();
    expect(localStorage.getItem('jobconnect_user')).toBeNull();
    expect(logoutModal().classList.contains('active')).toBeFalse();
    expect(TestBed.inject(Router).url).toBe('/');
    expect(page.querySelector('.user-badge')).toBeNull();
    expect(page.querySelector('.auth-buttons')).not.toBeNull();
  });

  it('still shows the login prompt on /profil after logout (US-16 unchanged)', async () => {
    await fixture.ngZone!.run(async () => {
      await TestBed.inject(Router).navigateByUrl('/profil');
      await fixture.whenStable();
    });
    auth.logout();
    fixture.detectChanges();

    expect(TestBed.inject(Router).url).toBe('/profil');
    expect(page.querySelector('app-profil .auth-warning')).not.toBeNull();
  });
});