// Elementos de controle visual e transição de estados de blocos da View
const etapaEmail    = document.getElementById('etapa-email');
const etapaPergunta = document.getElementById('etapa-pergunta');
const textoPergunta = document.getElementById('texto-pergunta');

// Campos de entrada de dados do formulário de recuperação
const inputEmail     = document.getElementById('email');
const inputResposta  = document.getElementById('resposta');
const inputNovaSenha = document.getElementById('nova-senha');

// ==========================================================================
// VALIDAÇÃO DE IDENTIDADE E RECUPERAÇÃO DO DESAFIO
// ==========================================================================

/**
 * Ouvinte de evento associado à validação inicial do identificador do usuário (E-mail)
 * Submete o endereço eletrônico para verificar a existência do registro na base de dados
 * e injeta a pergunta secreta cadastrada na interface, alterando o estado visual dos chassis
 * @param {Event} evento - Evento nativo de clique interceptado no formulário
 * @returns {Promise<void>} Promessa assíncrona concluída após a renderização do desafio
 */
document.getElementById('btn-verificar')?.addEventListener('click', async (evento) => {
    evento.preventDefault();

    const email = inputEmail.value.trim();
    if (!email) { 
        alert('Por favor, digite o seu e-mail.'); 
        return; 
    }

    try {
        const resposta = await fetch('/api/recuperar/buscar-pergunta', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email }),
        });

        if (!resposta.ok) {
            alert(`Algo deu errado (Status ${resposta.status}).`);
            return;
        }

        const dados = await resposta.json();
        textoPergunta.textContent = dados.pergunta;

        // Mutação de classes CSS para transição visual de fluxo
        etapaEmail.classList.add('escondido');
        etapaPergunta.classList.remove('escondido');

    } catch (erro) {
        alert('Erro de conexão com o servidor.');
    }
});

// ==========================================================================
// PROCESSAMENTO DO DESAFIO E MUTAÇÃO DE CREDENCIAIS
// ==========================================================================

/**
 * Ouvinte de evento associado à submissão da resposta ao desafio e nova credencial
 * Realiza validação de robustez da senha baseada em regras de complexidade via Regex
 * no escopo do cliente (client-side) antes de enviar o payload para gravação no servidor
 * @param {Event} evento - Evento nativo de clique interceptado no formulário
 * @returns {Promise<void>} Promessa assíncrona concluída após o redirecionamento para o login
 */
document.getElementById('btn-alterar')?.addEventListener('click', async (evento) => {
    evento.preventDefault();

    const email     = inputEmail.value.trim();
    const resposta  = inputResposta.value.trim();
    const novaSenha = inputNovaSenha.value.trim();

    if (!resposta || !novaSenha) {
        alert('Por favor, preencha a resposta secreta e a nova senha.');
        return;
    }

    // Expressão Regular para validação de complexidade estrutural de senha forte
    const regexSenhaForte = /(?=[A-Za-z0-9@#*$%^&+!=]+$)^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[@#*$%^&+!=])(?=.{8,}).*$/;

    if (!regexSenhaForte.test(novaSenha)) {
        alert('Nova senha muito fraca!\nA senha deve conter no mínimo 8 caracteres, incluindo pelo menos:\n• 1 Letra maiúscula (A-Z)\n• 1 Letra minúscula (a-z)\n• 1 Número (0-9)\n• 1 Caractere especial (@, #, *, $, %, etc.)');
        return; // interrompe preventivamente o envio da requisição assíncrona
    }

    try {
        const respostaServidor = await fetch('/api/recuperar/resetar', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, resposta, novaSenha }),
        });

        const dados = await respostaServidor.json();
        alert(dados.mensagem || dados.message);
        
        // Redirecionamento do fluxo do sistema para a visualização de login
        window.location.href = '/login';

    } catch (erro) {
        alert('Erro de conexão ao tentar alterar a senha.');
    }
});