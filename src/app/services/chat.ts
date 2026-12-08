import { Injectable, inject, signal } from '@angular/core';
import { AuthService } from './auth';

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly auth = inject(AuthService);
  readonly aberto = signal(false);
  readonly selecionado = signal<number | null>(null);

  abrir(id: number): void {
    if (!this.auth.autenticado() || this.auth.isDemo()) return;
    this.selecionado.set(id);
    this.aberto.set(true);
  }
}
