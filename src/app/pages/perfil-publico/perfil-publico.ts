import { nomeTipoUsuario } from '../../models/usuario';
import { Component, inject, computed, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { UsuarioService } from '../../services/usuario';
import { AnaliseService } from '../../services/analise';
import { AuthService } from '../../services/auth';
import { PermissaoService } from '../../services/permissao';
import { ComunidadeService } from '../../services/comunidade';
import { ChatService } from '../../services/chat';
import { ReviewCard } from '../../components/review-card/review-card';
@Component({ selector: 'app-perfil-publico', standalone: true, imports: [RouterLink, DatePipe, ReviewCard], templateUrl: './perfil-publico.html' })
export class PerfilPublico {
  readonly nomeTipoUsuario = nomeTipoUsuario;
  private route = inject(ActivatedRoute);
  private usuarios = inject(UsuarioService);
  private analiseService = inject(AnaliseService);
  readonly auth = inject(AuthService);
  readonly permissao = inject(PermissaoService);
  readonly comunidade = inject(ComunidadeService);
  readonly chat = inject(ChatService);
  id = signal(0);
  erro = '';
  readonly usuario = computed(() => { const u = this.usuarios.buscarPorId(this.id()); return u?.tipo === 'DEMO' ? undefined : u; });
  readonly analises = computed(() => this.analiseService.listarPorUsuario(this.id()).slice().sort((a, b) => b.dataPublicacao.localeCompare(a.dataPublicacao)));
  readonly curtidas = computed(() => this.analises().reduce((n, a) => n + a.quantidadeCurtidas, 0));
  readonly obras = computed(() => new Set(this.analises().map(a => a.obraId)).size);
  readonly media = computed(() => this.analises().length ? (this.analises().reduce((n, a) => n + a.nota, 0) / this.analises().length).toFixed(1) : '—');
  constructor() { this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(p => { this.id.set(Number(p.get('id'))); this.erro = ''; }); }
  executar(fn: () => void): void { this.erro = ''; try {
    fn();
  }
  catch (e) {
    this.erro = e instanceof Error ? e.message : 'Operação indisponível.';
  } }
  seguir(): void { this.executar(() => this.comunidade.alternarSeguir(this.id())); }
  bloquear(): void { this.executar(() => this.comunidade.alternarBloqueio(this.id())); }
  conversar(): void { this.executar(() => this.chat.abrir(this.id())); }
}
