import { Apolice, Cliente } from '../models/index.js';
import { Op } from 'sequelize';

/** @constant {number} Limite padrão de registros por página quando não especificado */
const ITENS_POR_PAGINA = 10;

// ==========================================================================
//          CONTROLADOR DE APÓLICES (BUSINESS LOGIC CORES)
// Gestão de apólices, cálculo de comissões e travas de privacidade
// ==========================================================================

/**
 * Recupera uma coleção de apólices parametrizada por paginação e filtros de texto.
 * Aplica uma trava de isolamento de dados (Multitenancy Visual) caso o usuário não possua privilégios administrativos.
 * @route GET /api/apolices
 * @param {Object} req - Objeto de requisição express com query strings: pagina, busca, limite.
 * @param {Object} res - Objeto de resposta express.
 * @returns {Promise<Object>} Resposta contendo o array estruturado de dados e metadados de paginação.
 */
const listar = async (req, res) => {
    try {
        const pagina = parseInt(req.query.pagina) || 1;
        const busca = req.query.busca || '';
        const limite = parseInt(req.query.limite) || ITENS_POR_PAGINA;
        const offset = (pagina - 1) * limite;

        // Extração dos metadados de sessão do usuário injetados pelo middleware de autenticação
        const usuarioLogado = req.user || req.usuario;
        const perfilLogado = usuarioLogado?.perfil ? usuarioLogado.perfil.toUpperCase() : '';
        const ehAdmin = perfilLogado === 'ADM' || perfilLogado === 'ADMINISTRADOR';

        // Inicialização da cláusula de consulta base para filtragem de texto por similaridade
        const whereClause = busca
            ? { nomeSegurado: { [Op.like]: `%${busca}%` } }
            : {};

        // Restrição de privacidade: Força o escopo da consulta ao ID do corretor proprietário se não for administrador
        if (!ehAdmin && usuarioLogado?.id) {
            whereClause.UsuarioId = usuarioLogado.id;
        }

        // Execução da query com contagem agregada total de registros (Count e Rows)
        const { count, rows } = await Apolice.findAndCountAll({
            where: whereClause,
            include: [{ model: Cliente, attributes: ['id', 'nome', 'cpf'] }],
            order: [['createdAt', 'DESC']],
            limit: limite,
            offset,
        });

        return res.status(200).json({
            sucesso: true,
            dados: rows,
            paginacao: {
                paginaAtual: pagina,
                totalDePaginas: Math.ceil(count / limite),
                totalDeItens: count,
            },
        });

    } catch (erro) {
        console.error('[APOLICE] Erro ao listar:', erro);
        return res.status(500).json({ sucesso: false, mensagem: 'Erro ao buscar apólices.' });
    }
};

/**
 * Consulta de forma pontual uma apólice por meio do seu identificador de chave primária.
 * @route GET /api/apolices/:id
 * @param {Object} req - Objeto de requisição express contendo o parâmetro id em req.params.
 * @param {Object} res - Objeto de resposta express.
 * @returns {Promise<Object>} Resposta contendo o modelo da apólice ou payload de erro 404.
 */
const buscarPorId = async (req, res) => {
    try {
        const apolice = await Apolice.findByPk(req.params.id, {
            include: [{ model: Cliente, attributes: ['id', 'nome', 'cpf'] }],
        });

        if (!apolice) {
            return res.status(404).json({ sucesso: false, mensagem: 'Apólice não encontrada.' });
        }

        return res.status(200).json({ sucesso: true, dados: apolice });

    } catch (erro) {
        console.error('[APOLICE] Erro ao buscar por ID:', erro);
        return res.status(500).json({ sucesso: false, mensagem: 'Erro ao buscar apólice.' });
    }
};

/**
 * Consolida, valida e persiste os dados de uma apólice na base de dados
 * Gerencia de forma dinâmica os estados de criação (POST) e atualização (PUT), calculando a comissão e vinculando clientes
 * @route POST /api/salvar-apolice
 * @param {Object} req - Objeto de requisição express com o payload da apólice em req.body
 * @param {Object} res - Objeto de resposta express
 * @returns {Promise<Object>} Resposta contendo a entidade persistida e mensagem descritiva de status
 */
