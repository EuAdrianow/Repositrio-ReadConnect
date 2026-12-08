import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { PermissaoService } from '../../services/permissao';
import { Obra, nomeTipoObra, iconeTipoObra } from '../../models/obra';
import { Analise } from '../../models/analise';
import { ReviewCard } from '../../components/review-card/review-card';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, ReviewCard],
  templateUrl: './home.html',
  styleUrl: './home.css'
})
export class Home {
  private readonly auth = inject(AuthService);
  readonly permissao = inject(PermissaoService);
  readonly nomeTipoObra = nomeTipoObra;
  readonly iconeTipoObra = iconeTipoObra;
  readonly obras = signal<Obra[]>([]);
  readonly analises = signal<Analise[]>([]);
  readonly totalLeitores = signal(0);
  readonly erro = signal('');
  readonly ocupado = signal(false);
  readonly primeiroNome = computed(() => this.auth.usuario()?.nome.trim().split(/\s+/)[0] ?? 'Leitor');
  readonly totalObras = computed(() => this.obras().length);
  readonly totalTipos = computed(() => new Set(this.obras().map(obra => obra.tipo)).size);
  readonly totalAnalises = computed(() => this.analises().length);
  readonly analisesRecentes = computed(() => this.analises().slice(0, 3));
  readonly obrasDestaque = computed(() => [...this.obras()].sort((a, b) => b.quantidadeAnalises - a.quantidadeAnalises).slice(0, 3));
  readonly obrasRecentes = computed(() => [...this.obras()].sort((a, b) => b.dataCadastro.localeCompare(a.dataCadastro)).slice(0, 3));

  constructor() {
    void this.carregar();
  }

  private async listar<T>(rota: string): Promise<T[]> {
    const itens: T[] = [];
    for (let pagina = 0; ; pagina++) {
      const lote = await this.auth.requisicao<T[]>('GET', `${rota}?pagina=${pagina}&tamanho=100`);
      itens.push(...lote);
      if (lote.length < 100) return itens;
    }
  }

  async carregar(): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.erro.set('');
    try {
      const [obras, analises, leitores] = await Promise.all([
        this.listar<Obra>('/biblioteca/obras'),
        this.listar<Analise>('/analises'),
        this.listar<{ id: number }>('/comunidade/leitores')
      ]);
      this.obras.set(obras);
      this.analises.set(analises);
      this.totalLeitores.set(leitores.length + (this.auth.isDemo() ? 0 : 1));
    } catch (erro) {
      this.erro.set(erro instanceof Error ? erro.message : 'Falha ao carregar a página.');
    } finally {
      this.ocupado.set(false);
    }
  }

  obterCorCapa(id: number): string {
    return ['#ded3b7', '#536c87', '#a6b59a', '#d9e4df', '#b56f50', '#e3ded3'][(id - 1) % 6];
  }

  obterCorTexto(id: number): string {
    return [1, 4].includes((id - 1) % 6) ? '#ffffff' : '#253c33';
  }
}
