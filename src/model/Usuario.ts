import bcrypt from "bcryptjs";
import { DatabaseModel } from "./DatabaseModel";

const database = new DatabaseModel().pool;


export enum TipoUsuario {
    COMUM = "COMUM",
    LOJISTA = "LOJISTA"
}

/**
 * Resultado de uma tentativa de cadastro de usuário.
 * Separar "sucesso", "usuario" e "conflito" em um objeto evita que o
 * controller precise interpretar um retorno null de forma ambígua
 */
export interface ResultadoCadastro {
    sucesso: boolean;
    usuario?: Usuario;
    conflito?: boolean;
}

/**
 * Classe que representa um usuário do BankingApp (comum ou lojista).
 */
export class Usuario {

    /* Atributos */
    private idUsuario: number = 0;
    private nomeCompleto: string;
    private cpf: string;
    private email: string;
    private senha: string;
    private tipo: TipoUsuario;

    /**
     * Construtor da classe Usuario
     *
     * @param nomeCompleto Nome completo do usuário
     * @param cpf CPF do usuário (somente dígitos)
     * @param email E-mail do usuário
     * @param senha Senha do usuário (texto puro na entrada; é a classe quem cuida do hash)
     * @param tipo Tipo do usuário (COMUM ou LOJISTA)
     */
    constructor(
        nomeCompleto: string,
        cpf: string,
        email: string,
        senha: string,
        tipo: TipoUsuario = TipoUsuario.COMUM
    ) {
        this.nomeCompleto = nomeCompleto;
        this.cpf = cpf;
        this.email = email;
        this.senha = senha;
        this.tipo = tipo;
    }

    /* Métodos get e set */
    public getIdUsuario(): number {
        return this.idUsuario;
    }

    public setIdUsuario(idUsuario: number): void {
        this.idUsuario = idUsuario;
    }

    public getNomeCompleto(): string {
        return this.nomeCompleto;
    }

    public setNomeCompleto(nomeCompleto: string): void {
        this.nomeCompleto = nomeCompleto;
    }

    public getCpf(): string {
        return this.cpf;
    }

    public setCpf(cpf: string): void {
        this.cpf = cpf;
    }

    public getEmail(): string {
        return this.email;
    }

    public setEmail(email: string): void {
        this.email = email;
    }

    public getSenha(): string {
        return this.senha;
    }

    public setSenha(senha: string): void {
        this.senha = senha;
    }

    public getTipo(): TipoUsuario {
        return this.tipo;
    }

    public setTipo(tipo: TipoUsuario): void {
        this.tipo = tipo;
    }


    public isLojista(): boolean {
        return this.tipo === TipoUsuario.LOJISTA;
    }

    //METODO PARA ACESSAR O BANCO DE DADOS
    

    /**
     * Método estático responsável por listar todos os usuários do banco de dados.
     * A senha nunca é devolvida (fica sempre como string vazia), mesmo sendo
     * o hash e não a senha em texto puro - não há motivo para expor esse dado.
     *
     * @returns {Promise<Array<Usuario> | null>} Lista de usuários em caso de sucesso, ou `null` em caso de erro.
     */
    static async listarUsuarios(): Promise<Array<Usuario> | null> {
        let listaDeUsuarios: Array<Usuario> = [];

        try {
            const querySelectUsuario = `SELECT id_usuario, nome_completo, cpf, email, tipo FROM usuario;`;
            const respostaBD = await database.query(querySelectUsuario);

            respostaBD.rows.forEach((usuario) => {
                let novoUsuario = new Usuario(
                    usuario.nome_completo,
                    usuario.cpf,
                    usuario.email,
                    "",
                    usuario.tipo
                );
                novoUsuario.setIdUsuario(usuario.id_usuario);
                listaDeUsuarios.push(novoUsuario);
            });

            return listaDeUsuarios;

        } catch (error) {
            console.log(`Erro ao acessar o modelo : ${error}`);
            return null;
        }
    }

