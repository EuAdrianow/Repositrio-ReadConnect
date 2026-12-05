import { Component, inject, input, signal, effect } from '@angular/core';
import { ImagemAnaliseService } from '../../services/imagem-analise';
@Component({ selector: 'app-image-gallery', standalone: true, templateUrl: './image-gallery.html', styleUrl: './image-gallery.css' })
export class ImageGallery {
  private storage = inject(ImagemAnaliseService);
  ids = input.required<string[]>();
  readonly urls = signal<{
    id: string;
    url: string;
  }[]>([]);
  readonly erro = signal(false);
  readonly ampliada = signal('');
  constructor() { effect(onCleanup => { const ids = this.ids(); let ativo = true; const urls: string[] = []; this.urls.set([]); this.erro.set(false); this.ampliada.set(''); onCleanup(() => { ativo = false; urls.forEach(u => URL.revokeObjectURL(u)); }); void Promise.all(ids.slice(0, 3).map(async (id) => { try {
    const blob = await this.storage.carregar(id);
    if (!ativo)
      return null;
    if (!blob) {
      this.erro.set(true);
      return null;
    }
    const url = URL.createObjectURL(blob);
    urls.push(url);
    return { id, url };
  }
  catch {
    if (ativo)
      this.erro.set(true);
    return null;
  } })).then(itens => { if (ativo)
    this.urls.set(itens.filter((v): v is {
      id: string;
      url: string;
    } => v !== null)); }); }); }
}
