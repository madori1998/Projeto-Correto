import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcrypt';
import sequelize from './config/database.js';
import { Usuario, PERFIS } from './models/index.js';
import routes from './routes/routes.js';

const app = express();
const PORT = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// =================================================================
// MIDDLEWARES DE INFRAESTRUTURA
// =================================================================
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'resources')));

// =================================================================
// ROTAS DE API DE ESCRITA E LEITURA
// =================================================================
app.use('/api', routes);

// =================================================================
// ROTAS DE NAVEGAÇÃO E ENTREGA DE VIEWS
// =================================================================
const views = path.resolve(__dirname, 'resources', 'views');

app.get('/',               (_req, res) => res.redirect('/login'));
app.get('/login',          (_req, res) => res.sendFile(path.join(views, 'tela-login.html')));
app.get('/recuperar-senha',(_req, res) => res.sendFile(path.join(views, 'tela-recuperar.html')));
app.get('/dashboard',      (_req, res) => res.sendFile(path.join(views, 'tela-inicial.html')));
app.get('/apolices',       (_req, res) => res.sendFile(path.join(views, 'tela-apolices.html')));
app.get('/clientes',       (_req, res) => res.sendFile(path.join(views, 'tela-clientes.html')));
app.get('/comissoes',      (_req, res) => res.sendFile(path.join(views, 'tela-comissoes.html')));
app.get('/perfil',         (_req, res) => res.sendFile(path.join(views, 'tela-perfil.html')));
app.get('/cadastro',       (_req, res) => res.sendFile(path.join(views, 'tela-cadastro.html')));

