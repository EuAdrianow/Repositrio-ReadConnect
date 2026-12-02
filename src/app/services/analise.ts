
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
import { ImagemAnaliseService } from './imagem-analise';

type DadosAnalise = Pick<
  Analise,
  'usuarioId' |
  'obraId' |
  'titulo' |
  'conteudo' |
  'nota' | 'imagens'
>;

@Injectable({
  providedIn: 'root'
})
export class AnaliseService {

  private obraService = inject(ObraService);
  private imagens = inject(ImagemAnaliseService);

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

    if (dados.imagens && (dados.imagens.length > 3 || new Set(dados.imagens).size !== dados.imagens.length || dados.imagens.some(id => !/^[0-9a-f-]{36}$/i.test(id)))) {
      throw new Error('Anexe até três imagens válidas.');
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
      imagens: dados.imagens ?? [],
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
      'nota' | 'imagens'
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
      imagens: dados.imagens ?? analise.imagens ?? [],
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
    this.limparImagens((analise.imagens ?? []).filter(id => !atualizada.imagens?.includes(id)));
  }

  async excluirDoProprietario(id: number): Promise<void> {
    this.permissao.exigirProprietario(id);
    const proprias = this.analisesSignal().filter(a=>a.usuarioId===id);
    const restantes = this.analisesSignal().filter(a=>a.usuarioId!==id);
    const anexos = new Set(proprias.flatMap(a=>a.imagens??[]));
    for (const imagem of anexos) if (!restantes.some(a=>a.imagens?.includes(imagem))) await this.imagens.excluir(imagem);
    this.permissao.exigirProprietario(id);
    this.interacaoService.excluirPorAnalises(proprias.map(a=>a.id));
    this.salvarAnalises(restantes);
    this.interacaoService.excluirDoProprietario(id);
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
    this.limparImagens(analise.imagens ?? []);
  }

  // EXCLUIR ANÁLISES DE UMA OBRA

  excluirPorObra(obraId: number): void {

    this.permissao.exigirAdministrador();

    const anexos = this.listarPorObra(obraId).flatMap(a => a.imagens ?? []);
    const ids = this.listarPorObra(obraId).map(
      analise => analise.id
    );

    this.interacaoService.excluirPorAnalises(ids);

    this.salvarAnalises(
      this.analisesSignal().filter(
        analise => analise.obraId !== obraId
      )
    );
    this.limparImagens(anexos);
  }

  private limparImagens(ids: string[]): void {
    for (const id of ids) {
      if (!this.analisesSignal().some(a => a.imagens?.includes(id))) {
        void this.imagens.excluir(id).catch(e => console.warn('Não foi possível limpar imagem local', e));
      }
    }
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