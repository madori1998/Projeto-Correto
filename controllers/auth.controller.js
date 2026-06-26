import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { Usuario, PERFIS } from '../models/index.js';

/** @constant {string} Chave secreta de criptografia injetada via variáveis de ambiente */
const JWT_SECRET = process.env.JWT_SECRET;

// ==========================================================================
//      CONTROLADOR DE AUTENTICAÇÃO E CONTROLE DE ACESSO
// Emissão de tokens JWT, hashing de credenciais e guards de rotas
// ==========================================================================

/**
 * Valida credenciais do usuário, gerencia compatibilidade de payloads e emite tokens de acesso JWT
 * @route POST /api/login
 * @param {Object} req - Objeto de requisição express com corpo contendo as chaves de acesso
 * @param {Object} res - Objeto de resposta express
 * @returns {Promise<Object>} Resposta HTTP contendo a confirmação do status, token JWT e metadados
 */
const login = async (req, res) => {
    try {
        // Mapeamento polimórfico para assegurar compatibilidade com payloads de clientes legados
        const { email, senha, password } = req.body;
        const senhaRecebida = senha || password;

        if (!email || !senhaRecebida) {
            return res.status(400).json({ sucesso: false, mensagem: 'E-mail e senha são obrigatórios.' });
        }

        const usuario = await Usuario.findOne({ where: { email } });

        // Mitigação de vazamento de informações: mensagem genérica para erros de autenticação
        if (!usuario) {
            return res.status(401).json({ sucesso: false, mensagem: 'E-mail ou senha incorretos.' });
        }

        // Comparação por tempo constante contra ataques de timing (Timing Attacks)
        const senhaCorreta = await bcrypt.compare(senhaRecebida, usuario.senha);
        if (!senhaCorreta) {
            return res.status(401).json({ sucesso: false, mensagem: 'E-mail ou senha incorretos.' });
        }

        // Geração do token de sessão estruturado com tempo de expiração fixado em 8 horas
        const token = jwt.sign(
            { id: usuario.id, perfil: usuario.perfil },
            JWT_SECRET,
            { expiresIn: '30min' }
        );

        return res.status(200).json({
            sucesso: true,
            token,
            nome: usuario.nome,
            perfil: usuario.perfil, // Domínio de valores: 'ADM' ou 'CORRETOR'
        });

    } catch (erro) {
        console.error('[AUTH] Erro no login:', erro);
        return res.status(500).json({ sucesso: false, mensagem: 'Erro interno no servidor.' });
    }
};

/**
 * Registra uma nova entidade de usuário na base de dados após validação de regras de unicidade e criptografia
 * @route POST /api/usuarios/registrar
 * @param {Object} req - Objeto de requisição express com payload cadastral detalhado
 * @param {Object} res - Objeto de resposta express
 * @returns {Promise<Object>} Resposta HTTP indicando o sucesso da persistência
 */
const register = async (req, res) => {
    try {
        const { nome, email, senha, perfil, telefone, perguntaSecreta, respostaSecreta } = req.body;

        if (!nome || !email || !senha || !perfil) {
            return res.status(400).json({ sucesso: false, mensagem: 'Nome, e-mail, senha e perfil são obrigatórios.' });
        }

        // Validação estrita do campo de perfil contra a enumeração homologada no modelo
        const perfilValido = Object.values(PERFIS).includes(perfil);
        if (!perfilValido) {
            return res.status(400).json({ sucesso: false, mensagem: `Perfil inválido. Use: ${Object.values(PERFIS).join(' ou ')}.` });
        }

        const existe = await Usuario.findOne({ where: { email } });
        if (existe) {
            return res.status(409).json({ sucesso: false, mensagem: 'Já existe um usuário com este e-mail.' });
        }

        // Aplicação de Salt Rounds (fator de custo 10) para proteção da credencial primária
        const senhaCriptografada = await bcrypt.hash(senha, 10);

        // Sanitização estrutural e Hashing da resposta ao desafio de segurança
        const respostaLimpa = respostaSecreta ? respostaSecreta.trim().toLowerCase() : '';
        const respostaHasheada = respostaLimpa ? await bcrypt.hash(respostaLimpa, 10) : '';

        await Usuario.create({
            nome,
            email,
            senha: senhaCriptografada,
            perfil,
            telefone: telefone || null,
            perguntaSecreta: perguntaSecreta || 'Qual o seu código de verificação interno?',
            respostaSecreta: respostaHasheada,
        });

        return res.status(201).json({ sucesso: true, mensagem: `Usuário "${nome}" cadastrado com sucesso!` });

    } catch (erro) {
        console.error('[AUTH] Erro ao cadastrar:', erro);
        return res.status(500).json({ sucesso: false, mensagem: 'Erro interno no servidor.' });
    }
};

// ==========================================================================
// MIDDLEWARES DE MIDDLEWARE CHAIN / INTERCEPTORS
// ==========================================================================

/**
 * Intercepta a requisição, analisa os cabeçalhos HTTP (Authorization Header),
 * valida o token JWT fornecido e anexa o payload decodificado ao escopo do objeto `req`.
 * @param {Object} req - Objeto de requisição do Express.
 * @param {Object} res - Objeto de resposta do Express.
 * @param {Function} next - Função de callback para o próximo middleware da cadeia.
 */
const validateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Extração da assinatura seguindo o padrão 'Bearer <token>'

    if (!token) {
        return res.status(401).json({ sucesso: false, mensagem: 'Acesso negado. Token não fornecido.' });
    }

    try {
        const payload = jwt.verify(token, JWT_SECRET);
        req.usuario = payload; // Injeção de dependência contextual: { id, perfil }
        next();
    } catch (erro) {
        return res.status(403).json({ sucesso: false, mensagem: 'Token inválido ou expirado.' });
    }
};

/**
 * Intercepta o pipeline de execução e bloqueia requisições cujos payloads de sessão
 * não correspondam ao nível hierárquico de Administrador (RBAC Guard).
 * @param {Object} req - Objeto de requisição contendo a propriedade `usuario` injetada.
 * @param {Object} res - Objeto de resposta do Express.
 * @param {Function} next - Função de callback para o próximo middleware da cadeia.
 */
const exigirADM = (req, res, next) => {
    if (req.usuario?.perfil !== PERFIS.ADM) {
        return res.status(403).json({ sucesso: false, mensagem: 'Acesso restrito a administradores.' });
    }
    next();
};

export default { login, register, validateToken, exigirADM };