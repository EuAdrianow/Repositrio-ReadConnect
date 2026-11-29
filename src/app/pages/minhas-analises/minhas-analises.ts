
import {
  Component,
  computed,
  inject,
  signal
} from '@angular/core';

import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { Analise } from '../../models/analise';
import { AnaliseService } from '../../services/analise';
import { ObraService } from '../../services/obra';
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

  private analiseService = inject(AnaliseService);
  private obraService = inject(ObraService);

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

  // ANÁLISES DO USUÁRIO

  minhasAnalises = computed(() =>
    this.analiseService.listarPorUsuario(this.usuarioId)
  );

  // ESTATÍSTICAS

  totalAnalises = computed(() =>
    this.minhasAnalises().length
  );

  mediaAvaliacoes = computed(() => {

    const analises = this.minhasAnalises();

    if (analises.length === 0) {
      return '0,0';
    }

    const media = analises.reduce(
      (total, analise) => total + analise.nota,
      0
    ) / analises.length;

    return media.toFixed(1).replace('.', ',');
  });

  totalObrasAnalisadas = computed(() =>
    new Set(
      this.minhasAnalises().map(
        analise => analise.obraId
      )
    ).size
  );

  totalCurtidas = computed(() =>
    this.minhasAnalises().reduce(
      (total, analise) =>
        total + analise.quantidadeCurtidas,
      0
    )
  );

  // PESQUISA, FILTROS E ORDENAÇÃO

  analisesFiltradas = computed(() => {

    const termo = this.normalizar(this.pesquisa());
    const nota = this.filtroNota();

    const resultado = this.minhasAnalises().filter(
      analise => {

        const obra = this.obterObra(analise.obraId);

        const texto = this.normalizar(
          `${analise.titulo}
           ${analise.conteudo}
           ${obra?.titulo ?? ''}
           ${obra?.autor ?? ''}`
        );

        const correspondePesquisa =
          texto.includes(termo);

        const correspondeNota =
          nota === 0 || analise.nota === nota;

        return correspondePesquisa && correspondeNota;
      }
    );

    switch (this.ordenacao()) {

      case 'antigas':
        return resultado.sort((a, b) =>
          new Date(a.dataPublicacao).getTime() -
          new Date(b.dataPublicacao).getTime()
        );

      case 'maior-nota':
        return resultado.sort((a, b) =>
          b.nota - a.nota
        );

      case 'menor-nota':
        return resultado.sort((a, b) =>
          a.nota - b.nota
        );

      case 'curtidas':
        return resultado.sort((a, b) =>
          b.quantidadeCurtidas - a.quantidadeCurtidas
        );

      default:
        return resultado.sort((a, b) =>
          new Date(b.dataPublicacao).getTime() -
          new Date(a.dataPublicacao).getTime()
        );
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
    return this.obraService.buscarPorId(id);
  }

  limparFiltros(): void {

    this.pesquisa.set('');
    this.filtroNota.set(0);
    this.ordenacao.set('recentes');
  }

  // EXCLUSÃO

  abrirModalExclusao(analise: Analise): void {

    this.mensagem.set('');
    this.erro.set('');

    this.analiseExclusao.set(analise);
  }

  fecharModalExclusao(): void {
    this.analiseExclusao.set(null);
  }

  confirmarExclusao(): void {

    const analise = this.analiseExclusao();

    if (!analise) {
      return;
    }

    try {

      const atual = this.analiseService
        .buscarPorId(analise.id);

      if (!atual || atual.usuarioId !== this.usuarioId) {
        throw new Error('Análise indisponível.');
      }

      this.analiseService.excluir(analise.id);

      this.mensagem.set(
        'Análise excluída com sucesso!'
      );

      this.fecharModalExclusao();

    } catch {

      this.erro.set(
        'Não foi possível excluir a análise.'
      );

      this.fecharModalExclusao();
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
