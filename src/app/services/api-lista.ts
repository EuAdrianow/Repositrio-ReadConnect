import { AuthService } from './auth';

export async function listarApi<T>(auth: AuthService, rota: string): Promise<T[]> {
  const itens: T[] = [];
  const separador = rota.includes('?') ? '&' : '?';
  for (let pagina = 0; ; pagina++) {
    const lote = await auth.requisicao<T[]>('GET', `${rota}${separador}pagina=${pagina}&tamanho=100`);
    itens.push(...lote);
    if (lote.length < 100) return itens;
  }
}
