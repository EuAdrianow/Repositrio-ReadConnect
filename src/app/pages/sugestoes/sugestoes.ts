import { Component, inject, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { PermissaoService } from '../../services/permissao';
import { listarRegistros, RegistroApi } from '../../services/registros-api';
import { TIPOS_OBRA, TipoObra } from '../../models/obra';

@Component({
  selector: 'app-sugestoes', standalone: true, imports: [FormsModule, DatePipe, RouterLink], templateUrl: './sugestoes.html'
})
export class Sugestoes {
  private readonly auth = inject(AuthService);
  readonly permissao = inject(PermissaoService);
  readonly tipos = ['Nova obra', 'Nova categoria', 'Nova funcionalidade', 'Melhoria de funcionalidade', 'Melhoria visual', 'Outros'];
  readonly statuses = ['Pendente', 'Em análise', 'Aprovada', 'Implementada', 'Rejeitada'];
  readonly minhas = signal<RegistroApi[]>([]);
  readonly todas = signal<RegistroApi[]>([]);
  readonly admin = signal(false);
  readonly ocupado = signal(false);
  readonly itens = computed(() => this.admin() && this.auth.isAdmin() ? this.todas() : this.minhas());
  readonly nomes = signal<Record<number, string>>({});
  readonly erro = signal('');
  readonly sucesso = signal('');
  tipo = this.tipos[0];
  titulo = '';
  descricao = '';
  aberto = '';
  resposta = '';
  status = '';
  readonly tiposObra = TIPOS_OBRA;
  obraTitulo = '';
  autor = '';
  tipoObra: TipoObra = 'LIVRO';
  categoria = '';
  referencia = '';

  constructor() {
    if (!this.auth.isDemo()) void this.executar(() => this.carregar());
  }

  nome(id: number): string { return this.nomes()[id] ?? 'Leitor indisponível'; }

  private async carregar(): Promise<void> {
    this.minhas.set(await listarRegistros(this.auth, 'sugestoes'));
    if (this.auth.isAdmin()) this.todas.set(await listarRegistros(this.auth, 'sugestoes', true));
    const ids = new Set([...this.minhas(), ...this.todas()].flatMap(r => [r.usuarioId, ...r.respostas.map(v => v.autorId)]));
    await Promise.all([...ids].filter(Boolean).map(async id => {
      try {
        const u = await this.auth.requisicao<{nome: string}>('GET', `/comunidade/leitores/${id}`);
        this.nomes.update(n => ({ ...n, [id]: u.nome }));
      } catch { return; }
    }));
  }

  private async executar(fn: () => Promise<void>, sucesso = ''): Promise<void> {
    if (this.ocupado() || this.auth.isDemo()) return;
    this.ocupado.set(true);
    this.erro.set('');
    this.sucesso.set('');
    try { await fn(); this.sucesso.set(sucesso); }
    catch (e) { this.erro.set(e instanceof Error ? e.message : 'Não foi possível concluir.'); }
    finally { this.ocupado.set(false); }
  }

  enviar(): void {
    if (this.titulo.trim().length < 5 || this.descricao.trim().length < 20) return;
    void this.executar(async () => {
      await this.auth.requisicao('POST', '/comunicacao/sugestoes', { tipo: this.tipo, titulo: this.titulo.trim(), descricao: this.descricao.trim() , ...(this.tipo === 'Nova obra' ? { obra: { titulo: this.obraTitulo.trim(), autor: this.autor.trim(), tipo: this.tipoObra, categoria: this.categoria.trim(), referencia: this.referencia.trim() } } : {}) });
      this.titulo = this.descricao = '';
      this.obraTitulo = this.autor = this.categoria = this.referencia = '';
      await this.carregar();
    }, 'Registro enviado com sucesso.');
  }

  abrir(id: string, status: string): void { this.aberto = id; this.status = status; this.resposta = ''; }

  atualizar(id: string): void {
    if (!this.auth.isAdmin()) return;
    void this.executar(async () => {
      await this.auth.requisicao('POST', `/comunicacao/sugestoes/${id}/respostas`, { status: this.status, texto: this.resposta.trim() });
      this.aberto = this.resposta = '';
      await this.carregar();
    }, 'Registro atualizado.');
  }
  excluir(id: string): void {
    if (!this.minhas().some(r => r.id === id && r.status === 'Pendente') || !confirm('Excluir esta sugestão?')) return;
    void this.executar(async () => {
      await this.auth.requisicao('DELETE', `/comunicacao/sugestoes/${id}`);
      await this.carregar();
    }, 'Sugestão excluída.');
  }
}
