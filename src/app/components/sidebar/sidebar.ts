
import {
  Component,
  computed,
  inject
} from '@angular/core';

import {
  RouterLink,
  RouterLinkActive
} from '@angular/router';

import { PermissaoService } from '../../services/permissao';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive
  ],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css'
})
export class Sidebar {

  readonly permissao = inject(PermissaoService);

  readonly menuPrincipal = computed(() => [

    {
      nome: 'Início',
      icone: 'bi-house-door',
      rota: '/',
      visivel: true
    },
    {
      nome: 'Biblioteca',
      icone: 'bi-book',
      rota: '/biblioteca',
      visivel: true
    },
    {
      nome: 'Minhas análises',
      icone: 'bi-journal-text',
      rota: '/minhas-analises',
      visivel: this.permissao.podeInteragir()
    },
    {
      nome: 'Meu perfil',
      icone: 'bi-person',
      rota: '/perfil',
      visivel: this.permissao.podeEditarPerfil()
    }

  ].filter(item => item.visivel));

  readonly menuComunidade = computed(() => [
    { nome: 'Comunidade', icone: 'bi-people', rota: '/comunidade', visivel: true },
    { nome: 'Sugestões', icone: 'bi-lightbulb', rota: '/sugestoes', visivel: true },

    {
      nome: 'Nova análise',
      icone: 'bi-pencil-square',
      rota: '/nova-analise',
      visivel: this.permissao.podePublicarAnalises()
    },
    {
      nome: 'Criar minha conta',
      icone: 'bi-person-plus',
      rota: '/cadastro',
      visivel: this.permissao.isDemo()
    }

  ].filter(item => item.visivel));
}