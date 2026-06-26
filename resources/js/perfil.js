// ==========================================================================
// MÓDULO: CONTROLE DE PERFIL DE USUÁRIO
// REQUISITO: Gestão de dados cadastrais, upload de mídia, e alteração de credenciais
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
    /** @type {Object|null} Armazena o estado com as informações do usuário autenticado */
    let usuarioAtualLogado = null;
    const token = localStorage.getItem('token');

    // Validação de barreira de acesso contra sessões inexistentes
    if (!token) {
        window.location.href = '/login'; 
        return;
    }

    // ------------------------------------------------------------------
    // 1. SEGURANÇA VISUAL E VALIDAÇÃO DE PERFIL ADMINISTRATIVO
    // ------------------------------------------------------------------
    try {
        // Decodificação estrutural do payload contido no token JWT
        const payload = JSON.parse(atob(token.split('.')[1]));
        const perfil = payload.perfil ? payload.perfil.toUpperCase() : '';
        const ehAdmin = (perfil === 'ADM' || perfil === 'ADMINISTRADOR');

        // Restrição preventiva baseada em regras de governança para administradores
        if (ehAdmin) {
            const btnAbrirModalSenha = document.getElementById('btnAbrirModalSenha');
            const textoSeguranca = document.getElementById('textoSeguranca');

            if (btnAbrirModalSenha) btnAbrirModalSenha.style.display = 'none';
            if (textoSeguranca) textoSeguranca.innerText = 'Contas de Administrador Master devem alterar a senha diretamente pelo painel de TI.';
        }
    } catch (e) {
        console.error('[PERFIL] Falha ao verificar perfil administrativo:', e);
    }

    // Consulta inicial e sincronização de dados do perfil com a base remota
    carregarDadosDoPerfil();

    // ==========================================================================
    // 2. ASSOCIAÇÃO E TRATAMENTO DE EVENTOS DE INTERFACE
    // ==========================================================================

    const btnAlterarFoto = document.getElementById('btnAlterarFoto');
    const inputFotoPerfil = document.getElementById('inputFotoPerfil');
    
    // Encapsulamento e delegação de clique para o input nativo de arquivos hidden
    btnAlterarFoto?.addEventListener('click', () => inputFotoPerfil.click());

    // Manipulação e conversão de stream binário de imagem (Upload/Preview)
    inputFotoPerfil?.addEventListener('change', (e) => {
        const arquivo = e.target.files[0];
        if (arquivo) {
            const reader = new FileReader();
            reader.onload = function(evt) {
                const avatar = document.getElementById('avatarUsuario');
                if (avatar) avatar.style.backgroundImage = `url('${evt.target.result}')`;
            };
            reader.readAsDataURL(arquivo);
        }
    });

    // Controles de visibilidade física e manipulação do DOM para seção de troca de credenciais
    document.getElementById('btnAbrirModalSenha')?.addEventListener('click', () => {
        document.getElementById('secaoTrocaSenha').style.display = 'block';
        document.getElementById('secaoTrocaSenha').scrollIntoView({ behavior: 'smooth' });
    });

    document.getElementById('btnCancelarSenha')?.addEventListener('click', () => {
        document.getElementById('formTrocaSenha').reset();
        document.getElementById('secaoTrocaSenha').style.display = 'none';
    });

    document.getElementById('btnSalvarPerfil')?.addEventListener('click', salvarDadosBasicos);
    document.getElementById('formTrocaSenha')?.addEventListener('submit', executarTrocaDeSenha);

    // Fluxo nativo de revogação de credenciais e encerramento de sessão local
    document.getElementById('btnLogout')?.addEventListener('click', (e) => {
        e.preventDefault();
        if (confirm('Deseja realmente encerrar sua sessão no sistema?')) {
            localStorage.removeItem('token'); 
            window.location.href = '/login';   
        }
    });

    // ==========================================================================
    // 3. OPERAÇÕES DE PERSISTÊNCIA E TRANSPORTE (AJAX/FETCH)
    // ==========================================================================

    /**
     * Requisita e injeta os metadados cadastrais do usuário autenticado nos elementos da View.
     */
    function carregarDadosDoPerfil() {
        fetch('/api/usuarios/me', {
            headers: { 'Authorization': `Bearer ${token}` }
        })
        .then(res => res.json())
        .then(resposta => {
            if (resposta.sucesso && resposta.dados) {
                usuarioAtualLogado = resposta.dados;

                document.getElementById('nomeUsuarioLogado').innerText = usuarioAtualLogado.nome || 'Corretor';
                document.getElementById('emailUsuarioLogado').innerText = usuarioAtualLogado.email || '';
                
                document.getElementById('inputNome').value = usuarioAtualLogado.nome || '';
                document.getElementById('inputEmail').value = usuarioAtualLogado.email || '';
                document.getElementById('inputTelefone').value = usuarioAtualLogado.telefone || '';

                if (usuarioAtualLogado.fotoUrl) {
                    document.getElementById('avatarUsuario').style.backgroundImage = `url('${usuarioAtualLogado.fotoUrl}')`;
                }

                const labelPergunta = document.getElementById('labelPerguntaSecreta');
                if (labelPergunta) {
                    labelPergunta.innerText = `Pergunta Secreta: ${usuarioAtualLogado.perguntaSecreta || 'Qual o nome do seu primeiro animal de estimação?'}`;
                }
            }
        })
        .catch(err => console.error('[PERFIL] Erro ao carregar dados do usuário:', err));
    }

    /**
     * Agrega dados primitivos e arquivos de imagem em uma estrutura multipart/form-data
     * para sincronização cadastral no servidor.
     */
    function salvarDadosBasicos() {
        const formData = new FormData();
        formData.append('nome', document.getElementById('inputNome').value);
        formData.append('email', document.getElementById('inputEmail').value);
        formData.append('telefone', document.getElementById('inputTelefone').value);
        
        const arquivoFoto = inputFotoPerfil.files[0];
        if (arquivoFoto) {
            formData.append('foto', arquivoFoto);
        }

        fetch('/api/usuarios/atualizar-perfil', {
            method: 'PUT',
            headers: { 'Authorization': `Bearer ${token}` },
            body: formData 
        })
        .then(res => res.json())
        .then(retorno => {
            if (retorno.sucesso) {
                alert('Perfil atualizado com sucesso!');
                carregarDadosDoPerfil();
            } else {
                alert('Ocorreu um problema: ' + retorno.mensagem);
            }
        })
        .catch(err => {
            console.error('[PERFIL] Erro ao salvar dados básicos:', err);
            alert('Erro de comunicação com o servidor.');
        });
    }

    /**
     * Valida os critérios locais de segurança e submete os payloads de autenticação
     * para redefinição de senhas com base em autenticação por desafio (pergunta secreta).
     * @param {Event} e - Evento de interceptação de envio de formulário.
     */
    function executarTrocaDeSenha(e) {
        e.preventDefault();

        const respostaSecreta = document.getElementById('inputRespostaSecreta').value;
        const novaSenha = document.getElementById('inputNovaSenha').value;
        const confirmaSenha = document.getElementById('inputConfirmaSenha').value;

        // Validação local de integridade do preenchimento
        if (!respostaSecreta || !novaSenha || !confirmaSenha) {
            alert('Preencha todos os campos de segurança para alterar.');
            return;
        }

        // Validação de paridade de cadeias de caracteres para nova senha
        if (novaSenha !== confirmaSenha) {
            alert('As senhas novas digitadas não são iguais.');
            return;
        }

        fetch('/api/usuarios/alterar-senha-perfil', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                respostaSecreta: respostaSecreta,
                novaSenha: novaSenha
            })
        })
        .then(res => res.json())
        .then(retorno => {
            if (retorno.sucesso) {
                alert('Senha atualizada com sucesso!');
                document.getElementById('formTrocaSenha').reset();
                document.getElementById('secaoTrocaSenha').style.display = 'none';
            } else {
                alert('Resposta incorreta ou erro: ' + retorno.mensagem);
            }
        })
        .catch(err => console.error('[PERFIL] Erro ao trocar senha:', err));
    }
});