// =================================================================
// SINCROCONIZAÇÃO E POVOAMENTO DE INICIALIZAÇÃO
// =================================================================
sequelize.sync().then(async () => {
    console.log('✔ Banco de dados sincronizado.');

    try {
        const totalUsuarios = await Usuario.count();

        if (totalUsuarios === 0) {
            console.log('Base vazia detectada! Iniciando super povoamento de dados (Seed)...');

            // Criptografia de Credenciais de Recuperação Secundária
            const respostaAdminHasheada   = await bcrypt.hash('1234', 10);
            const respostaCorretor1Hasheada = await bcrypt.hash('santos', 10);
            const respostaCorretor2Hasheada = await bcrypt.hash('rex', 10);
            const respostaCorretor3Hasheada = await bcrypt.hash('fusca', 10);
            const respostaCorretor4Hasheada = await bcrypt.hash('flamengo', 10);

            // Criptografia de Autenticação de Acesso Primário
            const senhaAdmin     = await bcrypt.hash('Adm#2026!Una', 10);
            const senhaCorretor1 = await bcrypt.hash('Corr#2026!Carlos', 10);
            const senhaCorretor2 = await bcrypt.hash('Corr#2026!Mari', 10);
            const senhaCorretor3 = await bcrypt.hash('Corr#2026!Ricardo', 10);
            const senhaCorretor4 = await bcrypt.hash('Corr#2026!Beatriz', 10);

            // Equipe Interna Corporativa
            const admin = await Usuario.create({
                nome: 'Administrador Padrão',
                email: 'admin@admin.com',
                senha: senhaAdmin,
                perfil: 'ADM',
                telefone: '(11) 99999-1111',
                perguntaSecreta: 'Qual o código interno?',
                respostaSecreta: respostaAdminHasheada
            });

            const corretor1 = await Usuario.create({
                nome: 'Carlos Silva',
                email: 'carlos@unamais.com',
                senha: senhaCorretor1,
                perfil: 'CORRETOR',
                telefone: '(11) 98888-2222',
                perguntaSecreta: 'Qual a sua cidade natal?',
                respostaSecreta: respostaCorretor1Hasheada,
                fotoUrl: '/uploads/perfil/default-avatar.png'
            });

            const corretor2 = await Usuario.create({
                nome: 'Mariana Costa',
                email: 'mariana@unamais.com',
                senha: senhaCorretor2,
                perfil: 'CORRETOR',
                telefone: '(21) 97777-3333',
                perguntaSecreta: 'Nome do seu primeiro pet?',
                respostaSecreta: respostaCorretor2Hasheada,
                fotoUrl: '/uploads/perfil/default-avatar.png'
            });

            const corretor3 = await Usuario.create({
                nome: 'Ricardo Mendes',
                email: 'ricardo@unamais.com',
                senha: senhaCorretor3,
                perfil: 'CORRETOR',
                telefone: '(31) 96666-4444',
                perguntaSecreta: 'Qual foi seu primeiro carro?',
                respostaSecreta: respostaCorretor3Hasheada,
                fotoUrl: '/uploads/perfil/default-avatar.png'
            });

            const corretor4 = await Usuario.create({
                nome: 'Beatriz Rocha',
                email: 'beatriz@unamais.com',
                senha: senhaCorretor4,
                perfil: 'CORRETOR',
                telefone: '(19) 95555-5555',
                perguntaSecreta: 'Qual seu time de futebol?',
                respostaSecreta: respostaCorretor4Hasheada,
                fotoUrl: '/uploads/perfil/default-avatar.png'
            });

            console.log('Perfis administrativos e corretores criados.');

            // Persistência do Portfólio de Clientes Atendidos
            if (global.Cliente || sequelize.models.Cliente) {
                const ClienteModel = sequelize.models.Cliente;
                
                const cl1 = await ClienteModel.create({ nome: 'Roberto Antunes', cpf: '123.456.789-00', email: 'roberto@email.com', telefone: '(11) 96666-4444', UsuarioId: corretor1.id });
                const cl2 = await ClienteModel.create({ nome: 'Ana Julia Reis', cpf: '987.654.321-11', email: 'anajulia@email.com', telefone: '(21) 95555-5555', UsuarioId: corretor2.id });
                const cl3 = await ClienteModel.create({ nome: 'Marcos de Souza', cpf: '456.123.789-22', email: 'marcos.souza@email.com', telefone: '(31) 94444-6666', UsuarioId: corretor3.id });
                const cl4 = await ClienteModel.create({ nome: 'Juliana Lopes', cpf: '321.789.456-33', email: 'ju.lopes@email.com', telefone: '(11) 93333-7777', UsuarioId: corretor1.id });
                const cl5 = await ClienteModel.create({ nome: 'Fernanda Lima', cpf: '789.456.123-44', email: 'fernanda@email.com', telefone: '(19) 92222-8888', UsuarioId: corretor4.id });

                console.log('Carteira de clientes populada.');

                // 5. Inserção do Histórico Contratual Alinhado ao Padrão de Atributos do Schema
                if (global.Apolice || sequelize.models.Apolice) {
                    const ApoliceModel = sequelize.models.Apolice;

                    // Lote 01: Apólices vinculadas a Carlos Silva (Corretor 1)
                    await ApoliceModel.create({
                        numeroApolice: 'AP-2026-0001', 
                        nomeSegurado: cl1.nome,           
                        tipoSeguro: 'Automóvel',          
                        companhiaSeguradora: 'Porto Seguro', 
                        valorTotal: 3800.00,
                        porcentagemComissao: 15.00,
                        valorComissao: 570.00, 
                        inicioVigencia: '2026-06-15',
                        fimVigencia: '2027-06-15',
                        nomeCorretor: 'Carlos Silva',
                        ClienteId: cl1.id, 
                        UsuarioId: corretor1.id
                    });
                    await ApoliceModel.create({
                        numeroApolice: 'AP-2026-0002', 
                        nomeSegurado: cl4.nome,
                        tipoSeguro: 'Vida',
                        companhiaSeguradora: 'Prudential',
                        valorTotal: 1500.00, 
                        porcentagemComissao: 25.00,
                        valorComissao: 375.00, 
                        inicioVigencia: '2026-02-20',
                        fimVigencia: '2027-02-20',
                        nomeCorretor: 'Carlos Silva',
                        ClienteId: cl4.id, 
                        UsuarioId: corretor1.id
                    });

                    // Lote 02: Apólices vinculadas a Mariana Costa (Corretor 2)
                    await ApoliceModel.create({
                        numeroApolice: 'AP-2026-0003', 
                        nomeSegurado: cl2.nome,
                        tipoSeguro: 'Residencial',
                        companhiaSeguradora: 'SulAmérica',
                        valorTotal: 1200.00, 
                        porcentagemComissao: 20.00,
                        valorComissao: 240.00, 
                        inicioVigencia: '2026-08-10',
                        fimVigencia: '2027-08-10',
                        nomeCorretor: 'Mariana Costa',
                        ClienteId: cl2.id, 
                        UsuarioId: corretor2.id
                    });
                    await ApoliceModel.create({
                        numeroApolice: 'AP-2026-0004', 
                        nomeSegurado: cl2.nome,
                        tipoSeguro: 'Automóvel',
                        companhiaSeguradora: 'Azul Seguros',
                        valorTotal: 2900.00, 
                        porcentagemComissao: 15.00,
                        valorComissao: 435.00, 
                        inicioVigencia: '2026-04-12',
                        fimVigencia: '2027-04-12',
                        nomeCorretor: 'Mariana Costa',
                        ClienteId: cl2.id, 
                        UsuarioId: corretor2.id
                    });

                    // Lote 03: Apólices vinculadas a Ricardo Mendes (Corretor 3)
                    await ApoliceModel.create({
                        numeroApolice: 'AP-2026-0005', 
                        nomeSegurado: cl3.nome,
                        tipoSeguro: 'Saúde Empresarial',
                        companhiaSeguradora: 'Bradesco',
                        valorTotal: 12500.00, 
                        porcentagemComissao: 15.00,
                        valorComissao: 1875.00, 
                        inicioVigencia: '2026-12-01',
                        fimVigencia: '2027-12-01',
                        nomeCorretor: 'Ricardo Mendes',
                        ClienteId: cl3.id, 
                        UsuarioId: corretor3.id
                    });
                    await ApoliceModel.create({
                        numeroApolice: 'AP-2026-0006', 
                        nomeSegurado: cl3.nome,
                        tipoSeguro: 'Automóvel',
                        companhiaSeguradora: 'Allianz',
                        valorTotal: 4200.00, 
                        porcentagemComissao: 15.00,
                        valorComissao: 630.00, 
                        inicioVigencia: '2025-10-05',
                        fimVigencia: '2026-10-05',
                        nomeCorretor: 'Ricardo Mendes',
                        ClienteId: cl3.id, 
                        UsuarioId: corretor3.id
                    });

                    // Lote 04: Apólices vinculadas a Beatriz Rocha (Corretor 4)
                    await ApoliceModel.create({
                        numeroApolice: 'AP-2026-0007', 
                        nomeSegurado: cl5.nome,
                        tipoSeguro: 'Empresarial',
                        companhiaSeguradora: 'Mapfre',
                        valorTotal: 8500.00, 
                        porcentagemComissao: 15.00,
                        valorComissao: 1275.00, 
                        inicioVigencia: '2026-05-18',
                        fimVigencia: '2027-05-18',
                        nomeCorretor: 'Beatriz Rocha',
                        ClienteId: cl5.id, 
                        UsuarioId: corretor4.id
                    });
                    await ApoliceModel.create({
                        numeroApolice: 'AP-2026-0008', 
                        nomeSegurado: cl5.nome,
                        tipoSeguro: 'Equipamentos',
                        companhiaSeguradora: 'Tokio Marine',
                        valorTotal: 2200.00, 
                        porcentagemComissao: 15.00,
                        valorComissao: 330.00, 
                        inicioVigencia: '2026-01-30',
                        fimVigencia: '2027-01-30',
                        nomeCorretor: 'Beatriz Rocha',
                        ClienteId: cl5.id, 
                        UsuarioId: corretor4.id
                    });

                    console.log('Lote de apólices e relatórios financeiros consolidados.');
                }
            }

            console.log('Base de dados UnaMais totalmente povoada com sucesso!');
        } else {
            console.log('Base de dados já populada. Ignorando Seed.');
        }

    } catch (erro) {
        console.error('Erro durante o povoamento do banco:', erro);
    }

    app.listen(PORT, () => {
        console.log(`Servidor rodando em http://localhost:${PORT}`);
    });
});