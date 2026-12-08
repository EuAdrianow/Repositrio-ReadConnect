import { AuthService } from './auth';
import { listarApi } from './api-lista';

export interface RespostaRegistro {
  autorId: number;
  texto: string;
  data: string;
}
export interface RegistroApi {
  id: string;
  usuarioId: number;
  tipo: string;
  titulo: string;
  descricao: string;
  status: string;
  data: string;
  obra?: { titulo: string; autor: string; tipo: string; categoria: string; referencia: string };
  respostas: RespostaRegistro[];
}
interface RegistroBruto extends Omit<RegistroApi, 'usuarioId' | 'obra' | 'respostas'> {
  usuario_id: number;
  obra?: RegistroApi['obra'] | string | null;
}
interface RespostaBruta extends Omit<RespostaRegistro, 'autorId'> { autor_id: number; }

export async function listarRegistros(auth: AuthService, rota: string, todos = false): Promise<RegistroApi[]> {
  const registros = await listarApi<RegistroBruto>(auth, `/comunicacao/${rota}?todos=${todos}`);
  return Promise.all(registros.map(async r => {
    let obra: RegistroApi['obra'];
    try { obra = typeof r.obra === 'string' ? JSON.parse(r.obra) : r.obra ?? undefined; }
    catch { obra = undefined; }
    const respostas = await auth.requisicao<RespostaBruta[]>('GET', `/comunicacao/${rota}/${r.id}/respostas`);
    return { ...r, usuarioId: r.usuario_id, obra, respostas: respostas.map(v => ({ ...v, autorId: v.autor_id })) };
  }));
}
