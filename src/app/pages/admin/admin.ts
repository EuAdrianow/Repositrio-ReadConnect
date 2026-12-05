import { Moderacao } from '../../components/moderacao/moderacao';
import { PermissaoService } from '../../services/permissao';
import { nomeTipoUsuario } from '../../models/usuario';
import { Component, inject, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth';
import { RouterLink } from '@angular/router';
import { ComunidadeService } from '../../services/comunidade';
import { UsuarioService } from '../../services/usuario';
import { ObraService } from '../../services/obra';
import { AnaliseService } from '../../services/analise';
@Component({ selector: 'app-admin', standalone: true, imports: [RouterLink, FormsModule, Moderacao], templateUrl: './admin.html' })
export class Admin {
  readonly nomeTipoUsuario = nomeTipoUsuario;
  readonly permissao = inject(PermissaoService);
  readonly auth = inject(AuthService);
  pesquisa = '';
  erro = '';
  mensagem = '';
  listarUsuarios() { const termo = this.pesquisa.trim().toLocaleLowerCase('pt-BR'); return this.usuarios.listar().filter(u => u.tipo !== 'DEMO' && `${u.nome} @${u.nickname} ${u.email}`.toLocaleLowerCase('pt-BR').includes(termo)); }
  alterarTipo(id: number, tipo: 'LEITOR' | 'ADMIN'): void { if (!window.confirm(`Alterar a função desta conta para ${tipo}?`))
    return; try {
    this.usuarios.alterarTipo(id, tipo);
    this.mensagem = 'Permissão atualizada.';
    this.erro = '';
  }
  catch (e) {
    this.erro = e instanceof Error ? e.message : 'Não foi possível alterar.';
    this.mensagem = '';
  } }
  importarCatalogo(): void { if (!window.confirm('Adicionar as obras do catálogo de exemplo que ainda não existem? Nenhum cadastro atual será substituído.'))
    return; try {
    const n = this.obras.importarCatalogo();
    this.mensagem = n ? `${n} obras adicionadas sem substituir as existentes.` : 'Todas as obras do catálogo já estão cadastradas.';
    this.erro = '';
  }
  catch (e) {
    this.erro = e instanceof Error ? e.message : 'Não foi possível importar.';
    this.mensagem = '';
  } }
  private social = inject(ComunidadeService);
  private usuarios = inject(UsuarioService);
  private obras = inject(ObraService);
  private analises = inject(AnaliseService);
  readonly cards = computed(() => [{ titulo: 'Obras', n: this.obras.listar().length, rota: '/biblioteca' }, { titulo: 'Leitores', n: this.usuarios.listar().filter(u => u.tipo !== 'DEMO').length, rota: '/comunidade' }, { titulo: 'Análises', n: this.analises.listar().length, rota: '/comunidade' }, { titulo: 'Sugestões pendentes', n: this.social.todasSugestoes().filter(s => s.status === 'Pendente' || s.status === 'Em análise').length, rota: '/sugestoes' }, { titulo: 'Chamados em aberto', n: this.social.todosChamados().filter(c => c.status !== 'Resolvido').length, rota: '/suporte' }]);
}
