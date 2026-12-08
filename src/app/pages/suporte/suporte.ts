import { Component, inject, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { PermissaoService } from '../../services/permissao';
import { listarRegistros, RegistroApi } from '../../services/registros-api';

@Component({
  selector: 'app-suporte', standalone: true, imports: [FormsModule, DatePipe, RouterLink], templateUrl: './suporte.html'
})
export class Suporte {
  private readonly auth = inject(AuthService);
  readonly permissao = inject(PermissaoService);
  readonly tipos = ['Problema técnico', 'Minha conta', 'Denunciar conteúdo', 'Denunciar usuário', 'Outros'];
  readonly statuses = ['Aberto', 'Em atendimento', 'Resolvido'];
  readonly minhas = signal<RegistroApi[]>([]);
  readonly todas = signal<RegistroApi[]>([]);
  readonly admin = signal(false);
  readonly ocupado = signal(false);
  readonly itens = computed(() => this.admin() && this.auth.isAdmin() ? this.todas() : this.minhas());
  readonly nomes = signal<Record<number, string>>({});
  readonly erro = signal('');
  readonly sucesso = signal('');
  tipo = this.tipos[0];
  titulo = '';
  descricao = '';
  aberto = '';
  resposta = '';
  status = '';

  constructor() {
    if (!this.auth.isDemo()) void this.executar(() => this.carregar());
  }

  nome(id: number): string { return this.nomes()[id] ?? 'Leitor indisponível'; }

  private async carregar(): Promise<void> {
    this.minhas.set(await listarRegistros(this.auth, 'chamados'));
    if (this.auth.isAdmin()) this.todas.set(await listarRegistros(this.auth, 'chamados', true));
    const ids = new Set([...this.minhas(), ...this.todas()].flatMap(r => [r.usuarioId, ...r.respostas.map(v => v.autorId)]));
    await Promise.all([...ids].filter(Boolean).map(async id => {
      try {
        const u = await this.auth.requisicao<{nome: string}>('GET', `/comunidade/leitores/${id}`);
        this.nomes.update(n => ({ ...n, [id]: u.nome }));
      } catch { return; }
    }));
  }

  private async executar(fn: () => Promise<void>, sucesso = ''): Promise<void> {
    if (this.ocupado() || this.auth.isDemo()) return;
    this.ocupado.set(true);
    this.erro.set('');
    this.sucesso.set('');
    try { await fn(); this.sucesso.set(sucesso); }
    catch (e) { this.erro.set(e instanceof Error ? e.message : 'Não foi possível concluir.'); }
    finally { this.ocupado.set(false); }
  }

  enviar(): void {
    if (this.titulo.trim().length < 5 || this.descricao.trim().length < 20) return;
    void this.executar(async () => {
      await this.auth.requisicao('POST', '/comunicacao/chamados', { tipo: this.tipo, titulo: this.titulo.trim(), descricao: this.descricao.trim() });
      this.titulo = this.descricao = '';
      await this.carregar();
    }, 'Registro enviado com sucesso.');
  }

  abrir(id: string, status: string): void { this.aberto = id; this.status = status; this.resposta = ''; }

  atualizar(id: string): void {
    if (!this.auth.isAdmin()) return;
    void this.executar(async () => {
      await this.auth.requisicao('POST', `/comunicacao/chamados/${id}/respostas`, { status: this.status, texto: this.resposta.trim() });
      this.aberto = this.resposta = '';
      await this.carregar();
    }, 'Registro atualizado.');
  }
  responder(id: string): void {
    if (!this.resposta.trim()) return;
    void this.executar(async () => {
      await this.auth.requisicao('POST', `/comunicacao/chamados/${id}/respostas`, { texto: this.resposta.trim() });
      this.aberto = this.resposta = '';
      await this.carregar();
    }, 'Resposta enviada.');
  }
}
