export interface Analise {
  id: number;
  usuarioId: number;
  obraId: number;
  titulo: string;
  conteudo: string;
  nota: number;
  quantidadeCurtidas: number;
  quantidadeComentarios: number;
  dataPublicacao: string;
  dataAtualizacao?: string;
  imagens?: string[];
  curtidaPorMim?: boolean;
}
