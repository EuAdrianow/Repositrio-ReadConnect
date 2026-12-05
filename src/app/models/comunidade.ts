import { TipoObra } from './obra';
export interface Resposta {
  autorId: number;
  texto: string;
  data: string;
}
export interface Sugestao {
  id: string;
  usuarioId: number;
  tipo: string;
  titulo: string;
  descricao: string;
  status: string;
  data: string;
  statusAtualizadoEm?: string;
  respostas: Resposta[];
  obra?: {
    titulo: string;
    autor: string;
    tipo: TipoObra;
    categoria: string;
    referencia: string;
  };
}
export interface Chamado {
  id: string;
  usuarioId: number;
  tipo: string;
  titulo: string;
  descricao: string;
  status: string;
  data: string;
  statusAtualizadoEm?: string;
  respostas: Resposta[];
}
export interface Vinculo {
  origem: number;
  destino: number;
  data?: string;
}
export interface Mensagem {
  id: string;
  origem: number;
  destino: number;
  texto: string;
  data: string;
  lida: boolean;
}
