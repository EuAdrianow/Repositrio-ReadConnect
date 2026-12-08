import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth';
import { LeitorIntegrado } from '../comunidade/comunidade';

type PermissaoMensagens = 'TODOS' | 'SEGUIDOS' | 'NINGUEM';

@Component({
  standalone: true,
  imports: [FormsModule],
  templateUrl: './privacidade.html'
})
export class Privacidade {
  readonly auth = inject(AuthService);
  readonly ocupado = signal(false);
  readonly pronto = signal(false);
  readonly mensagem = signal('');
  readonly erro = signal('');
  readonly bloqueados = signal<LeitorIntegrado[]>([]);
  valor: PermissaoMensagens = 'TODOS';

  constructor() {
    if (!this.auth.isDemo()) void this.carregar();
  }

  private async executar(acao: () => Promise<void>): Promise<void> {
    if (this.ocupado() || this.auth.isDemo()) return;
    this.ocupado.set(true);
    this.erro.set('');
    this.mensagem.set('');
    try {
      await acao();
    } catch (erro) {
      this.erro.set(erro instanceof Error ? erro.message : 'Falha na operação.');
    } finally {
      this.ocupado.set(false);
    }
  }

  private async listarBloqueados(): Promise<void> {
    const itens: LeitorIntegrado[] = [];
    for (let pagina = 0; ; pagina++) {
      const lote = await this.auth.requisicao<LeitorIntegrado[]>('GET', `/comunidade/bloqueados?pagina=${pagina}&tamanho=100`);
      itens.push(...lote);
      if (lote.length < 100) break;
    }
    this.bloqueados.set(itens);
  }

  carregar(): Promise<void> {
    return this.executar(async () => {
      this.pronto.set(false);
      const dados = await this.auth.requisicao<{ permissaoMensagens: PermissaoMensagens }>('GET', '/comunidade/privacidade');
      this.valor = dados.permissaoMensagens;
      await this.listarBloqueados();
      this.pronto.set(true);
    });
  }

  salvar(): Promise<void> {
    return this.executar(async () => {
      await this.auth.requisicao('PUT', '/comunidade/privacidade', { permissaoMensagens: this.valor });
      this.mensagem.set('Preferências salvas.');
    });
  }

  desbloquear(id: number): Promise<void> {
    return this.executar(async () => {
      await this.auth.requisicao<void>('DELETE', `/comunidade/leitores/${id}/bloqueio`);
      await this.listarBloqueados();
      this.mensagem.set('Leitor desbloqueado.');
    });
  }
}
