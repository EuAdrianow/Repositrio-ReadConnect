
import {
  Component,
  computed,
  inject,
  signal
} from '@angular/core';

import { FormsModule } from '@angular/forms';

import {
  ActivatedRoute,
  Router,
  RouterLink
} from '@angular/router';

import {
  takeUntilDestroyed
} from '@angular/core/rxjs-interop';

import { ObraService } from '../../services/obra';
import { AnaliseService } from '../../services/analise';
import { AuthService } from '../../services/auth';

@Component({
  selector: 'app-nova-analise',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './nova-analise.html',
  styleUrl: './nova-analise.css'
})
export class NovaAnalise {

  private obraService = inject(ObraService);
  private analiseService = inject(AnaliseService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  private authService = inject(AuthService);

  private get usuarioId(): number {

    return this.authService.obterUsuarioId();
  }

  obras = this.obraService.obras;

  obraId = signal<number | null>(null);
  analiseId = signal<number | null>(null);

  titulo = signal('');
  conteudo = signal('');
  nota = signal(0);

  modoEdicao = signal(false);

  estrelas = [1, 2, 3, 4, 5];

  erro = '';

  obraSelecionada = computed(() => {

    const id = this.obraId();

    return id !== null
      ? this.obraService.buscarPorId(id)
      : undefined;
  });

  quantidadePalavras = computed(() => {

    const texto = this.conteudo().trim();

    return texto
      ? texto.split(/\s+/).length
      : 0;
  });

  quantidadeCaracteres = computed(() =>
    this.conteudo().length
  );

  tempoLeitura = computed(() =>
    Math.ceil(this.quantidadePalavras() / 200)
  );

  descricaoNota = computed(() => {

    const descricoes = [
      'Selecione uma avaliação',
      'Muito ruim',
      'Ruim',
      'Regular',
      'Muito bom',
      'Excelente'
    ];

    return descricoes[this.nota()];
  });

  formularioValido = computed(() =>
    !!this.obraSelecionada() &&
    this.titulo().trim().length >= 5 &&
    this.titulo().length <= 120 &&
    this.conteudo().trim().length >= 50 &&
    this.conteudo().length <= 20000 &&
    Number.isInteger(this.nota()) &&
    this.nota() >= 1 &&
    this.nota() <= 5
  );

  constructor() {

    this.route.paramMap
      .pipe(takeUntilDestroyed())
      .subscribe(params => {

        const id = params.get('id');

        this.limparFormulario();

        if (id !== null) {

          this.carregarAnalise(Number(id));

        } else {

          this.carregarObraSelecionada();
        }
      });

    this.route.queryParamMap
      .pipe(takeUntilDestroyed())
      .subscribe(() => {

        if (!this.modoEdicao()) {
          this.carregarObraSelecionada();
        }
      });
  }

  private limparFormulario(): void {

    this.modoEdicao.set(false);
    this.analiseId.set(null);
    this.obraId.set(null);
    this.titulo.set('');
    this.conteudo.set('');
    this.nota.set(0);
    this.erro = '';
  }

  private carregarObraSelecionada(): void {

    const id = Number(
      this.route.snapshot.queryParamMap.get('obraId')
    );

    if (id > 0 && this.obraService.buscarPorId(id)) {

      this.obraId.set(id);

    } else {

      this.obraId.set(null);
    }
  }

  // CARREGAR ANÁLISE PARA EDIÇÃO

  private carregarAnalise(id: number): void {

    this.modoEdicao.set(true);

    const analise = this.analiseService.buscarPorId(id);

    if (
      !analise ||
      analise.usuarioId !== this.usuarioId
    ) {

      this.router.navigate(['/404'], {
        replaceUrl: true
      });

      return;
    }

    this.analiseId.set(analise.id);
    this.obraId.set(analise.obraId);
    this.titulo.set(analise.titulo);
    this.conteudo.set(analise.conteudo);
    this.nota.set(analise.nota);
  }

  selecionarNota(nota: number): void {
    this.nota.set(nota);
  }

  // CADASTRAR OU ATUALIZAR

  publicar(): void {

    this.erro = '';

    const obraId = this.obraId();

    if (!this.formularioValido() || obraId === null) {

      this.erro = 'Preencha corretamente todos os campos.';

      return;
    }

    try {

      if (this.modoEdicao()) {

        this.atualizarAnalise();

      } else {

        this.analiseService.cadastrar({
          usuarioId: this.usuarioId,
          obraId: obraId,
          titulo: this.titulo(),
          conteudo: this.conteudo(),
          nota: this.nota()
        });

        this.router.navigate(['/obra', obraId]);
      }

    } catch (erro) {

      this.erro = erro instanceof Error
        ? erro.message
        : 'Não foi possível salvar a análise.';
    }
  }

  private atualizarAnalise(): void {

    const id = this.analiseId();

    if (id === null) {
      throw new Error('Análise não encontrada.');
    }

    const analise = this.analiseService.buscarPorId(id);

    if (
      !analise ||
      analise.usuarioId !== this.usuarioId
    ) {
      throw new Error('Você não pode editar esta análise.');
    }

    this.analiseService.atualizar(id, {
      titulo: this.titulo(),
      conteudo: this.conteudo(),
      nota: this.nota()
    });

    this.router.navigate(['/minhas-analises']);
  }

  cancelar(): void {

    const possuiTexto =
      this.titulo().trim() ||
      this.conteudo().trim();

    if (
      possuiTexto &&
      !window.confirm('Deseja sair sem salvar?')
    ) {
      return;
    }

    if (this.modoEdicao()) {

      this.router.navigate(['/minhas-analises']);

      return;
    }

    const id = this.obraId();

    if (id !== null && this.obraSelecionada()) {

      this.router.navigate(['/obra', id]);

    } else {

      this.router.navigate(['/biblioteca']);
    }
  }
}
