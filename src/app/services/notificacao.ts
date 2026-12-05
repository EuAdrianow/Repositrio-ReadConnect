import { Injectable, inject, signal, computed } from '@angular/core';
import { AuthService } from './auth';
import { PermissaoService } from './permissao';
import { AnaliseService } from './analise';
import { InteracaoService } from './interacao';
import { ComunidadeService } from './comunidade';
import { UsuarioService } from './usuario';
export interface Notificacao {
  id: string;
  texto: string;
  data: string;
  rota: string[];
  icone: string;
}
@Injectable({ providedIn: 'root' })
export class NotificacaoService {
  private auth = inject(AuthService);
  private permissao = inject(PermissaoService);
  private analises = inject(AnaliseService);
  private interacao = inject(InteracaoService);
  private social = inject(ComunidadeService);
  private usuarios = inject(UsuarioService);
  private chave = 'readconnect_notificacoes_lidas_v1';
  private lidas = signal<Record<string, string[]>>(this.carregar());
  private carregar(): Record<string, string[]> { try {
    return JSON.parse(localStorage.getItem(this.chave) || '{}') ?? {};
  }
  catch {
    return {};
  } }
  private readonly chaveExcluidas = 'readconnect_notificacoes_excluidas_v1';
  private readonly excluidas = signal<Record<string, string[]>>(this.carregarExcluidas());
  private carregarExcluidas(): Record<string, string[]> { try {
    const dados = JSON.parse(localStorage.getItem(this.chaveExcluidas) || '{}');
    return dados && typeof dados === 'object' && !Array.isArray(dados) ? dados : {};
  }
  catch {
    return {};
  } }
  private nome(id: number): string { const u = this.usuarios.buscarPorId(id); return u ? '@' + u.nickname : 'Um leitor'; }
  readonly itens = computed(() => {
    const eu = this.auth.usuarioId();
    if (eu === null || !this.permissao.podeInteragir())
      return [];
    const itens: Notificacao[] = [];
    for (const a of this.analises.listarPorUsuario(eu)) {
      for (const c of this.interacao.listarComentarios(a.id))
        if (c.usuarioId !== eu)
          itens.push({ id: `c:${a.id}:${c.id}:${c.dataPublicacao}`, texto: `${this.nome(c.usuarioId)} comentou sua análise «${a.titulo}».`, data: c.dataPublicacao, rota: ['/obra', String(a.obraId)], icone: 'bi-chat-left-text' });
      for (const c of this.interacao.listarCurtidas(a.id))
        if (c.usuarioId !== eu)
          itens.push({ id: `l:${a.id}:${c.id}:${c.dataCurtida}`, texto: `${this.nome(c.usuarioId)} curtiu sua análise «${a.titulo}».`, data: c.dataCurtida, rota: ['/obra', String(a.obraId)], icone: 'bi-heart' });
    }
    for (const v of this.social.novosSeguidores())
      if (v.data)
        itens.push({ id: `f:${v.origem}:${v.data}`, texto: `${this.nome(v.origem)} começou a seguir você.`, data: v.data, rota: ['/perfil', String(v.origem)], icone: 'bi-person-plus' });
    for (const s of this.social.minhasSugestoes()) {
      if (s.status !== 'Pendente' || s.statusAtualizadoEm)
        itens.push({ id: `s:${s.id}:${s.status}:${s.statusAtualizadoEm ?? s.data}`, texto: `Sugestão «${s.titulo}»: ${s.status}.`, data: s.statusAtualizadoEm ?? s.respostas[s.respostas.length - 1]?.data ?? s.data, rota: ['/sugestoes'], icone: 'bi-lightbulb' });
      for (const [i, r] of s.respostas.entries())
        if (r.autorId !== eu)
          itens.push({ id: `sr:${s.id}:${i}:${r.data}`, texto: `Nova resposta à sugestão «${s.titulo}».`, data: r.data, rota: ['/sugestoes'], icone: 'bi-lightbulb' });
    }
    for (const c of this.social.meusChamados()) {
      if (c.status !== 'Aberto' || c.statusAtualizadoEm)
        itens.push({ id: `t:${c.id}:${c.status}:${c.statusAtualizadoEm ?? c.data}`, texto: `Chamado «${c.titulo}»: ${c.status}.`, data: c.statusAtualizadoEm ?? c.respostas[c.respostas.length - 1]?.data ?? c.data, rota: ['/suporte'], icone: 'bi-headset' });
      for (const [i, r] of c.respostas.entries())
        if (r.autorId !== eu)
          itens.push({ id: `tr:${c.id}:${i}:${r.data}`, texto: `Nova resposta ao chamado «${c.titulo}».`, data: r.data, rota: ['/suporte'], icone: 'bi-headset' });
    }
    const ocultas = new Set(this.excluidas()[String(eu)] ?? []);
    return itens.filter(n => !ocultas.has(n.id)).sort((a, b) => b.data.localeCompare(a.data));
  });
  excluirDoProprietario(id: number): void { this.permissao.exigirProprietario(id); const l = this.carregar(), e = this.carregarExcluidas(); delete l[String(id)]; delete e[String(id)]; localStorage.setItem(this.chave, JSON.stringify(l)); localStorage.setItem(this.chaveExcluidas, JSON.stringify(e)); this.lidas.set(l); this.excluidas.set(e); }
  estaLida(id: string): boolean { return (this.lidas()[String(this.auth.usuarioId())] ?? []).includes(id); }
  readonly naoLidas = computed(() => this.itens().filter(n => !this.estaLida(n.id)).length);
  marcar(ids: string[]): void { this.permissao.exigirInteracao(); const eu = String(this.auth.obterUsuarioId()); const permitidos = new Set(this.itens().map(n => n.id)); const atual = this.carregar(); const d = { ...atual, [eu]: [...new Set([...(atual[eu] ?? []), ...ids.filter(id => permitidos.has(id))])] }; localStorage.setItem(this.chave, JSON.stringify(d)); this.lidas.set(d); }
  excluir(ids: string[]): void {
    this.permissao.exigirInteracao();
    const eu = String(this.auth.obterUsuarioId());
    const permitidos = new Set(this.itens().map(n => n.id));
    const atual = this.carregarExcluidas();
    const dados = { ...atual, [eu]: [...new Set([...(atual[eu] ?? []), ...ids.filter(id => permitidos.has(id))])] };
    localStorage.setItem(this.chaveExcluidas, JSON.stringify(dados));
    this.excluidas.set(dados);
  }
}
