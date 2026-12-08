import { Component, inject, signal, computed } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth';
import { ChatService } from '../../services/chat';
import { listarApi } from '../../services/api-lista';

interface Aviso { id: string; texto: string; icone: string; data: string; lida: boolean; rota: string | (string | number)[]; }

@Component({ selector: 'app-notificacoes', standalone: true, imports: [DatePipe], templateUrl: './notificacoes.html' })
export class Notificacoes {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly chat = inject(ChatService);
  readonly itens = signal<Aviso[]>([]);
  readonly erro = signal('');
  readonly naoLidas = computed(() => this.itens().filter(n => !n.lida).length);
  constructor() { void this.carregar(); }
  private async carregar(): Promise<void> {
    try { this.itens.set(await listarApi<Aviso>(this.auth, '/comunicacao/notificacoes')); }
    catch (e) { this.erro.set(e instanceof Error ? e.message : 'Falha ao carregar notificações.'); }
  }
  async acao(method: string, path: string): Promise<void> {
    try { await this.auth.requisicao(method, '/comunicacao/notificacoes' + path); await this.carregar(); }
    catch (e) { this.erro.set(e instanceof Error ? e.message : 'Falha na operação.'); }
  }
  marcarTodas(): void { void this.acao('PUT', '/lidas'); }
  excluirTodas(): void { if (confirm('Excluir todas as notificações?')) void this.acao('DELETE', ''); }
  async abrir(n: Aviso): Promise<void> {
    await this.acao('PUT', `/${n.id}/lida`);
    try {
      const rota = typeof n.rota === 'string' ? JSON.parse(n.rota) : n.rota;
      if (Array.isArray(rota) && rota[0] === '/comunicacao') {
        if (n.texto.includes('mensagem')) { if (Number(rota[1]) > 0) this.chat.abrir(Number(rota[1])); else this.chat.aberto.set(true); }
        else await this.router.navigate([n.texto.includes('sugestão') ? '/sugestoes' : '/suporte']);
      } else if (Array.isArray(rota) && typeof rota[0] === 'string' && rota[0].startsWith('/')) await this.router.navigate(rota);
    } catch { return; }
  }
}
