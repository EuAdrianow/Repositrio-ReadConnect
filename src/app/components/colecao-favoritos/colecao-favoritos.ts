import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ObraFavorita } from '../../models/personalizacao';

@Component({
  selector: 'app-colecao-favoritos',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './colecao-favoritos.html',
  styleUrl: './colecao-favoritos.css'
})
export class ColecaoFavoritos {
  readonly favoritas = input.required<ObraFavorita[]>();
  readonly integrada = input(false);
}
