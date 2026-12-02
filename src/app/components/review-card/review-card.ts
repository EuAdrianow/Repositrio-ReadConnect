
import {
  Component,
  computed,
  inject,
  input,
  signal
} from '@angular/core';

import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { Analise } from '../../models/analise';
import { Comentario } from '../../models/comentario';

import { ObraService } from '../../services/obra';
import { AnaliseService } from '../../services/analise';
import { InteracaoService } from '../../services/interacao';
import { AuthService } from '../../services/auth';
import { UsuarioService } from '../../services/usuario';
import { PermissaoService } from '../../services/permissao';
import { ImageGallery } from '../image-gallery/image-gallery';

@Component({
  selector: 'app-review-card',
  standalone: true,
  imports: [
    DatePipe,
    FormsModule,
    RouterLink,
    ImageGallery
  ],
  templateUrl: './review-card.html',
  styleUrl: './review-card.css'
})
export class ReviewCard {

  private obraService = inject(ObraService);
  private analiseService = inject(AnaliseService);
  private interacaoService = inject(InteracaoService);
  private authService = inject(AuthService);
  private usuarioService = inject(UsuarioService);

  readonly permissao = inject(PermissaoService);

  obterNomeUsuario(id: number): string {

    const usuario = this.usuarioService.buscarPorId(id);
    return usuario ? '@' + usuario.nickname : 'Usuário indisponível';
  }

  obterFotoUsuario(id: number): string {

    return this.usuarioService
      .buscarPorId(id)?.fotoUrl
      ?? '';
  }

  obterIniciais(id: number): string {

    return (this.usuarioService.buscarPorId(id)?.nome ?? 'Usuário indisponível')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(parte => parte.charAt(0))
      .join('')
      .toUpperCase();
  }

  get usuarioId(): number {

    return this.authService.usuarioId() ?? 0;
  }

  // DADOS RECEBIDOS

  analise = input.required<Analise>();

  mostrarObra = input(true);

  resumido = input(false);

  // ESTADOS

  estrelas = [1, 2, 3, 4, 5];

  comentariosAbertos = signal(false);

  textoExpandido = signal(false);

  novoComentario = signal('');

  erro = signal('');

  // DADOS COMPUTADOS

  obra = computed(() =>
    this.obraService.buscarPorId(
      this.analise().obraId
    )
  );

  comentarios = computed(() =>
    this.interacaoService.listarComentarios(
      this.analise().id
    )
  );

  quantidadeCurtidas = computed(() =>
    this.interacaoService.contarCurtidas(
      this.analise().id
    )
  );

  quantidadeComentarios = computed(() =>
    this.comentarios().length
  );

  curtido = computed(() =>
    this.permissao.podeCurtir() &&
    this.interacaoService.usuarioCurtiu(
      this.analise().id,
      this.usuarioId
    )
  );

  comentarioValido = computed(() => {

    const texto = this.novoComentario().trim();

    return this.permissao.podeComentar() &&
      texto.length > 0 &&
      texto.length <= 1000;
  });

  podeExcluirAnalise = computed(() =>
    this.permissao.podeExcluirConteudo(
      this.analise().usuarioId
    )
  );

  podeEditarAnalise = computed(() =>
    this.permissao.podeInteragir() &&
    this.analise().usuarioId === this.usuarioId
  );

  // CURTIDAS

  alternarCurtida(): void {

    this.erro.set('');

    try {

      this.permissao.exigirInteracao();

      this.validarAnalise();

      this.interacaoService.alternarCurtida(
        this.analise().id,
        this.usuarioId
      );

    } catch (erro) {

      this.erro.set(
        erro instanceof Error
          ? erro.message
          : 'Não foi possível registrar a curtida.'
      );
    }
  }

  // COMENTÁRIOS

  alternarComentarios(): void {

    this.comentariosAbertos.update(
      valor => !valor
    );
  }

  publicarComentario(): void {

    this.erro.set('');

    try {

      this.permissao.exigirInteracao();

      if (!this.comentarioValido()) {
        return;
      }

      this.validarAnalise();

      this.interacaoService.adicionarComentario(
        this.analise().id,
        this.usuarioId,
        this.novoComentario()
      );

      this.novoComentario.set('');

      this.comentariosAbertos.set(true);

    } catch (erro) {

      this.erro.set(
        erro instanceof Error
          ? erro.message
          : 'Não foi possível publicar o comentário.'
      );
    }
  }

  excluirComentario(comentario: Comentario): void {

    if (
      !this.permissao.podeExcluirConteudo(
        comentario.usuarioId
      )
    ) {
      return;
    }

    const confirmou = window.confirm(
      'Deseja excluir este comentário?'
    );

    if (!confirmou) {
      return;
    }

    this.erro.set('');

    try {

      this.interacaoService.excluirComentario(
        comentario.id,
        this.usuarioId
      );

    } catch (erro) {

      this.erro.set(
        erro instanceof Error
          ? erro.message
          : 'Não foi possível excluir o comentário.'
      );
    }
  }

  // EXCLUIR ANÁLISE

  excluirAnalise(): void {

    if (!this.podeExcluirAnalise()) {
      return;
    }

    const confirmou = window.confirm(
      'Deseja excluir esta análise? ' +
      'Todos os comentários e curtidas associados ' +
      'também serão removidos.'
    );

    if (!confirmou) {
      return;
    }

    this.erro.set('');

    try {

      this.analiseService.excluir(
        this.analise().id
      );

    } catch (erro) {

      this.erro.set(
        erro instanceof Error
          ? erro.message
          : 'Não foi possível excluir a análise.'
      );
    }
  }

  // EXPANDIR OU RECOLHER ANÁLISE

  alternarTexto(): void {

    this.textoExpandido.update(
      valor => !valor
    );
  }

  private validarAnalise(): void {

    this.authService.obterUsuarioId();

    if (
      !this.analiseService.buscarPorId(
        this.analise().id
      )
    ) {

      throw new Error(
        'Esta análise não está mais disponível.'
      );
    }
  }
}