import { ColecaoFavoritos } from '../../components/colecao-favoritos/colecao-favoritos';
import { Personalizacao } from '../../models/personalizacao';
import { ChatService } from '../../services/chat';
import { Component, inject, signal, computed } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../services/auth';
import { LeitorIntegrado } from '../comunidade/comunidade';
import { Analise } from '../../models/analise';
import { ReviewCard } from '../../components/review-card/review-card';
import { listarApi } from '../../services/api-lista';
import { normalizarBusca } from '../../utils/interface';

@Component({
  standalone: true,
  imports: [RouterLink, DatePipe, ReviewCard, ColecaoFavoritos],
  templateUrl: './perfil-publico.html',
  styleUrl: './perfil-publico.css'
})
export class PerfilPublico {
  readonly chat = inject(ChatService);
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly usuario = signal<LeitorIntegrado | null>(null);
  readonly personalizacao = signal<Personalizacao>({ bannerUrl: '', favoritas: [] });
  readonly analises = signal<Analise[]>([]);
  readonly estatisticas = computed(() => {
    const a = this.analises();
    return [
      { n: a.length, t: 'Análises', icone: 'bi-journal-text' },
      { n: a.reduce((n, v) => n + v.quantidadeCurtidas, 0), t: 'Curtidas', icone: 'bi-heart' },
      { n: this.personalizacao().favoritas.length, t: 'Favoritos', icone: 'bi-bookmark-heart' },
      { n: new Set(a.map(v => v.obraId)).size, t: 'Obras analisadas', icone: 'bi-book' },
      { n: a.length ? (a.reduce((n, v) => n + v.nota, 0) / a.length).toFixed(1).replace('.', ',') : '0,0', t: 'Média das notas', icone: 'bi-star' }
    ];
  });
  readonly vinculos = signal<LeitorIntegrado[]>([]);
  readonly lista = signal<'seguidores' | 'seguindo' | ''>('');
  readonly buscaVinculos = signal('');
  readonly carregandoVinculos = signal(false);
  readonly erroVinculos = signal('');
  readonly vinculosFiltrados = computed(() => {
    const termo = normalizarBusca(this.buscaVinculos()).replace(/^@+/, '').trim();
    return this.vinculos().filter(v => normalizarBusca(v.nickname).includes(termo));
  });
  readonly ocupado = signal(false);
  readonly erro = signal('');
  readonly podeEnviar = signal(false);
  private id = 0;
  private versao = 0;
  private versaoVinculos = 0;

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(params => {
      this.id = Number(params.get('id'));
      void this.carregar();
    });
  }

  async carregar(): Promise<void> {
    const id = this.id;
    const versao = ++this.versao;
    this.ocupado.set(true);
    this.erro.set('');
    this.usuario.set(null);
    this.personalizacao.set({ bannerUrl: '', favoritas: [] });
    this.analises.set([]);
    this.fecharLista();
    this.podeEnviar.set(false);
    try {
      const usuario = await this.auth.requisicao<LeitorIntegrado>('GET', `/comunidade/leitores/${id}`);
      const personalizacao = await this.auth.requisicao<Personalizacao>('GET', `/personalizacao/${id}`);
      const analises = await listarApi<Analise>(this.auth, `/analises?usuarioId=${id}`);
      const permissao = !this.auth.isDemo() && id !== this.auth.usuarioId()
        ? await this.auth.requisicao<{ podeEnviarMensagem: boolean }>('GET', `/comunidade/leitores/${id}/permissao-mensagem`)
        : { podeEnviarMensagem: false };
      if (versao !== this.versao) return;
      this.usuario.set(usuario);
      this.personalizacao.set(personalizacao);
      this.analises.set(analises);
      this.podeEnviar.set(permissao.podeEnviarMensagem);
    } catch (erro) {
      if (versao === this.versao) this.erro.set(erro instanceof Error ? erro.message : 'Perfil indisponível.');
    } finally {
      if (versao === this.versao) this.ocupado.set(false);
    }
  }

  async seguir(): Promise<void> {
    const usuario = this.usuario();
    if (!usuario || this.ocupado()) return;
    this.ocupado.set(true);
    this.erro.set('');
    try {
      await this.auth.requisicao<void>(usuario.segue ? 'DELETE' : 'PUT', `/comunidade/leitores/${usuario.id}/seguir`);
      if (this.id === usuario.id) await this.carregar();
    } catch (erro) {
      this.erro.set(erro instanceof Error ? erro.message : 'Falha na operação.');
    } finally {
      this.ocupado.set(false);
    }
  }

  async bloquear(): Promise<void> {
    const usuario = this.usuario();
    if (!usuario || this.ocupado() || !confirm(`Bloquear @${usuario.nickname}?`)) return;
    this.ocupado.set(true);
    this.erro.set('');
    try {
      await this.auth.requisicao<void>('PUT', `/comunidade/leitores/${usuario.id}/bloqueio`);
      await this.router.navigate(['/privacidade']);
    } catch (erro) {
      this.erro.set(erro instanceof Error ? erro.message : 'Falha ao bloquear.');
    } finally {
      this.ocupado.set(false);
    }
  }

  fecharLista(): void {
    this.versaoVinculos++;
    this.lista.set('');
    this.buscaVinculos.set('');
    this.vinculos.set([]);
    this.carregandoVinculos.set(false);
    this.erroVinculos.set('');
  }

  async mostrarLista(tipo: 'seguidores' | 'seguindo'): Promise<void> {
    if (this.ocupado() || !this.usuario()) return;
    if (this.lista() === tipo && !this.erroVinculos()) {
      this.fecharLista();
      return;
    }

    const id = this.id;
    const versao = ++this.versaoVinculos;
    this.lista.set(tipo);
    this.buscaVinculos.set('');
    this.vinculos.set([]);
    this.erroVinculos.set('');
    this.carregandoVinculos.set(true);

    try {
      const itens = await listarApi<LeitorIntegrado>(this.auth, `/comunidade/leitores/${id}/${tipo}`);
      if (versao !== this.versaoVinculos || id !== this.id) return;
      this.vinculos.set(itens);
    } catch (erro) {
      if (versao === this.versaoVinculos && id === this.id) {
        this.erroVinculos.set(erro instanceof Error ? erro.message : 'Falha ao consultar vínculos.');
      }
    } finally {
      if (versao === this.versaoVinculos && id === this.id) {
        this.carregandoVinculos.set(false);
      }
    }
  }
}
