import { Component, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ReviewCard } from '../../components/review-card/review-card';
import { Analise } from '../../models/analise';
import { listarApi } from '../../services/api-lista';
import { AuthService } from '../../services/auth';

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
  templateUrl: './comunidade.html'
})
export class Comunidade {
  readonly auth = inject(AuthService);
  readonly ocupado = signal(false);
  readonly erro = signal('');
  readonly publicacoes = signal<Analise[]>([]);
  readonly seguindo = signal(false);
  readonly idsSeguidos = signal<number[]>([]);
  readonly feed = computed(() => this.publicacoes().filter(a => !this.seguindo() || this.idsSeguidos().includes(a.usuarioId)));
  async carregarFeed(): Promise<void> {
    try {
      this.publicacoes.set(await listarApi<Analise>(this.auth, '/analises'));
      if (!this.auth.isDemo()) {
        const lista = await listarApi<LeitorIntegrado>(this.auth, `/comunidade/leitores/${this.auth.usuarioId()}/seguindo`);
        this.idsSeguidos.set(lista.map(u => u.id));
      }
    } catch (e) { this.erro.set(e instanceof Error ? e.message : 'Falha ao consultar publicações.'); }
  }
  readonly todosLeitores = signal<LeitorIntegrado[]>([]);
  readonly buscaLocal = signal('');
  readonly leitoresFiltrados = computed(() => this.todosLeitores().filter(u => this.normalizar(`${u.nome} @${u.nickname}`).includes(this.normalizar(this.buscaLocal()))));
  private normalizar(texto: string): string { return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); }

  constructor() {
    void this.carregarLeitores();
    void this.carregarFeed();
  }

  private async carregarLeitores(): Promise<void> {
    this.ocupado.set(true);
    try { this.todosLeitores.set(await listarApi<LeitorIntegrado>(this.auth, '/comunidade/leitores')); }
    catch (e) { this.erro.set(e instanceof Error ? e.message : 'Falha ao consultar leitores.'); }
    finally { this.ocupado.set(false); }
  }
}
