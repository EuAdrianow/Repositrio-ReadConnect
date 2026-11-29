
import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css'
})
export class Sidebar {

  menuPrincipal = [
    {
      nome: 'Início',
      icone: 'bi-house-door',
      rota: '/'
    },
    {
      nome: 'Biblioteca',
      icone: 'bi-book',
      rota: '/biblioteca'
    },
    {
      nome: 'Minhas análises',
      icone: 'bi-journal-text',
      rota: '/minhas-analises'
    },
    {
      nome: 'Meu perfil',
      icone: 'bi-person',
      rota: '/perfil'
    }
  ];

  menuComunidade = [
    {
      nome: 'Nova análise',
      icone: 'bi-pencil-square',
      rota: '/nova-analise'
    }
  ];
}
