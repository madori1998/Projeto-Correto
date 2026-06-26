import { Cliente } from '../models/index.js';
import { Op } from 'sequelize';

/** @constant {number} Limite padrão de registros por página para fins de paginação */
const ITENS_POR_PAGINA = 10;

// ==========================================================================
//         CONTROLADOR DE REGISTROS DE CLIENTES (CRM BACK-END CORE)
//      Controle cadastral, indexação polimórfica e paginação de dados
// ==========================================================================

/**
 * Consulta e retorna a coleção de clientes aplicando filtros dinâmicos e paginação
 * Realiza uma varredura indexada via correspondência parcial de padrões (pattern matching) em múltiplos atributos
 * @route GET /api/clientes
 * @param {Object} req - Objeto de requisição Express contendo os parâmetros de query: pagina, busca
 * @param {Object} res - Objeto de resposta Express
 * @returns {Promise<Object>} Resposta HTTP contendo o vetor de resultados e metadados de paginação
 */
const listar = async (req, res) => {
    try {
        const pagina = parseInt(req.query.pagina) || 1;
        const busca = req.query.busca || '';
        const offset = (pagina - 1) * ITENS_POR_PAGINA;

        // Construção da árvore de predicados (WhereClause) com disjunção lógica (OR) para busca textual
        const whereClause = busca
            ? {
                [Op.or]: [
                    { nome: { [Op.like]: `%${busca}%` } },
                    { cpf: { [Op.like]: `%${busca}%` } },
                    { email: { [Op.like]: `%${busca}%` } },
                ],
            }
            : {};

        // Consulta unificada para contagem agregada e corte do conjunto de dados (dataset)
        const { count, rows } = await Cliente.findAndCountAll({
            where: whereClause,
            order: [['nome', 'ASC']],
            limit: ITENS_POR_PAGINA,
            offset,
        });

        return res.status(200).json({
            sucesso: true,
            dados: rows,
            paginacao: {
                paginaAtual: pagina,
                totalDePaginas: Math.ceil(count / ITENS_POR_PAGINA),
                totalDeItens: count,
            },
        });

    } catch (erro) {
        console.error('[CLIENTE] Erro ao listar:', erro);
        return res.status(500).json({ sucesso: false, mensagem: 'Erro ao buscar clientes.' });
    }
};

/**
 * Recupera de forma pontual o registro de um cliente por meio de sua chave primária
 * @route GET /api/clientes/:id
 * @param {Object} req - Objeto de requisição Express contendo o identificador em req.params
 * @param {Object} res - Objeto de resposta Express
 * @returns {Promise<Object>} Resposta HTTP contendo os dados do cliente ou payload de erro 404
 */
const buscarPorId = async (req, res) => {
    try {
        const cliente = await Cliente.findByPk(req.params.id);

        if (!cliente) {
            return res.status(404).json({ sucesso: false, mensagem: 'Cliente não encontrado.' });
        }

        return res.status(200).json({ sucesso: true, dados: cliente });

    } catch (erro) {
        console.error('[CLIENTE] Erro ao buscar por ID:', erro);
        return res.status(500).json({ sucesso: false, mensagem: 'Erro ao buscar cliente.' });
    }
};

/**
 * Consolida, valida e persiste as informações cadastrais do cliente na base de dados
 * Gerencia de forma isomórfica os estados de inserção (CREATE) e mutação (UPDATE) dependendo da presença do ID
 * @route POST /api/salvar-cliente
 * @param {Object} req - Objeto de requisição Express contendo o payload estruturado em req.body
 * @param {Object} res - Objeto de resposta Express
 * @returns {Promise<Object>} Resposta HTTP indicando o resultado da operação e a entidade persistida
 */
const salvar = async (req, res) => {
    try {
        const { id, nome, cpf, email, telefone } = req.body;

        // Validação de regras de integridade de dados obrigatórios na camada de aplicação
        if (!nome || !cpf) {
            return res.status(400).json({ sucesso: false, mensagem: 'Nome e CPF são obrigatórios.' });
        }

        let cliente;
        let mensagem;

        if (id) {
            // Fluxo de Atualização de registro pré-existente (UPDATE)
            cliente = await Cliente.findByPk(id);
            if (!cliente) {
                return res.status(404).json({ sucesso: false, mensagem: 'Cliente não encontrado para edição.' });
            }
            await cliente.update({ nome, cpf, email, telefone });
            mensagem = 'Cliente atualizado com sucesso!';
        } else {
            // Fluxo de Inserção de novo registro (CREATE)
            cliente = await Cliente.create({ nome, cpf, email, telefone });
            mensagem = 'Cliente cadastrado com sucesso!';
        }

        return res.status(200).json({ sucesso: true, mensagem, dados: cliente });

    } catch (erro) {
        console.error('[CLIENTE] Erro ao salvar:', erro);
        // Tratamento preventivo contra quebra de restrição de unicidade (Unique Constraint) do CPF
        if (erro.name === 'SequelizeUniqueConstraintError') {
            return res.status(409).json({ sucesso: false, mensagem: 'Já existe um cliente com este CPF.' });
        }
        return res.status(500).json({ sucesso: false, mensagem: 'Erro ao salvar cliente.' });
    }
};

export default { listar, buscarPorId, salvar };