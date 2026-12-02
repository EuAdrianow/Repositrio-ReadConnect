import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AnaliseService } from '../../services/analise';

import { Obra, TipoObra, TIPOS_OBRA, CATEGORIAS_OBRA, nomeTipoObra, iconeTipoObra } from '../../models/obra';
import { ObraService } from '../../services/obra';

import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PermissaoService } from '../../services/permissao';

@Component({
  selector: 'app-biblioteca',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './biblioteca.html',
  styleUrl: './biblioteca.css'
})
export class Biblioteca {

  readonly nomeTipoObra = nomeTipoObra;
  readonly iconeTipoObra = iconeTipoObra;

  readonly permissao = inject(PermissaoService);
  private obraService = inject(ObraService);
  private analiseService = inject(AnaliseService);
  private route = inject(ActivatedRoute);

  constructor() {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed())
      .subscribe(params => {

        const termo = params.get('pesquisa') ?? '';

        this.limparFiltros();
        this.pesquisa.set(termo);

      });
  }

  obras = this.obraService.obras;

  pesquisa = signal('');
  readonly tiposObra = TIPOS_OBRA;
  readonly categoriasSugeridas = CATEGORIAS_OBRA;
  filtroTipo = signal<TipoObra | 'TODOS'>('TODOS');
  filtroCategoria = signal('');
  categoriasDisponiveis = computed(() => [...new Set(this.obras().map(obra => obra.categoria))].sort((a,b) => a.localeCompare(b, 'pt-BR')));
  ordenacao = signal('POPULAR');

  formularioAberto = false;
  obraSelecionada: Obra | null = null;
  idEdicao: number | null = null;

  mensagem = '';
  erro = '';

  formulario = this.criarFormulario();

  private criarFormulario() {
    return {
      titulo: '',
      autor: '',
      tipo: 'LIVRO' as Obra['tipo'],
      categoria: '',
      descricao: '',
      capaUrl: ''
    };
  }

  private normalizar(texto: string): string {
    return texto
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  obrasFiltradas = computed(() => {

    const pesquisa = this.normalizar(
      this.pesquisa().trim()
    );

    const tipo = this.filtroTipo();
    const ordem = this.ordenacao();

    const resultado = this.obras().filter(obra => {

      const correspondePesquisa =
        this.normalizar(obra.titulo).includes(pesquisa) ||
        this.normalizar(obra.autor).includes(pesquisa) ||
        this.normalizar(obra.categoria).includes(pesquisa) ||
        this.normalizar(this.nomeTipoObra(obra.tipo)).includes(pesquisa);

      const correspondeTipo =
        tipo === 'TODOS' || obra.tipo === tipo;

      return correspondePesquisa && correspondeTipo &&
        (!this.filtroCategoria() || obra.categoria === this.filtroCategoria());
    });

    switch (ordem) {

      case 'AVALIACAO':
        return resultado.sort(
          (a, b) => b.avaliacao - a.avaliacao
        );

      case 'TITULO':
        return resultado.sort(
          (a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR')
        );

      case 'RECENTES':
        return resultado.sort(
          (a, b) =>
            new Date(b.dataCadastro).getTime() -
            new Date(a.dataCadastro).getTime()
        );

      default:
        return resultado.sort(
          (a, b) =>
            b.quantidadeAnalises - a.quantidadeAnalises
        );
    }
  });

  totalTipos = computed(() => new Set(this.obras().map(obra => obra.tipo)).size);

  totalCategorias = computed(() => new Set(this.obras().map(obra => obra.categoria.trim().toLocaleLowerCase('pt-BR'))).size);

  alterarPesquisa(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.pesquisa.set(input.value);
  }

  alterarOrdenacao(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.ordenacao.set(select.value);
  }

  filtrar(tipo: TipoObra | 'TODOS'): void {
    this.filtroTipo.set(tipo);
  }

  limparFiltros(): void {
    this.pesquisa.set('');
    this.filtroTipo.set('TODOS');
    this.filtroCategoria.set('');
    this.ordenacao.set('POPULAR');
  }

  abrirCadastro(): void {
    if (!this.permissao.podeGerenciarBiblioteca()) {

      return;
    }
    this.formulario = this.criarFormulario();
    this.idEdicao = null;
    this.erro = '';
    this.mensagem = '';
    this.formularioAberto = true;
  }

  fecharFormulario(): void {
    this.formularioAberto = false;
    this.erro = '';
    this.idEdicao = null;
  }

  salvarObra(): void {
    if (!this.permissao.podeGerenciarBiblioteca()) {

      return;
    }
    const dados = {
      ...this.formulario,
      titulo: this.formulario.titulo.trim(),
      autor: this.formulario.autor.trim(),
      categoria: this.formulario.categoria.trim(),
      descricao: this.formulario.descricao.trim(),
      capaUrl: this.formulario.capaUrl.trim()
    };

    if (
      !dados.titulo ||
      !dados.autor ||
      !dados.categoria ||
      !dados.descricao
    ) {
      this.erro = 'Preencha todos os campos obrigatórios.';
      return;
    }

    try {
      if (this.idEdicao !== null) {

        this.obraService.atualizar(
          this.idEdicao,
          dados
        );

        this.mensagem = 'Obra atualizada com sucesso!';

      } else {

        this.obraService.cadastrar(dados);

        this.mensagem = 'Obra cadastrada com sucesso!';
      }

      this.fecharFormulario();
      this.limparFiltros();

    } catch {
      this.erro = 'Não foi possível salvar a obra.';
    }
  }

  verDetalhes(obra: Obra): void {
    this.obraSelecionada = obra;
  }

  fecharDetalhes(): void {
    this.obraSelecionada = null;
  }

  editarObra(obra: Obra): void {
    if (!this.permissao.podeGerenciarBiblioteca()) {

      return;
    }
    this.formulario = {
      titulo: obra.titulo,
      autor: obra.autor,
      tipo: obra.tipo,
      categoria: obra.categoria,
      descricao: obra.descricao,
      capaUrl: obra.capaUrl
    };

    this.idEdicao = obra.id;
    this.obraSelecionada = null;
    this.erro = '';
    this.mensagem = '';
    this.formularioAberto = true;
  }

  excluirObra(obra: Obra): void {
    if (!this.permissao.podeGerenciarBiblioteca()) {

      return;
    }
    const confirmou = window.confirm(
      `Deseja excluir "${obra.titulo}" e todas as suas análises?`
    );

    if (!confirmou) {
      return;
    }

    try {

      this.analiseService.excluirPorObra(obra.id);

      this.obraService.excluir(obra.id);

      this.obraSelecionada = null;
      this.mensagem = 'Obra excluída com sucesso!';
      this.erro = '';

    } catch {
      this.erro = 'Não foi possível excluir a obra.';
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
