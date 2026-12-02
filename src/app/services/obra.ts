
import { Injectable, inject, signal } from '@angular/core';
import { Obra, tipoObraValido } from '../models/obra';
import { CATALOGO_INICIAL } from '../models/catalogo-inicial';
import { PermissaoService } from './permissao';

@Injectable({
  providedIn: 'root'
})
export class ObraService {
  private permissao = inject(PermissaoService);

  private readonly storageKey = 'readconnect_obras';

  private readonly obrasIniciais: Obra[] = [
    {
      id: 1,
      titulo: '1984',
      autor: 'George Orwell',
      tipo: 'LIVRO',
      categoria: 'Ficção',
      descricao: 'Uma reflexão sobre vigilância, liberdade e controle da sociedade.',
      capaUrl: '',
      avaliacao: 4.8,
      quantidadeAnalises: 32,
      dataCadastro: '2026-11-20'
    },
    {
      id: 2,
      titulo: 'O Pequeno Príncipe',
      autor: 'Antoine de Saint-Exupéry',
      tipo: 'LIVRO',
      categoria: 'Literatura',
      descricao: 'Uma história sobre amizade, amor e os valores essenciais da vida.',
      capaUrl: '',
      avaliacao: 4.9,
      quantidadeAnalises: 28,
      dataCadastro: '2026-11-21'
    },
    {
      id: 3,
      titulo: 'Dom Casmurro',
      autor: 'Machado de Assis',
      tipo: 'LIVRO',
      categoria: 'Romance',
      descricao: 'Um clássico da literatura brasileira sobre memória, ciúmes e relacionamentos.',
      capaUrl: '',
      avaliacao: 4.7,
      quantidadeAnalises: 24,
      dataCadastro: '2026-11-22'
    },
    {
      id: 4,
      titulo: 'A importância da leitura',
      autor: 'Autor de exemplo',
      tipo: 'ARTIGO',
      categoria: 'Educação',
      descricao: 'Uma discussão sobre os benefícios da leitura na formação acadêmica.',
      capaUrl: '',
      avaliacao: 4.6,
      quantidadeAnalises: 16,
      dataCadastro: '2026-11-23'
    },
    {
      id: 5,
      titulo: 'A Revolução dos Bichos',
      autor: 'George Orwell',
      tipo: 'LIVRO',
      categoria: 'Ficção',
      descricao: 'Uma fábula política sobre poder, igualdade e corrupção.',
      capaUrl: '',
      avaliacao: 4.8,
      quantidadeAnalises: 14,
      dataCadastro: '2026-11-24'
    },
    {
      id: 6,
      titulo: 'Pensamento crítico na educação',
      autor: 'Autor de exemplo',
      tipo: 'ARTIGO',
      categoria: 'Educação',
      descricao: 'Uma abordagem sobre o desenvolvimento do pensamento crítico.',
      capaUrl: '',
      avaliacao: 4.5,
      quantidadeAnalises: 12,
      dataCadastro: '2026-11-25'
    }
  ];

  private readonly obrasSignal = signal<Obra[]>(
    this.carregarObras()
  );

  readonly obras = this.obrasSignal.asReadonly();

  private carregarObras(): Obra[] {
    try {
      const dados = localStorage.getItem(this.storageKey);

      if (dados) {
        const obras = JSON.parse(dados);

        if (Array.isArray(obras)) {
          return obras;
        }
      }
    } catch (erro) {
      console.error('Erro ao carregar obras:', erro);
    }

    return [...this.obrasIniciais];
  }

  private salvarObras(obras: Obra[]): void {
    localStorage.setItem(
      this.storageKey,
      JSON.stringify(obras)
    );

    this.obrasSignal.set(obras);
  }

  // READ - Listar todas as obras
  listar(): Obra[] {
    return this.obras();
  }

  // READ - Buscar uma obra pelo ID
  buscarPorId(id: number): Obra | undefined {
    return this.obras().find(obra => obra.id === id);
  }

