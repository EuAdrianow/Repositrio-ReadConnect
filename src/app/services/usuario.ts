
import {
    Injectable,
    signal
} from '@angular/core';

import {
    Usuario,
    DadosCadastro,
    DadosAtualizacaoPerfil
} from '../models/usuario';

interface UsuarioArmazenado extends Usuario {
    senhaHash: string;
    salt: string;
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
        email: 'aluno@readconnect.com',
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

                    const usuarios = resultado.map(usuario => ({
                        ...usuario,
                        tipo: usuario.tipo === 'ALUNO'
                            ? 'LEITOR'
                            : usuario.tipo
                    }));

                    localStorage.setItem(
                        this.storageKey,
                        JSON.stringify(usuarios)
                    );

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

    // CADASTRAR USUÁRIO

    async cadastrar(
        dados: DadosCadastro
    ): Promise<Usuario> {

        const nome = dados.nome.trim();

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

        const novoId = Math.max(
            1,
            ...this.usuariosSignal().map(
                usuario => usuario.id
            )
        ) + 1;

        const novoUsuario: UsuarioArmazenado = {
            id: novoId,
            nome,
            email,
            senhaHash,
            salt,
            fotoUrl: '',
            biografia: '',
            dataCadastro: new Date().toISOString(),
            tipo: 'LEITOR'
        };

        this.salvar([
            ...this.usuariosSignal(),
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
            biografia,
            fotoUrl
        };

        const usuarios = this.usuariosSignal().map(
            item => item.id === id
                ? {
                    ...item,
                    nome,
                    biografia,
                    fotoUrl
                }
                : item
        );

        this.salvar(usuarios);

        return perfilAtualizado;
    }
}
