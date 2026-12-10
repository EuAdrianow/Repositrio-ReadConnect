import { normalizarBusca } from '../../utils/interface';
import { Component, inject, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { PermissaoService } from '../../services/permissao';
import { listarRegistros, RegistroApi } from '../../services/registros-api';

@Component({
  selector: 'app-suporte', standalone: true, imports: [FormsModule, DatePipe, RouterLink], templateUrl: './suporte.html', styleUrl: '../registros-compactos.css'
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
  readonly nicknames = signal<Record<number, string>>({});
  readonly pesquisa = signal('');
  readonly filtroTipo = signal('');
  readonly filtroStatus = signal('');
  readonly pagina = signal(0);
  readonly detalhe = signal<string | null>(null);
  readonly tamanhoPagina = 10;
  readonly filtrados = computed(() => {
    const termo = normalizarBusca(this.pesquisa());
    return this.itens().filter(item => {
      const texto = normalizarBusca(`${item.titulo} ${item.id} ${this.nome(item.usuarioId)} @${this.nicknames()[item.usuarioId] ?? ''} ${item.obra?.titulo ?? ''}`);
      return texto.includes(termo) && (!this.filtroTipo() || item.tipo === this.filtroTipo()) &&
        (!this.filtroStatus() || item.status === this.filtroStatus());
    });
  });
  readonly totalPaginas = computed(() => Math.max(1, Math.ceil(this.filtrados().length / this.tamanhoPagina)));
  readonly paginaAtual = computed(() => Math.min(this.pagina(), this.totalPaginas() - 1));
  readonly visiveis = computed(() => this.filtrados().slice(this.paginaAtual() * this.tamanhoPagina, (this.paginaAtual() + 1) * this.tamanhoPagina));

  redefinirPagina(): void {
    this.pagina.set(0);
    this.detalhe.set(null);
    this.aberto = '';
  }

  mudarPagina(delta: number): void {
    this.pagina.set(Math.max(0, Math.min(this.totalPaginas() - 1, this.paginaAtual() + delta)));
    this.detalhe.set(null);
    this.aberto = '';
  }

  alternarDetalhe(id: string): void {
    this.detalhe.set(this.detalhe() === id ? null : id);
    this.aberto = '';
  }

  mudarAba(admin: boolean): void {
    this.admin.set(admin);
    this.pesquisa.set('');
    this.filtroTipo.set('');
    this.filtroStatus.set('');
    this.redefinirPagina();
  }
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
        const u = await this.auth.requisicao<{nome: string; nickname?: string}>('GET', `/comunidade/leitores/${id}`);
        this.nomes.update(n => ({ ...n, [id]: u.nome }));
        this.nicknames.update(n => ({ ...n, [id]: u.nickname ?? '' }));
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
