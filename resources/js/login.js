// ==========================================================================
// MÓDULO: CONTROLE DE AUTENTICAÇÃO E SESSÃO (LOGIN)
// REQUISITO: Validação de credenciais, persistência de token JWT e controle de fluxo
// ==========================================================================

/**
 * Ouvinte de evento associado ao gatilho de submissão do formulário de autenticação.
 * Coleta os dados de acesso, realiza validações em nível de cliente (client-side),
 * consome o endpoint de login e inicializa os metadados da sessão do usuário.
 * * @param {Event} evento - Evento nativo de clique disparado pelo formulário.
 * @returns {Promise<void>} Promessa assíncrona concluída após o redirecionamento.
 * * @payload_envio {string} email - Endereço eletrônico do usuário.
 * @payload_envio {string} senha - Senha cadastrada no sistema de segurança.
 * * @payload_retorno {string} token - Chave JWT de autorização para requisições subsequentes.
 * @payload_retorno {string} nome - Nome de exibição do usuário autenticado.
 * @payload_retorno {string} perfil - Papel hierárquico no sistema de controle de acesso ('ADM' ou 'CORRETOR').
 */
document.getElementById('btn-entrar')?.addEventListener('click', async (evento) => {
    evento.preventDefault();

    // Extração e normalização das credenciais fornecidas pelo usuário
    const email = document.getElementById('email').value.trim();
    const senha = document.getElementById('senha').value.trim();

    // Validação de preenchimento obrigatório no escopo da interface
    if (!email || !senha) {
        alert('Por favor, preencha o e-mail e a senha.');
        return;
    }

    try {
        // Inicialização da requisição assíncrona HTTP POST para o endpoint de autenticação
        const resposta = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, senha }),
        });

        const dados = await resposta.json();

        // Tratamento de respostas de erro emitidas pelo servidor ou falha lógica de sucesso
        if (!resposta.ok || !dados.sucesso) {
            throw new Error(dados.mensagem || 'Erro desconhecido no servidor.');
        }

        // Persistência segura dos dados da sessão no armazenamento local do navegador (Web Storage API)
        localStorage.setItem('token',       dados.token);
        localStorage.setItem('perfil',      dados.perfil); // Atribuição de perfil operacional: 'ADM' ou 'CORRETOR'
        localStorage.setItem('nomeUsuario', dados.nome);

        // Desvio de fluxo e redirecionamento do contexto da aplicação para a view protegida (Dashboard)
        window.location.href = '/dashboard';

    } catch (erro) {
        // Captura e exibição centralizada de exceções ocorridas durante o processo de autenticação
        alert(erro.message);
    }
});