  importarCatalogo():number {
    this.permissao.exigirAdministrador();
    const normalizar=(t:string)=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase('pt-BR');
    const atuais=this.obras();
    const existentes=new Set(atuais.map(o=>`${normalizar(o.titulo)}|${o.tipo}`));
    let id=Math.max(0,...atuais.map(o=>o.id));
    const novas:Obra[]=[];
    for(const dados of CATALOGO_INICIAL){const chave=`${normalizar(dados.titulo)}|${dados.tipo}`;if(existentes.has(chave))continue;existentes.add(chave);novas.push({...dados,id:++id,avaliacao:0,quantidadeAnalises:0,dataCadastro:new Date().toISOString()});}
    if(novas.length)this.salvarObras([...atuais,...novas]);
    return novas.length;
  }

  // CREATE - Cadastrar uma nova obra
  cadastrar(
    dados: Omit<Obra, 'id' | 'avaliacao' |
      'quantidadeAnalises' | 'dataCadastro'>
  ): Obra {

    this.permissao.exigirAdministrador();

    if (!tipoObraValido(dados.tipo)) {
      throw new Error('Tipo de obra inválido.');
    }

    const novoId = Math.max(
      0,
      ...this.obras().map(obra => obra.id)
    ) + 1;

    const novaObra: Obra = {
      ...dados,
      id: novoId,
      avaliacao: 0,
      quantidadeAnalises: 0,
      dataCadastro: new Date().toISOString()
    };

    this.salvarObras([
      ...this.obras(),
      novaObra
    ]);

    return novaObra;
  }

  // UPDATE - Atualizar uma obra

  atualizar(
    id: number,
    dados: Partial<Omit<
      Obra,
      'id' |
      'avaliacao' |
      'quantidadeAnalises' |
      'dataCadastro'
    >>
  ): void {

    this.permissao.exigirAdministrador();

    const obra = this.buscarPorId(id);

    if (!obra) {

      throw new Error(
        'Obra não encontrada.'
      );
    }

    if (dados.tipo !== undefined && !tipoObraValido(dados.tipo)) {
      throw new Error('Tipo de obra inválido.');
    }

    const obrasAtualizadas = this.obras().map(item =>
      item.id === id
        ? {
          ...item,
          titulo: dados.titulo ?? item.titulo,
          autor: dados.autor ?? item.autor,
          tipo: dados.tipo ?? item.tipo,
          categoria: dados.categoria ?? item.categoria,
          descricao: dados.descricao ?? item.descricao,
          capaUrl: dados.capaUrl ?? item.capaUrl
        }
        : item
    );

    this.salvarObras(obrasAtualizadas);
  }

  // SINCRONIZAÇÃO AUTOMÁTICA DAS AVALIAÇÕES

  sincronizarAvaliacoes(
    id: number,
    avaliacao: number,
    quantidadeAnalises: number
  ): void {

    if (
      !Number.isFinite(avaliacao) ||
      avaliacao < 0 ||
      avaliacao > 5 ||
      !Number.isInteger(quantidadeAnalises) ||
      quantidadeAnalises < 0
    ) {

      throw new Error(
        'Dados de avaliação inválidos.'
      );
    }

    const obrasAtualizadas = this.obras().map(obra =>
      obra.id === id
        ? {
          ...obra,
          avaliacao,
          quantidadeAnalises
        }
        : obra
    );

    this.salvarObras(obrasAtualizadas);
  }

  // DELETE - Excluir uma obra
  excluir(id: number): void {

    this.permissao.exigirAdministrador();

    if (!this.buscarPorId(id)) {

      throw new Error(
        'Obra não encontrada.'
      );
    }

    const obrasAtualizadas = this.obras().filter(
      obra => obra.id !== id
    );

    this.salvarObras(obrasAtualizadas);
  }
}