const salvar = async (req, res) => {
    try {
        const {
            id,
            nomeCliente,
            cpfCliente,
            companhiaSeguro, // Mapeamento: frontend provê 'companhiaSeguro' -> mapeia para 'companhiaSeguradora'
            numeroApolice,
            valorTotal,
            inicioVigencia,
            fimVigencia,
            tipoSeguro,
            nomeCorretor,
            porcentagemComissao,
            UsuarioId,  // Identificador do corretor proprietário enviado pelo painel ADM
            statusFinanceiro, // Status de comissão (Pago, Pendente, Estornado)
        } = req.body;

        // Validação de integridade mínima para consistência de dados corporativos
        if (!nomeCliente || !numeroApolice) {
            return res.status(400).json({ sucesso: false, mensagem: 'Nome do cliente e número da apólice são obrigatórios.' });
        }

        // Resolução de dependência: Garante de forma idempotente a existência da entidade Cliente
        let cliente = null;
        if (cpfCliente) {
            [cliente] = await Cliente.findOrCreate({
                where: { cpf: cpfCliente },
                defaults: { nome: nomeCliente, cpf: cpfCliente },
            });
        }

        // Processamento matemático reativo do montante de comissão com base na taxa percentual
        const valorComissao = ((parseFloat(valorTotal) || 0) * (parseFloat(porcentagemComissao) || 0)) / 100;

        // Avaliação de autoridade do requisitante para validação de fluxos de escrita protegidos
        const usuarioLogado = req.user || req.usuario;
        const perfilLogado = usuarioLogado?.perfil ? usuarioLogado.perfil.toUpperCase() : '';
        const ehAdmin = perfilLogado === 'ADM' || perfilLogado === 'ADMINISTRADOR';

        // Normalização do payload de acordo com os atributos definidos no schema do banco de dados
        const dadosParaSalvar = {
            nomeSegurado: nomeCliente,
            companhiaSeguradora: companhiaSeguro,
            numeroApolice,
            valorTotal: parseFloat(valorTotal) || 0,
            inicioVigencia: inicioVigencia || null,
            fimVigencia: fimVigencia || null,
            tipoSeguro,
            nomeCorretor: nomeCorretor || 'Não informado',
            porcentagemComissao: parseFloat(porcentagemComissao) || 0,
            valorComissao,
            ClienteId: cliente ? cliente.id : null,
            
            // Vincula a apólice ao corretor selecionado pelo Admin
            // Se omitido (ou em caso de autoreferência futura), faz o fallback seguro para o id da sessão
            UsuarioId: UsuarioId || usuarioLogado?.id || null,
            // Persiste o status financeiro apenas se vier preenchido no payload
            ...(statusFinanceiro && { statusFinanceiro }),
        };

        let apolice;
        let mensagem;

        if (id) {
            // Operação de mutação cadastral em registro pré-existente (UPDATE)
            apolice = await Apolice.findByPk(id);
            if (!apolice) {
                return res.status(404).json({ sucesso: false, mensagem: 'Apólice não encontrada para edição.' });
            }
            await apolice.update(dadosParaSalvar);
            mensagem = 'Apólice atualizada com sucesso!';
        } else {
            // Operação de inserção de novo registro de apólice (CREATE)
            // Regra de Negócio Restritiva: Apenas perfis de privilégio administrativo podem iniciar novas apólices
            if (!ehAdmin) {
                return res.status(403).json({ sucesso: false, mensagem: 'Acesso negado: Apenas administradores podem cadastrar novas apólices.' });
            }

            apolice = await Apolice.create(dadosParaSalvar);
            mensagem = 'Apólice cadastrada com sucesso!';
        }

        return res.status(200).json({ sucesso: true, mensagem, dados: apolice });

    } catch (erro) {
        console.error('[APOLICE] Erro ao salvar:', erro);
        // Captura e tratamento de exceção gerada por violação de unicidade em colunas indexadas (Ex: número da apólice)
        if (erro.name === 'SequelizeUniqueConstraintError') {
            return res.status(409).json({ sucesso: false, mensagem: 'Já existe uma apólice com este número.' });
        }
        return res.status(500).json({ sucesso: false, mensagem: 'Erro ao salvar apólice.' });
    }
};

export default { listar, buscarPorId, salvar };