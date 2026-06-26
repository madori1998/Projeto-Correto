// ==========================================================================
// MÓDULO: CADASTRO DE USUÁRIOS
// REQUISITO: Acesso restrito a administradores (ADM)
// ==========================================================================

/**
 * Validação de controle de acesso no carregamento do DOM.
 * Verifica o perfil armazenado no armazenamento local (localStorage) do navegador.
 * Caso o usuário não possua privilégios de administrador (ADM), o acesso é bloqueado
 * e ocorre o redirecionamento imediato para a página de dashboard.
 */
document.addEventListener('DOMContentLoaded', () => {
    const perfil = localStorage.getItem('perfil');

    if (perfil !== 'ADM') {
        alert('Acesso negado! Esta tela é exclusiva para administradores.');
        window.location.href = '/dashboard';
    }
});

/**
 * Manipulador de evento para o envio (submit) do formulário de cadastro.
 * Captura, valida e envia os dados do novo usuário para a API correspondente.
 */
document.getElementById('form-cadastro')?.addEventListener('submit', async (evento) => {
    evento.preventDefault();

    // Recuperação do token de autenticação JWT para validação na API
    const token = localStorage.getItem('token');

    // Captura e sanitização (remoção de espaços sobressalentes) dos dados do formulário
    const nome             = document.getElementById('nome').value.trim();
    const email            = document.getElementById('email').value.trim();
    const senha            = document.getElementById('senha').value.trim();
    const perfil           = document.getElementById('perfil').value;       // Opções esperadas: 'ADM' ou 'CORRETOR'
    const telefone         = document.getElementById('telefone').value.trim(); 
    const perguntaSecreta  = document.getElementById('pergunta').value.trim();
    const respostaSecreta  = document.getElementById('resposta').value.trim();

    /**
     * Validação de segurança: Complexidade de Senha.
     * Expressão regular que impõe os seguintes critérios de robustez:
     * - Mínimo de 8 caracteres.
     * - Pelo menos uma letra maiúscula (A-Z).
     * - Pelo menos uma letra minúscula (a-z).
     * - Pelo menos um caractere numérico (0-9).
     * - Pelo menos um caractere especial (@#*$%^&+!=).
     */
    const regexSenhaForte = /(?=[A-Za-z0-9@#*$%^&+!=]+$)^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[@#*$%^&+!=])(?=.{8,}).*$/;
    
    if (!regexSenhaForte.test(senha)) {
        alert('Senha inválida!\nA senha deve conter no mínimo 8 caracteres, incluindo pelo menos:\n- 1 Letra maiúscula (A-Z)\n- 1 Letra minúscula (a-z)\n- 1 Número (0-9)\n- 1 Caractere especial (@, #, *, $, %, etc.)');
        return; // Interrompe o fluxo de execução, impedindo a requisição ao servidor
    }

    try {
        // Envio da requisição assíncrona POST para o endpoint de cadastro
        const resposta = await fetch('/api/usuarios/cadastrar', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
            },
            body: JSON.stringify({ nome, email, senha, perfil, telefone, perguntaSecreta, respostaSecreta }),
        });

        const dados = await resposta.json();

        // Verificação do status de resposta HTTP e da flag de sucesso retornada pela API
        if (!resposta.ok || !dados.sucesso) {
            throw new Error(dados.mensagem || 'Erro ao cadastrar usuário.');
        }

        alert(dados.mensagem);
        document.getElementById('form-cadastro').reset();

    } catch (erro) {
        // Tratamento de exceções para falhas de rede ou rejeições da API
        alert('Erro no processamento: ' + erro.message);
    }
});