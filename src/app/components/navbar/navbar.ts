
import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NotificacaoService } from '../../services/notificacao';
import { AuthService } from '../../services/auth';
import { PermissaoService } from '../../services/permissao';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, FormsModule],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css'
})
export class Navbar {

  readonly notificacoes = inject(NotificacaoService);
  readonly permissao = inject(PermissaoService);

  readonly authService = inject(AuthService);

  private router = inject(Router);

  usuario = this.authService.usuario;

  iniciais = this.authService.iniciais;

  sair(): void {

    this.authService.logout();

    this.router.navigate(['/login']);
  }

  pesquisa = '';
  notificacoesAbertas = false;
  perfilAberto = false;

  pesquisar(): void {
    const termo = this.pesquisa.trim();

    if (!termo) {
      return;
    }

    this.router.navigate(['/biblioteca'], {
      queryParams: { pesquisa: termo }
    });

    this.pesquisa = '';
    this.perfilAberto = false;
    this.notificacoesAbertas = false;
  }

  alternarNotificacoes(): void {
    this.notificacoesAbertas = !this.notificacoesAbertas;
    this.perfilAberto = false;
  }

  alternarPerfil(): void {
    this.perfilAberto = !this.perfilAberto;
    this.notificacoesAbertas = false;
  }

  fecharMenus(): void {
    this.perfilAberto = false;
    this.notificacoesAbertas = false;
  }
}
