import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { Moderacao } from '../../components/moderacao/moderacao';

interface Registro {
  id: string;
  titulo: string;
  tipo: string;
  descricao: string;
  status: string;
  texto: string;
  data: string;
  lida: boolean;
  origem: number;
  autor_id: number;
}
interface Contato {
  id: number;
  nome: string;
  nickname: string;
  naoLidas: number;
}

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink, Moderacao],
  templateUrl: './comunicacao-integrada.html'
})
export class ComunicacaoIntegrada {
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  readonly aba = signal('mensagens');
  readonly ocupado = signal(false);
  readonly erro = signal('');
  readonly itens = signal<Registro[]>([]);
  readonly respostas = signal<Registro[]>([]);
  readonly contatos = signal<Contato[]>([]);
  readonly selecionado = signal('');
  readonly destino = signal(0);
  readonly naoLidas = signal(0);
  readonly avisos = signal(0);
  texto = '';
  titulo = '';
  descricao = '';
  tipo = '';
  status = '';
  todos = false;
  readonly tiposSugestao = ['Nova obra', 'Nova categoria', 'Nova funcionalidade', 'Melhoria de funcionalidade', 'Melhoria visual', 'Outros'];
  readonly tiposChamado = ['Problema técnico', 'Minha conta', 'Denunciar conteúdo', 'Denunciar usuário', 'Outros'];
  readonly statusSugestao = ['Pendente', 'Em análise', 'Aprovada', 'Implementada', 'Rejeitada'];
  readonly statusChamado = ['Aberto', 'Em atendimento', 'Resolvido'];

  constructor() {
    const id = Number(this.route.snapshot.queryParamMap.get('destino'));
    if (Number.isSafeInteger(id) && id > 0) this.destino.set(id);
    this.route.queryParamMap.subscribe(params => {
      const aba = params.get('aba') ?? this.route.snapshot.data['aba'] ?? 'mensagens';
      const destino = Number(params.get('destino'));
      if (Number.isSafeInteger(destino) && destino > 0) this.destino.set(destino);
      const permitidas = ['mensagens', 'notificacoes', 'sugestoes', 'chamados'];
      if (this.auth.isAdmin()) permitidas.push('admin');
      this.trocar(permitidas.includes(aba) ? aba : 'mensagens');
    });
  }

  private api<T>(method: string, path: string, body?: unknown): Promise<T> {
    return this.auth.requisicao<T>(method, '/comunicacao/' + path, body);
  }

  private async executar(acao: () => Promise<void>): Promise<void> {
    if (this.ocupado() || this.auth.isDemo()) return;
    this.ocupado.set(true);
    this.erro.set('');
    try {
      await acao();
    } catch (erro) {
      this.erro.set(erro instanceof Error ? erro.message : 'Falha na operação.');
    } finally {
      this.ocupado.set(false);
    }
  }

  private async carregar(): Promise<void> {
    const aba = this.aba();
    if (aba === 'mensagens') {
      this.contatos.set(await this.api<Contato[]>('GET', 'conversas?tamanho=100'));
      if (this.destino()) {
        this.itens.set((await this.api<Registro[]>('GET', `mensagens/${this.destino()}?tamanho=100`)).reverse());
        await this.api('PUT', `mensagens/${this.destino()}/lidas`);
      }
    } else if (aba !== 'admin') {
      this.itens.set(await this.api<Registro[]>('GET', `${aba}?tamanho=100${this.todos && this.auth.isAdmin() && aba !== 'notificacoes' ? '&todos=true' : ''}`));
      if (this.selecionado()) await this.carregarRespostas();
    }
    this.naoLidas.set((await this.api<{ quantidade: number }>('GET', 'mensagens/nao-lidas')).quantidade);
    this.avisos.set((await this.api<{ quantidade: number }>('GET', 'notificacoes/nao-lidas')).quantidade);
  }

  atualizar(): Promise<void> {
    return this.executar(() => this.carregar());
  }

  trocar(aba: string): void {
    if (this.ocupado()) return;
    this.aba.set(aba);
    this.itens.set([]);
    this.respostas.set([]);
    this.selecionado.set('');
    this.texto = '';
    this.status = '';
    this.tipo = '';
    this.todos = false;
    void this.atualizar();
  }

  abrir(id: number): void {
    if (this.ocupado()) return;
    this.destino.set(id);
    this.itens.set([]);
    this.texto = '';
    void this.atualizar();
  }

  enviar(): Promise<void> {
    return this.executar(async () => {
      await this.api('POST', 'mensagens', { destino: this.destino(), texto: this.texto.trim() });
      this.texto = '';
      await this.carregar();
    });
  }

  notificar(id: string, excluir: boolean): Promise<void> {
    return this.executar(async () => {
      await this.api(excluir ? 'DELETE' : 'PUT', `notificacoes/${id}${excluir ? '' : '/lida'}`);
      await this.carregar();
    });
  }

  excluirTodas(): Promise<void> {
    if (!confirm('Excluir todas as notificações?')) return Promise.resolve();
    return this.executar(async () => {
      await this.api('DELETE', 'notificacoes');
      await this.carregar();
    });
  }

  lerTodas(): Promise<void> {
    return this.executar(async () => {
      await this.api('PUT', 'notificacoes/lidas');
      await this.carregar();
    });
  }

  criar(): Promise<void> {
    return this.executar(async () => {
      await this.api('POST', this.aba(), { tipo: this.tipo, titulo: this.titulo.trim(), descricao: this.descricao.trim() });
      this.titulo = '';
      this.descricao = '';
      await this.carregar();
    });
  }

  private async carregarRespostas(): Promise<void> {
    this.respostas.set(await this.api<Registro[]>('GET', `${this.aba()}/${this.selecionado()}/respostas`));
  }

  selecionar(id: string): Promise<void> {
    return this.executar(async () => {
      this.selecionado.set(id);
      this.respostas.set([]);
      this.texto = '';
      this.status = '';
      await this.carregarRespostas();
    });
  }

  responder(): Promise<void> {
    return this.executar(async () => {
      await this.api('POST', `${this.aba()}/${this.selecionado()}/respostas`, { texto: this.texto.trim(), ...(this.auth.isAdmin() && this.status ? { status: this.status } : {}) });
      this.texto = '';
      this.status = '';
      await this.carregar();
    });
  }
}
