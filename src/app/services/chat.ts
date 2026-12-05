import { Injectable, inject, signal, effect } from '@angular/core';
import { AuthService } from './auth';
import { ComunidadeService } from './comunidade';
import { PermissaoService } from './permissao';
@Injectable({ providedIn: 'root' })
export class ChatService {
  private auth = inject(AuthService);
  private comunidade = inject(ComunidadeService);
  private permissao = inject(PermissaoService);
  readonly aberto = signal(false);
  readonly selecionado = signal<number | null>(null);
  constructor() { effect(() => { this.auth.usuarioId(); this.aberto.set(false); this.selecionado.set(null); }); }
  abrir(id: number): void { this.permissao.exigirInteracao(); this.comunidade.marcarLidas(id); this.selecionado.set(id); this.aberto.set(true); }
}
