import { Injectable, inject, signal } from '@angular/core';
import { AuthService } from './auth';

export type TipoMidia = 'FOTO' | 'BANNER' | 'CAPA' | 'ANEXO';
interface Autorizacao { id: string; url: string; headers: Record<string, string[]>; }

@Injectable({ providedIn: 'root' })
export class MidiaService {
  private readonly auth = inject(AuthService);
  readonly habilitado = signal(false);

  async consultar(): Promise<boolean> {
    const resposta = await this.auth.requisicao<{ habilitado: boolean }>('GET', '/midia/disponibilidade');
    this.habilitado.set(resposta.habilitado);
    return resposta.habilitado;
  }

  validar(tipo: TipoMidia, arquivo: File): void {
    const limite = (tipo === 'FOTO' ? 1 : 5) * 1024 * 1024;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type) || arquivo.size < 1 || arquivo.size > limite) {
      throw new Error(`Selecione JPG, PNG ou WEBP de até ${limite / 1024 / 1024} MB.`);
    }
  }

  async enviar(tipo: TipoMidia, alvoId: number, arquivo: File): Promise<string> {
    this.validar(tipo, arquivo);
    const inicio = await this.auth.requisicao<Autorizacao>('POST', '/midia/uploads', {
      tipo, alvoId, contentType: arquivo.type, bytes: arquivo.size
    });
    const headers = new Headers();
    for (const [nome, valores] of Object.entries(inicio.headers)) {
      if (!['host', 'content-length'].includes(nome.toLowerCase())) headers.set(nome, valores.join(','));
    }
    if (!headers.has('Content-Type')) headers.set('Content-Type', arquivo.type);
    const resposta = await fetch(inicio.url, { method: 'PUT', headers, body: arquivo, credentials: 'omit' });
    if (!resposta.ok) throw new Error('Falha ao enviar imagem ao S3. Verifique a configuração do armazenamento.');
    const resultado = await this.auth.requisicao<{ url: string }>('POST', `/midia/uploads/${inicio.id}/confirmar`);
    return resultado.url;
  }

  async remover(tipo: TipoMidia, alvoId: number, url?: string): Promise<void> {
    const id = url?.split('/').pop();
    await this.auth.requisicao('DELETE', `/midia/${tipo}/${alvoId}${id ? '?id=' + encodeURIComponent(id) : ''}`);
  }
}
