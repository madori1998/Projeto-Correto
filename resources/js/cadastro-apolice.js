document.getElementById('form-apolice')?.addEventListener('submit', async (evento) => {
    evento.preventDefault(); // impede a página de recarregar

    // Resgata o Token de quem está logado
    const token = localStorage.getItem('token'); 
    
    // Captura o elemento do formulário para verificar se é Edição ou Nova Apólice
    const formElement = document.getElementById('formApolice') || document.getElementById('form-apolice');
    const idEdicao = formElement ? formElement.getAttribute('data-id-edicao') : null;

    // Captura os dados digitados na tela usando os IDs corretos do seu HTML
    const dadosFormulario = {
        id: idEdicao, // Passa o ID se for edição, ou null se for criação
        cpfCliente: document.getElementById('formCpf')?.value?.trim() || "",
        nomeCliente: document.getElementById('formNome')?.value?.trim() || "", 
        companhiaSeguro: document.getElementById('formCompanhia')?.value || "", 
        numeroApolice: document.getElementById('formNumero')?.value?.trim() || "",
        valorTotal: parseFloat(document.getElementById('formValorApolice')?.value) || 0,
        inicioVigencia: document.getElementById('formInicioVigencia')?.value || null, 
        fimVigencia: document.getElementById('formFimVigencia')?.value || null,     
        tipoSeguro: document.getElementById('formTipo')?.value || "Automóvel",
        nomeCorretor: document.getElementById('formCorretor')?.value?.trim() || "Não informado",
        porcentagemComissao: parseFloat(document.getElementById('formPorcentagem')?.value) || 0
    };

    // Validação básica de segurança no Front-end
    if (!dadosFormulario.nomeCliente || !dadosFormulario.numeroApolice) {
        alert("Nome do Cliente e Número da Apólice são obrigatórios!");
        return;
    }

    try {
        const resposta = await fetch('http://localhost:3000/api/salvar-apolice', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}` 
            },
            body: JSON.stringify(dadosFormulario)
        });

        const dados = await resposta.json();

        if (!resposta.ok || !dados.sucesso) {
            throw new Error(dados.mensagem || "Erro ao processar requisição no servidor.");
        }

        alert("" + dados.mensagem);
        
        // Executa a função de fechar e limpar a tela caso ela exista no arquivo principal
        if (typeof fecharFormularioCadastro === 'function') {
            fecharFormularioCadastro();
        } else {
            formElement.removeAttribute('data-id-edicao');
            formElement.reset();
        }

        // Recarrega a listagem de apólices se a função estiver disponível globalmente
        if (typeof carregarApolices === 'function') {
            carregarApolices(paginaAtualGlobal, termoBuscaGlobal); 
        }

    } catch (erro) {
        alert("Erro ao salvar apólice: " + erro.message);
        console.error(erro);
    }
});