import { Injectable, inject, signal, computed } from '@angular/core';
import { AuthService } from './auth';
import { PermissaoService } from './permissao';
export type PermissaoMensagens = 'TODOS' | 'SEGUIDOS' | 'NINGUEM';
@Injectable({ providedIn: 'root' })
export class PrivacidadeService {
  private auth = inject(AuthService);
  private permissao = inject(PermissaoService);
  private chave = 'readconnect_privacidade_v1';
  private dados = signal<Record<number, PermissaoMensagens>>(this.carregar());
  private carregar(): Record<number, PermissaoMensagens> { try {
    return JSON.parse(localStorage.getItem(this.chave) || '{}') ?? {};
  }
  catch {
    return {};
  } }
  excluirDoProprietario(id: number): void { this.permissao.exigirProprietario(id); const d = this.carregar(); delete d[id]; localStorage.setItem(this.chave, JSON.stringify(d)); this.dados.set(d); }
  obter(id: number): PermissaoMensagens { const v = this.dados()[id]; return v === 'SEGUIDOS' || v === 'NINGUEM' ? v : 'TODOS'; }
  readonly atual = computed(() => this.obter(this.auth.usuarioId() ?? 0));
  salvar(valor: PermissaoMensagens): void { this.permissao.exigirInteracao(); if (!['TODOS', 'SEGUIDOS', 'NINGUEM'].includes(valor))
    throw new Error('Opção inválida.'); const dados = { ...this.dados(), [this.auth.obterUsuarioId()]: valor }; localStorage.setItem(this.chave, JSON.stringify(dados)); this.dados.set(dados); }
}
