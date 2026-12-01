import { routes } from './app.routes';

describe('app routes', () => {
  function route(path: string) {
    return routes.find((r) => r.path === path)!;
  }

  it('restricts /profil to candidats with roleGuard', () => {
    expect(route('profil').canActivate?.length).toBe(1);
  });

  it('restricts /offres/:id to candidats with roleGuard', () => {
    expect(route('offres/:id').canActivate?.length).toBe(1);
  });

  it('keeps the home and registration routes public', () => {
    expect(route('').canActivate).toBeUndefined();
    expect(route('register-candidat').canActivate).toBeUndefined();
    expect(route('register-entreprise').canActivate).toBeUndefined();
  });
});