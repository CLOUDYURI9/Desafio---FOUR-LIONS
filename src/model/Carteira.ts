import pg from "pg";
import { DatabaseModel } from "./DatabaseModel";

const database = new DatabaseModel().pool;

/**
 * Classe que representa a carteira digital de um usuário.
 * Cada usuário possui exatamente uma carteira (relação 1:1).
 */
export class Carteira {

    /* Atributos */
    private idCarteira: number = 0;
    private idUsuario: number;
    private saldo: number;

    /**
     * Construtor da classe Carteira
     *
     * @param idUsuario Identificador do usuário dono da carteira
     * @param saldo Saldo atual da carteira
     */
    constructor(idUsuario: number, saldo: number = 0) {
        this.idUsuario = idUsuario;
        this.saldo = saldo;
    }

    /* Métodos get e set */
    public getIdCarteira(): number {
        return this.idCarteira;
    }

    public setIdCarteira(idCarteira: number): void {
        this.idCarteira = idCarteira;
    }

    public getIdUsuario(): number {
        return this.idUsuario;
    }

    public setIdUsuario(idUsuario: number): void {
        this.idUsuario = idUsuario;
    }

    public getSaldo(): number {
        return this.saldo;
    }

    public setSaldo(saldo: number): void {
        this.saldo = saldo;
    }

    //METODO PARA ACESSAR O BANCO DE DADOS

    /**
     * Busca a carteira de um usuário pelo id do usuário (consulta simples,
     * sem travar a linha - usada apenas para exibir saldo, nunca antes de
     * uma escrita).
     *
     * @param idUsuario Identificador do usuário
     * @returns {Promise<Carteira | null>} A carteira encontrada, ou `null` se não existir/erro.
     */
    static async buscarPorIdUsuario(idUsuario: number): Promise<Carteira | null> {
        try {
            const queryBusca = `SELECT id_carteira, id_usuario, saldo FROM carteira WHERE id_usuario = $1;`;
            const respostaBD = await database.query(queryBusca, [idUsuario]);

            if (respostaBD.rowCount === 0) {
                return null;
            }

            const linha = respostaBD.rows[0];
            const carteiraEncontrada = new Carteira(linha.id_usuario, parseFloat(linha.saldo));
            carteiraEncontrada.setIdCarteira(linha.id_carteira);
            return carteiraEncontrada;

        } catch (error) {
            console.log(`Erro ao acessar o modelo : ${error}`);
            return null;
        }
    }

    /**
     * Busca a carteira de um usuário travando a linha para escrita
     * (`SELECT ... FOR UPDATE`), dentro de uma transação já aberta.
     *
     *
     * @param client Cliente de conexão com uma transação já iniciada (BEGIN)
     * @param idUsuario Identificador do usuário
     * @returns {Promise<Carteira | null>} A carteira encontrada (travada), ou `null` se não existir.
     */
    static async buscarParaAtualizacao(client: pg.PoolClient, idUsuario: number): Promise<Carteira | null> {
        const queryBusca = `SELECT id_carteira, id_usuario, saldo
                             FROM carteira
                             WHERE id_usuario = $1
                             FOR UPDATE;`;
        const respostaBD = await client.query(queryBusca, [idUsuario]);

        if (respostaBD.rowCount === 0) {
            return null;
        }

        const linha = respostaBD.rows[0];
        const carteiraEncontrada = new Carteira(linha.id_usuario, parseFloat(linha.saldo));
        carteiraEncontrada.setIdCarteira(linha.id_carteira);
        return carteiraEncontrada;
    }

    /**
     * Atualiza o saldo de uma carteira, dentro de uma transação já aberta.
     *
     * @param client Cliente de conexão com uma transação já iniciada (BEGIN)
     * @param idUsuario Identificador do usuário
     * @param novoSaldo Novo valor de saldo a ser persistido
     */
    static async atualizarSaldo(client: pg.PoolClient, idUsuario: number, novoSaldo: number): Promise<void> {
        const queryUpdate = `UPDATE carteira SET saldo = $1 WHERE id_usuario = $2;`;
        await client.query(queryUpdate, [novoSaldo, idUsuario]);
    }

    /**
     * Credita um valor na carteira de um usuário (depósito).
     *
     * @param idUsuario Identificador do usuário que vai receber o depósito
     * @param valor Valor a ser depositado (deve ser maior que zero)
     * @returns {Promise<{ sucesso: boolean; novoSaldo?: number }>} Resultado do depósito
     */
    static async realizarDeposito(idUsuario: number, valor: number): Promise<{ sucesso: boolean; novoSaldo?: number }> {
        if (!(valor > 0)) {
            return { sucesso: false };
        }

        const client: pg.PoolClient = await database.connect();

        try {
            await client.query("BEGIN");

            const carteira = await Carteira.buscarParaAtualizacao(client, idUsuario);

            if (!carteira) {
                await client.query("ROLLBACK");
                return { sucesso: false };
            }

            // Arredondamento explícito para 2 casas decimais: evita que
            // somas sucessivas em ponto flutuante (ex.: 0.1 + 0.2) acumulem
            // pequenos erros de centavos no saldo.
            const novoSaldo = Math.round((carteira.getSaldo() + valor) * 100) / 100;
            await Carteira.atualizarSaldo(client, idUsuario, novoSaldo);

            await client.query("COMMIT");

            return { sucesso: true, novoSaldo };

        } catch (error) {
            await client.query("ROLLBACK");
            console.log("Erro ao realizar depósito. Verifique os logs para mais detalhes.");
            console.log(error);
            return { sucesso: false };
        } finally {
            client.release();
        }
    }
}
