import { normalizarBusca } from '../../utils/interface';
import { MidiaService } from '../../services/midia';
import { Personalizacao } from '../../models/personalizacao';
import { ColecaoFavoritos } from '../../components/colecao-favoritos/colecao-favoritos';
import { nomeTipoUsuario } from '../../models/usuario';
import { Component, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { AuthService } from '../../services/auth';
import { Analise } from '../../models/analise';
import { Obra } from '../../models/obra';
import { listarApi } from '../../services/api-lista';
@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [
    FormsModule,
    DatePipe,
    RouterLink,
    ColecaoFavoritos
  ],
  templateUrl: './perfil.html',
  styleUrl: './perfil.css'
})
export class Perfil {
  readonly nomeTipoUsuario = nomeTipoUsuario;
  private authService = inject(AuthService);
  readonly midia = inject(MidiaService);
  readonly personalizacao = signal<Personalizacao>({ bannerUrl: '', favoritas: [] });
  readonly buscaFavorita = signal('');
  readonly erroPersonalizacao = signal('');
  readonly ocupadaPersonalizacao = signal(false);
  readonly catalogoFavoritas = computed(() => {
    const termo = normalizarBusca(this.buscaFavorita());
    if (!termo || this.personalizacao().favoritas.length >= 12) return [];
    const ids = new Set(this.personalizacao().favoritas.map(f => f.id));
    return this.obras().filter(o => !ids.has(o.id) && normalizarBusca(`${o.titulo} ${o.autor}`).includes(termo)).slice(0, 15);
  });
  private readonly obras = signal<Obra[]>([]);
  usuario = this.authService.usuario;
  readonly userId = this.authService.usuarioId;
  iniciais = this.authService.iniciais;
  estrelas = [1, 2, 3, 4, 5];
  editando = signal(false);
  carregandoFoto = signal(false);
  mensagem = signal('');
  erro = signal('');
  nome = signal('');
  nickname = signal('');
  biografia = signal('');
  fotoUrl = signal('');
  caracteresBiografia = computed(() => this.biografia().length);
  formularioValido = computed(() => /^[a-zA-Z0-9._]{3,30}$/.test(this.nickname().trim()) &&
    this.nome().trim().length >= 3 &&
    this.nome().trim().length <= 100 &&
    this.biografia().length <= 500);
  iniciaisEdicao = computed(() => this.nome()
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(parte => parte.charAt(0))
    .join('')
    .toUpperCase());
  readonly minhasAnalises = signal<Analise[]>([]);
  readonly carregando = signal(false);
  constructor() {
    void this.carregar();
    void this.carregarPersonalizacao().catch(e => this.erroPersonalizacao.set(e.message));
    void this.midia.consultar().catch(e => this.erroPersonalizacao.set(e.message));
  }

  private async carregarPersonalizacao(): Promise<void> {
    this.personalizacao.set(await this.authService.requisicao<Personalizacao>('GET', `/personalizacao/${this.authService.obterUsuarioId()}`));
  }

  async favorita(id: number, adicionar: boolean): Promise<void> {
    if (this.ocupadaPersonalizacao()) return;
    this.ocupadaPersonalizacao.set(true);
    this.erroPersonalizacao.set('');
    try {
      await this.authService.requisicao(adicionar ? 'PUT' : 'DELETE', `/personalizacao/favoritas/${id}`);
      await this.carregarPersonalizacao();
    } catch (e) {
      this.erroPersonalizacao.set(e instanceof Error ? e.message : 'Falha ao atualizar a coleção.');
    } finally {
      this.ocupadaPersonalizacao.set(false);
    }
  }

