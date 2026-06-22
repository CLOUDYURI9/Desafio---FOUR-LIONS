import { Request, Response, Router } from "express";
import UsuarioController from "./controller/UsuarioController";
import CarteiraController from "./controller/CarteiraController";
import TransferenciaController from "./controller/TransferenciaController";

//Cria um roteador
const router = Router();

//Criando uma rota principal para a aplicação
router.get("/", (req: Request, res: Response) => {
    res.json({ mensagem: "BankingApp API - Desafio técnico" });
});

// Rotas de usuário
// massa de dados para testar o fluxo de transferência)
router.get("/usuario", UsuarioController.todos);
router.post("/usuario", UsuarioController.novo);

// Rota de consulta de saldo
router.get("/carteira/:idUsuario", CarteiraController.consultarSaldo);

router.post("/carteira/:idUsuario/deposito", CarteiraController.depositar);

// Rotas de transferência
router.get("/transferencia", TransferenciaController.todos);
router.post("/transferencia", TransferenciaController.novo);

//exportando as rotas
export { router };
