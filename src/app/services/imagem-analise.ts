import { Injectable, inject } from '@angular/core';
import { PermissaoService } from './permissao';
@Injectable({ providedIn: 'root' })
export class ImagemAnaliseService {
  private permissao = inject(PermissaoService);
  private abrir(): Promise<IDBDatabase> { return new Promise((resolve, reject) => { const req = indexedDB.open('readconnect_imagens_v1', 1); req.onupgradeneeded = () => { req.result.createObjectStore('imagens'); }; req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); req.onblocked = () => reject(new Error('Armazenamento de imagens bloqueado.')); }); }
  private async executar<T>(modo: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> { const db = await this.abrir(); try {
    return await new Promise<T>((resolve, reject) => { const tx = db.transaction('imagens', modo), req = fn(tx.objectStore('imagens')); tx.oncomplete = () => resolve(req.result); tx.onerror = () => reject(tx.error ?? req.error); tx.onabort = () => reject(tx.error ?? new Error('Operação cancelada.')); });
  }
  finally {
    db.close();
  } }
  async preparar(file: File): Promise<Blob> { this.permissao.exigirInteracao(); if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024 || file.size === 0)
    throw new Error('Use JPG, PNG ou WEBP de até 5 MB por imagem.'); const bitmap = await createImageBitmap(file); bitmap.close(); return file; }
  async salvar(blob: Blob): Promise<string> { this.permissao.exigirInteracao(); const id = crypto.randomUUID(); await this.executar('readwrite', s => s.add(blob, id)); return id; }
  async carregar(id: string): Promise<Blob | undefined> { if (!this.permissao.podeLer())
    return undefined; return this.executar('readonly', s => s.get(id)); }
  async excluir(id: string): Promise<void> { this.permissao.exigirInteracao(); await this.executar('readwrite', s => s.delete(id)); }
}
