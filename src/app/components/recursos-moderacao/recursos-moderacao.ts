import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
interface Punicao {
  id: number;
  tipo: string;
  motivo: string;
  data_inicio: string;
  data_termino: string | null;
  data_revogacao: string | null;
  funcionalidades_bloqueadas: string;
}
interface Recurso {
  id: number;
  punicao_id: number;
  situacao: string;
  justificativa: string;
  resposta: string | null;
}
@Component({ selector: 'app-recursos-moderacao', standalone: true, imports: [FormsModule], templateUrl: './recursos-moderacao.html' })
export class RecursosModeracao {
  aberto = false;
  email = '';
  senha = '';
  texto: Record<number, string> = {};
  ocupado = signal(false);
  erro = signal('');
  mensagem = signal('');
  resultado = signal<{
    punicoes: Punicao[];
    recursos: Recurso[];
  } | null>(null);
  fechar() { this.aberto = false; this.email = ''; this.senha = ''; this.texto = {}; this.resultado.set(null); this.erro.set(''); this.mensagem.set(''); }
  recurso(id: number) { return this.resultado()?.recursos.find(r => r.punicao_id === id); }
  vigente(p: Punicao) { return !p.data_revogacao && (!p.data_termino || Date.parse(p.data_termino.replace(' ', 'T') + (/Z$|[+-]\d\d:\d\d$/.test(p.data_termino) ? '' : 'Z')) > Date.now()); }
  private async post(path: string, body: unknown) { const r = await fetch('http://localhost:8080/api/moderacao/recursos/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) {
    const e = await r.json().catch(() => null);
    throw new Error(e?.erro || `Falha HTTP ${r.status}`);
  } return r.status === 204 ? null : await r.json(); }
  async executar(id?: number) { if (this.ocupado())
    return; this.ocupado.set(true); this.erro.set(''); this.mensagem.set(''); try {
    const cred = { email: this.email.trim(), senha: this.senha };
    if (id === undefined) {
      this.resultado.set(null);
      this.texto = {};
      this.resultado.set(await this.post('consultar', cred));
    }
    else {
      await this.post('enviar', { ...cred, punicaoId: id, justificativa: this.texto[id]?.trim() });
      this.mensagem.set('Recurso enviado. Consulte novamente para acompanhar.');
      this.resultado.set(null);
      this.texto = {};
    }
  }
  catch (e) {
    this.erro.set(e instanceof Error ? e.message : 'Falha na operação.');
  }
  finally {
    this.senha = '';
    this.ocupado.set(false);
  } }
}
