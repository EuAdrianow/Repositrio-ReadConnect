import { RecursosModeracao } from '../../components/recursos-moderacao/recursos-moderacao';
import { Component, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    RecursosModeracao
  ],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login {
  private authService = inject(AuthService);
  private router = inject(Router);
  email = signal('');
  senha = signal('');
  mostrarSenha = signal(false);
  carregando = signal(false);
  erro = signal('');
  formularioValido = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    .test(this.email().trim()) &&
    this.senha().length > 0 &&
    this.senha().length <= 128);
  alternarSenha(): void {
    this.mostrarSenha.update(valor => !valor);
  }
  async entrar(): Promise<void> {
    if (!this.formularioValido() ||
      this.carregando()) {
      return;
    }
    this.erro.set('');
    this.carregando.set(true);
    try {
      await this.authService.login({
        email: this.email(),
        senha: this.senha()
      });
      await this.router.navigate(['/']);
    }
    catch (erro) {
      this.erro.set(erro instanceof Error
        ? erro.message
        : 'Não foi possível entrar.');
    }
    finally {
      this.carregando.set(false);
    }
  }
  async preencherDemonstracao(): Promise<void> {
    if (this.carregando()) return;
    this.carregando.set(true);
    this.erro.set('');
    try {
      await this.authService.demo();
      await this.router.navigate(['/']);
    } catch (erro) {
      this.erro.set(erro instanceof Error ? erro.message : 'Não foi possível entrar.');
    } finally {
      this.carregando.set(false);
    }
  }
}
