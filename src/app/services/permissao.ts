import {
  Injectable,
  inject,
  computed
} from '@angular/core';

import { AuthService } from './auth';

@Injectable({
  providedIn: 'root'
})
export class PermissaoService {

  private authService = inject(AuthService);

  readonly tipoUsuario = computed(() =>
    this.authService.usuario()?.tipo ?? null
  );

  readonly isDemo = computed(() =>
    this.tipoUsuario() === 'DEMO'
  );

  readonly isAluno = computed(() =>
    this.tipoUsuario() === 'ALUNO'
  );

  readonly isAdmin = computed(() =>
    this.tipoUsuario() === 'ADMIN'
  );

  readonly podeLer = computed(() =>
    this.isDemo() ||
    this.isAluno() ||
    this.isAdmin()
  );

  readonly podeInteragir = computed(() =>
    this.isAluno() || this.isAdmin()
  );

  readonly podePublicarAnalises =
    this.podeInteragir;

  readonly podeComentar =
    this.podeInteragir;

  readonly podeCurtir =
    this.podeInteragir;

  readonly podeEditarPerfil =
    this.podeInteragir;

  readonly podeGerenciarBiblioteca =
    this.isAdmin;

  readonly podeModerar =
    this.isAdmin;

  exigirInteracao(): void {

    if (!this.podeInteragir()) {

      throw new Error(
        'Crie uma conta para participar da comunidade.'
      );
    }
  }

  exigirAdministrador(): void {

    if (!this.isAdmin()) {

      throw new Error(
        'Esta operação é exclusiva de administradores.'
      );
    }
  }

  exigirProprietario(usuarioId: number): void {

    this.exigirInteracao();

    const usuario = this.authService.usuario();

    if (!usuario || usuario.id !== usuarioId) {

      throw new Error(
        'Você não possui permissão para alterar este conteúdo.'
      );
    }
  }
}
