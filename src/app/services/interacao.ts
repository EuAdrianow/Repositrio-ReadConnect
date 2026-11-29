
import { Injectable, signal } from '@angular/core';

import { Comentario } from '../models/comentario';
import { Curtida } from '../models/curtida';

interface DadosInteracoes {
  comentarios: Comentario[];
  curtidas: Curtida[];
}

@Injectable({
  providedIn: 'root'
})
export class InteracaoService {

  private readonly storageKey = 'readconnect_interacoes';

  private readonly dadosSignal = signal<DadosInteracoes>(
    this.carregar()
  );

  private carregar(): DadosInteracoes {

    try {

      const dados = localStorage.getItem(this.storageKey);

      if (dados) {

        const resultado = JSON.parse(dados);

        return {
          comentarios: Array.isArray(resultado.comentarios)
            ? resultado.comentarios
            : [],
          curtidas: Array.isArray(resultado.curtidas)
            ? resultado.curtidas
            : []
        };
      }

    } catch (erro) {

      console.error('Erro ao carregar interações:', erro);

    }

    return {
      comentarios: [],
      curtidas: []
    };
  }

  private salvar(dados: DadosInteracoes): void {

    localStorage.setItem(
      this.storageKey,
      JSON.stringify(dados)
    );

    this.dadosSignal.set(dados);
  }

  // COMENTÁRIOS

  listarComentarios(analiseId: number): Comentario[] {

    return this.dadosSignal().comentarios
      .filter(comentario =>
        comentario.analiseId === analiseId
      )
      .sort((a, b) =>
        new Date(a.dataPublicacao).getTime() -
        new Date(b.dataPublicacao).getTime()
      );
  }

  adicionarComentario(
    analiseId: number,
    usuarioId: number,
    conteudo: string
  ): Comentario {

    const texto = conteudo.trim();

    if (!texto || texto.length > 1000) {

      throw new Error(
        'O comentário deve possuir entre 1 e 1000 caracteres.'
      );
    }

    const dados = this.dadosSignal();

    const novoId = Math.max(
      0,
      ...dados.comentarios.map(item => item.id)
    ) + 1;

    const comentario: Comentario = {
      id: novoId,
      analiseId,
      usuarioId,
      conteudo: texto,
      dataPublicacao: new Date().toISOString()
    };

    this.salvar({
      ...dados,
      comentarios: [
        ...dados.comentarios,
        comentario
      ]
    });

    return comentario;
  }

  excluirComentario(
    comentarioId: number,
    usuarioId: number
  ): void {

    const dados = this.dadosSignal();

    const comentario = dados.comentarios.find(
      item => item.id === comentarioId
    );

    if (!comentario) {
      throw new Error('Comentário não encontrado.');
    }

    if (comentario.usuarioId !== usuarioId) {
      throw new Error(
        'Você não pode excluir este comentário.'
      );
    }

    this.salvar({
      ...dados,
      comentarios: dados.comentarios.filter(
        item => item.id !== comentarioId
      )
    });
  }

  contarComentarios(analiseId: number): number {

    return this.listarComentarios(analiseId).length;
  }

  // CURTIDAS

  listarCurtidas(analiseId: number): Curtida[] {

    return this.dadosSignal().curtidas.filter(
      curtida => curtida.analiseId === analiseId
    );
  }

  contarCurtidas(analiseId: number): number {

    return this.listarCurtidas(analiseId).length;
  }

  usuarioCurtiu(
    analiseId: number,
    usuarioId: number
  ): boolean {

    return this.dadosSignal().curtidas.some(
      curtida =>
        curtida.analiseId === analiseId &&
        curtida.usuarioId === usuarioId
    );
  }

  alternarCurtida(
    analiseId: number,
    usuarioId: number
  ): boolean {

    const dados = this.dadosSignal();

    const curtidaExistente = dados.curtidas.find(
      curtida =>
        curtida.analiseId === analiseId &&
        curtida.usuarioId === usuarioId
    );

    if (curtidaExistente) {

      this.salvar({
        ...dados,
        curtidas: dados.curtidas.filter(
          curtida =>
            !(
              curtida.analiseId === analiseId &&
              curtida.usuarioId === usuarioId
            )
        )
      });

      return false;
    }

    const novoId = Math.max(
      0,
      ...dados.curtidas.map(item => item.id)
    ) + 1;

    const novaCurtida: Curtida = {
      id: novoId,
      analiseId,
      usuarioId,
      dataCurtida: new Date().toISOString()
    };

    this.salvar({
      ...dados,
      curtidas: [
        ...dados.curtidas,
        novaCurtida
      ]
    });

    return true;
  }

  // REMOVER INTERAÇÕES DE ANÁLISES EXCLUÍDAS

  excluirPorAnalises(analiseIds: number[]): void {

    const dados = this.dadosSignal();
    const ids = new Set(analiseIds);

    this.salvar({
      comentarios: dados.comentarios.filter(
        item => !ids.has(item.analiseId)
      ),
      curtidas: dados.curtidas.filter(
        item => !ids.has(item.analiseId)
      )
    });
  }
}
