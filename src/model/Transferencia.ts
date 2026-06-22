import pg from "pg";
import { DatabaseModel } from "./DatabaseModel";
import { Usuario, TipoUsuario } from "./Usuario";
import { Carteira } from "./Carteira";

const database = new DatabaseModel().pool;

/**
 * Erros de negócio que podem ocorrer durante uma transferência.
 * Um enum aqui permite que o controller traduza cada caso para o status
 * HTTP e a mensagem corretos, sem precisar interpretar texto livre vindo
 * do model.
 */
export enum ErroTransferencia {
    PAGADOR_NAO_ENCONTRADO = "PAGADOR_NAO_ENCONTRADO",
    RECEBEDOR_NAO_ENCONTRADO = "RECEBEDOR_NAO_ENCONTRADO",
    PAGADOR_LOJISTA = "PAGADOR_LOJISTA",
    SALDO_INSUFICIENTE = "SALDO_INSUFICIENTE",
    VALOR_INVALIDO = "VALOR_INVALIDO",
    TRANSFERENCIA_PARA_SI_MESMO = "TRANSFERENCIA_PARA_SI_MESMO",
    ERRO_INTERNO = "ERRO_INTERNO"
}

/**
 * Resultado de uma tentativa de transferência.
 */
export interface ResultadoTransferencia {
    sucesso: boolean;
    erro?: ErroTransferencia;
    transferencia?: Transferencia;
}

/**
 * Classe que representa uma transferência de valores entre dois usuários.
 */
export class Transferencia {

    /* Atributos */
    private idTransferencia: number = 0;
    private idPagador: number;
    private idRecebedor: number;
    private valor: number;
    private dataTransferencia: Date;

    /**
     * Construtor da classe Transferencia
     *
     * @param idPagador Identificador do usuário que envia o valor
     * @param idRecebedor Identificador do usuário que recebe o valor
     * @param valor Valor da transferência
     * @param dataTransferencia Data/hora em que a transferência ocorreu
     */
    constructor(idPagador: number, idRecebedor: number, valor: number, dataTransferencia: Date = new Date()) {
        this.idPagador = idPagador;
        this.idRecebedor = idRecebedor;
        this.valor = valor;
        this.dataTransferencia = dataTransferencia;
    }

    /* Métodos get e set */
    public getIdTransferencia(): number {
        return this.idTransferencia;
    }

    public setIdTransferencia(idTransferencia: number): void {
        this.idTransferencia = idTransferencia;
    }

    public getIdPagador(): number {
        return this.idPagador;
    }

    public setIdPagador(idPagador: number): void {
        this.idPagador = idPagador;
    }

    public getIdRecebedor(): number {
        return this.idRecebedor;
    }

    public setIdRecebedor(idRecebedor: number): void {
        this.idRecebedor = idRecebedor;
    }

    public getValor(): number {
        return this.valor;
    }

    public setValor(valor: number): void {
        this.valor = valor;
    }

    public getDataTransferencia(): Date {
        return this.dataTransferencia;
    }

    public setDataTransferencia(dataTransferencia: Date): void {
        this.dataTransferencia = dataTransferencia;
    }

    //METODO PARA ACESSAR O BANCO DE DADOS

    /**
     * Lista o histórico de transferências já realizadas, da mais recente
     * para a mais antiga.
     *
     * @returns {Promise<Array<Transferencia> | null>} Lista de transferências, ou `null` em caso de erro.
     */
    static async listarTransferencias(): Promise<Array<Transferencia> | null> {
        let listaDeTransferencias: Array<Transferencia> = [];

        try {
            const querySelectTransferencia = `SELECT * FROM transferencia ORDER BY data_transferencia DESC;`;
            const respostaBD = await database.query(querySelectTransferencia);

            respostaBD.rows.forEach((transferencia) => {
                const novaTransferencia = new Transferencia(
                    transferencia.id_pagador,
                    transferencia.id_recebedor,
                    parseFloat(transferencia.valor),
                    transferencia.data_transferencia
                );
                novaTransferencia.setIdTransferencia(transferencia.id_transferencia);
                listaDeTransferencias.push(novaTransferencia);
            });

            return listaDeTransferencias;

        } catch (error) {
            console.log(`Erro ao acessar o modelo : ${error}`);
            return null;
        }
    }

