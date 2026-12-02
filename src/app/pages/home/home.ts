import { nomeTipoObra, iconeTipoObra } from '../../models/obra';

import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AnaliseService } from '../../services/analise';
import {
  ReviewCard
} from '../../components/review-card/review-card';

import { ObraService } from '../../services/obra';
import { AuthService } from '../../services/auth';

import { UsuarioService } from '../../services/usuario';
import { PermissaoService } from '../../services/permissao';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, ReviewCard],
  templateUrl: './home.html',
  styleUrl: './home.css'
})
export class Home {

  readonly nomeTipoObra = nomeTipoObra;
  readonly iconeTipoObra = iconeTipoObra;

  readonly permissao = inject(PermissaoService);

  private obraService = inject(ObraService);

  private analiseService = inject(AnaliseService);

  private authService = inject(AuthService);

  private usuarioService = inject(UsuarioService);

  primeiroNome = computed(() => {

    const nome = this.authService.usuario()?.nome;

    return nome?.trim().split(/\s+/)[0]
      ?? 'Leitor';
  });

  totalLeitores = computed(() =>
    this.usuarioService.listar().filter(usuario => usuario.tipo !== 'DEMO').length
  );

  analisesRecentes = computed(() =>
    [...this.analiseService.analises()]
      .sort((a, b) =>
        new Date(b.dataPublicacao).getTime() -
        new Date(a.dataPublicacao).getTime()
      )
      .slice(0, 3)
  );

  obterTituloObra(id: number): string {

    return this.obraService.buscarPorId(id)?.titulo
      ?? 'Obra indisponível';
  }

  obras = this.obraService.obras;

  totalObras = computed(() =>
    this.obras().length
  );

  totalTipos = computed(() => new Set(this.obras().map(obra => obra.tipo)).size);

  totalAnalises = computed(() => this.analiseService.analises().length);

  obrasDestaque = computed(() =>
    [...this.obras()]
      .sort((a, b) =>
        b.quantidadeAnalises - a.quantidadeAnalises
      )
      .slice(0, 3)
  );

  obrasRecentes = computed(() =>
    [...this.obras()]
      .sort((a, b) =>
        new Date(b.dataCadastro).getTime() -
        new Date(a.dataCadastro).getTime()
      )
      .slice(0, 3)
  );

  obterCorCapa(id: number): string {
    const cores = [
      '#ded3b7',
      '#536c87',
      '#a6b59a',
      '#d9e4df',
      '#b56f50',
      '#e3ded3'
    ];

    return cores[(id - 1) % cores.length];
  }

  obterCorTexto(id: number): string {
    const indice = (id - 1) % 6;

    return indice === 1 || indice === 4
      ? '#ffffff'
      : '#253c33';
  }
}
