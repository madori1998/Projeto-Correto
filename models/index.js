import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

// ==========================================================================
// DICIONÁRIOS DE CONSTANTES E ENUMERAÇÕES COMPARTILHADAS (ENUMS)
// ==========================================================================

/** @enum {string} Níveis de privilégio para Controle de Acesso Baseado em Papéis */
export const PERFIS = {
    ADM: 'ADM',
    CORRETOR: 'CORRETOR',
};

/** @enum {string} Estados de ciclo de vida operacional de uma apólice de seguro */
export const STATUS_APOLICE = {
    ATIVO: 'Ativo',
    CANCELADO: 'Cancelado',
    PENDENTE: 'Pendente',
};

/** @enum {string} Estados de conciliação financeira de comissões e faturamento */
export const STATUS_FINANCEIRO = {
    PENDENTE: 'Pendente',
    PAGO: 'Pago',
    ESTORNADO: 'Estornado',
};

// ==========================================================================
// USUARIO
// ==========================================================================
export const Usuario = sequelize.define('Usuario', {
    nome: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    email: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: false,
    },
    senha: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    perfil: {
        type: DataTypes.ENUM(PERFIS.ADM, PERFIS.CORRETOR),
        allowNull: false,
        defaultValue: PERFIS.CORRETOR,
    },
    telefone: {
        type: DataTypes.STRING,
        allowNull: true 
    },
    fotoUrl: {
        type: DataTypes.STRING,
        allowNull: true
    },
    perguntaSecreta: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'Qual o nome do seu primeiro animal de estimação?',
    },
    respostaSecreta: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'rex',
    },
});

// ==========================================================================
// CLIENTE
// ==========================================================================
export const Cliente = sequelize.define('Cliente', {
    nome: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    cpf: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: false,
    },
    telefone: {
        type: DataTypes.STRING,
        allowNull: true,
    },
    email: {
        type: DataTypes.STRING,
        allowNull: true,
    },
});

// ==========================================================================
// APOLICE
// ==========================================================================
export const Apolice = sequelize.define('Apolice', {
    // ---- Atributos de Identificação ----
    nomeSegurado: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    numeroApolice: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: false,
    },

    // ---- Atributos do Seguro ----
    tipoSeguro: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    companhiaSeguradora: {
        type: DataTypes.STRING,
        allowNull: false,
    },

    // ---- Metadados de Vigência Temporal ----
    inicioVigencia: {
        type: DataTypes.DATEONLY,
        allowNull: true,
    },
    fimVigencia: {
        type: DataTypes.DATEONLY,
        allowNull: true,
    },

    // ---- Regras de Repasse de Comissão ----
    nomeCorretor: {
        type: DataTypes.STRING,
        allowNull: true,
        defaultValue: 'Não informado',
    },
    valorTotal: {
        type: DataTypes.FLOAT,
        allowNull: false,
        defaultValue: 0.0,
    },
    porcentagemComissao: {
        type: DataTypes.FLOAT,
        allowNull: false,
        defaultValue: 0.0,
    },
    valorComissao: {
        type: DataTypes.FLOAT,
        allowNull: false,
        defaultValue: 0.0,
    },

    // ---- Máquinas de Estado ----
    status: {
        type: DataTypes.ENUM(STATUS_APOLICE.ATIVO, STATUS_APOLICE.CANCELADO, STATUS_APOLICE.PENDENTE),
        defaultValue: STATUS_APOLICE.ATIVO,
        allowNull: false,
    },
    statusFinanceiro: {
        type: DataTypes.ENUM(STATUS_FINANCEIRO.PENDENTE, STATUS_FINANCEIRO.PAGO, STATUS_FINANCEIRO.ESTORNADO),
        defaultValue: STATUS_FINANCEIRO.PENDENTE,
        allowNull: false,
    },
});

// ==========================================================================
// MAPEAMENTO DE RELACIONAMENTOS E INTEGRIDADE REFERENCIAL
// ==========================================================================

// Associação Cliente 1:N Apólices (Políticas de remoção em cascata habilitadas)
Cliente.hasMany(Apolice, { foreignKey: 'ClienteId', onDelete: 'CASCADE' });
Apolice.belongsTo(Cliente, { foreignKey: 'ClienteId' });

// Associação Usuário (Corretor) 1:N Apólices (Restrição estrita contra deleções órfãs)
Usuario.hasMany(Apolice, { foreignKey: 'UsuarioId', onDelete: 'RESTRICT' });
Apolice.belongsTo(Usuario, { foreignKey: 'UsuarioId' });