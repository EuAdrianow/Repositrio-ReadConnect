
import {
    Injectable,
    signal
} from '@angular/core';

import {
    Usuario,
    DadosCadastro,
    DadosAtualizacaoPerfil,
    EMAIL_ADMIN_RAIZ,
    EMAIL_DEMONSTRACAO,
    TipoUsuario
} from '../models/usuario';

interface UsuarioArmazenado extends Usuario {
    senhaHash: string;
    salt: string;
    versaoHierarquia: 1;
}

@Injectable({
    providedIn: 'root'
})
export class UsuarioService {

    private readonly storageKey =
        'readconnect_usuarios';

    private readonly usuarioDemo: Usuario = {
        id: 1,
        nome: 'Visitante',
        nickname: 'visitante',
        email: EMAIL_DEMONSTRACAO,
        fotoUrl: '',
        biografia: '',
        dataCadastro: '2026-11-29T00:00:00',
        tipo: 'DEMO'
    };

    private readonly usuariosSignal =
        signal<UsuarioArmazenado[]>(this.carregar());

    constructor() {

        try {

            localStorage.removeItem(
                'readconnect_perfil_demo'
            );

        } catch (erro) {

            console.error(
                'Erro ao limpar perfil demonstrativo:',
                erro
            );
        }
    }

    private carregar(): UsuarioArmazenado[] {

        try {

            const dados = localStorage.getItem(
                this.storageKey
            );

            if (dados) {

                const resultado = JSON.parse(dados);

                if (Array.isArray(resultado)) {

                    // A versão por registro torna a migração única e preserva
                    // promoções feitas pelo proprietário depois da atualização.
                    const registros = resultado as (Omit<UsuarioArmazenado, 'tipo' | 'versaoHierarquia'> & {
                        tipo: string;
                        versaoHierarquia?: number;
                    })[];
                    const indiceRaiz = registros.findIndex(usuario =>
                        usuario.email.trim().toLowerCase() === EMAIL_ADMIN_RAIZ
                    );
                    const usados = new Set<string>(['visitante']);
                    const usuarios: UsuarioArmazenado[] = registros.map((usuario, indice) => {
                        const tipo: TipoUsuario = indice === indiceRaiz
                            ? 'SUPER_ADMIN'
                            : usuario.versaoHierarquia === 1 && usuario.tipo === 'ADMIN'
                                ? 'ADMIN'
                                : 'LEITOR';
                        let nickname = (usuario.nickname ?? '').trim();
                        if (!/^[a-zA-Z0-9._]{3,30}$/.test(nickname) || usados.has(nickname.toLowerCase())) {
                            const base = usuario.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '').slice(0, 18) || 'leitor';
                            nickname = `${base}.${usuario.id}`;
                            let n = 1;
                            while (usados.has(nickname.toLowerCase())) nickname = `${base.slice(0,12)}.${usuario.id}.${n++}`;
                        }
                        usados.add(nickname.toLowerCase());
                        return { ...usuario, nickname, tipo, versaoHierarquia: 1 };
                    });

                    if (JSON.stringify(usuarios) !== JSON.stringify(resultado)) {
                        localStorage.setItem(this.storageKey, JSON.stringify(usuarios));
                    }

                    return usuarios;
                }
            }

        } catch (erro) {

            console.error(
                'Erro ao carregar usuários:',
                erro
            );
        }

