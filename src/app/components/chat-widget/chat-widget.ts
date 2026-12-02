import { Component, inject, computed, signal, effect, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { AuthService } from '../../services/auth';
import { PermissaoService } from '../../services/permissao';
import { UsuarioService } from '../../services/usuario';
import { ComunidadeService } from '../../services/comunidade';
import { ChatService } from '../../services/chat';
@Component({ selector: 'app-chat-widget', standalone: true, imports: [FormsModule, DatePipe], templateUrl: './chat-widget.html', styleUrl: './chat-widget.css' })
export class ChatWidget {
    readonly auth = inject(AuthService); readonly permissao = inject(PermissaoService); readonly service = inject(ComunidadeService); readonly chat = inject(ChatService); private usuarios = inject(UsuarioService);
    busca = signal(''); texto = ''; erro = '';
    private usuariosAtivos = computed(() => {
        const eu = this.auth.usuarioId();
        return this.usuarios.listar().filter(u => u.tipo !== 'DEMO' && u.id !== eu);
    });
    private idsConversas = computed(() => {
        const eu = this.auth.usuarioId();
        if (eu === null) return new Set<number>();
        return new Set(this.service.mensagens()
            .filter(m => m.origem === eu || m.destino === eu)
            .map(m => m.origem === eu ? m.destino : m.origem));
    });
    private contatos = computed(() => {
        const ativos = this.usuariosAtivos();
        const ids = this.idsConversas();
        return [
            ...ativos.filter(u => this.service.segue(u.id) || ids.has(u.id)),
            ...[...ids].filter(id => !ativos.some(u => u.id === id))
                .map(id => ({ id, nome: 'Conta excluída', nickname: '', fotoUrl: '' }))
        ];
    });
    readonly pessoas = computed(() => this.contatos().filter(u =>
        `${u.nome} @${u.nickname}`.toLowerCase().includes(this.busca().trim().toLowerCase())));
    readonly pessoa = computed(() => {
        const id = this.chat.selecionado();
        if (id === null) return undefined;
        return this.usuariosAtivos().find(u => u.id === id)
            ?? this.contatos().find(u => u.id === id);
    });
    readonly mensagens = computed(() => { const id = this.chat.selecionado(); return id === null ? [] : this.service.conversa(id); });
    constructor() { effect(() => { this.auth.usuarioId(); this.chat.selecionado(); this.texto = ''; this.erro = ''; this.busca.set(''); }); effect(() => { const eu = this.auth.usuarioId(); const id = this.chat.selecionado(); if (eu === null || id === null || !this.chat.aberto() || !this.permissao.podeInteragir()) return; const pendentes = this.service.conversa(id).some(m => m.destino === eu && m.origem === id && !m.lida); if (pendentes) untracked(() => this.service.marcarLidas(id)); }); }
    abrir(id: number): void { try { this.chat.abrir(id); this.erro = ''; } catch (e) { this.erro = e instanceof Error ? e.message : 'Não foi possível abrir.'; } }
    enviar(): void { const id = this.chat.selecionado(); if (id === null) return; try { this.service.enviarMensagem(id, this.texto); this.texto = this.erro = ''; } catch (e) { this.erro = e instanceof Error ? e.message : 'Não foi possível enviar.'; } }
    naoLidas(id: number): number { return this.service.conversa(id).filter(m => m.origem === id && m.destino === this.auth.usuarioId() && !m.lida).length; }
}