    /**
     * Busca um usuário pelo CPF ou pelo e-mail.
     * Utilizado para validar a unicidade antes de cadastrar um novo usuário.
     *
     * @param cpf CPF a ser pesquisado
     * @param email E-mail a ser pesquisado
     * @returns {Promise<Usuario | null>} O usuário encontrado, ou `null` se não existir/erro.
     */
    static async buscarPorCpfOuEmail(cpf: string, email: string): Promise<Usuario | null> {
        try {
            const queryBusca = `SELECT id_usuario, nome_completo, cpf, email, senha, tipo
                                 FROM usuario
                                 WHERE cpf = $1 OR email = $2;`;
            const respostaBD = await database.query(queryBusca, [cpf, email]);

            if (respostaBD.rowCount === 0) {
                return null;
            }

            const linha = respostaBD.rows[0];
            const usuarioEncontrado = new Usuario(linha.nome_completo, linha.cpf, linha.email, linha.senha, linha.tipo);
            usuarioEncontrado.setIdUsuario(linha.id_usuario);
            return usuarioEncontrado;

        } catch (error) {
            console.log(`Erro ao acessar o modelo : ${error}`);
            return null;
        }
    }

    /**
     * Busca um usuário pelo id.
     *
     * @param idUsuario Identificador do usuário
     * @returns {Promise<Usuario | null>} O usuário encontrado, ou `null` se não existir/erro.
     */
    static async buscarPorId(idUsuario: number): Promise<Usuario | null> {
        try {
            const queryBusca = `SELECT id_usuario, nome_completo, cpf, email, senha, tipo
                                 FROM usuario
                                 WHERE id_usuario = $1;`;
            const respostaBD = await database.query(queryBusca, [idUsuario]);

            if (respostaBD.rowCount === 0) {
                return null;
            }

            const linha = respostaBD.rows[0];
            const usuarioEncontrado = new Usuario(linha.nome_completo, linha.cpf, linha.email, linha.senha, linha.tipo);
            usuarioEncontrado.setIdUsuario(linha.id_usuario);
            return usuarioEncontrado;

        } catch (error) {
            console.log(`Erro ao acessar o modelo : ${error}`);
            return null;
        }
    }

    /**
     * Cadastra um novo usuário e a respectiva carteira digital (saldo inicial 0).
     *
     *
     * @param usuario Objeto com os dados do usuário a ser cadastrado
     * @returns {Promise<ResultadoCadastro>} Resultado do cadastro (sucesso, usuário criado ou conflito de unicidade)
     */
    static async cadastrarUsuario(usuario: Usuario): Promise<ResultadoCadastro> {
        const client = await database.connect();
        try {
            await client.query("BEGIN");

            const senhaHash = await bcrypt.hash(usuario.getSenha(), 10);

            const queryInsertUsuario = `INSERT INTO usuario (nome_completo, cpf, email, senha, tipo)
                                         VALUES ($1, $2, $3, $4, $5)
                                         RETURNING id_usuario;`;
            const respostaUsuario = await client.query(queryInsertUsuario, [
                usuario.getNomeCompleto(),
                usuario.getCpf(),
                usuario.getEmail(),
                senhaHash,
                usuario.getTipo()
            ]);

            const idUsuarioCriado = respostaUsuario.rows[0].id_usuario;

            const queryInsertCarteira = `INSERT INTO carteira (id_usuario, saldo) VALUES ($1, 0);`;
            await client.query(queryInsertCarteira, [idUsuarioCriado]);

            await client.query("COMMIT");

            usuario.setIdUsuario(idUsuarioCriado);
            usuario.setSenha(""); 
            return { sucesso: true, usuario };

        } catch (error: any) {
            await client.query("ROLLBACK");
            console.log("Erro ao cadastrar o usuário. Verifique os logs para mais detalhes.");
            console.log(error);

            // 23505 = unique_violation no PostgreSQL. É a camada final de
            // proteção contra uma condição de corrida: duas requisições
            // poderiam passar pela verificação prévia de unicidade quase ao
            // mesmo tempo, antes de qualquer um dos dois INSERTs ser efetivado.
            if (error?.code === "23505") {
                return { sucesso: false, conflito: true };
            }

            return { sucesso: false };
        } finally {
            client.release();
        }
    }
}
