export function normalizarBusca(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
}

const camposData = new Set([
  'data', 'dataCadastro', 'dataPublicacao', 'dataAtualizacao', 'dataCurtida',
  'dataInicio', 'dataTermino', 'dataRevogacao', 'expiraEm', 'ultimaMensagem',
  'statusAtualizadoEm', 'data_cadastro', 'data_publicacao', 'data_atualizacao',
  'data_curtida', 'data_inicio', 'data_termino', 'data_revogacao', 'data_criacao',
  'data_envio', 'data_resposta', 'status_atualizado_em', 'expira_em'
]);

export function normalizarDatasApi<T>(valor: T): T {
  function visitar(item: unknown, campo = ''): unknown {
    if (typeof item === 'string' && camposData.has(campo)) {
      if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(item)) {
        return item.replace(' ', 'T') + 'Z';
      }
      return item;
    }
    if (Array.isArray(item)) return item.map(v => visitar(v));
    if (item && typeof item === 'object') {
      return Object.fromEntries(Object.entries(item).map(([chave, v]) => [chave, visitar(v, chave)]));
    }
    return item;
  }
  return visitar(valor) as T;
}
