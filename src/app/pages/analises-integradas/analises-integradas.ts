import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { listarApi } from '../../services/api-lista';
import { Obra } from '../../models/obra';
import { Analise } from '../../models/analise';
import { ReviewCard } from '../../components/review-card/review-card';

export type AnaliseIntegrada = Analise & { curtidaPorMim: boolean };

@Component({ standalone: true, imports: [FormsModule, RouterLink, ReviewCard], templateUrl: './analises-integradas.html' })
export class AnalisesIntegradas {
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  readonly obras = signal<Obra[]>([]);
  readonly analises = signal<Analise[]>([]);
  readonly erro = signal('');
  readonly ocupado = signal(false);
  filtro = Number(this.route.snapshot.queryParamMap.get('obraId')) || 0;
  constructor() {
    void this.executar(async () => {
      this.obras.set(await listarApi<Obra>(this.auth, '/biblioteca/obras'));
      await this.carregar();
    });
  }
  async executar(acao: () => Promise<void>): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.erro.set('');
    try { await acao(); }
    catch (e) { this.erro.set(e instanceof Error ? e.message : 'Falha ao consultar análises.'); }
    finally { this.ocupado.set(false); }
  }
  async carregar(): Promise<void> {
    this.analises.set(await listarApi<Analise>(this.auth, '/analises' + (this.filtro ? `?obraId=${this.filtro}` : '')));
  }
  filtrar(id: number): void {
    this.filtro = id;
    void this.executar(() => this.carregar());
  }
}
