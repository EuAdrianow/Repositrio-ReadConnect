import { normalizarBusca } from '../../utils/interface';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { listarApi } from '../../services/api-lista';
import { Moderacao } from '../../components/moderacao/moderacao';

interface Categoria { id: number; nome: string; }
interface Registro { status: string; }

@Component({ selector: 'app-admin', standalone: true, imports: [FormsModule, RouterLink, Moderacao], templateUrl: './admin.html' })
export class Admin {
  private readonly auth = inject(AuthService);
  readonly erro = signal('');
  readonly mensagem = signal('');
  readonly ocupado = signal(false);
  readonly contagens = signal([0, 0, 0, 0, 0]);
  readonly categorias = signal<Categoria[]>([]);
  readonly buscaCategoria = signal('');
  readonly paginaCategoria = signal(0);
  readonly categoriasFiltradas = computed(() => this.categorias().filter(c => normalizarBusca(c.nome).includes(normalizarBusca(this.buscaCategoria()))));
  readonly paginasCategoria = computed(() => Math.max(1, Math.ceil(this.categoriasFiltradas().length / 10)));
  readonly paginaCategoriaAtual = computed(() => Math.min(this.paginaCategoria(), this.paginasCategoria() - 1));
  readonly categoriasVisiveis = computed(() => this.categoriasFiltradas().slice(this.paginaCategoriaAtual() * 10, (this.paginaCategoriaAtual() + 1) * 10));
  categoria = '';
  idEdicao: number | null = null;
  readonly cards = computed(() => [
    { titulo: 'Obras', n: this.contagens()[0], rota: '/biblioteca' },
    { titulo: 'Leitores', n: this.contagens()[1], rota: '/comunidade' },
    { titulo: 'Análises', n: this.contagens()[2], rota: '/analises' },
    { titulo: 'Sugestões pendentes', n: this.contagens()[3], rota: '/sugestoes' },
    { titulo: 'Chamados em aberto', n: this.contagens()[4], rota: '/suporte' }
  ]);
  constructor() { void this.carregar(); }
  private async carregar(): Promise<void> {
    try {
      const [obras, leitores, analises, sugestoes, chamados, categorias] = await Promise.all([
        listarApi<unknown>(this.auth, '/biblioteca/obras'), listarApi<unknown>(this.auth, '/comunidade/leitores'),
        listarApi<unknown>(this.auth, '/analises'), listarApi<Registro>(this.auth, '/comunicacao/sugestoes?todos=true'),
        listarApi<Registro>(this.auth, '/comunicacao/chamados?todos=true'), this.auth.requisicao<Categoria[]>('GET', '/biblioteca/categorias')
      ]);
      this.contagens.set([obras.length, leitores.length + 1, analises.length, sugestoes.filter(s => ['Pendente', 'Em análise'].includes(s.status)).length, chamados.filter(c => c.status !== 'Resolvido').length]);
      this.categorias.set(categorias);
    } catch (e) { this.erro.set(e instanceof Error ? e.message : 'Falha ao carregar painel.'); }
  }
  editar(c: Categoria): void { this.idEdicao = c.id; this.categoria = c.nome; }
  cancelar(): void { this.idEdicao = null; this.categoria = ''; }
  private async executar(fn: () => Promise<void>): Promise<void> {
    if (!this.auth.isAdmin() || this.ocupado()) return;
    this.ocupado.set(true);
    this.erro.set('');
    try { await fn(); this.categorias.set(await this.auth.requisicao('GET', '/biblioteca/categorias')); this.mensagem.set('Categorias atualizadas.'); }
    catch (e) { this.erro.set(e instanceof Error ? e.message : 'Falha na operação.'); }
    finally { this.ocupado.set(false); }
  }
  salvar(): void {
    if (!this.categoria.trim()) return;
    void this.executar(async () => {
      await this.auth.requisicao(this.idEdicao === null ? 'POST' : 'PUT', this.idEdicao === null ? '/biblioteca/categorias' : `/biblioteca/categorias/${this.idEdicao}`, { nome: this.categoria.trim() });
      this.cancelar();
    });
  }
  excluir(c: Categoria): void {
    if (!confirm(`Excluir a categoria ${c.nome}?`)) return;
    void this.executar(async () => { await this.auth.requisicao('DELETE', `/biblioteca/categorias/${c.id}`); });
  }
}
