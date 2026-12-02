export const TIPOS_OBRA = [
  { valor: 'LIVRO', nome: 'Livro', icone: 'bi-book-half' },
  { valor: 'ARTIGO', nome: 'Artigo', icone: 'bi-file-earmark-text' },
  { valor: 'MANGA', nome: 'Mangá', icone: 'bi-book' },
  { valor: 'MANHWA', nome: 'Manhwa', icone: 'bi-book' },
  { valor: 'MANHUA', nome: 'Manhua', icone: 'bi-book' },
  { valor: 'HQ', nome: 'História em quadrinhos', icone: 'bi-journal-richtext' },
  { valor: 'LIGHT_NOVEL', nome: 'Light novel', icone: 'bi-book-half' },
  { valor: 'TRABALHO_ACADEMICO', nome: 'Trabalho acadêmico', icone: 'bi-mortarboard' },
  { valor: 'CONTO', nome: 'Conto', icone: 'bi-journal-text' },
  { valor: 'POESIA', nome: 'Poesia', icone: 'bi-feather' },
  { valor: 'WEB_NOVEL', nome: 'Web novel', icone: 'bi-globe' },
  { valor: 'OUTRO', nome: 'Outros', icone: 'bi-collection' },
] as const;

export type TipoObra = typeof TIPOS_OBRA[number]['valor'];

export function nomeTipoObra(tipo: TipoObra): string {
  return TIPOS_OBRA.find(item => item.valor === tipo)?.nome ?? 'Outros';
}

export function iconeTipoObra(tipo: TipoObra): string {
  return TIPOS_OBRA.find(item => item.valor === tipo)?.icone ?? 'bi-collection';
}

export function tipoObraValido(tipo: unknown): tipo is TipoObra {
  return TIPOS_OBRA.some(item => item.valor === tipo);
}

export const CATEGORIAS_OBRA = [
  'Ação', 'Aventura', 'Biografia', 'Ciência', 'Comédia', 'Drama', 'Educação',
  'Fantasia', 'Ficção', 'Ficção científica', 'Filosofia', 'História', 'Literatura',
  'Mistério', 'Mitologia', 'Romance', 'Suspense', 'Tecnologia', 'Terror'
];

export interface Obra {
  id: number;
  titulo: string;
  autor: string;
  tipo: TipoObra;
  categoria: string;
  descricao: string;
  capaUrl: string;
  avaliacao: number;
  quantidadeAnalises: number;
  dataCadastro: string;
}
