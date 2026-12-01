import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export function roleGuard(role: string): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if (!auth.currentToken || !auth.currentUser) {
      return true;
    }

    if (String(auth.currentUser.role).toLowerCase() === role) {
      return true;
    }

    return router.createUrlTree(['/']);
  };
}