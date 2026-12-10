import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { DadosLogin, DadosCadastro, Usuario } from '../models/usuario';
import { normalizarDatasApi } from '../utils/interface';
import { environment } from '../../environments/environment';

interface Sessao {
  token: string;
  expiraEm: string;
  usuario: Usuario;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;
  private readonly perfil = signal<Usuario | null>(null);
  readonly usuario = this.perfil.asReadonly();
  readonly autenticado = computed(() => this.usuario() !== null);
  readonly usuarioId = computed(() => this.usuario()?.id ?? null);
  readonly tipoUsuario = computed(() => this.usuario()?.tipo ?? null);
  readonly isDemo = computed(() => this.tipoUsuario() === 'DEMO');
  readonly isLeitor = computed(() => this.tipoUsuario() === 'LEITOR');
  readonly isSuperAdmin = computed(() => this.tipoUsuario() === 'SUPER_ADMIN');
  readonly isAdmin = computed(() => this.tipoUsuario() === 'ADMIN' || this.isSuperAdmin());
  readonly iniciais = computed(() => (this.usuario()?.nome ?? '').trim().split(/\s+/).slice(0, 2).map(p => p.charAt(0)).join('').toUpperCase());

  async requisicao<T>(method: string, path: string, body?: unknown): Promise<T> {
    try {
      return normalizarDatasApi(await firstValueFrom(this.http.request<T>(method, this.api + path, { body })));
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        throw new Error(error.error?.erro || (error.status === 0 ? 'Backend indisponível.' : `Falha HTTP ${error.status}`));
      }
      throw error;
    }
  }

  async restaurar(): Promise<void> {
    if (!sessionStorage.getItem('readconnect_token')) return;
    try {
      this.perfil.set(await this.requisicao<Usuario>('GET', '/auth/me'));
    } catch {
      this.limpar();
    }
  }

  private async iniciar(path: string, body?: unknown): Promise<void> {
    const sessao = await this.requisicao<Sessao>('POST', path, body);
    sessionStorage.setItem('readconnect_token', sessao.token);
    this.perfil.set(sessao.usuario);
  }

  login(dados: DadosLogin): Promise<void> {
    return this.iniciar('/auth/login', dados);
  }

  cadastrar(dados: DadosCadastro): Promise<void> {
    return this.iniciar('/auth/cadastro', dados);
  }

  demo(): Promise<void> {
    return this.iniciar('/auth/demo');
  }

  async atualizarSessao(): Promise<void> {
    this.perfil.set(await this.requisicao<Usuario>('GET', '/auth/me'));
  }

  async editar(dados: { nome: string; nickname: string; biografia: string }): Promise<void> {
    this.perfil.set(await this.requisicao<Usuario>('PUT', '/usuarios/me', dados));
  }

  limpar(): void {
    sessionStorage.removeItem('readconnect_token');
    this.perfil.set(null);
  }

  async logout(): Promise<void> {
    try {
      await this.requisicao<void>('POST', '/auth/logout');
    } finally {
      this.limpar();
    }
  }

  obterUsuarioId(): number {
    const id = this.usuarioId();
    if (id === null) throw new Error('Você precisa estar autenticado.');
    return id;
  }
}
