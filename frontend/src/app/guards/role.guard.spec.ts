import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { roleGuard } from './role.guard';

describe('roleGuard', () => {
  let auth: AuthService;

  function clearSession(): void {
    localStorage.removeItem('jobconnect_token');
    localStorage.removeItem('jobconnect_user');
  }

  function signIn(role: string): void {
    auth.currentToken = 'token';
    auth.currentUser = { _id: '1', nom: 'Dupont', email: 'user@example.com', role };
  }

  function run(role: string): boolean | UrlTree {
    return TestBed.runInInjectionContext(() => roleGuard(role)({} as never, {} as never)) as boolean | UrlTree;
  }

  beforeEach(() => {
    clearSession();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    auth = TestBed.inject(AuthService);
  });

  afterEach(clearSession);

  it('lets a visitor through so the page can show its own login prompt', () => {
    expect(run('candidat')).toBeTrue();
  });

  it('lets a user with the required role through', () => {
    signIn('candidat');
    expect(run('candidat')).toBeTrue();
  });

  it('redirects a user with another role to the home page', () => {
    signIn('entreprise');
    const result = run('candidat');
    expect(result instanceof UrlTree).toBeTrue();
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/');
  });

  it('is case insensitive on the stored role', () => {
    signIn('Candidat');
    expect(run('candidat')).toBeTrue();
  });
});