export interface ObraFavorita {
  id: number;
  titulo: string;
  autor: string;
  capaUrl: string;
}

export interface Personalizacao {
  bannerUrl: string;
  favoritas: ObraFavorita[];
}
