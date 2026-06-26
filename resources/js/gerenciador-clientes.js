// ==========================================================================
// MÓDULO: GERENCIADOR INTEGRADO DE CLIENTES
// REQUISITO: Controle de cadastros, busca indexada e paginação assíncrona
// ==========================================================================

// Variáveis de estado global para controle do escopo da paginação e termos de pesquisa
let paginaAtualGlobal = 1;
let termoBuscaGlobal  = '';

// ==========================================================================
// 1. CONSULTA E PROCESSAMENTO DE REGISTROS PÁGINADOS
// ==========================================================================

/**
 * Requisita ao servidor a coleção de registros de clientes aplicando paginação e filtros textuais.
 * Atualiza o estado global de paginação do módulo a cada invocação bem-sucedida.
 * @param {number} pagina - Índice da página a ser consultada no banco de dados.
 * @param {string} busca - Termo de pesquisa para filtragem de registros (Nome, CPF).
 */
function carregarClientes(pagina = 1, busca = '') {
    paginaAtualGlobal = pagina;
    termoBuscaGlobal  = busca;
    const token = localStorage.getItem('token');

    let url = `/api/clientes?pagina=${pagina}`;
    if (busca) url += `&busca=${encodeURIComponent(busca)}`;

    fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` },
    })
    .then(res => res.json())
    .then(resultado => {
        if (resultado.sucesso) {
            renderizarTabela(resultado.dados);
            configurarPaginacao(resultado.paginacao);
        } else {
            renderizarTabela([]);
        }
    })
    .catch(() => renderizarTabela([]));
}

/**
 * Constrói dinamicamente as linhas (tr) e células (td) do corpo da tabela de listagem de clientes.
 * Substitui o conteúdo anterior do container e injeta os nós correspondentes no DOM.
 * @param {Array} clientes - Vetor contendo os objetos de dados dos clientes retornados pelo endpoint.
 */
function renderizarTabela(clientes) {
    const corpo = document.getElementById('corpoTabela');
    if (!corpo) return;

    corpo.innerHTML = '';

    if (clientes.length === 0) {
        corpo.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:20px">Nenhum cliente encontrado.</td></tr>`;
        return;
    }

    clientes.forEach(c => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${c.nome}</strong></td>
            <td>${c.cpf}</td>
            <td>${c.email || '—'}</td>
            <td><button class="btn-texto" onclick="editarCliente(${c.id})">Editar</button></td>
        `;
        corpo.appendChild(tr);
    });
}

// ==========================================================================
// 2. FORMULÁRIO DE EDIÇÃO E CARGA DE DADOS INDIVIDUAIS
// ==========================================================================

/**
 * Altera o estado visual dos chassis de visualização e preenche os campos do formulário
 * com os metadados do cliente retornados pela API após consulta pontual por ID.
 * @param {number} id - Identificador único do registro do cliente.
 */
function editarCliente(id) {
    const token = localStorage.getItem('token');

    document.getElementById('conteudo').style.display    = 'none';
    document.getElementById('telaCadastro').style.display = 'block';
    document.getElementById('tituloPagina').innerText    = 'Editar Cliente';

    fetch(`/api/clientes/${id}`, {
        headers: { 'Authorization': `Bearer ${token}` },
    })
    .then(res => res.json())
    .then(retorno => {
        if (!retorno.sucesso) return;

        const c = retorno.dados;
        document.getElementById('formNome').value      = c.nome     || '';
        document.getElementById('formCpf').value       = c.cpf      || '';
        document.getElementById('formEmail').value     = c.email    || '';
        document.getElementById('formTelefone').value  = c.telefone || '';

        // Atribui uma flag identificadora no formulário para indicar estado de atualização (UPDATE)
        document.getElementById('formCliente').setAttribute('data-id-edicao', id);
    })
    .catch(err => console.error('[CLIENTES] Erro ao editar:', err));
}

// ==========================================================================
// 3. PERSISTÊNCIA DE DADOS (MUTATION)
// ==========================================================================

/**
 * Consolida as informações extraídas dos inputs do formulário, constrói o payload estruturado
 * e submete via método HTTP POST para gravação de novos registros ou atualização de existentes.
 * @param {Event} e - Evento nativo de submissão do formulário.
 */
function salvarDadosNoBanco(e) {
    if (e) e.preventDefault();

    const token    = localStorage.getItem('token');
    const form     = document.getElementById('formCliente');
    const idEdicao = form?.getAttribute('data-id-edicao') || null;

    const dados = {
        id:       idEdicao,
        nome:     document.getElementById('formNome').value,
        cpf:      document.getElementById('formCpf').value,
        email:    document.getElementById('formEmail').value,
        telefone: document.getElementById('formTelefone').value,
    };

    fetch('/api/salvar-cliente', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(dados),
    })
    .then(res => res.json())
    .then(retorno => {
        if (retorno.sucesso) {
            alert(retorno.mensagem);
            fecharFormulario();
            carregarClientes(paginaAtualGlobal, termoBuscaGlobal);
        } else {
            alert(retorno.mensagem);
        }
    })
    .catch(err => {
        console.error('[CLIENTES] Erro ao salvar:', err);
        alert('Falha de comunicação com o servidor.');
    });
}

// ==========================================================================
// 4. MECANISMO DE PAGINAÇÃO INTERATIVA
// ==========================================================================

/**
 * Inicializa e renderiza os botões de navegação sequencial da listagem baseando-se
 * no estado consolidado de registros provido pelo back-end.
 * @param {Object} paginacao - Metadados estruturais contendo a página atual e o total delas.
 */
function configurarPaginacao(paginacao) {
    const container = document.getElementById('containerPaginacao');
    if (!container) return;

    container.innerHTML = '';
    const { paginaAtual, totalDePaginas } = paginacao;
    if (totalDePaginas <= 1) return;

    const btnAnt = document.createElement('button');
    btnAnt.innerText = '◀ Anterior';
    btnAnt.className = 'btn-secundario';
    btnAnt.disabled  = paginaAtual === 1;
    btnAnt.onclick   = () => carregarClientes(paginaAtual - 1, termoBuscaGlobal);
    container.appendChild(btnAnt);

    const span = document.createElement('span');
    span.innerText = ` Página ${paginaAtual} de ${totalDePaginas} `;
    container.appendChild(span);

    const btnProx = document.createElement('button');
    btnProx.innerText = 'Próximo ▶';
    btnProx.className = 'btn-secundario';
    btnProx.disabled  = paginaAtual === totalDePaginas;
    btnProx.onclick   = () => carregarClientes(paginaAtual + 1, termoBuscaGlobal);
    container.appendChild(btnProx);
}

// ==========================================================================
// 5. TRANSIÇÃO DE INTERFACE (VIEW STATE)
// ==========================================================================

/**
 * Oculta os chassis de cadastro/edição, restaura a visibilidade do painel principal,
 * realiza o reset completo do formulário e limpa o atributo identificador de edição.
 */
function fecharFormulario() {
    document.getElementById('conteudo').style.display    = 'block';
    document.getElementById('telaCadastro').style.display = 'none';

    const form = document.getElementById('formCliente');
    if (form) { form.reset(); form.removeAttribute('data-id-edicao'); }

    document.getElementById('tituloPagina').innerText = 'Gerenciar Clientes';
}

// ==========================================================================
// 6. INICIALIZAÇÃO DE EVENTOS DO CICLO DE VIDA
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
    // Carrega a listagem inicial sem parâmetros de busca restritivos
    carregarClientes();

    // Vincula ouvintes de eventos para navegação e captura reativa de busca no input
    document.getElementById('btnVoltarLista')?.addEventListener('click', fecharFormulario);

    document.getElementById('inputBusca')?.addEventListener('input', (e) => {
        carregarClientes(1, e.target.value);
    });
});