import { Component, inject, signal, computed, effect, DestroyRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { AuthService } from '../../services/auth';
import { PermissaoService } from '../../services/permissao';
import { ChatService } from '../../services/chat';
import { listarApi } from '../../services/api-lista';

interface Contato { id: number; nome: string; nickname: string; foto_url?: string; fotoUrl?: string; naoLidas?: number; }
interface Mensagem { id: string; origem: number; destino: number; texto: string; data: string; }

@Component({ selector: 'app-chat-widget', standalone: true, imports: [FormsModule, DatePipe], templateUrl: './chat-widget.html', styleUrl: './chat-widget.css' })
export class ChatWidget {
  readonly auth = inject(AuthService);
  readonly permissao = inject(PermissaoService);
  readonly chat = inject(ChatService);
  readonly busca = signal('');
  readonly contatos = signal<Contato[]>([]);
  readonly pessoa = signal<Contato | null>(null);
  readonly mensagens = signal<Mensagem[]>([]);
  readonly total = signal(0);
  readonly permitido = signal(false);
  readonly erro = signal('');
  readonly ocupado = signal(false);
  texto = '';
  private versao = 0;
  readonly pessoas = computed(() => this.contatos().filter(u => `${u.nome} @${u.nickname}`.toLowerCase().includes(this.busca().trim().toLowerCase())));

  constructor() {
    effect(() => {
      const id = this.chat.selecionado();
      const aberto = this.chat.aberto();
      this.auth.usuarioId();
      this.pessoa.set(null);
      this.mensagens.set([]);
      this.permitido.set(false);
      void this.atualizar();
    });
    const timer = setInterval(() => void this.atualizar(), 5000);
    inject(DestroyRef).onDestroy(() => { clearInterval(timer); this.versao++; this.chat.aberto.set(false); this.chat.selecionado.set(null); });
  }

  async atualizar(): Promise<void> {
    if (!this.permissao.podeInteragir()) return;
    const versao = ++this.versao;
    const id = this.chat.selecionado();
    try {
      const [contatos, total] = await Promise.all([
        listarApi<Contato>(this.auth, '/comunicacao/conversas'),
        this.auth.requisicao<{ quantidade: number }>('GET', '/comunicacao/mensagens/nao-lidas')
      ]);
      if (versao !== this.versao) return;
      this.erro.set('');
      this.contatos.set(contatos);
      this.total.set(total.quantidade);
      if (!this.chat.aberto() || id === null) return;
      const [pessoa, mensagens, permissao] = await Promise.all([
        this.auth.requisicao<Contato>('GET', `/comunidade/leitores/${id}`),
        this.auth.requisicao<Mensagem[]>('GET', `/comunicacao/mensagens/${id}?tamanho=100`),
        this.auth.requisicao<{ podeEnviarMensagem: boolean }>('GET', `/comunidade/leitores/${id}/permissao-mensagem`)
      ]);
      if (versao !== this.versao) return;
      this.pessoa.set(pessoa);
      this.mensagens.set(mensagens.reverse());
      this.permitido.set(permissao.podeEnviarMensagem);
      await this.auth.requisicao('PUT', `/comunicacao/mensagens/${id}/lidas`);
      if (versao === this.versao) {
        this.contatos.update(itens => itens.map(u => u.id === id ? { ...u, naoLidas: 0 } : u));
        this.total.update(n => Math.max(0, n - (contatos.find(u => u.id === id)?.naoLidas ?? 0)));
      }
    } catch (e) {
      if (versao === this.versao) { this.erro.set(e instanceof Error ? e.message : 'Conversa indisponível.'); this.permitido.set(false); this.mensagens.set([]); }
    }
  }

  abrir(id: number): void {
    this.texto = '';
    this.erro.set('');
    this.pessoa.set(null);
    this.mensagens.set([]);
    this.chat.abrir(id);
  }

  async enviar(): Promise<void> {
    const id = this.chat.selecionado();
    if (id === null || !this.texto.trim() || this.ocupado() || !this.permitido()) return;
    this.ocupado.set(true);
    try {
      await this.auth.requisicao('POST', '/comunicacao/mensagens', { destino: id, texto: this.texto.trim() });
      this.texto = '';
      this.erro.set('');
      await this.atualizar();
    } catch (e) { this.erro.set(e instanceof Error ? e.message : 'Falha ao enviar.'); }
    finally { this.ocupado.set(false); }
  }
}
