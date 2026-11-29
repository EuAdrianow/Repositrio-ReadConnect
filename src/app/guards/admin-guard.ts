import { inject } from '@angular/core';

import {
  CanActivateFn,
  Router
} from '@angular/router';

import {
  PermissaoService
} from '../services/permissao';

export const adminGuard: CanActivateFn = () => {

  const permissao = inject(PermissaoService);
  const router = inject(Router);

  if (permissao.isAdmin()) {

    return true;
  }

  return router.createUrlTree([
    permissao.podeLer() ? '/biblioteca' : '/login'
  ]);
};
