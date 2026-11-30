export type TipoUsuario = 'DEMO' | 'LEITOR' | 'ADMIN';

export interface Usuario {
  id: number;
  nome: string;
  email: string;
  fotoUrl: string;
  biografia: string;
  dataCadastro: string;
  tipo: TipoUsuario;
}

export interface DadosLogin {
  email: string;
  senha: string;
}

export interface DadosCadastro {
  nome: string;
  email: string;
  senha: string;
}

export interface DadosAtualizacaoPerfil {
  nome: string;
  biografia: string;
  fotoUrl: string;
}
