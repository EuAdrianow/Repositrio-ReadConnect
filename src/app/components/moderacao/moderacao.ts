import { Component, OnDestroy, ChangeDetectorRef, DestroyRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
interface RecursoAdmin {
  id: number;
  nickname: string;
  tipo: string;
  motivo: string;
  justificativa: string;
  situacao: string;
  resposta: string | null;
}
interface Conta {
  id: number;
  nome: string;
  nickname: string;
  email: string;
  tipo: string;
  situacao: string;
}
interface Punicao {
  id: number;
  tipo: string;
  motivo: string;
  ativa: boolean | number;
  administrador_id: number;
  data_inicio: string;
  data_termino: string | null;
  data_revogacao: string | null;
  funcionalidades_bloqueadas: string;
}
@Component({ selector: 'app-moderacao', standalone: true, imports: [FormsModule], templateUrl: './moderacao.html' })
export class Moderacao implements OnDestroy {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  recursos: RecursoAdmin[] = [];
  respostas: Record<number, string> = {};
  private token = '';
  private ator = 0;
  cargo = '';
  email = '';
  senha = '';
  erro = '';
  mensagem = '';
  ocupado = false;
  contas: Conta[] = [];
  historico: Punicao[] = [];
  alvo: Conta | null = null;
  pesquisa = '';
  filtro = '';
  tipo = 'ADVERTENCIA';
  motivo = '';
  prazo = '24';
  fim = '';
  funcoes: string[] = [];
  revogacoes: Record<number, string> = {};
  readonly opcoes = ['ANALISES', 'COMENTARIOS', 'CURTIDAS', 'SEGUIDORES', 'CHAT'];
  get conectado() { return !!this.token; }
  get temporaria() { return ['RESTRICAO', 'SUSPENSAO'].includes(this.tipo); }
  get filtradas() { const q = this.pesquisa.trim().toLowerCase(); return this.contas.filter(u => (!this.filtro || u.situacao === this.filtro) && `${u.nome} ${u.nickname} ${u.email}`.toLowerCase().includes(q)); }
  private async api<T>(path: string, method = 'GET', body?: unknown): Promise<T> { const r = await fetch('http://localhost:8080/api' + path, { method, headers: { 'Content-Type': 'application/json', ...(this.token ? { Authorization: 'Bearer ' + this.token } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }); if (!r.ok) {
    if (r.status === 401)
      this.limpar();
    throw new Error(`API: HTTP ${r.status}. ${r.status === 403 ? 'Acesso negado.' : r.status === 401 ? 'Autentique-se novamente.' : 'Verifique os dados e o servidor.'}`);
  } return (r.status === 204 ? undefined : await r.json()) as T; }
  private limpar() { this.token = ''; this.cargo = ''; this.ator = 0; this.contas = []; this.alvo = null; this.historico = []; this.revogacoes = {}; this.recursos = []; this.respostas = {}; }
  private async executar(fn: () => Promise<void>) {
    if (this.ocupado || this.destroyRef.destroyed)
      return;
    this.ocupado = true;
    this.erro = '';
    this.mensagem = '';
    this.cdr.markForCheck();
    try {
      await fn();
    }
    catch (e) {
      this.erro = e instanceof Error ? e.message : 'Falha na operação';
    }
    finally {
      this.ocupado = false;
      if (!this.destroyRef.destroyed)
        this.cdr.detectChanges();
    }
  }
  entrar() { return this.executar(async () => { try {
    const s = await this.api<{
      token: string;
      usuario: {
        id: number;
        tipo: string;
      };
    }>('/auth/login', 'POST', { email: this.email, senha: this.senha });
    this.token = s.token;
    this.ator = s.usuario.id;
    this.cargo = s.usuario.tipo;
    if (!['ADMIN', 'SUPER_ADMIN'].includes(this.cargo)) {
      await this.api('/auth/logout', 'POST');
      this.limpar();
      throw new Error('Conta sem permissão administrativa.');
    }
    await this.carregar();
  }
  finally {
    this.senha = '';
  } }); }
  sair() { return this.executar(async () => { try {
    await this.api('/auth/logout', 'POST');
  }
  finally {
    this.limpar();
  } }); }
  ngOnDestroy() { if (this.token)
    void this.api('/auth/logout', 'POST').catch(() => { }); this.limpar(); }
  private async carregar() { this.contas = await this.api<Conta[]>('/moderacao/usuarios'); this.recursos = await this.api<RecursoAdmin[]>('/moderacao/recursos'); if (this.alvo) {
    this.alvo = this.contas.find(u => u.id === this.alvo?.id) ?? null;
    this.historico = this.alvo ? await this.api<Punicao[]>(`/moderacao/usuarios/${this.alvo.id}/punicoes`) : [];
  } }
  atualizar() { return this.executar(() => this.carregar()); }
  selecionar(u: Conta) { return this.executar(async () => { this.alvo = u; this.historico = []; this.revogacoes = {}; this.historico = await this.api<Punicao[]>(`/moderacao/usuarios/${u.id}/punicoes`); }); }
  alternar(f: string, checked: boolean) { this.funcoes = checked ? [...new Set([...this.funcoes, f])] : this.funcoes.filter(x => x !== f); }
  aplicar() { return this.executar(async () => { if (!this.alvo || !this.motivo.trim())
    throw new Error('Selecione a conta e informe o motivo.'); let termino: string | undefined; if (this.temporaria) {
    const d = this.prazo === 'custom' ? new Date(this.fim) : new Date(Date.now() + Number(this.prazo) * 3600000);
    if (!Number.isFinite(d.getTime()) || d.getTime() <= Date.now())
      throw new Error('Informe um prazo futuro.');
    termino = d.toISOString();
  } if (this.tipo === 'RESTRICAO' && !this.funcoes.length)
    throw new Error('Selecione as funcionalidades.'); if (!confirm(`Aplicar ${this.tipo} a @${this.alvo.nickname}?`))
    return; await this.api(`/moderacao/usuarios/${this.alvo.id}/punicoes`, 'POST', { tipo: this.tipo, motivo: this.motivo.trim(), termino, funcionalidades: this.tipo === 'RESTRICAO' ? this.funcoes : [] }); this.motivo = ''; this.funcoes = []; await this.carregar(); this.mensagem = 'Punição registrada.'; }); }
  decidir(r: RecursoAdmin, aceitar: boolean) { return this.executar(async () => { const resposta = this.respostas[r.id]?.trim(); if (!resposta)
    throw new Error('Informe a resposta administrativa.'); if (!confirm(aceitar ? 'Aceitar recurso e revogar a punição correspondente?' : 'Recusar recurso?'))
    return; await this.api(`/moderacao/recursos/${r.id}`, 'PATCH', { aceitar, resposta }); delete this.respostas[r.id]; await this.carregar(); this.mensagem = 'Decisão registrada.'; }); }
  podeRevogar(p: Punicao) { return !p.data_revogacao && (this.cargo === 'SUPER_ADMIN' || p.administrador_id === this.ator); }
  revogar(p: Punicao) { return this.executar(async () => { const motivo = this.revogacoes[p.id]?.trim(); if (!motivo)
    throw new Error('Informe o motivo da revogação.'); if (!confirm('Revogar esta punição?'))
    return; await this.api(`/moderacao/punicoes/${p.id}/revogar`, 'PATCH', { motivo }); await this.carregar(); this.mensagem = 'Punição revogada.'; }); }
}
