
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

  readonly isLeitor = computed(() =>
    this.tipoUsuario() === 'LEITOR'
  );

  readonly isSuperAdmin = computed(() =>
    this.tipoUsuario() === 'SUPER_ADMIN'
  );

  // Inclui o proprietário em todas as permissões administrativas existentes.
  readonly isAdmin = computed(() =>
    this.tipoUsuario() === 'ADMIN' || this.isSuperAdmin()
  );

  readonly podeLer = computed(() =>
    this.isDemo() ||
    this.isLeitor() ||
    this.isAdmin()
  );

  readonly podeInteragir = computed(() =>
    this.isLeitor() || this.isAdmin()
  );

  readonly podePublicarAnalises =
    this.podeInteragir;

  readonly podeComentar =
    this.podeInteragir;

  readonly podeCurtir =
    this.podeInteragir;

  readonly podeEditarPerfil =
    this.podeInteragir;

  readonly podeEnviarSugestoes =
    this.podeInteragir;

  readonly podeAnexarImagens =
    this.podeInteragir;

  readonly podeGerenciarBiblioteca =
    this.isAdmin;

  readonly podeGerenciarSugestoes =
    this.isAdmin;

  readonly podeGerenciarUsuarios = this.isAdmin;

  readonly podeAlterarPermissoes = this.isSuperAdmin;

  readonly podeModerar =
    this.isAdmin;

  podeExcluirConteudo(usuarioId: number): boolean {

    return this.podeInteragir() && (
      this.isAdmin() ||
      this.authService.usuarioId() === usuarioId
    );
  }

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

    if (this.authService.usuarioId() !== usuarioId) {

      throw new Error(
        'Você não possui permissão para alterar este conteúdo.'
      );
    }
  }

  exigirExclusaoConteudo(usuarioId: number): void {

    if (!this.podeExcluirConteudo(usuarioId)) {

      throw new Error(
        'Você não possui permissão para excluir este conteúdo.'
      );
    }
  }
}