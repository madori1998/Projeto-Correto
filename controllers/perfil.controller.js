// 🌟 IMPORTAÇÕES MODERNAS (ES MODULES):
import { Usuario } from '../models/index.js'; 
import bcrypt from 'bcrypt';

// ==========================================================================
//      CONTROLADOR DE AUTOGESTÃO DE CONTA (USER PROFILE CONTROLLER)
//     Sincronização cadastral, upload de mídias e mutação de credenciais
// ==========================================================================

/**
 * Recupera e retorna os atributos cadastrais permitidos do usuário autenticado a partir do token de sessão
 * @route GET /api/usuarios/me
 * @param {Object} req - Objeto de requisição Express contendo o contexto do usuário autenticado
 * @param {Object} res - Objeto de resposta Express
 * @returns {Promise<Object>} Resposta HTTP contendo os dados do perfil ou payload de erro correspondente
 */
const buscarMeuPerfil = async (req, res) => {
    try {
        const usuarioLogado = req.user || req.usuario;
        const idUsuario = usuarioLogado?.id;

        if (!idUsuario) {
            return res.status(401).json({ 
                sucesso: false, 
                mensagem: 'Não foi possível identificar o usuário pelo token enviado.' 
            });
        }

        // Projeção seletiva de atributos para evitar vazamento de hashes de segurança
        const usuario = await Usuario.findByPk(idUsuario, {
            attributes: ['id', 'nome', 'email', 'telefone', 'fotoUrl', 'perguntaSecreta']
        });

        if (!usuario) {
            return res.status(404).json({ sucesso: false, message: 'Usuário não existe no banco de dados.' });
        }

        return res.status(200).json({ sucesso: true, dados: usuario });
    } catch (erro) {
        console.error('[CRÍTICO PERFIL BACKEND]:', erro);
        return res.status(500).json({ sucesso: false, mensagem: 'Erro interno no servidor ao processar o perfil.' });
    }
};

/**
 * Realiza a mutação dos dados cadastrais e processa o ponteiro lógico de arquivos físicos de imagem enviados à infraestrutura
 * @route PUT /api/usuarios/atualizar-perfil
 * @param {Object} req - Objeto de requisição Express contendo dados textuais e arquivos multipartes (req.file)
 * @param {Object} res - Objeto de resposta Express
 * @returns {Promise<Object>} Resposta HTTP confirmando o sucesso da persistência
 */
const atualizarPerfil = async (req, res) => {
    try {
        const usuarioLogado = req.user || req.usuario;
        const idUsuario = usuarioLogado?.id;

        if (!idUsuario) {
            return res.status(401).json({ sucesso: false, mensagem: 'Usuário não autenticado.' });
        }

        const { nome, email, telefone } = req.body;

        const usuario = await Usuario.findByPk(idUsuario);
        if (!usuario) {
            return res.status(404).json({ sucesso: false, mensagem: 'Usuário não encontrado.' });
        }

        // Aplicação do padrão Fallback para preservação de dados existentes na ausência de novos inputs
        usuario.nome = nome || usuario.nome;
        usuario.email = email || usuario.email;
        usuario.telefone = telefone || usuario.telefone;

        // Injeção do path físico gerado pelo middleware de upload (Multer) no registro da entidade
        if (req.file) {
            usuario.fotoUrl = `/uploads/perfil/${req.file.filename}`;
        }

        await usuario.save();

        return res.status(200).json({ sucesso: true, mensagem: 'Perfil updated com sucesso!' });
    } catch (erro) {
        console.error('[PERFIL BACK] Erro ao atualizar:', erro);
        return res.status(500).json({ sucesso: false, mensagem: 'Erro ao atualizar dados do perfil.' });
    }
};

/**
 * Processa a redefinição de senhas operacionais por meio de autenticação multifator baseada em desafio de conhecimento 
 * @route POST /api/usuarios/alterar-senha-perfil
 * @param {Object} req - Objeto de requisição Express contendo a resposta ao desafio e a nova credencial
 * @param {Object} res - Objeto de resposta Express
 * @returns {Promise<Object>} Resposta HTTP indicando o resultado da alteração das credenciais
 */
const alterarSenhaPerfil = async (req, res) => {
    try {
        const usuarioLogado = req.user || req.usuario;
        const idUsuario = usuarioLogado?.id;

        if (!idUsuario) {
            return res.status(401).json({ sucesso: false, mensagem: 'Usuário não autenticado.' });
        }

        const { respostaSecreta, novaSenha } = req.body;

        // Bloqueia o uso deste canal por usuários com privilégios administrativos
        const perfilLogado = usuarioLogado?.perfil ? usuarioLogado.perfil.toUpperCase() : '';
        if (perfilLogado === 'ADM' || perfilLogado === 'ADMINISTRADOR') {
            return res.status(403).json({ 
                sucesso: false, 
                mensagem: 'Administradores não têm permissão para alterar a senha por este canal.' 
            });
        }

        // Validação determinística de complexidade de senha forte via Expressão Regular (Regex)
        const regexSenhaForte = /(?=[A-Za-z0-9@#*$%^&+!=]+$)^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[@#*$%^&+!=])(?=.{8,}).*$/;
        
        if (!regexSenhaForte.test(novaSenha)) {
            return res.status(400).json({
                sucesso: false,
                mensagem: 'A nova senha não atende aos requisitos de robustez (Mínimo de 8 caracteres, incluindo maiúscula, minúscula, número e caractere especial).'
            });
        }

        const usuario = await Usuario.findByPk(idUsuario);
        if (!usuario) {
            return res.status(404).json({ sucesso: false, mensagem: 'Usuário não encontrado.' });
        }

        // Normalização de strings para garantir a acurácia do mecanismo de comparação contra falsos-negativos
        const respostaUsuarioTratada = respostaSecreta ? respostaSecreta.trim().toLowerCase() : '';

        // Comparação de segurança baseada no tempo contra o hash criptografado na base SQLite
        const respostaCorreta = await bcrypt.compare(respostaUsuarioTratada, usuario.respostaSecreta);

        if (!respostaCorreta) {
            return res.status(400).json({ sucesso: false, mensagem: 'A resposta para a pergunta secreta está incorreta.' });
        }

        // Geração de Salt e processamento do hash para a nova credencial autenticada
        const salt = await bcrypt.genSalt(10);
        usuario.senha = await bcrypt.hash(novaSenha, salt);

        await usuario.save();
        return res.status(200).json({ sucesso: true, mensagem: 'Senha modificada com sucesso!' });

    } catch (erro) {
        console.error('[PERFIL BACK] Erro ao trocar senha:', erro);
        return res.status(500).json({ sucesso: false, mensagem: 'Erro interno ao processar troca de senha.' });
    }
};

export default {
    buscarMeuPerfil,
    atualizarPerfil,
    alterarSenhaPerfil
};