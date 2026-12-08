import { MidiaService } from '../../services/midia';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { listarApi } from '../../services/api-lista';
import { Obra } from '../../models/obra';
import { Analise } from '../../models/analise';

@Component({
  selector: 'app-nova-analise',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './nova-analise.html',
  styleUrl: './nova-analise.css'
})
export class NovaAnalise {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly midia = inject(MidiaService);
  readonly lambdaHabilitada = signal(false);
  readonly consultandoLambda = signal(false);
  readonly resultadoLambda = signal<{ palavras: number; caracteres: number; minutosLeitura: number } | null>(null);
  readonly erroLambda = signal('');
  private textoCalculado = '';
  readonly id = signal<number | null>(Number(this.route.snapshot.paramMap.get('id')) || null);
  readonly modoEdicao = computed(() => this.id() !== null);
  readonly imagens = signal<string[]>([]);
  readonly novasImagens = signal<File[]>([]);
  readonly obras = signal<Obra[]>([]);
  readonly obraId = signal<number | null>(null);
  readonly buscaObra = signal('');
  readonly titulo = signal('');
  readonly conteudo = signal('');
  readonly nota = signal(0);
  readonly estrelas = [1, 2, 3, 4, 5];
  readonly erro = signal('');
  readonly salvando = signal(false);
  readonly pronta = signal(false);
  readonly obraSelecionada = computed(() => this.obras().find(o => o.id === this.obraId()));
  readonly obrasFiltradas = computed(() => {
    const termo = this.normalizar(this.buscaObra());
    return this.obras().filter(o => this.normalizar(`${o.titulo} ${o.autor}`).includes(termo)).slice(0, 50);
  });
  readonly descricaoNota = computed(() => ['Selecione uma nota', 'Ruim', 'Regular', 'Bom', 'Muito bom', 'Excelente'][this.nota()]);
  readonly quantidadePalavras = computed(() => this.conteudo().trim().split(/\s+/).filter(Boolean).length);
  readonly quantidadeCaracteres = computed(() => this.conteudo().length);
  readonly tempoLeitura = computed(() => Math.ceil(this.quantidadePalavras() / 200));
  readonly formularioValido = computed(() => this.pronta() && !!this.obraSelecionada() && this.titulo().trim().length >= 5 && this.titulo().length <= 120 && this.conteudo().trim().length >= 50 && this.conteudo().length <= 20000 && this.nota() >= 1 && this.nota() <= 5);

  constructor() {
    void this.carregar();
    void this.midia.consultar().catch(() => {});
    void this.auth.requisicao<{ habilitado: boolean }>('GET', '/estatisticas/disponibilidade')
      .then(r => this.lambdaHabilitada.set(r.habilitado)).catch(() => {});
  }

  private normalizar(texto: string): string {
    return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  private async carregar(): Promise<void> {
    this.salvando.set(true);
    try {
      this.obras.set(await listarApi<Obra>(this.auth, '/biblioteca/obras'));
      let idObra = Number(this.route.snapshot.queryParamMap.get('obraId'));
      if (this.id() !== null) {
        const a = await this.auth.requisicao<Analise>('GET', `/analises/${this.id()}`);
        if (a.usuarioId !== this.auth.usuarioId()) throw new Error('Você não pode editar esta análise.');
        idObra = a.obraId;
        this.titulo.set(a.titulo);
        this.conteudo.set(a.conteudo);
        this.nota.set(a.nota);
        this.imagens.set(a.imagens ?? []);
      }
      const obra = this.obras().find(o => o.id === idObra);
      if (obra) this.selecionarObra(obra);
      this.pronta.set(true);
    } catch (e) {
      this.erro.set(e instanceof Error ? e.message : 'Não foi possível carregar o formulário.');
    } finally {
      this.salvando.set(false);
    }
  }

  pesquisarObra(termo: string): void {
    if (this.modoEdicao()) return;
    this.buscaObra.set(termo);
    this.obraId.set(null);
  }

  selecionarObra(obra: Obra): void {
    this.obraId.set(obra.id);
    this.buscaObra.set(`${obra.titulo} — ${obra.autor}`);
  }

  selecionarNota(nota: number): void {
    this.nota.set(nota);
  }

  resultadoAtual(): boolean {
    return this.resultadoLambda() !== null && this.textoCalculado === this.conteudo();
  }

  async calcularLambda(): Promise<void> {
    if (this.consultandoLambda() || !this.lambdaHabilitada()) return;
    const texto = this.conteudo();
    this.consultandoLambda.set(true);
    this.erroLambda.set('');
    try {
      const resultado = await this.auth.requisicao<{ palavras: number; caracteres: number; minutosLeitura: number }>('POST', '/estatisticas', { texto });
      this.textoCalculado = texto;
      this.resultadoLambda.set(resultado);
    } catch (e) {
      this.erroLambda.set(e instanceof Error ? e.message : 'Falha ao consultar estatísticas.');
    } finally {
      this.consultandoLambda.set(false);
    }
  }

  selecionarImagens(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const arquivos = Array.from(input.files ?? []);
    try {
      if (this.imagens().length + arquivos.length > 3) throw new Error('Você pode adicionar até três imagens.');
      for (const arquivo of arquivos) this.midia.validar('ANEXO', arquivo);
      this.novasImagens.set(arquivos);
      this.erro.set('');
    } catch (e) {
      this.erro.set(e instanceof Error ? e.message : 'Arquivo inválido.');
      input.value = '';
      this.novasImagens.set([]);
    }
  }

  async removerImagem(url: string): Promise<void> {
    const id = this.id();
    if (id === null || this.salvando() || !confirm('Remover esta imagem da análise?')) return;
    this.salvando.set(true);
    try {
      await this.midia.remover('ANEXO', id, url);
      this.imagens.update(itens => itens.filter(v => v !== url));
    } catch (e) {
      this.erro.set(e instanceof Error ? e.message : 'Falha ao remover imagem.');
    } finally {
      this.salvando.set(false);
    }
  }

  async publicar(): Promise<void> {
    if (!this.formularioValido() || this.salvando() || this.auth.isDemo()) return;
    this.salvando.set(true);
    this.erro.set('');
    try {
      const salva = await this.auth.requisicao<Analise>(this.id() === null ? 'POST' : 'PUT', this.id() === null ? '/analises' : `/analises/${this.id()}`, {
        obraId: this.obraId(), titulo: this.titulo().trim(), conteudo: this.conteudo().trim(), nota: this.nota()
      });
      this.id.set(salva.id);
      for (const arquivo of [...this.novasImagens()]) {
        const url = await this.midia.enviar('ANEXO', salva.id, arquivo);
        this.imagens.update(itens => [...itens, url]);
        this.novasImagens.update(itens => itens.filter(v => v !== arquivo));
      }
      await this.router.navigate(['/minhas-analises']);
    } catch (e) {
      this.erro.set((e instanceof Error ? e.message : 'Não foi possível salvar.') + (this.id() !== null && this.novasImagens().length ? ' A análise pode já estar salva. Tente novamente para enviar as imagens restantes.' : ''));
    } finally {
      this.salvando.set(false);
    }
  }

  cancelar(): void {
    void this.router.navigate(['/minhas-analises']);
  }
}
