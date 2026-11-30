
import {
  Injectable,
  inject,
  signal,
  computed
} from '@angular/core';

import { Analise } from '../models/analise';
import { ObraService } from './obra';
import { InteracaoService } from './interacao';
import { PermissaoService } from './permissao';

type DadosAnalise = Pick<
  Analise,
  'usuarioId' |
  'obraId' |
  'titulo' |
  'conteudo' |
  'nota'
>;

@Injectable({
  providedIn: 'root'
})
export class AnaliseService {

  private obraService = inject(ObraService);

  private interacaoService =
    inject(InteracaoService);

  private permissao =
    inject(PermissaoService);

  private readonly storageKey =
    'readconnect_analises';

  private readonly analisesSignal = signal<Analise[]>(
    this.carregarAnalises()
  );

  readonly analises = computed(() =>
    this.analisesSignal().map(analise => ({
      ...analise,
      quantidadeCurtidas:
        this.interacaoService.contarCurtidas(analise.id),
      quantidadeComentarios:
        this.interacaoService.contarComentarios(analise.id)
    }))
  );

  constructor() {

    this.sincronizarObras();
  }

  private carregarAnalises(): Analise[] {

    try {

      const dados = localStorage.getItem(
        this.storageKey
      );

      if (dados) {

        const analises = JSON.parse(dados);

        if (Array.isArray(analises)) {

          return analises;
        }
      }

    } catch (erro) {

      console.error(
        'Erro ao carregar análises:',
        erro
      );
    }

    return [];
  }

  private salvarAnalises(
    analises: Analise[]
  ): void {

    localStorage.setItem(
      this.storageKey,
      JSON.stringify(analises)
    );

    this.analisesSignal.set(analises);

    this.sincronizarObras();
  }

  private validar(dados: DadosAnalise): void {

    if (!this.obraService.buscarPorId(dados.obraId)) {

      throw new Error(
        'Obra não encontrada.'
      );
    }

    const titulo = dados.titulo.trim();

    const conteudo = dados.conteudo.trim();

    if (titulo.length < 5 || titulo.length > 120) {

      throw new Error(
        'O título deve possuir entre 5 e 120 caracteres.'
      );
    }

    if (
      conteudo.length < 50 ||
      conteudo.length > 20000
    ) {

      throw new Error(
        'A análise deve possuir entre 50 e 20.000 caracteres.'
      );
    }

    if (
      !Number.isInteger(dados.nota) ||
      dados.nota < 1 ||
      dados.nota > 5
    ) {

      throw new Error(
        'A nota deve estar entre 1 e 5.'
      );
    }
  }

  // READ

  listar(): Analise[] {

    return this.analises();
  }

  buscarPorId(id: number): Analise | undefined {

    return this.analises().find(
      analise => analise.id === id
    );
  }

  listarPorObra(obraId: number): Analise[] {

    return this.analises().filter(
      analise => analise.obraId === obraId
    );
  }

  listarPorUsuario(usuarioId: number): Analise[] {

    return this.analises().filter(
      analise => analise.usuarioId === usuarioId
    );
  }

  // CREATE

  cadastrar(dados: DadosAnalise): Analise {

    this.permissao.exigirProprietario(
      dados.usuarioId
    );

    this.validar(dados);

    const novoId = Math.max(
      0,
      ...this.analisesSignal().map(
        analise => analise.id
      )
    ) + 1;

    const novaAnalise: Analise = {
      id: novoId,
      usuarioId: dados.usuarioId,
      obraId: dados.obraId,
      titulo: dados.titulo.trim(),
      conteudo: dados.conteudo.trim(),
      nota: dados.nota,
      quantidadeCurtidas: 0,
      quantidadeComentarios: 0,
      dataPublicacao: new Date().toISOString()
    };

    this.salvarAnalises([
      ...this.analisesSignal(),
      novaAnalise
    ]);

    return novaAnalise;
  }

  // UPDATE

  atualizar(
    id: number,
    dados: Partial<Pick<
      Analise,
      'titulo' |
      'conteudo' |
      'nota'
    >>
  ): void {

    const analise = this.buscarPorId(id);

    if (!analise) {

      throw new Error(
        'Análise não encontrada.'
      );
    }

    this.permissao.exigirProprietario(
      analise.usuarioId
    );

    const atualizada: Analise = {
      ...analise,
      titulo: dados.titulo ?? analise.titulo,
      conteudo: dados.conteudo ?? analise.conteudo,
      nota: dados.nota ?? analise.nota,
      dataAtualizacao: new Date().toISOString()
    };

    this.validar(atualizada);

    atualizada.titulo =
      atualizada.titulo.trim();

    atualizada.conteudo =
      atualizada.conteudo.trim();

    this.salvarAnalises(
      this.analisesSignal().map(item =>
        item.id === id
          ? atualizada
          : item
      )
    );
  }

  // DELETE

  excluir(id: number): void {

    const analise = this.buscarPorId(id);

    if (!analise) {

      throw new Error(
        'Análise não encontrada.'
      );
    }

    this.permissao.exigirExclusaoConteudo(
      analise.usuarioId
    );

    this.interacaoService.excluirPorAnalises([id]);

    this.salvarAnalises(
      this.analisesSignal().filter(
        analise => analise.id !== id
      )
    );
  }

  // EXCLUIR ANÁLISES DE UMA OBRA

  excluirPorObra(obraId: number): void {

    this.permissao.exigirAdministrador();

    const ids = this.listarPorObra(obraId).map(
      analise => analise.id
    );

    this.interacaoService.excluirPorAnalises(ids);

    this.salvarAnalises(
      this.analisesSignal().filter(
        analise => analise.obraId !== obraId
      )
    );
  }

  // SINCRONIZAR AVALIAÇÕES DAS OBRAS

  private sincronizarObras(): void {

    for (const obra of this.obraService.listar()) {

      const analises = this.listarPorObra(obra.id);

      const quantidade = analises.length;

      const media = quantidade > 0
        ? analises.reduce(
          (total, analise) =>
            total + analise.nota,
          0
        ) / quantidade
        : 0;

      const avaliacao = Number(
        media.toFixed(1)
      );

      if (
        obra.avaliacao !== avaliacao ||
        obra.quantidadeAnalises !== quantidade
      ) {

        this.obraService.sincronizarAvaliacoes(
          obra.id,
          avaliacao,
          quantidade
        );
      }
    }
  }
}