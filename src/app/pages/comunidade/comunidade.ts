import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ReviewCard } from '../../components/review-card/review-card';
import { Analise } from '../../models/analise';
import { listarApi } from '../../services/api-lista';
import { AuthService } from '../../services/auth';
import { PermissaoService } from '../../services/permissao';

export interface LeitorIntegrado {
  id: number;
  nome: string;
  nickname: string;
  fotoUrl: string;
  biografia: string;
  dataCadastro: string;
  tipo: string;
  seguidores: number;
  seguindo: number;
  segue: boolean;
  seguidoPor: boolean;
}

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink, ReviewCard],
  templateUrl: './comunidade.html',
  styleUrl: './comunidade.css'
})
export class Comunidade {
  readonly auth = inject(AuthService);
  readonly permissao = inject(PermissaoService);
  readonly carregandoLeitores = signal(true);
  readonly carregandoFeed = signal(true);
  readonly erroLeitores = signal('');
  readonly erroFeed = signal('');
  readonly erroSeguindo = signal('');
  readonly todosLeitores = signal<LeitorIntegrado[]>([]);
  readonly publicacoes = signal<Analise[]>([]);
  readonly idsSeguidos = signal<number[]>([]);
  readonly seguindo = signal(false);
  readonly buscaLocal = signal('');
  readonly buscaPublicacoes = signal('');
  readonly paginaLeitores = signal(1);
  readonly limiteFeed = signal(8);
  readonly tamanhoPagina = 6;

  readonly leitoresFiltrados = computed(() => {
    const busca = this.normalizar(this.buscaLocal()).replace(/^@/, '');
    return this.todosLeitores().filter(u =>
      u.id !== this.auth.usuarioId() && u.tipo !== 'DEMO' &&
      this.normalizar(u.nickname).includes(busca)
    );
  });
  readonly totalPaginas = computed(() => Math.max(1, Math.ceil(this.leitoresFiltrados().length / this.tamanhoPagina)));
  readonly paginaAtual = computed(() => Math.min(this.paginaLeitores(), this.totalPaginas()));
  readonly leitoresVisiveis = computed(() => {
    const inicio = (this.paginaAtual() - 1) * this.tamanhoPagina;
    return this.leitoresFiltrados().slice(inicio, inicio + this.tamanhoPagina);
  });
  readonly totalLeitores = computed(() => this.todosLeitores().filter(u => u.tipo !== 'DEMO' && u.id !== this.auth.usuarioId()).length);
  readonly feed = computed(() => {
    const busca = this.normalizar(this.buscaPublicacoes());
    const seguidos = new Set(this.idsSeguidos());
    const nicknames = new Map(this.todosLeitores().map(u => [u.id, u.nickname]));
    const eu = this.auth.usuario();
    if (eu && !this.auth.isDemo()) nicknames.set(eu.id, eu.nickname);
    return this.publicacoes()
      .filter(a => !this.seguindo() || seguidos.has(a.usuarioId))
      .filter(a => {
        const nickname = nicknames.get(a.usuarioId) ?? '';
        return this.normalizar(`${a.titulo} ${a.conteudo} ${nickname} @${nickname}`).includes(busca);
      })
      .sort((a, b) => Date.parse(b.dataPublicacao) - Date.parse(a.dataPublicacao) || b.id - a.id);
  });
  readonly feedVisivel = computed(() => this.feed().slice(0, this.limiteFeed()));

  constructor() {
    void this.carregarLeitores();
    void this.carregarFeed();
  }

  private normalizar(texto: string): string {
    return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  pesquisarLeitores(busca: string): void {
    this.buscaLocal.set(busca);
    this.paginaLeitores.set(1);
  }

  mudarPagina(delta: number): void {
    this.paginaLeitores.set(Math.min(this.totalPaginas(), Math.max(1, this.paginaAtual() + delta)));
  }

  pesquisarPublicacoes(busca: string): void {
    this.buscaPublicacoes.set(busca);
    this.limiteFeed.set(8);
  }

  selecionarFeed(seguindo: boolean): void {
    if (seguindo && this.auth.isDemo()) return;
    this.seguindo.set(seguindo);
    this.limiteFeed.set(8);
  }

  mostrarMais(): void {
    this.limiteFeed.update(n => n + 8);
  }

  async carregarLeitores(): Promise<void> {
    this.carregandoLeitores.set(true);
    this.erroLeitores.set('');
    try {
      this.todosLeitores.set(await listarApi<LeitorIntegrado>(this.auth, '/comunidade/leitores'));
    } catch (e) {
      this.erroLeitores.set(e instanceof Error ? e.message : 'Falha ao consultar leitores.');
    } finally {
      this.carregandoLeitores.set(false);
    }
  }

  async carregarFeed(): Promise<void> {
    this.carregandoFeed.set(true);
    this.erroFeed.set('');
    this.erroSeguindo.set('');
    try {
      this.publicacoes.set(await listarApi<Analise>(this.auth, '/analises'));
    } catch (e) {
      this.erroFeed.set(e instanceof Error ? e.message : 'Falha ao consultar publicações.');
    }
    try {
      if (!this.auth.isDemo() && this.auth.usuarioId() !== null) {
        const lista = await listarApi<LeitorIntegrado>(this.auth, `/comunidade/leitores/${this.auth.usuarioId()}/seguindo`);
        this.idsSeguidos.set(lista.map(u => u.id));
      }
    } catch (e) {
      this.erroSeguindo.set(e instanceof Error ? e.message : 'Falha ao consultar leitores seguidos.');
    } finally {
      this.carregandoFeed.set(false);
    }
  }
}
