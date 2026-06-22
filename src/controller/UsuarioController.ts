import { Request, Response } from "express";
import { Usuario, TipoUsuario } from "../model/Usuario";

interface UsuarioDTO {
    nomeCompleto: string;
    cpf: string;
    email: string;
    senha: string;
    tipo?: TipoUsuario;
}

/**
 * Classe Controller para gerenciar as requisições relacionadas ao objeto Usuario.
 * Esta classe herda da classe Usuario e contém métodos responsáveis por lidar
 * com requisições HTTP.
 */
class UsuarioController extends Usuario {

    /**
     * Método estático responsável por listar todos os usuários.
     *
     * @param {Request} req - O objeto da requisição HTTP.
     * @param {Response} res - O objeto da resposta HTTP.
     * @returns {Promise<void>} Envia a lista de usuários ao cliente em caso de sucesso, ou uma mensagem de erro em caso de falha.
     */
    static async todos(req: Request, res: Response) {
        try {
            const listaDeUsuarios = await Usuario.listarUsuarios();
            res.status(200).json(listaDeUsuarios);
        } catch (error) {
            console.log(`Erro ao acessar método herdado ${error}`);
            res.status(400).json("Erro ao recuperar as informações de usuários");
        }
    }

    /**
     * Método controller para cadastrar um novo usuário (comum ou lojista).
     *
     *
     * @param {Request} req - Objeto de requisição HTTP, contendo o corpo com os dados do usuário no formato `UsuarioDTO`.
     * @param {Response} res - Objeto de resposta HTTP usado para retornar o status e a mensagem ao cliente.
     * @returns {Promise<Response>} 200 em caso de sucesso, 400/409 em caso de erro de validação/conflito.
     */
    static async novo(req: Request, res: Response): Promise<Response> {
        try {
            const usuarioRecebido: UsuarioDTO = req.body;

            // validação dos campos obrigatórios
            if (!usuarioRecebido?.nomeCompleto || !usuarioRecebido?.cpf ||
                !usuarioRecebido?.email || !usuarioRecebido?.senha) {
                return res.status(400).json({ mensagem: "Nome completo, CPF, e-mail e senha são obrigatórios." });
            }

            // validação simples de formato de CPF (somente números, 11 dígitos)
            const cpfSomenteNumeros = usuarioRecebido.cpf.replace(/\D/g, "");
            if (cpfSomenteNumeros.length !== 11) {
                return res.status(400).json({ mensagem: "CPF inválido. Informe os 11 dígitos do CPF." });
            }

            // validação simples de formato de e-mail
            const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(usuarioRecebido.email);
            if (!emailValido) {
                return res.status(400).json({ mensagem: "E-mail inválido." });
            }

            // validação mínima de senha
            if (usuarioRecebido.senha.length < 6) {
                return res.status(400).json({ mensagem: "A senha deve ter pelo menos 6 caracteres." });
            }

            const tipoRecebido = usuarioRecebido.tipo === TipoUsuario.LOJISTA
                ? TipoUsuario.LOJISTA
                : TipoUsuario.COMUM;

           
            const usuarioExistente = await Usuario.buscarPorCpfOuEmail(cpfSomenteNumeros, usuarioRecebido.email);
            if (usuarioExistente) {
                return res.status(409).json({ mensagem: "Já existe um usuário cadastrado com este CPF ou e-mail." });
            }

            const novoUsuario = new Usuario(
                usuarioRecebido.nomeCompleto,
                cpfSomenteNumeros,
                usuarioRecebido.email,
                usuarioRecebido.senha,
                tipoRecebido
            );

            const resultadoCadastro = await Usuario.cadastrarUsuario(novoUsuario);

            if (resultadoCadastro.sucesso && resultadoCadastro.usuario) {
                const usuarioCriado = resultadoCadastro.usuario;
                return res.status(200).json({
                    mensagem: "Usuário cadastrado com sucesso!",
                    usuario: {
                        idUsuario: usuarioCriado.getIdUsuario(),
                        nomeCompleto: usuarioCriado.getNomeCompleto(),
                        cpf: usuarioCriado.getCpf(),
                        email: usuarioCriado.getEmail(),
                        tipo: usuarioCriado.getTipo()
                    }
                });
            }

            if (resultadoCadastro.conflito) {
                return res.status(409).json({ mensagem: "Já existe um usuário cadastrado com este CPF ou e-mail." });
            }

            return res.status(400).json({ mensagem: "Erro ao cadastrar o usuário. Entre em contato com o administrador do sistema." });

        } catch (error) {
            console.log(`Erro ao cadastrar um usuário. ${error}`);
            return res.status(400).json({ mensagem: "Não foi possível cadastrar o usuário. Entre em contato com o administrador do sistema." });
        }
    }
}

export default UsuarioController;
