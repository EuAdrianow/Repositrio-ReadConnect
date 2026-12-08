import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../services/auth';
import { PermissaoService } from '../../services/permissao';
import { Obra, TIPOS_OBRA, nomeTipoObra } from '../../models/obra';
import { Analise } from '../../models/analise';
import { listarApi } from '../../services/api-lista';
import { ReviewCard } from '../../components/review-card/review-card';

@Component({ selector: 'app-detalhes-obra', standalone: true, imports: [FormsModule, RouterLink, ReviewCard], templateUrl: './detalhes-obra.html', styleUrl: './detalhes-obra.css' })
export class DetalhesObra {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly permissao = inject(PermissaoService);
  readonly nomeTipoObra = nomeTipoObra;
  readonly tiposObra = TIPOS_OBRA;
  readonly obraId = signal(0);
  readonly obra = signal<Obra | null>(null);
  readonly analises = signal<Analise[]>([]);
  readonly categorias = signal<{ id: number; nome: string }[]>([]);
  readonly categoriasSugeridas = computed(() => this.categorias().map(c => c.nome));
  readonly estrelas = [1, 2, 3, 4, 5];
  readonly erro = signal('');
  readonly mensagem = signal('');
  readonly formularioAberto = signal(false);
  readonly ocupado = signal(false);
  idEdicao: number | null = null;
  formulario = { titulo: '', autor: '', tipo: 'LIVRO' as Obra['tipo'], categoria: '', descricao: '' };

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(p => {
      this.obraId.set(Number(p.get('id')));
      void this.carregar();
    });
  }

  private async carregar(): Promise<void> {
    const id = this.obraId();
    this.ocupado.set(true);
    this.erro.set('');
    this.obra.set(null);
    try {
      const o = await this.auth.requisicao<Obra>('GET', `/biblioteca/obras/${id}`);
      if (id !== this.obraId()) return;
      this.obra.set(o);
      this.analises.set(await listarApi<Analise>(this.auth, `/analises?obraId=${id}`));
      if (this.permissao.isAdmin()) this.categorias.set(await this.auth.requisicao('GET', '/biblioteca/categorias'));
    } catch (e) { this.erro.set(e instanceof Error ? e.message : 'Obra indisponível.'); }
    finally { this.ocupado.set(false); }
  }

  editarObra(o: Obra): void {
    if (!this.permissao.isAdmin()) return;
    this.idEdicao = o.id;
    this.formulario = { titulo: o.titulo, autor: o.autor, tipo: o.tipo, categoria: o.categoria, descricao: o.descricao };
    this.formularioAberto.set(true);
  }

  fecharFormulario(): void { this.formularioAberto.set(false); }

  async salvarObra(): Promise<void> {
    if (!this.permissao.isAdmin() || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      const categoria = this.categorias().find(c => c.nome === this.formulario.categoria);
      if (!categoria) throw new Error('Selecione uma categoria cadastrada.');
      await this.auth.requisicao('PUT', `/biblioteca/obras/${this.obraId()}`, { ...this.formulario, categoriaId: categoria.id });
      this.fecharFormulario();
      await this.carregar();
      this.mensagem.set('Obra atualizada.');
    } catch (e) { this.erro.set(e instanceof Error ? e.message : 'Falha ao salvar.'); }
    finally { this.ocupado.set(false); }
  }

  async excluirObra(o: Obra): Promise<void> {
    if (!this.permissao.isAdmin() || this.ocupado() || !confirm(`Excluir "${o.titulo}" e todas as análises?`)) return;
    this.ocupado.set(true);
    try {
      await this.auth.requisicao('DELETE', `/biblioteca/obras/${o.id}`);
      await this.router.navigate(['/biblioteca']);
    } catch (e) { this.erro.set(e instanceof Error ? e.message : 'Falha ao excluir.'); }
    finally { this.ocupado.set(false); }
  }

  obterCorCapa(id: number): string { return ['#ded3b7', '#536c87', '#a6b59a', '#d9e4df', '#b56f50', '#e3ded3'][(id - 1) % 6]; }
  obterCorTexto(id: number): string { return [1, 4].includes((id - 1) % 6) ? '#ffffff' : '#253c33'; }
}
