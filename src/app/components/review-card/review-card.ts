import { Component, computed, inject, input, signal, effect, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Analise } from '../../models/analise';
import { Comentario } from '../../models/comentario';
import { Obra } from '../../models/obra';
import { AuthService } from '../../services/auth';
import { PermissaoService } from '../../services/permissao';
import { listarApi } from '../../services/api-lista';

interface Autor { id: number; nome: string; nickname: string; fotoUrl: string; tipo: string; }

@Component({
  selector: 'app-review-card',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: './review-card.html',
  styleUrl: './review-card.css'
})
export class ReviewCard {
  private readonly auth = inject(AuthService);
  readonly permissao = inject(PermissaoService);
  readonly analise = input.required<Analise>();
  readonly mostrarObra = input(true);
  readonly resumido = input(false);
  readonly estrelas = [1, 2, 3, 4, 5];
  readonly comentariosAbertos = signal(false);
  readonly textoExpandido = signal(false);
  readonly novoComentario = signal('');
  readonly erro = signal('');
  readonly ocupado = signal(false);
  readonly excluida = signal(false);
  readonly obra = signal<Obra | null>(null);
  readonly comentarios = signal<Comentario[]>([]);
  readonly atual = signal<Analise | null>(null);
  private readonly autores = signal<Record<number, Autor>>({});
  readonly quantidadeCurtidas = computed(() => (this.atual() ?? this.analise()).quantidadeCurtidas);
  readonly quantidadeComentarios = computed(() => (this.atual() ?? this.analise()).quantidadeComentarios);
  readonly curtido = computed(() => !!(this.atual() ?? this.analise()).curtidaPorMim);
  readonly comentarioValido = computed(() => this.permissao.podeComentar() && !this.ocupado() && this.novoComentario().trim().length > 0 && this.novoComentario().length <= 1000);
  readonly podeEditarAnalise = computed(() => this.permissao.podeInteragir() && this.analise().usuarioId === this.usuarioId);
  readonly podeExcluirAnalise = computed(() => this.permissao.podeInteragir() && (this.analise().usuarioId === this.usuarioId || this.podeModerar(this.analise().usuarioId)));

  get usuarioId(): number { return this.auth.usuarioId() ?? 0; }

  constructor() {
    effect(() => {
      const a = this.analise();
      untracked(() => {
        this.atual.set(null);
        this.excluida.set(false);
        this.comentarios.set([]);
        void this.carregarAutor(a.usuarioId);
        void this.carregarAutor(this.usuarioId);
        void this.auth.requisicao<Obra>('GET', `/biblioteca/obras/${a.obraId}`).then(o => {
          if (this.analise().id === a.id) this.obra.set(o);
        }).catch(() => this.obra.set(null));
      });
    });
  }

  private async carregarAutor(id: number): Promise<void> {
    if (!id || this.autores()[id]) return;
    try {
      const u = await this.auth.requisicao<Autor>('GET', `/comunidade/leitores/${id}`);
      this.autores.update(a => ({ ...a, [id]: u }));
    } catch { return; }
  }

  obterNomeUsuario(id: number): string {
    const u = this.autores()[id];
    return u ? '@' + u.nickname : 'Leitor indisponível';
  }

  obterFotoUsuario(id: number): string { return this.autores()[id]?.fotoUrl ?? ''; }
  obterIniciais(id: number): string { return (this.autores()[id]?.nome ?? 'Leitor').split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase(); }
  podeModerar(id: number): boolean {
    const tipo = this.autores()[id]?.tipo;
    return this.auth.isSuperAdmin() ? tipo === 'LEITOR' || tipo === 'ADMIN' : this.auth.isAdmin() && tipo === 'LEITOR';
  }

  private async executar(fn: () => Promise<void>): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.erro.set('');
    try { await fn(); }
    catch (e) { this.erro.set(e instanceof Error ? e.message : 'Falha na operação.'); }
    finally { this.ocupado.set(false); }
  }

  private async atualizar(): Promise<void> {
    this.atual.set(await this.auth.requisicao<Analise>('GET', `/analises/${this.analise().id}`));
  }

  alternarCurtida(): void {
    if (!this.permissao.podeCurtir()) return;
    void this.executar(async () => {
      await this.auth.requisicao(this.curtido() ? 'DELETE' : 'PUT', `/analises/${this.analise().id}/curtida`);
      await this.atualizar();
    });
  }

  private async carregarComentarios(): Promise<void> {
    const itens = await listarApi<Comentario>(this.auth, `/analises/${this.analise().id}/comentarios`);
    this.comentarios.set(itens);
    await Promise.all([...new Set(itens.map(c => c.usuarioId))].map(id => this.carregarAutor(id)));
  }

  alternarComentarios(): void {
    this.comentariosAbertos.update(v => !v);
    if (this.comentariosAbertos()) void this.executar(() => this.carregarComentarios());
  }

  publicarComentario(): void {
    if (!this.comentarioValido()) return;
    void this.executar(async () => {
      await this.auth.requisicao('POST', `/analises/${this.analise().id}/comentarios`, { conteudo: this.novoComentario().trim() });
      this.novoComentario.set('');
      await this.carregarComentarios();
      await this.atualizar();
    });
  }

  excluirComentario(comentario: Comentario): void {
    if (!this.permissao.podeInteragir() || (comentario.usuarioId !== this.usuarioId && !this.podeModerar(comentario.usuarioId)) || !confirm('Excluir este comentário?')) return;
    void this.executar(async () => {
      await this.auth.requisicao('DELETE', `/analises/${this.analise().id}/comentarios/${comentario.id}`);
      await this.carregarComentarios();
      await this.atualizar();
    });
  }

  excluirAnalise(): void {
    if (!this.podeExcluirAnalise() || !confirm('Excluir esta análise e suas interações?')) return;
    void this.executar(async () => {
      await this.auth.requisicao('DELETE', `/analises/${this.analise().id}`);
      this.excluida.set(true);
    });
  }

  alternarTexto(): void { this.textoExpandido.update(v => !v); }
}
