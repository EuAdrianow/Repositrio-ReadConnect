export type TipoUsuario = 'DEMO' | 'LEITOR' | 'ADMIN' | 'SUPER_ADMIN';

// Configuração do protótipo local; no backend, o proprietário será provisionado no servidor.
export const EMAIL_ADMIN_RAIZ = 'dridri2597@gmail.com';
export const EMAIL_DEMONSTRACAO = 'leitor@readconnect.com';

export function nomeTipoUsuario(tipo: TipoUsuario): string {
  switch (tipo) {
    case 'SUPER_ADMIN': return 'Administrador Raiz';
    case 'ADMIN': return 'Administrador';
    case 'LEITOR': return 'Leitor';
    case 'DEMO': return 'Visitante';
  }
}

export interface Usuario {
  id: number;
  nome: string;
  nickname: string;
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
  nickname: string;
  email: string;
  senha: string;
}

export interface DadosAtualizacaoPerfil {
  nome: string;
  nickname: string;
  biografia: string;
  fotoUrl: string;
}
