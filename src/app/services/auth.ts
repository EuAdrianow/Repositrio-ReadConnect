
import {
  Injectable,
  inject,
  signal,
  computed
} from '@angular/core';

import {
  DadosLogin,
  DadosCadastro
} from '../models/usuario';

import { UsuarioService } from './usuario';

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private usuarioService = inject(UsuarioService);

  private readonly storageKey =
    'readconnect_sessao';

  private readonly usuarioIdSignal =
    signal<number | null>(
      this.carregarSessao()
    );

  readonly usuario = computed(() => {

    const id = this.usuarioIdSignal();

    return id !== null
      ? this.usuarioService.buscarPorId(id) ?? null
      : null;
  });

  readonly autenticado = computed(() =>
    this.usuario() !== null
  );

  readonly usuarioId = computed(() =>
    this.usuario()?.id ?? null
  );

  readonly tipoUsuario = computed(() =>
    this.usuario()?.tipo ?? null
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

  readonly iniciais = computed(() => {

    const nome = this.usuario()?.nome;

    if (!nome) {
      return '';
    }

    return nome
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(parte => parte.charAt(0))
      .join('')
      .toUpperCase();
  });

  private carregarSessao(): number | null {

    try {

      const sessao = localStorage.getItem(
        this.storageKey
      );

      if (!sessao) {
        return null;
      }

      const id = Number(sessao);

      return Number.isInteger(id) && id > 0
        ? id
        : null;

    } catch {

      return null;
    }
  }

  private salvarSessao(id: number): void {

    localStorage.setItem(
      this.storageKey,
      String(id)
    );

    this.usuarioIdSignal.set(id);
  }

  async login(dados: DadosLogin): Promise<void> {

    const usuario =
      await this.usuarioService.autenticar(
        dados.email,
        dados.senha
      );

    this.salvarSessao(usuario.id);
  }

  async cadastrar(
    dados: DadosCadastro
  ): Promise<void> {

    if (this.autenticado() && !this.isDemo()) {

      throw new Error(
        'Encerre sua sessão antes de criar outra conta.'
      );
    }

    const usuario =
      await this.usuarioService.cadastrar(dados);

    this.salvarSessao(usuario.id);
  }

  logout(): void {

    localStorage.removeItem(this.storageKey);

    this.usuarioIdSignal.set(null);
  }

  obterUsuarioId(): number {

    const id = this.usuarioId();

    if (id === null) {

      throw new Error(
        'Você precisa estar autenticado.'
      );
    }

    return id;
  }
}