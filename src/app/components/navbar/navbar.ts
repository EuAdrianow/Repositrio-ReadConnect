import { Component, inject, signal, DestroyRef } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth';
import { ChatService } from '../../services/chat';
import { listarApi } from '../../services/api-lista';
import { PermissaoService } from '../../services/permissao';
@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, FormsModule],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css'
})
export class Navbar {
  private readonly chat = inject(ChatService);
  readonly naoLidas = signal(0);
  readonly avisos = signal<{ id: string; texto: string; icone: string; lida: boolean; rota: string | (string | number)[] }[]>([]);
  readonly erroAvisos = signal('');
  async carregarAvisos(): Promise<void> {
    this.erroAvisos.set('');
    try {
      this.avisos.set(await listarApi(this.authService, '/comunicacao/notificacoes'));
      await this.atualizarAvisos();
    } catch (e) { this.erroAvisos.set(e instanceof Error ? e.message : 'Falha ao consultar notificações.'); }
  }
  async acaoAviso(method: string, path: string): Promise<void> {
    try {
      await this.authService.requisicao(method, '/comunicacao/notificacoes' + path);
      await this.carregarAvisos();
    } catch (e) { this.erroAvisos.set(e instanceof Error ? e.message : 'Falha na operação.'); }
  }
  apagarTodas(): void {
    if (confirm('Apagar todas as notificações?')) void this.acaoAviso('DELETE', '');
  }
  async abrirAviso(a: { id: string; texto: string; rota: string | (string | number)[] }): Promise<void> {
    await this.acaoAviso('PUT', `/${a.id}/lida`);
    try {
      const rota = typeof a.rota === 'string' ? JSON.parse(a.rota) : a.rota;
      if (Array.isArray(rota) && typeof rota[0] === 'string' && rota[0].startsWith('/')) {
        this.fecharMenus();
        if (rota[0] === '/comunicacao') {
          if (a.texto.includes('mensagem')) {
            if (Number(rota[1]) > 0) this.chat.abrir(Number(rota[1]));
            else this.chat.aberto.set(true);
          } else {
            await this.router.navigate([a.texto.includes('sugestão') ? '/sugestoes' : '/suporte']);
          }
        } else {
          await this.router.navigate(rota);
        }
      }
    } catch { return; }
  }
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    void this.atualizarAvisos();
    const timer = setInterval(() => void this.atualizarAvisos(), 15000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  private async atualizarAvisos(): Promise<void> {
    if (!this.authService.autenticado() || this.authService.isDemo()) return;
    try {
      const dados = await this.authService.requisicao<{ quantidade: number }>('GET', '/comunicacao/notificacoes/nao-lidas');
      this.naoLidas.set(dados.quantidade);
    } catch {
      return;
    }
  }
  readonly permissao = inject(PermissaoService);
  readonly authService = inject(AuthService);
  private router = inject(Router);
  usuario = this.authService.usuario;
  iniciais = this.authService.iniciais;
  async sair(): Promise<void> {
    try {
      await this.authService.logout();
    } finally {
      await this.router.navigate(['/login']);
    }
  }
  pesquisa = '';
  notificacoesAbertas = false;
  perfilAberto = false;
  pesquisar(): void {
    const termo = this.pesquisa.trim();
    if (!termo) {
      return;
    }
    this.router.navigate(['/biblioteca'], {
      queryParams: { pesquisa: termo }
    });
    this.pesquisa = '';
    this.perfilAberto = false;
    this.notificacoesAbertas = false;
  }
  alternarNotificacoes(): void {
    this.notificacoesAbertas = !this.notificacoesAbertas;
    if (this.notificacoesAbertas) void this.carregarAvisos();
    this.perfilAberto = false;
  }
  alternarPerfil(): void {
    this.perfilAberto = !this.perfilAberto;
    this.notificacoesAbertas = false;
  }
  fecharMenus(): void {
    this.perfilAberto = false;
    this.notificacoesAbertas = false;
  }
}
