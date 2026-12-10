import { MidiaService } from '../../services/midia';
import { Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth';
import { listarApi } from '../../services/api-lista';
import { Obra } from '../../models/obra';
import { Analise } from '../../models/analise';

interface EstatisticasTexto {
  palavras: number;
  caracteres: number;
  minutosLeitura: number;
}

@Component({
  selector: 'app-nova-analise',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './nova-analise.html',
  styleUrl: './nova-analise.css'
})
export class NovaAnalise implements OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly midia = inject(MidiaService);
  readonly lambdaHabilitada = signal(false);
  readonly verificandoLambda = signal(true);
  readonly consultandoLambda = signal(false);
  readonly resultadoLambda = signal<EstatisticasTexto | null>(null);
  readonly erroLambda = signal('');
  private temporizador: ReturnType<typeof setTimeout> | null = null;
  private requisicaoEmCurso = false;
  private revisaoTexto = 0;
  private destruido = false;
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
  readonly formularioValido = computed(() => this.pronta() && !!this.obraSelecionada() && this.titulo().trim().length >= 5 && this.titulo().length <= 120 && this.conteudo().trim().length >= 50 && this.conteudo().length <= 20000 && this.nota() >= 1 && this.nota() <= 5);

  constructor() {
    void this.carregar();
    void this.midia.consultar().catch(() => {});
    void this.verificarLambda();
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
        this.alterarConteudo(a.conteudo);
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

  private async verificarLambda(): Promise<void> {
    this.verificandoLambda.set(true);
    this.erroLambda.set('');
    try {
      const resposta = await this.auth.requisicao<{ habilitado: boolean }>('GET', '/estatisticas/disponibilidade');
      if (this.destruido) return;
      this.lambdaHabilitada.set(resposta.habilitado);
      if (resposta.habilitado) {
        this.agendarCalculo();
      } else {
        this.erroLambda.set('As estatísticas na nuvem ainda não estão configuradas.');
      }
    } catch {
      if (this.destruido) return;
      this.lambdaHabilitada.set(false);
      this.erroLambda.set('Não foi possível verificar a disponibilidade das estatísticas.');
    } finally {
      if (!this.destruido) this.verificandoLambda.set(false);
    }
  }

  alterarConteudo(texto: string): void {
    this.conteudo.set(texto);
    this.revisaoTexto++;
    this.resultadoLambda.set(null);
    if (this.lambdaHabilitada()) this.erroLambda.set('');
    this.agendarCalculo();
  }

  private cancelarTemporizador(): void {
    if (this.temporizador !== null) {
      clearTimeout(this.temporizador);
      this.temporizador = null;
    }
  }

  private agendarCalculo(): void {
    this.cancelarTemporizador();
    if (this.destruido || !this.lambdaHabilitada() || !this.conteudo().length) {
      this.consultandoLambda.set(false);
      return;
    }
    this.consultandoLambda.set(true);
    this.temporizador = setTimeout(() => {
      this.temporizador = null;
      void this.calcularLambda();
    }, 1500);
  }

  repetirCalculo(): void {
    if (this.destruido || this.verificandoLambda() || this.consultandoLambda()) return;
    this.erroLambda.set('');
    if (!this.lambdaHabilitada()) {
      void this.verificarLambda();
    } else {
      this.agendarCalculo();
    }
  }

  private async calcularLambda(): Promise<void> {
    if (this.destruido || this.requisicaoEmCurso || !this.lambdaHabilitada() || !this.conteudo().length) return;
    const texto = this.conteudo();
    const revisao = this.revisaoTexto;
    this.requisicaoEmCurso = true;
    this.consultandoLambda.set(true);
    this.erroLambda.set('');
    try {
      const resultado = await this.auth.requisicao<EstatisticasTexto>('POST', '/estatisticas', { texto });
      if (this.destruido || revisao !== this.revisaoTexto) return;
      if (![resultado.palavras, resultado.caracteres, resultado.minutosLeitura].every(valor => Number.isInteger(valor) && valor >= 0)) {
        throw new Error('Resposta inválida das estatísticas.');
      }
      this.resultadoLambda.set(resultado);
    } catch {
      if (!this.destruido && revisao === this.revisaoTexto) {
        this.resultadoLambda.set(null);
        this.erroLambda.set('Não foi possível calcular as estatísticas na nuvem. Tente novamente.');
      }
    } finally {
      this.requisicaoEmCurso = false;
      if (!this.destruido) {
        if (revisao !== this.revisaoTexto && this.lambdaHabilitada() && this.conteudo().length) {
          if (this.temporizador === null) this.agendarCalculo();
        } else {
          this.consultandoLambda.set(false);
        }
      }
    }
  }

  ngOnDestroy(): void {
    this.destruido = true;
    this.cancelarTemporizador();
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
