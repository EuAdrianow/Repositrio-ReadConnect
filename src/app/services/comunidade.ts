import { Injectable, inject, signal, computed, effect, untracked } from '@angular/core';
import { AuthService } from './auth';
import { PermissaoService } from './permissao';
import { UsuarioService } from './usuario';
import { Sugestao, Chamado, Vinculo, Mensagem } from '../models/comunidade';
import { PrivacidadeService } from './privacidade';
import { tipoObraValido } from '../models/obra';
export const TIPOS_SUGESTAO = ['Nova obra', 'Nova categoria', 'Nova funcionalidade', 'Melhoria de funcionalidade', 'Melhoria visual', 'Outros'];
export const STATUS_SUGESTAO = ['Pendente', 'Em análise', 'Aprovada', 'Implementada', 'Rejeitada'];
export const TIPOS_CHAMADO = ['Problema técnico', 'Minha conta', 'Denunciar conteúdo', 'Denunciar usuário', 'Outros'];
export const STATUS_CHAMADO = ['Aberto', 'Em atendimento', 'Resolvido'];
interface Dados {
  sugestoes: Sugestao[];
  chamados: Chamado[];
  seguidores: Vinculo[];
  bloqueios: Vinculo[];
  mensagens: Mensagem[];
}
@Injectable({ providedIn: 'root' })
export class ComunidadeService {
  private auth = inject(AuthService);
  private permissao = inject(PermissaoService);
  private usuarios = inject(UsuarioService);
  private privacidade = inject(PrivacidadeService);
  private chave = 'readconnect_comunidade_v1';
  private estado = signal<Dados>(this.carregar());
  constructor() { effect(() => { this.auth.usuarioId(); untracked(() => this.estado.set(this.carregar())); }); }
  private carregar(): Dados { const vazio: Dados = { sugestoes: [], chamados: [], seguidores: [], bloqueios: [], mensagens: [] }; try {
    const d = JSON.parse(localStorage.getItem(this.chave) || 'null');
    if (d && Object.keys(vazio).every(k => Array.isArray(d[k])))
      return d;
  }
  catch { } return vazio; }
  private salvar(d: Dados): void { localStorage.setItem(this.chave, JSON.stringify(d)); this.estado.set(d); }
  excluirDoProprietario(id: number): void {
    if (this.ator() !== id)
      throw new Error('Operação não autorizada.');
    const e = this.carregar();
    this.salvar({ ...e, seguidores: e.seguidores.filter(v => v.origem !== id && v.destino !== id), bloqueios: e.bloqueios.filter(v => v.origem !== id && v.destino !== id), mensagens: e.mensagens.filter(m => m.destino !== id), sugestoes: e.sugestoes.map(s => s.usuarioId === id ? { ...s, usuarioId: 0, respostas: s.respostas.map(r => r.autorId === id ? { ...r, autorId: 0 } : r) } : { ...s, respostas: s.respostas.map(r => r.autorId === id ? { ...r, autorId: 0 } : r) }), chamados: e.chamados.map(s => ({ ...s, usuarioId: s.usuarioId === id ? 0 : s.usuarioId, respostas: s.respostas.map(r => r.autorId === id ? { ...r, autorId: 0 } : r) })) });
  }
  private ator(): number { this.permissao.exigirInteracao(); return this.auth.obterUsuarioId(); }
  private texto(v: string, min: number, max: number): string { const t = v.trim(); if (t.length < min || t.length > max)
    throw new Error(`Informe um texto entre ${min} e ${max} caracteres.`); return t; }
  private destino(id: number): number { const eu = this.ator(); const u = this.usuarios.buscarPorId(id); if (!u || u.tipo === 'DEMO' || id === eu)
    throw new Error('Leitor inválido.'); return eu; }
  readonly minhasSugestoes = computed(() => this.permissao.podeInteragir() ? this.estado().sugestoes.filter(s => s.usuarioId === this.auth.usuarioId()) : []);
  readonly meusChamados = computed(() => this.permissao.podeInteragir() ? this.estado().chamados.filter(s => s.usuarioId === this.auth.usuarioId()) : []);
  readonly todasSugestoes = computed(() => this.permissao.isAdmin() ? this.estado().sugestoes : []);
  readonly todosChamados = computed(() => this.permissao.isAdmin() ? this.estado().chamados : []);
  enviarSugestao(d: Pick<Sugestao, 'tipo' | 'titulo' | 'descricao' | 'obra'>): void { const usuarioId = this.ator(); if (!TIPOS_SUGESTAO.includes(d.tipo))
    throw new Error('Tipo inválido.'); let obra: Sugestao['obra']; if (d.tipo === 'Nova obra') {
    const o = d.obra;
    if (!o || !tipoObraValido(o.tipo))
      throw new Error('Informe os dados da obra.');
    const referencia = o.referencia.trim();
    if (referencia && !/^https?:\/\//i.test(referencia))
      throw new Error('Informe um link HTTP ou HTTPS.');
    obra = { titulo: this.texto(o.titulo, 1, 200), autor: this.texto(o.autor, 1, 150), tipo: o.tipo, categoria: this.texto(o.categoria, 1, 100), referencia: this.texto(referencia, 0, 500) };
  } const s: Sugestao = { id: crypto.randomUUID(), usuarioId, tipo: d.tipo, titulo: this.texto(d.titulo, 5, 120), descricao: this.texto(d.descricao, 20, 3000), obra, status: 'Pendente', data: new Date().toISOString(), respostas: [] }; const e = this.estado(); this.salvar({ ...e, sugestoes: [s, ...e.sugestoes] }); }
  excluirSugestao(id: string): void { const eu = this.ator(); const e = this.estado(); if (!e.sugestoes.some(s => s.id === id && s.usuarioId === eu && s.status === 'Pendente'))
    throw new Error('Sugestão não pode ser excluída.'); this.salvar({ ...e, sugestoes: e.sugestoes.filter(s => s.id !== id) }); }
  abrirChamado(tipo: string, titulo: string, descricao: string): void { const usuarioId = this.ator(); if (!TIPOS_CHAMADO.includes(tipo))
    throw new Error('Categoria inválida.'); const c: Chamado = { id: crypto.randomUUID(), usuarioId, tipo, titulo: this.texto(titulo, 5, 120), descricao: this.texto(descricao, 20, 3000), status: 'Aberto', data: new Date().toISOString(), respostas: [] }; const e = this.estado(); this.salvar({ ...e, chamados: [c, ...e.chamados] }); }
  avaliarSugestao(id: string, status: string, texto: string): void { this.permissao.exigirAdministrador(); const eu = this.ator(), e = this.estado(); if (!STATUS_SUGESTAO.includes(status) || !e.sugestoes.some(s => s.id === id))
    throw new Error('Sugestão ou status inválido.'); const t = this.texto(texto, 0, 2000); this.salvar({ ...e, sugestoes: e.sugestoes.map(s => s.id === id ? { ...s, status, statusAtualizadoEm: s.status !== status ? new Date().toISOString() : s.statusAtualizadoEm, respostas: t ? [...s.respostas, { autorId: eu, texto: t, data: new Date().toISOString() }] : s.respostas } : s) }); }
  responderChamado(id: string, texto: string, status?: string): void { const eu = this.ator(), e = this.estado(), c = e.chamados.find(x => x.id === id); if (!c || (!this.permissao.isAdmin() && c.usuarioId !== eu))
    throw new Error('Chamado indisponível.'); if (status !== undefined) {
    this.permissao.exigirAdministrador();
    if (!STATUS_CHAMADO.includes(status))
      throw new Error('Status inválido.');
  }
  else if (c.status === 'Resolvido')
    throw new Error('Chamado encerrado.'); const t = this.texto(texto, status ? 0 : 1, 2000); this.salvar({ ...e, chamados: e.chamados.map(x => x.id === id ? { ...x, status: status ?? x.status, statusAtualizadoEm: status && status !== x.status ? new Date().toISOString() : x.statusAtualizadoEm, respostas: t ? [...x.respostas, { autorId: eu, texto: t, data: new Date().toISOString() }] : x.respostas } : x) }); }
  seguidores(id: number): number { return this.estado().seguidores.filter(v => v.destino === id).length; }
  seguindo(id: number): number { return this.estado().seguidores.filter(v => v.origem === id).length; }
  segue(id: number): boolean { return this.estado().seguidores.some(v => v.origem === this.auth.usuarioId() && v.destino === id); }
  bloqueado(id: number): boolean { const eu = this.auth.usuarioId(); return this.estado().bloqueios.some(v => v.origem === eu && v.destino === id); }
  impedido(id: number): boolean { const eu = this.auth.usuarioId(); return this.estado().bloqueios.some(v => (v.origem === eu && v.destino === id) || (v.destino === eu && v.origem === id)); }
  alternarSeguir(id: number): void { const eu = this.destino(id), e = this.estado(); if (this.impedido(id))
    throw new Error('Interação indisponível.'); this.salvar({ ...e, seguidores: this.segue(id) ? e.seguidores.filter(v => !(v.origem === eu && v.destino === id)) : [...e.seguidores, { origem: eu, destino: id, data: new Date().toISOString() }] }); }
  alternarBloqueio(id: number): void { const eu = this.destino(id), e = this.estado(); const ativo = this.bloqueado(id); this.salvar({ ...e, bloqueios: ativo ? e.bloqueios.filter(v => !(v.origem === eu && v.destino === id)) : [...e.bloqueios, { origem: eu, destino: id }], seguidores: ativo ? e.seguidores : e.seguidores.filter(v => !((v.origem === eu && v.destino === id) || (v.origem === id && v.destino === eu))) }); }
  readonly mensagens = computed(() => { const eu = this.auth.usuarioId(); return this.permissao.podeInteragir() ? this.estado().mensagens.filter(m => m.origem === eu || m.destino === eu) : []; });
  readonly naoLidas = computed(() => this.mensagens().filter(m => m.destino === this.auth.usuarioId() && !m.lida).length);
  conversa(id: number): Mensagem[] { return this.mensagens().filter(m => m.origem === id || m.destino === id); }
  podeEnviarMensagem(id: number): boolean { const eu = this.auth.usuarioId(); if (!this.permissao.podeInteragir() || eu === null || id === eu || this.impedido(id))
    return false; const u = this.usuarios.buscarPorId(id); if (!u || u.tipo === 'DEMO')
    return false; const regra = this.privacidade.obter(id); return regra === 'TODOS' || (regra === 'SEGUIDOS' && this.estado().seguidores.some(v => v.origem === id && v.destino === eu)); }
  readonly novosSeguidores = computed(() => this.estado().seguidores.filter(v => v.destino === this.auth.usuarioId()));
  enviarMensagem(id: number, texto: string): void { const eu = this.destino(id); if (!this.podeEnviarMensagem(id))
    throw new Error('O leitor não está aceitando mensagens.'); const e = this.estado(); this.salvar({ ...e, mensagens: [...e.mensagens, { id: crypto.randomUUID(), origem: eu, destino: id, texto: this.texto(texto, 1, 1000), data: new Date().toISOString(), lida: false }] }); }
  marcarLidas(id: number): void { const eu = this.ator(), e = this.carregar(); if (e.mensagens.some(m => m.origem === id && m.destino === eu && !m.lida))
    this.salvar({ ...e, mensagens: e.mensagens.map(m => m.origem === id && m.destino === eu ? { ...m, lida: true } : m) }); }
}
