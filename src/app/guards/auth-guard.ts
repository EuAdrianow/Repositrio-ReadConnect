import { inject } from '@angular/core';

import {
  CanActivateFn,
  Router
} from '@angular/router';

import { AuthService } from '../services/auth';

export const authGuard: CanActivateFn = () => {

  const authService = inject(AuthService);

  const router = inject(Router);

  if (authService.autenticado()) {

    return true;
  }

  return router.createUrlTree(['/login']);
};

export const guestGuard: CanActivateFn = () => {

  const authService = inject(AuthService);

  const router = inject(Router);

  if (
    !authService.autenticado() ||
    authService.isDemo()
  ) {

    return true;
  }

  return router.createUrlTree(['/']);
};