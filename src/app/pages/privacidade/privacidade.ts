import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PrivacidadeService, PermissaoMensagens } from '../../services/privacidade';
@Component({ selector: 'app-privacidade', standalone: true, imports: [FormsModule], templateUrl: './privacidade.html' })
export class Privacidade {
  readonly service = inject(PrivacidadeService);
  valor: PermissaoMensagens = this.service.atual();
  mensagem = signal('');
  erro = signal('');
  salvar(): void { this.erro.set(''); this.mensagem.set(''); try {
    this.service.salvar(this.valor);
    this.mensagem.set('Preferências salvas.');
  }
  catch (e) {
    this.erro.set(e instanceof Error ? e.message : 'Não foi possível salvar.');
  } }
}
