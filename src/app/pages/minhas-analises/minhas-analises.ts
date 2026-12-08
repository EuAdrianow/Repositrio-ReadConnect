import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Analise } from '../../models/analise';
import { listarApi } from '../../services/api-lista';
import { Obra } from '../../models/obra';
import { AuthService } from '../../services/auth';
@Component({
  selector: 'app-minhas-analises',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    DatePipe
  ],
  templateUrl: './minhas-analises.html',
  styleUrl: './minhas-analises.css'
})
export class MinhasAnalises {
  private readonly obras = signal<Obra[]>([]);
  private authService = inject(AuthService);
  private get usuarioId(): number {
    return this.authService.obterUsuarioId();
  }
  pesquisa = signal('');
  filtroNota = signal(0);
  ordenacao = signal('recentes');
  estrelas = [1, 2, 3, 4, 5];
  mensagem = signal('');
  erro = signal('');
  analiseExclusao = signal<Analise | null>(null);
  minhasAnalises = signal<Analise[]>([]);
  readonly ocupado = signal(false);

  constructor() {
    void this.carregar();
  }

  private async carregar(): Promise<void> {
    try {
      this.obras.set(await listarApi<Obra>(this.authService, '/biblioteca/obras'));
      this.minhasAnalises.set(await listarApi<Analise>(this.authService, `/analises?usuarioId=${this.usuarioId}`));
    } catch (e) {
      this.erro.set(e instanceof Error ? e.message : 'Falha ao consultar análises.');
    }
  }
  totalAnalises = computed(() => this.minhasAnalises().length);
  mediaAvaliacoes = computed(() => {
    const analises = this.minhasAnalises();
    if (analises.length === 0) {
      return '0,0';
    }
    const media = analises.reduce((total, analise) => total + analise.nota, 0) / analises.length;
    return media.toFixed(1).replace('.', ',');
  });
  totalObrasAnalisadas = computed(() => new Set(this.minhasAnalises().map(analise => analise.obraId)).size);
  totalCurtidas = computed(() => this.minhasAnalises().reduce((total, analise) => total + analise.quantidadeCurtidas, 0));
  analisesFiltradas = computed(() => {
    const termo = this.normalizar(this.pesquisa());
    const nota = this.filtroNota();
    const resultado = this.minhasAnalises().filter(analise => {
      const obra = this.obterObra(analise.obraId);
      const texto = this.normalizar(`${analise.titulo}
     ${analise.conteudo}
     ${obra?.titulo ?? ''}
     ${obra?.autor ?? ''}`);
      const correspondePesquisa = texto.includes(termo);
      const correspondeNota = nota === 0 || analise.nota === nota;
      return correspondePesquisa && correspondeNota;
    });
    switch (this.ordenacao()) {
      case 'antigas':
        return resultado.sort((a, b) => new Date(a.dataPublicacao).getTime() -
          new Date(b.dataPublicacao).getTime());
      case 'maior-nota':
        return resultado.sort((a, b) => b.nota - a.nota);
      case 'menor-nota':
        return resultado.sort((a, b) => a.nota - b.nota);
      case 'curtidas':
        return resultado.sort((a, b) => b.quantidadeCurtidas - a.quantidadeCurtidas);
      default:
        return resultado.sort((a, b) => new Date(b.dataPublicacao).getTime() -
          new Date(a.dataPublicacao).getTime());
    }
  });
  private normalizar(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }
  obterObra(id: number) {
    return this.obras().find(o => o.id === id);
  }
  limparFiltros(): void {
    this.pesquisa.set('');
    this.filtroNota.set(0);
    this.ordenacao.set('recentes');
  }
  abrirModalExclusao(analise: Analise): void {
    this.mensagem.set('');
    this.erro.set('');
    this.analiseExclusao.set(analise);
  }
  fecharModalExclusao(): void {
    this.analiseExclusao.set(null);
  }
  async confirmarExclusao(): Promise<void> {
    const analise = this.analiseExclusao();
    if (!analise || this.ocupado() || analise.usuarioId !== this.usuarioId) return;
    this.ocupado.set(true);
    try {
      await this.authService.requisicao('DELETE', `/analises/${analise.id}`);
      this.minhasAnalises.update(itens => itens.filter(a => a.id !== analise.id));
      this.mensagem.set('Análise excluída com sucesso!');
      this.fecharModalExclusao();
    } catch (e) {
      this.erro.set(e instanceof Error ? e.message : 'Falha ao excluir.');
    } finally {
      this.ocupado.set(false);
    }
  }
  obterCorCapa(id: number): string {
    const cores = [
      '#ded3b7',
      '#536c87',
      '#a6b59a',
      '#d9e4df',
      '#b56f50',
      '#e3ded3'
    ];
    return cores[(id - 1) % cores.length];
  }
  obterCorTexto(id: number): string {
    const indice = (id - 1) % 6;
    return indice === 1 || indice === 4
      ? '#ffffff'
      : '#253c33';
  }
}
