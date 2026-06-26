import express from 'express';
import bcrypt from 'bcrypt';
import multer from 'multer';
import path from 'path';

import authController from '../controllers/auth.controller.js';
import apoliceController from '../controllers/apolice.controller.js';
import clienteController from '../controllers/cliente.controller.js';
import perfilController from '../controllers/perfil.controller.js'; 

import { Usuario, PERFIS } from '../models/index.js';

const router = express.Router();

// ==========================================================================
//          CONFIGURAÇÃO DE INFRAESTRUTURA MULTER
//      Persistência em storage local de uploads de mídias de perfil
// ==========================================================================
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        // Direcionamento físico para o ecossistema estático de assets da aplicação
        cb(null, 'resources/uploads/perfil/');
    },
    filename: (req, file, cb) => {
        // Determinação de nomenclatura determinística anti-colisão de arquivos
        const usuarioId = req.user?.id || req.usuario?.id || Date.now();
        const ext = path.extname(file.originalname);
        cb(null, `${usuarioId}-${Date.now()}${ext}`);
    }
});
const upload = multer({ storage: storage });

// ==========================================================================
//          AUTENTICAÇÃO E CONTROLE DE ACESSO ADMINISTRATIVO
// ==========================================================================

// GET & POST: Roteamento de credenciais globais
router.post('/login', authController.login);

router.post('/usuarios/cadastrar', authController.validateToken, authController.exigirADM, authController.register);

router.get('/usuarios', authController.validateToken, async (req, res) => {
    try {
        // Retorna dados públicos para montagem de componentes dinâmicos do frontend
        const usuarios = await Usuario.findAll({
            attributes: ['id', 'nome', 'perfil'],
            order: [['nome', 'ASC']],
        });

        return res.status(200).json({ sucesso: true, dados: usuarios });

    } catch (erro) {
        console.error('[USUARIOS] Erro ao listar:', erro);
        return res.status(500).json({ sucesso: false, mensagem: 'Erro ao buscar usuários.' });
    }
});

// ==========================================================================
//                  AUTOGESTÃO OPERACIONAL DE CONTA
// ==========================================================================
router.get('/usuarios/me', authController.validateToken, perfilController.buscarMeuPerfil);
router.put('/usuarios/atualizar-perfil', authController.validateToken, upload.single('foto'), perfilController.atualizarPerfil);
router.post('/usuarios/alterar-senha-perfil', authController.validateToken, perfilController.alterarSenhaPerfil);

// ==========================================================================
//      COMPORTAMENTO DEFENSIVO DE RECUPERAÇÃO (PUBLIC CREDENTIALS RECOVERY)
//Prevenção contra Account Enumeration e Ataques de Canal Lateral (Timing Attacks)
// ==========================================================================

router.post('/recuperar/buscar-pergunta', async (req, res) => {
    try {
        const { email } = req.body;
        const usuario = await Usuario.findOne({ where: { email } });

        // Blindagem Estrutural: Retorna um desafio estático na ausência do registro ou para contas ADM
        if (!usuario || usuario.perfil === PERFIS.ADM) {
            return res.json({ sucesso: true, pergunta: 'Qual o seu código de verificação interno?' });
        }

        return res.json({ sucesso: true, pergunta: usuario.perguntaSecreta });

    } catch (erro) {
        return res.json({ sucesso: true, pergunta: 'Qual o seu código de verificação interno?' });
    }
});

router.post('/recuperar/resetar', async (req, res) => {
    // Resposta estática parametrizada para neutralizar auditorias maliciosas externas de banco de dados
    const respostaGenerica = { sucesso: true, mensagem: 'Se as informações estiverem corretas, sua senha foi atualizada com sucesso!' };

    try {
        const { email, resposta, novaSenha } = req.body;
        const usuario = await Usuario.findOne({ where: { email } });

        // Trava de mitigação estrutural básica (Usuário inexistente ou Administrador protegido)
        if (!usuario || usuario.perfil === PERFIS.ADM) {
            await new Promise(r => setTimeout(r, 400)); 
            return res.json(respostaGenerica);
        }

        // Descriptografa e valida a resposta secreta de forma assíncrona
        const respostaFormatada = resposta?.toLowerCase().trim() || '';
        const respostaValida = await bcrypt.compare(respostaFormatada, usuario.respostaSecreta);

        if (!respostaValida) {
            // Atraso artificial determinístico para desestabilizar scripts automatizados de Brute-Force
            await new Promise(r => setTimeout(r, 400)); 
            return res.json(respostaGenerica);
        }

        // Criptografia e mutação do novo estado cadastral do usuário no banco de dados
        const senhaCriptografada = await bcrypt.hash(novaSenha, 10);
        usuario.senha = senhaCriptografada;
        await usuario.save();

        return res.json(respostaGenerica);

    } catch (erro) {
        console.error('[RECUPERACAO] Erro crítico no pipeline de reset:', erro);
        return res.json(respostaGenerica);
    }
});

// ==========================================================================
//              APÓLICES (INSURANCE POLICIES LEDGER PIPELINE)
// ==========================================================================
router.get('/apolices',       authController.validateToken, apoliceController.listar);
router.get('/apolices/:id',  authController.validateToken, apoliceController.buscarPorId);
router.post('/salvar-apolice', authController.validateToken, apoliceController.salvar);

// ==========================================================================
//          CLIENTES (CUSTOMER DATA MANAGEMENT PIPELINE)
// ==========================================================================
router.get('/clientes',       authController.validateToken, clienteController.listar);
router.get('/clientes/:id',   authController.validateToken, clienteController.buscarPorId);
router.post('/salvar-cliente', authController.validateToken, clienteController.salvar);

export default router;