import { normalizarBusca } from '../../utils/interface';
import { MidiaService } from '../../services/midia';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { Obra, TipoObra, TIPOS_OBRA, nomeTipoObra, iconeTipoObra } from '../../models/obra';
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
  private readonly auth = inject(AuthService);
  readonly midia = inject(MidiaService);
  capaArquivo: File | null = null;
  removerCapa = false;
  readonly categorias = signal<{ id: number; nome: string }[]>([]);
  readonly ocupado = signal(false);
  readonly falha = signal('');
  private route = inject(ActivatedRoute);
  constructor() {
    void this.carregar();
    void this.midia.consultar().catch(() => {});
    this.route.queryParamMap
      .pipe(takeUntilDestroyed())
      .subscribe(params => {
        const termo = params.get('pesquisa') ?? '';
        this.limparFiltros();
        this.pesquisa.set(termo);
      });
  }
  readonly obras = signal<Obra[]>([]);
  pesquisa = signal('');
  readonly tiposObra = TIPOS_OBRA;
  readonly categoriasSugeridas = computed(() => this.categorias().map(c => c.nome));
  filtroTipo = signal<TipoObra | 'TODOS'>('TODOS');
  filtroCategoria = signal('');
  categoriasDisponiveis = computed(() => [...new Set(this.obras().map(obra => obra.categoria))].sort((a, b) => a.localeCompare(b, 'pt-BR')));
  ordenacao = signal('POPULAR');
  seletorAberto: 'tipo' | 'categoria' | null = null;
  readonly buscaTipo = signal('');
  readonly buscaCategoria = signal('');
  readonly tiposFiltrados = computed(() => this.tiposObra.filter(t => normalizarBusca(t.nome).includes(normalizarBusca(this.buscaTipo()))));
  readonly categoriasFiltradas = computed(() => this.categoriasSugeridas().filter(c => normalizarBusca(c).includes(normalizarBusca(this.buscaCategoria()))));

  alternarSeletor(campo: 'tipo' | 'categoria'): void {
    this.seletorAberto = this.seletorAberto === campo ? null : campo;
    this.buscaTipo.set('');
    this.buscaCategoria.set('');
  }

  escolherTipo(valor: string): void {
    const tipo = this.tiposObra.find(t => t.valor === valor);
    if (tipo) this.formulario.tipo = tipo.valor;
    this.seletorAberto = null;
  }

  escolherCategoria(valor: string): void {
    if (this.categoriasSugeridas().includes(valor)) this.formulario.categoria = valor;
    this.seletorAberto = null;
  }

  formularioAberto = false;
  obraSelecionada: Obra | null = null;
  idEdicao: number | null = null;
  mensagem = '';
  erro = '';
  formulario = this.criarFormulario();
  private formularioInicial = JSON.stringify(this.formulario);
  async carregar(): Promise<void> {
    if (this.ocupado()) {
      return;
    }

    this.ocupado.set(true);
    this.falha.set('');
    try {
      const obras: Obra[] = [];
      for (let pagina = 0; ; pagina++) {
        const lote = await this.auth.requisicao<Obra[]>('GET', `/biblioteca/obras?pagina=${pagina}&tamanho=100`);
        obras.push(...lote);
        if (lote.length < 100) break;
      }
      this.obras.set(obras);
      if (this.auth.isAdmin()) {
        this.categorias.set(await this.auth.requisicao<{ id: number; nome: string }[]>('GET', '/biblioteca/categorias'));
      }
    } catch (erro) {
      this.falha.set(erro instanceof Error ? erro.message : 'Falha ao consultar a biblioteca.');
    } finally {
      this.ocupado.set(false);
    }
  }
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
    const pesquisa = this.normalizar(this.pesquisa().trim());
    const tipo = this.filtroTipo();
    const ordem = this.ordenacao();
    const resultado = this.obras().filter(obra => {
      const correspondePesquisa = this.normalizar(obra.titulo).includes(pesquisa) ||
        this.normalizar(obra.autor).includes(pesquisa) ||
        this.normalizar(obra.categoria).includes(pesquisa) ||
        this.normalizar(this.nomeTipoObra(obra.tipo)).includes(pesquisa);
      const correspondeTipo = tipo === 'TODOS' || obra.tipo === tipo;
      return correspondePesquisa && correspondeTipo &&
        (!this.filtroCategoria() || obra.categoria === this.filtroCategoria());
    });
    switch (ordem) {
      case 'AVALIACAO':
        return resultado.sort((a, b) => b.avaliacao - a.avaliacao);
      case 'TITULO':
        return resultado.sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
      case 'RECENTES':
        return resultado.sort((a, b) => new Date(b.dataCadastro).getTime() -
          new Date(a.dataCadastro).getTime());
      default:
        return resultado.sort((a, b) => b.quantidadeAnalises - a.quantidadeAnalises);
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
    this.capaArquivo = null;
    this.removerCapa = false;
    this.idEdicao = null;
    this.erro = '';
    this.mensagem = '';
    this.seletorAberto = null;
    this.formularioInicial = JSON.stringify(this.formulario);
    this.formularioAberto = true;
  }
  fecharFormulario(): void {
    if (this.ocupado()) return;
    this.seletorAberto = null;
    const alterado = JSON.stringify(this.formulario) !== this.formularioInicial ||
      this.capaArquivo !== null || this.removerCapa;
    if (alterado && !window.confirm('Existem alterações não salvas. Deseja descartar o formulário?')) return;
    this.encerrarFormulario();
  }

  private encerrarFormulario(): void {
    this.seletorAberto = null;
    this.formularioAberto = false;
    this.erro = '';
    this.idEdicao = null;
    this.capaArquivo = null;
    this.removerCapa = false;
    this.formulario = this.criarFormulario();
    this.formularioInicial = JSON.stringify(this.formulario);
  }
  selecionarCapa(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const arquivo = input.files?.[0];
    if (!arquivo) return;
    try {
      this.midia.validar('CAPA', arquivo);
      this.capaArquivo = arquivo;
      this.removerCapa = false;
      this.erro = '';
    } catch (e) {
      this.erro = e instanceof Error ? e.message : 'Imagem inválida.';
      input.value = '';
    }
  }

  async salvarObra(): Promise<void> {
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
    if (!dados.titulo ||
      !dados.autor ||
      !dados.categoria ||
      !dados.descricao) {
      this.erro = 'Preencha todos os campos obrigatórios.';
      return;
    }
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      const categoria = this.categorias().find(c => c.nome === dados.categoria);
      if (!categoria) throw new Error('Selecione uma categoria cadastrada.');
      const corpo = { titulo: dados.titulo, autor: dados.autor, tipo: dados.tipo,
        categoriaId: categoria.id, descricao: dados.descricao };
      if (this.idEdicao !== null) {
        await this.auth.requisicao<Obra>('PUT', `/biblioteca/obras/${this.idEdicao}`, corpo);
        this.mensagem = 'Obra atualizada com sucesso!';
      }
      else {
        const criada = await this.auth.requisicao<Obra>('POST', '/biblioteca/obras', corpo);
        this.idEdicao = criada.id;
        this.mensagem = 'Obra cadastrada com sucesso!';
      }
      this.formularioInicial = JSON.stringify(this.formulario);
      if (this.idEdicao !== null && this.capaArquivo) {
        await this.midia.enviar('CAPA', this.idEdicao, this.capaArquivo);
        this.capaArquivo = null;
      } else if (this.idEdicao !== null && this.removerCapa) {
        await this.midia.remover('CAPA', this.idEdicao);
      }
      this.encerrarFormulario();
      this.limparFiltros();
      this.ocupado.set(false);
      await this.carregar();
    }
    catch (erro) {
      this.erro = erro instanceof Error ? erro.message : 'Não foi possível salvar a obra.';
      if (this.idEdicao !== null && this.capaArquivo) this.erro += ' Os dados da obra podem já estar salvos; tente enviar a capa novamente.';
    } finally {
      this.ocupado.set(false);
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
    this.capaArquivo = null;
    this.removerCapa = false;
    this.idEdicao = obra.id;
    this.obraSelecionada = null;
    this.erro = '';
    this.mensagem = '';
    this.seletorAberto = null;
    this.formularioInicial = JSON.stringify(this.formulario);
    this.formularioAberto = true;
  }
  async excluirObra(obra: Obra): Promise<void> {
    if (!this.permissao.podeGerenciarBiblioteca()) {
      return;
    }
    const confirmou = window.confirm(`Deseja excluir "${obra.titulo}" e todas as suas análises?`);
    if (!confirmou) {
      return;
    }
    if (this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await this.auth.requisicao<void>('DELETE', `/biblioteca/obras/${obra.id}`);
      this.ocupado.set(false);
      await this.carregar();
      this.obraSelecionada = null;
      this.mensagem = 'Obra excluída com sucesso!';
      this.erro = '';
    }
    catch {
      this.erro = 'Não foi possível excluir a obra.';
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
