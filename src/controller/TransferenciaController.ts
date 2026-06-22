import { Request, Response } from "express";
import { Transferencia, ErroTransferencia } from "../model/Transferencia";

interface TransferenciaDTO {
    idPagador: number;
    idRecebedor: number;
    valor: number;
}

/**
 * Mapeia cada erro de negócio da transferência para um status HTTP
 */
const mensagensDeErro: Record<ErroTransferencia, { status: number; mensagem: string }> = {
    [ErroTransferencia.VALOR_INVALIDO]: { status: 400, mensagem: "O valor da transferência deve ser maior que zero." },
    [ErroTransferencia.TRANSFERENCIA_PARA_SI_MESMO]: { status: 400, mensagem: "Não é possível transferir para o próprio usuário." },
    [ErroTransferencia.PAGADOR_NAO_ENCONTRADO]: { status: 404, mensagem: "Usuário Comun não encontrado." },
    [ErroTransferencia.RECEBEDOR_NAO_ENCONTRADO]: { status: 404, mensagem: "Usuário Lojista não encontrado." },
    [ErroTransferencia.PAGADOR_LOJISTA]: { status: 403, mensagem: "Lojistas não podem enviar transferências, apenas receber." },
    [ErroTransferencia.SALDO_INSUFICIENTE]: { status: 422, mensagem: "Saldo insuficiente para realizar a transferência." },
    [ErroTransferencia.ERRO_INTERNO]: { status: 500, mensagem: "Erro interno ao processar a transferência." }
};

/**
 * Classe Controller para gerenciar as requisições relacionadas ao objeto Transferencia.
 * Esta classe herda da classe Transferencia e contém métodos responsáveis por
 * lidar com requisições HTTP. É o principal fluxo avaliado neste desafio.
 */
class TransferenciaController extends Transferencia {

    /**
     * Método estático responsável por listar o histórico de transferências.
     *
     * @param {Request} req - O objeto da requisição HTTP.
     * @param {Response} res - O objeto da resposta HTTP.
     * @returns {Promise<void>} Envia a lista de transferências ao cliente em caso de sucesso, ou uma mensagem de erro em caso de falha.
     */
    static async todos(req: Request, res: Response) {
        try {
            const listaDeTransferencias = await Transferencia.listarTransferencias();
            res.status(200).json(listaDeTransferencias);
        } catch (error) {
            console.log(`Erro ao acessar método herdado ${error}`);
            res.status(400).json("Erro ao recuperar as informações de transferências");
        }
    }

    /**
     * Método controller para realizar uma transferência entre dois usuários.
     *
     *
     * @param {Request} req - Objeto de requisição HTTP, contendo o corpo com os dados no formato `TransferenciaDTO`.
     * @param {Response} res - Objeto de resposta HTTP usado para retornar o status e a mensagem ao cliente.
     * @returns {Promise<Response>} 200 em caso de sucesso, ou o status correspondente ao erro de negócio identificado.
     */
    static async novo(req: Request, res: Response): Promise<Response> {
        try {
            const transferenciaRecebida: TransferenciaDTO = req.body;

            if (
                transferenciaRecebida?.idPagador === undefined ||
                transferenciaRecebida?.idRecebedor === undefined ||
                transferenciaRecebida?.valor === undefined
            ) {
                return res.status(400).json({ mensagem: "idPagador, idRecebedor e valor são obrigatórios." });
            }

            const idPagador = Number(transferenciaRecebida.idPagador);
            const idRecebedor = Number(transferenciaRecebida.idRecebedor);
            const valor = Number(transferenciaRecebida.valor);

            if (Number.isNaN(idPagador) || Number.isNaN(idRecebedor) || Number.isNaN(valor)) {
                return res.status(400).json({ mensagem: "idPagador, idRecebedor e valor devem ser numéricos." });
            }

            const resultado = await Transferencia.realizarTransferencia(idPagador, idRecebedor, valor);

            if (resultado.sucesso && resultado.transferencia) {
                const transferenciaCriada = resultado.transferencia;
                return res.status(200).json({
                    mensagem: "Transferência realizada com sucesso!",
                    transferencia: {
                        idTransferencia: transferenciaCriada.getIdTransferencia(),
                        idPagador: transferenciaCriada.getIdPagador(),
                        idRecebedor: transferenciaCriada.getIdRecebedor(),
                        valor: transferenciaCriada.getValor(),
                        dataTransferencia: transferenciaCriada.getDataTransferencia()
                    }
                });
            }

            const erro = resultado.erro ?? ErroTransferencia.ERRO_INTERNO;
            const erroMapeado = mensagensDeErro[erro];
            return res.status(erroMapeado.status).json({ mensagem: erroMapeado.mensagem });

        } catch (error) {
            console.log(`Erro ao realizar uma transferência. ${error}`);
            return res.status(500).json({ mensagem: "Não foi possível realizar a transferência. Entre em contato com o administrador do sistema." });
        }
    }
}

export default TransferenciaController;