    /*
    *
     *
     * @param idPagador Identificador do usuário que envia o valor
     * @param idRecebedor Identificador do usuário que recebe o valor
     * @param valor Valor a ser transferido
     * @returns {Promise<ResultadoTransferencia>} Resultado da operação
     */
    static async realizarTransferencia(
        idPagador: number,
        idRecebedor: number,
        valor: number
    ): Promise<ResultadoTransferencia> {

        if (!(valor > 0)) {
            return { sucesso: false, erro: ErroTransferencia.VALOR_INVALIDO };
        }

        if (idPagador === idRecebedor) {
            return { sucesso: false, erro: ErroTransferencia.TRANSFERENCIA_PARA_SI_MESMO };
        }

        const client: pg.PoolClient = await database.connect();

        try {
            await client.query("BEGIN");

            const primeiroId = Math.min(idPagador, idRecebedor);
            const segundoId = Math.max(idPagador, idRecebedor);

            const carteiraPrimeiro = await Carteira.buscarParaAtualizacao(client, primeiroId);
            const carteiraSegundo = await Carteira.buscarParaAtualizacao(client, segundoId);

            const carteiraPagador = primeiroId === idPagador ? carteiraPrimeiro : carteiraSegundo;
            const carteiraRecebedor = primeiroId === idRecebedor ? carteiraPrimeiro : carteiraSegundo;

            if (!carteiraPagador) {
                await client.query("ROLLBACK");
                return { sucesso: false, erro: ErroTransferencia.PAGADOR_NAO_ENCONTRADO };
            }

            if (!carteiraRecebedor) {
                await client.query("ROLLBACK");
                return { sucesso: false, erro: ErroTransferencia.RECEBEDOR_NAO_ENCONTRADO };
            }

            const pagador = await Usuario.buscarPorId(idPagador);
            if (!pagador) {
                await client.query("ROLLBACK");
                return { sucesso: false, erro: ErroTransferencia.PAGADOR_NAO_ENCONTRADO };
            }

            if (pagador.getTipo() === TipoUsuario.LOJISTA) {
                await client.query("ROLLBACK");
                return { sucesso: false, erro: ErroTransferencia.PAGADOR_LOJISTA };
            }

            if (carteiraPagador.getSaldo() < valor) {
                await client.query("ROLLBACK");
                return { sucesso: false, erro: ErroTransferencia.SALDO_INSUFICIENTE };
            }

            // Arredondamento explícito para 2 casas decimais: evita que
            // operações em ponto flutuante acumulem pequenos erros de
            const novoSaldoPagador = Math.round((carteiraPagador.getSaldo() - valor) * 100) / 100;
            const novoSaldoRecebedor = Math.round((carteiraRecebedor.getSaldo() + valor) * 100) / 100;

            await Carteira.atualizarSaldo(client, idPagador, novoSaldoPagador);
            await Carteira.atualizarSaldo(client, idRecebedor, novoSaldoRecebedor);

            const queryInsertTransferencia = `INSERT INTO transferencia (id_pagador, id_recebedor, valor)
                                               VALUES ($1, $2, $3)
                                               RETURNING id_transferencia, data_transferencia;`;
            const respostaInsert = await client.query(queryInsertTransferencia, [idPagador, idRecebedor, valor]);

            await client.query("COMMIT");

            const transferenciaCriada = new Transferencia(
                idPagador,
                idRecebedor,
                valor,
                respostaInsert.rows[0].data_transferencia
            );
            transferenciaCriada.setIdTransferencia(respostaInsert.rows[0].id_transferencia);

            return { sucesso: true, transferencia: transferenciaCriada };

        } catch (error) {
            await client.query("ROLLBACK");
            console.log("Erro ao realizar a transferência. Verifique os logs para mais detalhes.");
            console.log(error);
            return { sucesso: false, erro: ErroTransferencia.ERRO_INTERNO };
        } finally {
            client.release();
        }
    }
}
