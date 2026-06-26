import { Sequelize } from 'sequelize';
import dotenv from 'dotenv';

// Inicialização e carregamento das variáveis de ambiente locais do arquivo .env
dotenv.config();

// ==========================================================================
// MÓDULO: INSTANCIAÇÃO E CONFIGURAÇÃO DA CONEXÃO COM O BANCO DE DADOS (ORM)
// REQUISITO: Criação do Singleton de conexão utilizando o dialeto SQLite
// ==========================================================================

/**
 * Instância unificada e centralizada do Sequelize ORM para gerenciamento da conexão.
 * Configura o pool e os parâmetros de persistência baseados no ambiente de execução.
 * @type {Sequelize}
 */
const sequelize = new Sequelize({
    dialect: 'sqlite',
    // Definição do path do arquivo físico do banco de dados, priorizando variável de ambiente
    storage: process.env.DB_STORAGE || './corretora.sqlite',
    // Desativa a exibição de logs de queries SQL brutas no console da aplicação em runtime
    logging: false,
});

export default sequelize;