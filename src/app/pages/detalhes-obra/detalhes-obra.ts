import { Obra, TIPOS_OBRA, CATEGORIAS_OBRA, nomeTipoObra } from '../../models/obra';
import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ObraService } from '../../services/obra';
import { AnaliseService } from '../../services/analise';
import { ReviewCard } from '../../components/review-card/review-card';
import { PermissaoService } from '../../services/permissao';
@Component({
  selector: 'app-detalhes-obra',
  standalone: true,
  imports: [
    RouterLink,
    ReviewCard, FormsModule
  ],
  templateUrl: './detalhes-obra.html',
  styleUrl: './detalhes-obra.css'
})
export class DetalhesObra {
  readonly nomeTipoObra = nomeTipoObra;
  readonly permissao = inject(PermissaoService);
  private route = inject(ActivatedRoute);
  private obraService = inject(ObraService);
  private analiseService = inject(AnaliseService);
  private router = inject(Router);
  readonly tiposObra = TIPOS_OBRA;
  readonly categoriasSugeridas = CATEGORIAS_OBRA;
  formularioAberto = false;
  idEdicao: number | null = null;
  erro = '';
  mensagem = '';
  formulario = { titulo: '', autor: '', tipo: 'LIVRO' as Obra['tipo'], categoria: '', descricao: '', capaUrl: '' };
  editarObra(item: Obra): void {
    if (!this.permissao.podeGerenciarBiblioteca())
      return;
    this.formulario = { titulo: item.titulo, autor: item.autor, tipo: item.tipo, categoria: item.categoria, descricao: item.descricao, capaUrl: item.capaUrl };
    this.idEdicao = item.id;
    this.erro = this.mensagem = '';
    this.formularioAberto = true;
  }
  fecharFormulario(): void { this.formularioAberto = false; this.idEdicao = null; this.erro = ''; }
  salvarObra(): void {
    if (!this.permissao.podeGerenciarBiblioteca() || this.idEdicao !== this.obraId())
      return;
    const f = this.formulario;
    const dados = { ...f, titulo: f.titulo.trim(), autor: f.autor.trim(), categoria: f.categoria.trim(), descricao: f.descricao.trim(), capaUrl: f.capaUrl.trim() };
    if (!dados.titulo || !dados.autor || !dados.categoria || !dados.descricao) {
      this.erro = 'Preencha os campos obrigatórios.';
      return;
    }
    try {
      this.obraService.atualizar(this.obraId(), dados);
      this.fecharFormulario();
      this.mensagem = 'Obra atualizada com sucesso!';
    }
    catch (e) {
      this.erro = e instanceof Error ? e.message : 'Não foi possível salvar.';
    }
  }
  excluirObra(item: Obra): void {
    if (!this.permissao.podeGerenciarBiblioteca() || item.id !== this.obraId())
      return;
    if (!window.confirm(`Excluir "${item.titulo}" e todas as suas análises, comentários, curtidas e anexos?`))
      return;
    try {
      this.analiseService.excluirPorObra(item.id);
      this.obraService.excluir(item.id);
      void this.router.navigate(['/biblioteca']);
    }
    catch (e) {
      this.erro = e instanceof Error ? e.message : 'Não foi possível excluir a obra.';
    }
  }
  obraId = signal(0);
  obra = computed(() => this.obraService.buscarPorId(this.obraId()));
  analises = computed(() => this.analiseService
    .listarPorObra(this.obraId())
    .sort((a, b) => new Date(b.dataPublicacao).getTime() -
    new Date(a.dataPublicacao).getTime()));
  estrelas = [1, 2, 3, 4, 5];
  constructor() {
    this.route.paramMap
      .pipe(takeUntilDestroyed())
      .subscribe(params => {
      const id = Number(params.get('id'));
      this.fecharFormulario();
      this.mensagem = '';
      this.obraId.set(id);
    });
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
