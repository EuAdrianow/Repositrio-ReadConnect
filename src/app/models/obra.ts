export interface Obra {
  id: number;
  titulo: string;
  autor: string;
  tipo: 'LIVRO' | 'ARTIGO';
  categoria: string;
  descricao: string;
  capaUrl: string;
  avaliacao: number;
  quantidadeAnalises: number;
  dataCadastro: string;
}