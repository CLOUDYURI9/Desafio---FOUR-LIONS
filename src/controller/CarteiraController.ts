import { Request, Response } from "express";
import { Carteira } from "../model/Carteira";


class CarteiraController extends Carteira {

    /**
     * Consulta o saldo atual da carteira de um usuário.
     *
     * @param {Request} req - O objeto da requisição HTTP (espera `idUsuario` nos parâmetros da rota).
     * @param {Response} res - O objeto da resposta HTTP.
     * @returns {Promise<Response>} 200 com o saldo, ou 404 se a carteira não existir.
     */
    static async consultarSaldo(req: Request, res: Response): Promise<Response> {
        try {
            const idUsuario = parseInt(req.params.idUsuario as string);

            if (Number.isNaN(idUsuario)) {
                return res.status(400).json({ mensagem: "idUsuario deve ser numérico." });
            }

            const carteira = await Carteira.buscarPorIdUsuario(idUsuario);

            if (!carteira) {
                return res.status(404).json({ mensagem: "Carteira não encontrada para este usuário." });
            }

            return res.status(200).json({
                idUsuario: carteira.getIdUsuario(),
                saldo: carteira.getSaldo()
            });

        } catch (error) {
            console.log(`Erro ao consultar saldo. ${error}`);
            return res.status(400).json({ mensagem: "Não foi possível consultar o saldo." });
        }
    }

    /*
     *
     * @param {Request} req - O objeto da requisição HTTP (espera `idUsuario` nos parâmetros da rota e `valor` no corpo).
     * @param {Response} res - O objeto da resposta HTTP.
     * @returns {Promise<Response>} 200 com o novo saldo, 400 em caso de valor inválido, ou 404 se o usuário não existir.
     */
    static async depositar(req: Request, res: Response): Promise<Response> {
        try {
            const idUsuario = parseInt(req.params.idUsuario as string);
            const valorRecebido = Number(req.body?.valor);

            if (Number.isNaN(idUsuario)) {
                return res.status(400).json({ mensagem: "idUsuario deve ser numérico." });
            }

            if (Number.isNaN(valorRecebido) || !(valorRecebido > 0)) {
                return res.status(400).json({ mensagem: "O campo valor deve ser numérico e maior que zero." });
            }

            const resultado = await Carteira.realizarDeposito(idUsuario, valorRecebido);

            if (!resultado.sucesso) {
                return res.status(404).json({ mensagem: "Não foi possível depositar. Verifique se o idUsuario existe." });
            }

            return res.status(200).json({
                mensagem: "Depósito realizado com sucesso!",
                idUsuario,
                saldoAtual: resultado.novoSaldo
            });

        } catch (error) {
            console.log(`Erro ao realizar depósito. ${error}`);
            return res.status(400).json({ mensagem: "Não foi possível realizar o depósito." });
        }
    }
}

export default CarteiraController;