  async alterarImagem(tipo: 'FOTO' | 'BANNER', evento?: Event): Promise<void> {
    if (this.ocupadaPersonalizacao()) return;
    const input = evento?.target as HTMLInputElement | undefined;
    const arquivo = input?.files?.[0];
    if (evento && !arquivo) return;
    this.ocupadaPersonalizacao.set(true);
    this.erroPersonalizacao.set('');
    try {
      const id = this.authService.obterUsuarioId();
      if (arquivo) await this.midia.enviar(tipo, id, arquivo);
      else await this.midia.remover(tipo, id);
      await this.authService.atualizarSessao();
      this.fotoUrl.set(this.usuario()?.fotoUrl ?? '');
      await this.carregarPersonalizacao();
    } catch (e) {
      this.erroPersonalizacao.set(e instanceof Error ? e.message : 'Falha ao alterar imagem.');
    } finally {
      this.ocupadaPersonalizacao.set(false);
      if (input) input.value = '';
    }
  }
  private async carregar(): Promise<void> {
    try {
      this.obras.set(await listarApi<Obra>(this.authService, '/biblioteca/obras'));
      this.minhasAnalises.set(await listarApi<Analise>(this.authService, `/analises?usuarioId=${this.authService.obterUsuarioId()}`));
    } catch (e) { this.erro.set(e instanceof Error ? e.message : 'Falha ao carregar perfil.'); }
  }
  totalAnalises = computed(() => this.minhasAnalises().length);
  totalCurtidas = computed(() => this.minhasAnalises().reduce((total, analise) => total + analise.quantidadeCurtidas, 0));
  totalComentarios = computed(() => this.minhasAnalises().reduce((total, analise) => total + analise.quantidadeComentarios, 0));
  totalObras = computed(() => new Set(this.minhasAnalises().map(analise => analise.obraId)).size);
  mediaAvaliacoes = computed(() => {
    const analises = this.minhasAnalises();
    if (analises.length === 0) {
      return '0,0';
    }
    const media = analises.reduce((total, analise) => total + analise.nota, 0) / analises.length;
    return media.toFixed(1).replace('.', ',');
  });
  analisesRecentes = computed(() => [...this.minhasAnalises()]
    .sort((a, b) => new Date(b.dataPublicacao).getTime() -
    new Date(a.dataPublicacao).getTime())
    .slice(0, 5));
  obterTituloObra(id: number): string {
    return this.obras().find(o => o.id === id)?.titulo
      ?? 'Obra indisponível';
  }
  obterAutorObra(id: number): string {
    return this.obras().find(o => o.id === id)?.autor
      ?? '';
  }
  abrirEdicao(): void {
    const usuario = this.usuario();
    if (!usuario) {
      return;
    }
    this.nome.set(usuario.nome);
    this.nickname.set(usuario.nickname);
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
  async salvarPerfil(): Promise<void> {
    if (!this.formularioValido() || this.carregando()) return;
    this.carregando.set(true);
    this.erro.set('');
    try {
      await this.authService.editar({ nome: this.nome().trim(), nickname: this.nickname().trim(), biografia: this.biografia() });
      this.editando.set(false);
      this.mensagem.set('Perfil atualizado com sucesso!');
    } catch (e) { this.erro.set(e instanceof Error ? e.message : 'Falha ao salvar perfil.'); }
    finally { this.carregando.set(false); }
  }

  private readonly router = inject(Router);
  readonly exclusaoAberta = signal(false);
  readonly excluindo = signal(false);
  readonly senhaExclusao = signal('');
  readonly confirmarExclusao = signal('');
  readonly erroExclusao = signal('');
  senhaAtual = '';
  novaSenha = '';
  readonly erroSenha = signal('');

  cancelarExclusao(): void {
    if (this.excluindo()) return;
    this.exclusaoAberta.set(false);
    this.senhaExclusao.set('');
    this.confirmarExclusao.set('');
    this.erroExclusao.set('');
  }

  async excluirConta(): Promise<void> {
    if (this.excluindo() || this.authService.isDemo() || this.authService.isSuperAdmin() || this.confirmarExclusao() !== 'EXCLUIR') return;
    this.excluindo.set(true);
    try {
      await this.authService.requisicao('DELETE', '/usuarios/me', { senha: this.senhaExclusao(), confirmacao: this.confirmarExclusao() });
      this.authService.limpar();
      await this.router.navigate(['/login']);
    } catch (e) { this.erroExclusao.set(e instanceof Error ? e.message : 'Falha ao excluir conta.'); }
    finally { this.excluindo.set(false); this.senhaExclusao.set(''); }
  }

  async alterarSenha(): Promise<void> {
    if (this.carregando() || !this.senhaAtual || this.novaSenha.length < 8) return;
    this.carregando.set(true);
    this.erroSenha.set('');
    try {
      await this.authService.requisicao('PUT', '/usuarios/me/senha', { senhaAtual: this.senhaAtual, novaSenha: this.novaSenha });
      this.authService.limpar();
      await this.router.navigate(['/login']);
    } catch (e) { this.erroSenha.set(e instanceof Error ? e.message : 'Falha ao alterar senha.'); }
    finally { this.carregando.set(false); this.senhaAtual = ''; this.novaSenha = ''; }
  }
}
