import { Component, inject, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ComunidadeService, TIPOS_SUGESTAO, STATUS_SUGESTAO } from '../../services/comunidade';
import { PermissaoService } from '../../services/permissao';
import { UsuarioService } from '../../services/usuario';
import { TIPOS_OBRA, TipoObra } from '../../models/obra';
@Component({ selector: 'app-sugestoes', standalone: true, imports: [FormsModule, DatePipe, RouterLink], templateUrl: './sugestoes.html' })
export class Sugestoes {
  readonly service = inject(ComunidadeService);
  readonly permissao = inject(PermissaoService);
  private usuarios = inject(UsuarioService);
  readonly tipos = TIPOS_SUGESTAO;
  readonly statuses = STATUS_SUGESTAO;
  readonly minhas = this.service.minhasSugestoes;
  readonly todas = this.service.todasSugestoes;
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
  readonly tiposObra = TIPOS_OBRA;
  obraTitulo = '';
  autor = '';
  tipoObra: TipoObra = 'LIVRO';
  categoria = '';
  referencia = '';
  nome(id: number): string { return this.usuarios.buscarPorId(id)?.nome ?? 'Leitor indisponível'; }
  executar(fn: () => void): void { this.erro = this.sucesso = ''; try {
    fn();
    this.sucesso = 'Operação concluída.';
  }
  catch (e) {
    this.erro = e instanceof Error ? e.message : 'Não foi possível salvar.';
  } }
  enviar(): void { this.executar(() => { this.service.enviarSugestao({ tipo: this.tipo, titulo: this.titulo, descricao: this.descricao, obra: { titulo: this.obraTitulo, autor: this.autor, tipo: this.tipoObra, categoria: this.categoria, referencia: this.referencia } }); this.obraTitulo = this.autor = this.categoria = this.referencia = ''; this.titulo = this.descricao = ''; }); }
  abrir(id: string, status: string): void { this.aberto = id; this.status = status; this.resposta = ''; }
  atualizar(id: string): void { this.executar(() => { this.service.avaliarSugestao(id, this.status, this.resposta); this.aberto = this.resposta = ''; }); }
  excluir(id: string): void { if (window.confirm('Excluir esta sugestão?'))
    this.executar(() => this.service.excluirSugestao(id)); }
}
