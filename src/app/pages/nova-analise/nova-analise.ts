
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
import { ImagemAnaliseService } from '../../services/imagem-analise';
import { ImageGallery } from '../../components/image-gallery/image-gallery';

@Component({
  selector: 'app-nova-analise',
  standalone: true,
  imports: [FormsModule, RouterLink, ImageGallery],
  templateUrl: './nova-analise.html',
  styleUrl: './nova-analise.css'
})
export class NovaAnalise {

  private obraService = inject(ObraService);
  private analiseService = inject(AnaliseService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  private authService = inject(AuthService);
  private armazenamento = inject(ImagemAnaliseService);
  readonly imagens = signal<string[]>([]);
  readonly novosAnexos = signal<{nome:string;blob:Blob}[]>([]);
  readonly carregandoAnexos = signal(false);
  readonly salvando = signal(false);
  async selecionarImagens(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []); input.value = '';
    if (this.carregandoAnexos() || this.salvando()) return;
    this.erro = '';
    if (this.imagens().length + this.novosAnexos().length + files.length > 3) { this.erro = 'Você pode anexar até três imagens.'; return; }
    this.carregandoAnexos.set(true);
    try {
      const anexos = await Promise.all(files.map(async file => ({nome:file.name,blob:await this.armazenamento.preparar(file)})));
      this.novosAnexos.update(atual => [...atual,...anexos]);
    } catch(e) { this.erro = e instanceof Error ? e.message : 'Imagem inválida.'; }
    finally { this.carregandoAnexos.set(false); }
  }
  removerAnexo(index:number):void { if(!this.salvando()&&!this.carregandoAnexos()) this.novosAnexos.update(a=>a.filter((_,i)=>i!==index)); }
  removerImagem(id:string):void { if(!this.salvando()&&!this.carregandoAnexos()) this.imagens.update(a=>a.filter(x=>x!==id)); }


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
    this.imagens.set([]);
    this.novosAnexos.set([]);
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
    this.imagens.set(analise.imagens ?? []);
  }

  selecionarNota(nota: number): void {
    this.nota.set(nota);
  }

  // CADASTRAR OU ATUALIZAR

  async publicar(): Promise<void> {
    if(this.salvando() || this.carregandoAnexos()) return;

    this.erro = '';

    const obraId = this.obraId();

    if (!this.formularioValido() || obraId === null) {

      this.erro = 'Preencha corretamente todos os campos.';

      return;
    }

    this.salvando.set(true);
    const gravados: string[] = [];
    try {
      for (const anexo of this.novosAnexos()) gravados.push(await this.armazenamento.salvar(anexo.blob));
      const imagens = [...this.imagens(),...gravados];
      if (this.modoEdicao()) {

        this.atualizarAnalise(imagens);

      } else {

        this.analiseService.cadastrar({
          usuarioId: this.usuarioId,
          obraId: obraId,
          titulo: this.titulo(),
          conteudo: this.conteudo(),
          nota: this.nota(),
          imagens
        });

        this.router.navigate(['/obra', obraId]);
      }

    } catch (erro) {
      for (const id of gravados) void this.armazenamento.excluir(id).catch(() => {});
      this.erro = erro instanceof Error
        ? erro.message
        : 'Não foi possível salvar a análise.';
    } finally { this.salvando.set(false); }
  }

  private atualizarAnalise(imagens: string[]): void {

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
      nota: this.nota(),
      imagens
    });

    this.router.navigate(['/minhas-analises']);
  }

  cancelar(): void {
    if(this.salvando() || this.carregandoAnexos()) return;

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
