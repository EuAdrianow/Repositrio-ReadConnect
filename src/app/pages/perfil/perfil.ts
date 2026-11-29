import {
  Component,
  inject,
  signal,
  computed
} from '@angular/core';

import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../services/auth';
import { UsuarioService } from '../../services/usuario';
import { AnaliseService } from '../../services/analise';
import { ObraService } from '../../services/obra';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [
    FormsModule,
    DatePipe,
    RouterLink
  ],
  templateUrl: './perfil.html',
  styleUrl: './perfil.css'
})
export class Perfil {

  private authService = inject(AuthService);
  private usuarioService = inject(UsuarioService);
  private analiseService = inject(AnaliseService);
  private obraService = inject(ObraService);

  // USUÁRIO AUTENTICADO

  usuario = this.authService.usuario;

  iniciais = this.authService.iniciais;

  estrelas = [1, 2, 3, 4, 5];

  // CONTROLE DA INTERFACE

  editando = signal(false);

  carregandoFoto = signal(false);

  mensagem = signal('');

  erro = signal('');

  // FORMULÁRIO

  nome = signal('');

  biografia = signal('');

  fotoUrl = signal('');

  caracteresBiografia = computed(() =>
    this.biografia().length
  );

  formularioValido = computed(() =>
    this.nome().trim().length >= 3 &&
    this.nome().trim().length <= 100 &&
    this.biografia().length <= 500
  );

  iniciaisEdicao = computed(() =>
    this.nome()
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(parte => parte.charAt(0))
      .join('')
      .toUpperCase()
  );

  // ESTATÍSTICAS

  minhasAnalises = computed(() => {

    const id = this.authService.usuarioId();

    return id !== null
      ? this.analiseService.listarPorUsuario(id)
      : [];
  });

  totalAnalises = computed(() =>
    this.minhasAnalises().length
  );

  totalCurtidas = computed(() =>
    this.minhasAnalises().reduce(
      (total, analise) =>
        total + analise.quantidadeCurtidas,
      0
    )
  );

  totalComentarios = computed(() =>
    this.minhasAnalises().reduce(
      (total, analise) =>
        total + analise.quantidadeComentarios,
      0
    )
  );

  totalObras = computed(() =>
    new Set(
      this.minhasAnalises().map(
        analise => analise.obraId
      )
    ).size
  );

  mediaAvaliacoes = computed(() => {

    const analises = this.minhasAnalises();

    if (analises.length === 0) {
      return '0,0';
    }

    const media = analises.reduce(
      (total, analise) => total + analise.nota,
      0
    ) / analises.length;

    return media.toFixed(1).replace('.', ',');
  });

  analisesRecentes = computed(() =>
    [...this.minhasAnalises()]
      .sort(
        (a, b) =>
          new Date(b.dataPublicacao).getTime() -
          new Date(a.dataPublicacao).getTime()
      )
      .slice(0, 5)
  );

  // CONSULTAR OBRAS

  obterTituloObra(id: number): string {

    return this.obraService
      .buscarPorId(id)?.titulo
      ?? 'Obra indisponível';
  }

  obterAutorObra(id: number): string {

    return this.obraService
      .buscarPorId(id)?.autor
      ?? '';
  }

  // EDIÇÃO DO PERFIL

  abrirEdicao(): void {

    const usuario = this.usuario();

    if (!usuario) {
      return;
    }

    this.nome.set(usuario.nome);
    this.biografia.set(usuario.biografia);
    this.fotoUrl.set(usuario.fotoUrl);

    this.mensagem.set('');
    this.erro.set('');

    this.editando.set(true);
  }

  cancelarEdicao(): void {

    if (this.carregandoFoto()) {
      return;
    }

    this.editando.set(false);
    this.erro.set('');
  }

  salvarPerfil(): void {

    this.erro.set('');
    this.mensagem.set('');

    if (
      !this.formularioValido() ||
      this.carregandoFoto()
    ) {

      this.erro.set(
        'Verifique os campos do formulário.'
      );

      return;
    }

    try {

      const id =
        this.authService.obterUsuarioId();

      this.usuarioService.atualizarPerfil(
        id,
        {
          nome: this.nome(),
          biografia: this.biografia(),
          fotoUrl: this.fotoUrl()
        }
      );

      this.editando.set(false);

      this.mensagem.set(
        'Perfil atualizado com sucesso!'
      );

    } catch (erro) {

      this.erro.set(
        erro instanceof Error
          ? erro.message
          : 'Não foi possível atualizar o perfil.'
      );
    }
  }

  // FOTO DE PERFIL

  selecionarFoto(event: Event): void {

    const input =
      event.target as HTMLInputElement;

    const arquivo = input.files?.[0];

    input.value = '';

    if (!arquivo || this.carregandoFoto()) {
      return;
    }

    this.erro.set('');

    const formatosPermitidos = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    if (!formatosPermitidos.includes(arquivo.type)) {

      this.erro.set(
        'Selecione uma imagem JPG, PNG ou WEBP.'
      );

      return;
    }

    const tamanhoMaximo = 1024 * 1024;

    if (arquivo.size > tamanhoMaximo) {

      this.erro.set(
        'A imagem deve possuir no máximo 1 MB.'
      );

      return;
    }

    this.carregandoFoto.set(true);

    const leitor = new FileReader();

    leitor.onload = () => {

      if (typeof leitor.result === 'string') {

        const imagem = new Image();

        imagem.onload = () => {

          this.fotoUrl.set(
            leitor.result as string
          );

          this.carregandoFoto.set(false);
        };

        imagem.onerror = () => {

          this.erro.set(
            'Não foi possível abrir a imagem.'
          );

          this.carregandoFoto.set(false);
        };

        imagem.src = leitor.result;

      } else {

        this.carregandoFoto.set(false);
      }
    };

    leitor.onerror = () => {

      this.erro.set(
        'Não foi possível carregar a imagem.'
      );

      this.carregandoFoto.set(false);
    };

    leitor.readAsDataURL(arquivo);
  }

  removerFoto(): void {

    if (!this.carregandoFoto()) {
      this.fotoUrl.set('');
    }
  }
}
