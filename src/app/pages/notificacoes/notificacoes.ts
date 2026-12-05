import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { NotificacaoService } from '../../services/notificacao';
@Component({ selector: 'app-notificacoes', standalone: true, imports: [RouterLink, DatePipe], templateUrl: './notificacoes.html' })
export class Notificacoes {
  readonly service = inject(NotificacaoService);
  erro = '';
  marcarTodas(): void { this.marcar(this.service.itens().map(n => n.id)); }
  marcar(ids: string[]): void {
    try {
      this.service.marcar(ids);
      this.erro = '';
    }
    catch (e) {
      this.erro = e instanceof Error ? e.message : 'Não foi possível salvar.';
    }
  }
  excluir(id: string): void { this.remover([id]); }
  excluirTodas(): void {
    const ids = this.service.itens().map(n => n.id);
    if (!ids.length || !window.confirm('Excluir todas as notificações? Essa ação não poderá ser desfeita.'))
      return;
    this.remover(ids);
  }
  private remover(ids: string[]): void {
    try {
      this.service.excluir(ids);
      this.erro = '';
    }
    catch (e) {
      this.erro = e instanceof Error ? e.message : 'Não foi possível excluir as notificações.';
    }
  }
}
