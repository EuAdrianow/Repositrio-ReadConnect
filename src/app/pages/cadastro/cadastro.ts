
import {
  Component,
  inject,
  signal,
  computed
} from '@angular/core';

import { FormsModule } from '@angular/forms';

import {
  Router,
  RouterLink
} from '@angular/router';

import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-cadastro',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink
  ],
  templateUrl: './cadastro.html',
  styleUrl: './cadastro.css'
})
export class Cadastro {

  private authService = inject(AuthService);
  private router = inject(Router);

  nome = signal('');
  nickname = signal('');
  email = signal('');
  senha = signal('');
  confirmarSenha = signal('');

  mostrarSenha = signal(false);
  mostrarConfirmacao = signal(false);

  carregando = signal(false);
  erro = signal('');

  senhaValida = computed(() =>
    this.senha().length >= 8 &&
    this.senha().length <= 128
  );

  senhasIguais = computed(() =>
    this.senha().length > 0 &&
    this.senha() === this.confirmarSenha()
  );

  formularioValido = computed(() =>
    /^[a-zA-Z0-9._]{3,30}$/.test(this.nickname().trim()) &&
    this.nome().trim().length >= 3 &&
    this.nome().trim().length <= 100 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      .test(this.email().trim()) &&
    this.senhaValida() &&
    this.senhasIguais()
  );

  async cadastrar(): Promise<void> {

    if (
      !this.formularioValido() ||
      this.carregando()
    ) {
      return;
    }

    this.erro.set('');
    this.carregando.set(true);

    try {

      await this.authService.cadastrar({
        nome: this.nome(),
          nickname: this.nickname(),
        email: this.email(),
        senha: this.senha()
      });

      await this.router.navigate(['/']);

    } catch (erro) {

      this.erro.set(
        erro instanceof Error
          ? erro.message
          : 'Não foi possível criar a conta.'
      );

    } finally {

      this.carregando.set(false);
    }
  }
}
