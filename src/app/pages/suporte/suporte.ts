import { Component, inject, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ComunidadeService, TIPOS_CHAMADO, STATUS_CHAMADO } from '../../services/comunidade';
import { PermissaoService } from '../../services/permissao';
import { UsuarioService } from '../../services/usuario';
@Component({ selector: 'app-suporte', standalone: true, imports: [FormsModule, DatePipe, RouterLink], templateUrl: './suporte.html' })
export class Suporte {
  readonly service = inject(ComunidadeService);
  readonly permissao = inject(PermissaoService);
  private usuarios = inject(UsuarioService);
  readonly tipos = TIPOS_CHAMADO;
  readonly statuses = STATUS_CHAMADO;
  readonly minhas = this.service.meusChamados;
  readonly todas = this.service.todosChamados;
  readonly admin = signal(false);
  readonly itens = computed(() => this.admin() && this.permissao.isAdmin() ? this.todas() : this.minhas());
  tipo = this.tipos[0];
  titulo = '';
  descricao = '';
  erro = '';
  sucesso = '';
  aberto = '';
  resposta = '';
  status = '';
  nome(id: number): string { return this.usuarios.buscarPorId(id)?.nome ?? 'Leitor indisponível'; }
  executar(fn: () => void): void { this.erro = this.sucesso = ''; try {
    fn();
    this.sucesso = 'Operação concluída.';
  }
  catch (e) {
    this.erro = e instanceof Error ? e.message : 'Não foi possível salvar.';
  } }
  enviar(): void { this.executar(() => { this.service.abrirChamado(this.tipo, this.titulo, this.descricao); this.titulo = this.descricao = ''; }); }
  abrir(id: string, status: string): void { this.aberto = id; this.status = status; this.resposta = ''; }
  atualizar(id: string): void { this.executar(() => { this.service.responderChamado(id, this.resposta, this.status); this.aberto = this.resposta = ''; }); }
  responder(id: string): void { this.executar(() => { this.service.responderChamado(id, this.resposta); this.aberto = ''; this.resposta = ''; }); }
}
