import { inject } from '@angular/core';

import {
  CanActivateFn,
  Router
} from '@angular/router';

import {
  PermissaoService
} from '../services/permissao';

export const interacaoGuard: CanActivateFn = () => {

  const permissao = inject(PermissaoService);
  const router = inject(Router);

  if (permissao.podeInteragir()) {

    return true;
  }

  return router.createUrlTree([
    permissao.isDemo() ? '/biblioteca' : '/login'
  ]);
};
