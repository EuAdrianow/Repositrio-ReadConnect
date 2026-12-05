import { Component, inject, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { UsuarioService } from '../../services/usuario';
import { AnaliseService } from '../../services/analise';
import { ComunidadeService } from '../../services/comunidade';
import { PermissaoService } from '../../services/permissao';
import { ReviewCard } from '../../components/review-card/review-card';
@Component({ selector: 'app-comunidade', standalone: true, imports: [FormsModule, RouterLink, ReviewCard], templateUrl: './comunidade.html' })
export class Comunidade {
  private usuarios = inject(UsuarioService);
  private analiseService = inject(AnaliseService);
  readonly social = inject(ComunidadeService);
  readonly permissao = inject(PermissaoService);
  busca = signal('');
  seguindo = signal(false);
  readonly leitores = computed(() => this.usuarios.listar().filter(u => u.tipo !== 'DEMO' && `${u.nome} @${u.nickname}`.toLocaleLowerCase().includes(this.busca().trim().toLocaleLowerCase())));
  readonly analises = computed(() => this.analiseService.listar().filter(a => !this.seguindo() || this.social.segue(a.usuarioId)).slice().sort((a, b) => b.dataPublicacao.localeCompare(a.dataPublicacao)));
}
