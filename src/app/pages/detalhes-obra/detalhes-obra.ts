
import {
  Component,
  computed,
  inject,
  signal
} from '@angular/core';

import {
  ActivatedRoute,
  RouterLink
} from '@angular/router';

import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import { ObraService } from '../../services/obra';
import { AnaliseService } from '../../services/analise';

import {
  ReviewCard
} from '../../components/review-card/review-card';
import { PermissaoService } from '../../services/permissao';

@Component({
  selector: 'app-detalhes-obra',
  standalone: true,
  imports: [
    RouterLink,
    ReviewCard
  ],
  templateUrl: './detalhes-obra.html',
  styleUrl: './detalhes-obra.css'
})
export class DetalhesObra {

  readonly permissao = inject(PermissaoService);
  private route = inject(ActivatedRoute);
  private obraService = inject(ObraService);
  private analiseService = inject(AnaliseService);

  obraId = signal(0);

  obra = computed(() =>
    this.obraService.buscarPorId(this.obraId())
  );

  analises = computed(() =>
    this.analiseService
      .listarPorObra(this.obraId())
      .sort((a, b) =>
        new Date(b.dataPublicacao).getTime() -
        new Date(a.dataPublicacao).getTime()
      )
  );

  estrelas = [1, 2, 3, 4, 5];

  constructor() {

    this.route.paramMap
      .pipe(takeUntilDestroyed())
      .subscribe(params => {

        const id = Number(params.get('id'));

        this.obraId.set(id);
      });
  }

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
