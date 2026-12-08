import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-conta-integrada',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './conta-integrada.html'
})
export class ContaIntegrada {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly ocupado = signal(false);
  readonly erro = signal('');
  readonly mensagem = signal('');
  nome = this.auth.usuario()?.nome ?? '';
  nickname = this.auth.usuario()?.nickname ?? '';
  biografia = this.auth.usuario()?.biografia ?? '';
  senhaAtual = '';
  novaSenha = '';
  senhaExclusao = '';
  confirmacao = '';

  private async executar(acao: () => Promise<void>): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.erro.set('');
    this.mensagem.set('');
    try {
      await acao();
    } catch (erro) {
      this.erro.set(erro instanceof Error ? erro.message : 'Falha na operação.');
    } finally {
      this.ocupado.set(false);
      this.senhaAtual = '';
      this.novaSenha = '';
      this.senhaExclusao = '';
    }
  }

  salvar(): Promise<void> {
    return this.executar(async () => {
      await this.auth.editar({ nome: this.nome, nickname: this.nickname, biografia: this.biografia });
      this.mensagem.set('Perfil atualizado.');
    });
  }

  alterarSenha(): Promise<void> {
    return this.executar(async () => {
      await this.auth.requisicao<void>('PUT', '/usuarios/me/senha', { senhaAtual: this.senhaAtual, novaSenha: this.novaSenha });
      this.auth.limpar();
      await this.router.navigate(['/login']);
    });
  }

  excluir(): Promise<void> {
    return this.executar(async () => {
      await this.auth.requisicao<void>('DELETE', '/usuarios/me', { senha: this.senhaExclusao, confirmacao: this.confirmacao });
      this.auth.limpar();
      await this.router.navigate(['/login']);
    });
  }

  sair(): Promise<void> {
    return this.executar(async () => {
      try {
        await this.auth.logout();
      } finally {
        await this.router.navigate(['/login']);
      }
    });
  }
}