        return [];
    }

    private salvar(
        usuarios: UsuarioArmazenado[]
    ): void {

        localStorage.setItem(
            this.storageKey,
            JSON.stringify(usuarios)
        );

        this.usuariosSignal.set(usuarios);
    }

    private dadosPublicos(
        usuario: UsuarioArmazenado
    ): Usuario {

        const {
            senhaHash,
            salt,
            versaoHierarquia,
            ...dados
        } = usuario;

        return dados;
    }

    private async gerarHash(
        senha: string,
        salt: string
    ): Promise<string> {

        const encoder = new TextEncoder();

        const chave = await crypto.subtle.importKey(
            'raw',
            encoder.encode(senha),
            'PBKDF2',
            false,
            ['deriveBits']
        );

        const hash = await crypto.subtle.deriveBits(
            {
                name: 'PBKDF2',
                salt: encoder.encode(salt),
                iterations: 600000,
                hash: 'SHA-256'
            },
            chave,
            256
        );

        return Array.from(new Uint8Array(hash))
            .map(byte =>
                byte.toString(16).padStart(2, '0')
            )
            .join('');
    }

    // CONSULTAR USUÁRIOS

    listar(): Usuario[] {

        return [
            { ...this.usuarioDemo },
            ...this.usuariosSignal().map(
                usuario => this.dadosPublicos(usuario)
            )
        ];
    }

    buscarPorId(id: number): Usuario | undefined {

        return this.listar().find(
            usuario => usuario.id === id
        );
    }

    buscarPorEmail(
        email: string
    ): Usuario | undefined {

        const emailNormalizado =
            email.trim().toLowerCase();

        return this.listar().find(
            usuario => usuario.email === emailNormalizado
        );
    }

    // VALIDAR PROPRIETÁRIO DO PERFIL

    private validarProprietario(id: number): void {

        const sessao = localStorage.getItem(
            'readconnect_sessao'
        );

        const usuarioAtual = this.buscarPorId(
            Number(sessao)
        );

        if (
            !usuarioAtual ||
            usuarioAtual.tipo === 'DEMO' ||
            usuarioAtual.id !== id
        ) {

            throw new Error(
                'Você não possui permissão para alterar este perfil.'
            );
        }
    }

    alterarTipo(id: number, tipo: 'LEITOR' | 'ADMIN'): void {
        // Consulte os dados persistidos antes da alteração para evitar usar
        // uma função desatualizada de outra aba do navegador.
        const usuarios = this.carregar();
        const sessao = Number(localStorage.getItem('readconnect_sessao'));
        const atual = usuarios.find(u => u.id === sessao);
        if (atual?.tipo !== 'SUPER_ADMIN' ||
            atual.email.trim().toLowerCase() !== EMAIL_ADMIN_RAIZ) {
            throw new Error('Somente o Administrador Raiz pode alterar permissões.');
        }
        if (tipo !== 'LEITOR' && tipo !== 'ADMIN') {
            throw new Error('Tipo de usuário inválido.');
        }
        const alvo = usuarios.find(u => u.id === id);
        if (!alvo) {
            throw new Error('Conta não encontrada ou protegida.');
        }
        if (alvo.id === atual.id || alvo.tipo === 'SUPER_ADMIN' ||
            alvo.email.trim().toLowerCase() === EMAIL_ADMIN_RAIZ) {
            throw new Error('A função do Administrador Raiz não pode ser alterada.');
        }
        this.salvar(usuarios.map(u => u.id === id ? { ...u, tipo } : u));
    }

    private validarNickname(valor: string, id?: number): string {
        const nickname = valor.trim();
        if (!/^[a-zA-Z0-9._]{3,30}$/.test(nickname)) throw new Error('Nickname: use 3 a 30 letras, números, pontos ou underscores.');
        if (nickname.toLowerCase() === 'visitante' || this.carregar().some(u => u.id !== id && u.nickname.toLowerCase() === nickname.toLowerCase())) throw new Error('Este nickname já está em uso.');
        return nickname;
    }

    async verificarExclusao(id: number, senha: string): Promise<void> {
        this.validarProprietario(id);
        const u = this.carregar().find(x => x.id === id);
        if (!u || u.tipo === 'SUPER_ADMIN' || u.email === EMAIL_ADMIN_RAIZ) throw new Error('Conta protegida.');
        if (await this.gerarHash(senha, u.salt) !== u.senhaHash) throw new Error('Senha incorreta.');
        this.validarProprietario(id);
    }

    async excluirConta(id: number, senha: string, limpar: () => Promise<void>): Promise<void> {
        await this.verificarExclusao(id, senha);
        const atuais = this.carregar();
        localStorage.setItem('readconnect_usuario_ultimo_id', String(Math.max(id, Number(localStorage.getItem('readconnect_usuario_ultimo_id')) || 0, ...atuais.map(u => u.id))));
        await limpar();
        this.validarProprietario(id);
        this.salvar(this.carregar().filter(u => u.id !== id));
    }

    // CADASTRAR USUÁRIO

    async cadastrar(
        dados: DadosCadastro
    ): Promise<Usuario> {

        const nome = dados.nome.trim();
        const nickname = this.validarNickname(dados.nickname, undefined);

        const email =
            dados.email.trim().toLowerCase();

        if (nome.length < 3 || nome.length > 100) {

            throw new Error(
                'Informe um nome entre 3 e 100 caracteres.'
            );
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {

            throw new Error(
                'Informe um e-mail válido.'
            );
        }

        if (
            dados.senha.length < 8 ||
            dados.senha.length > 128
        ) {

            throw new Error(
                'A senha deve possuir entre 8 e 128 caracteres.'
            );
        }

        if (this.buscarPorEmail(email)) {

            throw new Error(
                'Este e-mail já está cadastrado.'
            );
        }

        if (email === EMAIL_ADMIN_RAIZ || email === EMAIL_DEMONSTRACAO) {
            throw new Error('Este e-mail é reservado e não pode ser cadastrado.');
        }

        const salt = Array.from(
            crypto.getRandomValues(new Uint8Array(16))
        )
            .map(byte =>
                byte.toString(16).padStart(2, '0')
            )
            .join('');

        const senhaHash = await this.gerarHash(
            dados.senha,
            salt
        );

        if (this.buscarPorEmail(email)) {

            throw new Error(
                'Este e-mail já está cadastrado.'
            );
        }

        const atuais = this.carregar();
        if (atuais.some(u => u.email === email || u.nickname.toLowerCase() === nickname.toLowerCase())) throw new Error('E-mail ou nickname já cadastrado.');
        const novoId = Math.max(1, Number(localStorage.getItem('readconnect_usuario_ultimo_id')) || 0, ...atuais.map(u => u.id)) + 1;
        localStorage.setItem('readconnect_usuario_ultimo_id', String(novoId));

        const novoUsuario: UsuarioArmazenado = {
            id: novoId,
            nome,
            nickname,
            email,
            senhaHash,
            salt,
            fotoUrl: '',
            biografia: '',
            dataCadastro: new Date().toISOString(),
            tipo: 'LEITOR',
            versaoHierarquia: 1
        };

        this.salvar([
            ...atuais,
            novoUsuario
        ]);

        return this.dadosPublicos(novoUsuario);
    }

    // AUTENTICAR

    async autenticar(
        email: string,
        senha: string
    ): Promise<Usuario> {

        const emailNormalizado =
            email.trim().toLowerCase();

        if (
            emailNormalizado === this.usuarioDemo.email &&
            senha === 'ReadConnect123'
        ) {

            return { ...this.usuarioDemo };
        }

        const usuario = this.usuariosSignal().find(
            item => item.email === emailNormalizado
        );

        if (!usuario) {

            throw new Error(
                'E-mail ou senha incorretos.'
            );
        }

        const hash = await this.gerarHash(
            senha,
            usuario.salt
        );

        if (hash !== usuario.senhaHash) {

            throw new Error(
                'E-mail ou senha incorretos.'
            );
        }

        return this.dadosPublicos(usuario);
    }

    // ATUALIZAR PERFIL

    atualizarPerfil(
        id: number,
        dados: DadosAtualizacaoPerfil
    ): Usuario {

        const usuario = this.buscarPorId(id);

        if (!usuario) {

            throw new Error(
                'Usuário não encontrado.'
            );
        }

        if (usuario.tipo === 'DEMO') {

            throw new Error(
                'A conta demonstrativa não permite alterações no perfil.'
            );
        }

        this.validarProprietario(id);

        const nome = dados.nome.trim();
        const nickname = this.validarNickname(dados.nickname, id);
        const biografia = dados.biografia.trim();
        const fotoUrl = dados.fotoUrl.trim();

        if (nome.length < 3 || nome.length > 100) {

            throw new Error(
                'O nome deve possuir entre 3 e 100 caracteres.'
            );
        }

        if (biografia.length > 500) {

            throw new Error(
                'A biografia deve possuir até 500 caracteres.'
            );
        }

        if (
            fotoUrl &&
            !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/
                .test(fotoUrl)
        ) {

            throw new Error(
                'Formato de imagem inválido.'
            );
        }

        if (fotoUrl.length > 1400000) {

            throw new Error(
                'A imagem ultrapassa o tamanho permitido.'
            );
        }

        const perfilAtualizado: Usuario = {
            ...usuario,
            nome,
            nickname,
            biografia,
            fotoUrl
        };

        const usuarios = this.carregar().map(
            item => item.id === id
                ? {
                    ...item,
                    nome,
                    nickname,
                    biografia,
                    fotoUrl
                }
                : item
        );

        this.salvar(usuarios);

        return perfilAtualizado;
    }
}
