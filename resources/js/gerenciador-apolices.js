// ==========================================================================
// MÓDULO: GERENCIADOR INTEGRADO DE APÓLICES
// REQUISITO: Unificação de fluxos de listagem, paginação, cadastro e edição
// ==========================================================================

// Variáveis de estado global para controle de paginação e filtragem
let paginaAtualGlobal = 1;
let termoBuscaGlobal  = '';

/**
 * Dicionário estrutural para associação de ramos de seguro.
 * Vincula a identificação do tipo de seguro à sua respectiva classe estilística.
 */
const MAPA_TIPOS = {
    'Automóvel':   { classe: 'seguro-auto',      texto: 'Automóvel' },
    'Vida':        { classe: 'seguro-vida',        texto: 'Vida' },
    'Residencial': { classe: 'seguro-residencia',  texto: 'Residencial' },
    'Saúde':       { classe: 'seguro-saude',       texto: 'Saúde' },
    'Empresarial': { classe: 'seguro-empresarial', texto: 'Empresarial' },
    'Frota':       { classe: 'seguro-frota',       texto: 'Frota' },
};

// ==========================================================================
// CONSULTA E PROCESSAMENTO DE REGISTROS PÁGINADOS
// ==========================================================================

/**
 * Requisita ao servidor a coleção de apólices com base nos parâmetros atuais de paginação e busca.
 * @param {number} pagina - Índice da página a ser consultada.
 * @param {string} busca - Termo de busca para filtragem textual.
 */
function carregarApolices(pagina = 1, busca = '') {
    paginaAtualGlobal = pagina;
    termoBuscaGlobal  = busca;
    const token = localStorage.getItem('token');

    let url = `/api/apolices?pagina=${pagina}`;
    if (busca) url += `&busca=${encodeURIComponent(busca)}`;

    fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` },
    })
    .then(res => {
        if (!res.ok) throw new Error('Erro na requisição');
        return res.json();
    })
    .then(resultado => {
        if (resultado.sucesso) {
            renderizarTabela(resultado.dados);
            configurarPaginacao(resultado.paginacao);
        } else {
            renderizarTabela([]);
        }
    })
    .catch(erro => {
        console.error('[APOLICES] Erro ao carregar:', erro);
        renderizarTabela([]);
    });
}

/**
 * Constrói dinamicamente o corpo da tabela principal de listagem de apólices.
 * @param {Array} apolices - Vetor contendo os registros a serem exibidos.
 */
function renderizarTabela(apolices) {
    const corpo = document.getElementById('corpoTabela');
    if (!corpo) return;

    corpo.innerHTML = '';

    if (apolices.length === 0) {
        corpo.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:20px">Nenhuma apólice encontrada.</td></tr>`;
        return;
    }
    
    apolices.forEach(ap => {
        const tipo = ap.tipoSeguro || 'Automóvel';
        const tag  = MAPA_TIPOS[tipo] || { classe: 'seguro-auto', texto: tipo };

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${ap.nomeSegurado || '—'}</strong></td>
            <td>${ap.numeroApolice || '—'}</td>
            <td>${ap.companhiaSeguradora || '—'}</td>
            <td><span class="tag ${tag.classe}">${tag.texto}</span></td>
            <td><button class="btn-texto" onclick="editarApolice(${ap.id})">Editar</button></td>
        `;
        corpo.appendChild(tr);
    });
}

// ==========================================================================
// FORMULÁRIOS E PREENCHIMENTO DE DEPENDÊNCIAS
// ==========================================================================

/**
 * Consulta a listagem de usuários do sistema para popular o seletor (select) de corretores.
 * Configura o value com o ID numérico relacional para persistência íntegra de chaves estrangeiras.
 */
function carregarProdutoresNoSelect() {
    const token  = localStorage.getItem('token');
    const select = document.getElementById('produtor');
    if (!select) return;

    fetch('/api/usuarios', {
        headers: { 'Authorization': `Bearer ${token}` },
    })
    .then(res => res.json())
    .then(resposta => {
        const listagemUsuarios = resposta.dados || [];
        select.innerHTML = '<option value="">Selecione um corretor...</option>';

        listagemUsuarios.forEach(u => {
            const opt = document.createElement('option');
            //  Define o ID numérico como valor relacional do elemento option
            opt.value = u.id;  
            opt.innerText = u.nome;
            // Armazena o nome textual de forma acessível via dataset para leitura síncrona posterior
            opt.setAttribute('data-nome-corretor', u.nome);
            select.appendChild(opt);
        });
    })
    .catch(err => console.error('[APOLICES] Erro ao carregar corretores:', err));
}

/**
 * Transiciona a interface para o modo de edição e preenche os campos com os dados
 * recuperados da API para uma apólice específica.
 * @param {number} id - Identificador único da apólice.
 */
function editarApolice(id) {
    const token = localStorage.getItem('token');

    abrirFormulario('Editar Apólice');

    fetch(`/api/apolices/${id}`, {
        headers: { 'Authorization': `Bearer ${token}` },
    })
    .then(res => res.json())
    .then(resultado => {
        if (!resultado.sucesso) {
            alert('Erro ao recuperar registro: ' + resultado.mensagem);
            return;
        }

        const ap = resultado.dados;
        definirCampo('formNome',          ap.nomeSegurado);
        definirCampo('formCompanhia',     ap.companhiaSeguradora);
        definirCampo('formNumero',        ap.numeroApolice);
        definirCampo('formValorApolice',  ap.valorTotal);
        definirCampo('formTipo',          ap.tipoSeguro);
        definirCampo('formCpf',           ap.Cliente?.cpf || '');
        definirCampo('formPorcentagem',   ap.porcentagemComissao ?? 0);
        
        // Vincula o ID numérico do usuário ao select para correta marcação visual na edição
        definirCampo('produtor',          ap.UsuarioId);

        // Tratamento de fuso horário: Isolamento do componente YYYY-MM-DD para compatibilidade com HTML5 Input Date
        if (ap.inicioVigencia || ap.dataVigencia) {
            const dataInicioOriginal = ap.inicioVigencia || ap.dataVigencia;
            definirCampo('formInicioVigencia', dataInicioOriginal.split('T')[0]);
        }
        
        if (ap.fimVigencia) {
            definirCampo('formFimVigencia', ap.fimVigencia.split('T')[0]);
        }

        document.getElementById('formApolice')?.setAttribute('data-id-edicao', id);
    })
    .catch(erro => {
        console.error('[APOLICES] Erro ao editar:', erro);
        alert('Não foi possível carregar os dados desta apólice.');
    });
}

/**
 * Helper: Define o valor de um elemento do DOM caso ele esteja presente.
 * @param {string} id - ID do elemento HTML.
 * @param {any} valor - Valor a ser atribuído.
 */
function definirCampo(id, valor) {
    const el = document.getElementById(id);
    if (el) el.value = valor ?? '';
}

// ==========================================================================
// PERSISTÊNCIA DE DADOS (CRIAÇÃO / ATUALIZAÇÃO)
// ==========================================================================

/**
 * Coleta os valores do formulário de apólice e efetua a persistência via requisição POST.
 * @param {Event} evento - Evento de submissão do formulário.
 */
function salvarDadosNoBanco(evento) {
    if (evento) evento.preventDefault();

    const token      = localStorage.getItem('token');
    const form       = document.getElementById('formApolice');
    const idEdicao   = form?.getAttribute('data-id-edicao') || null;

    // Captura o elemento select e seu respectivo option selecionado de forma performática
    const selectProdutor = document.getElementById('produtor');
    const opcaoSelecionada = selectProdutor?.options[selectProdutor.selectedIndex];
    
    // Extração segura do ID relacional (inteiro) e do nome textual guardado no dataset
    const usuarioIdConvertido = selectProdutor?.value ? parseInt(selectProdutor.value) : null;
    const nomeCorretorTexto = opcaoSelecionada ? opcaoSelecionada.getAttribute('data-nome-corretor') : '';

    const dados = {
        id:                  idEdicao,
        nomeCliente:         document.getElementById('formNome')?.value?.trim()         || '',
        cpfCliente:          document.getElementById('formCpf')?.value?.trim()          || '',
        companhiaSeguro:     document.getElementById('formCompanhia')?.value?.trim()    || '',
        numeroApolice:       document.getElementById('formNumero')?.value?.trim()       || '',
        valorTotal:          parseFloat(document.getElementById('formValorApolice')?.value) || 0,
        inicioVigencia:      document.getElementById('formInicioVigencia')?.value       || null,
        fimVigencia:         document.getElementById('formFimVigencia')?.value          || null,
        tipoSeguro:          document.getElementById('formTipo')?.value                 || '',
        porcentagemComissao: parseFloat(document.getElementById('formPorcentagem')?.value) || 0,
        
        // Envia o ID 
        UsuarioId:           usuarioIdConvertido,
        nomeCorretor:        nomeCorretorTexto || 'Não informado'
    };

    // Validação estrutural de campos obrigatórios antes do envio
    if (!dados.nomeCliente || !dados.numeroApolice) {
        alert('Nome do Cliente e Número da Apólice são obrigatórios!');
        return;
    }

    fetch('/api/salvar-apolice', {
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
            fecharFormularioCadastro();
            carregarApolices(paginaAtualGlobal, termoBuscaGlobal);
        } else {
            alert(retorno.mensagem);
        }
    })
    .catch(erro => {
        console.error('[APOLICES] Erro ao salvar:', erro);
        alert('Falha de comunicação com o servidor.');
    });
}

// ==========================================================================
// CONTROLES DE NAVEGAÇÃO E PAGINAÇÃO
// ==========================================================================

/**
 * Constrói os controles de paginação com base no estado retornado pela API.
 * @param {Object} paginacao - Metadados de paginação (paginaAtual, totalDePaginas).
 */
function configurarPaginacao(paginacao) {
    const container = document.getElementById('containerPaginacao');
    if (!container) return;

    container.innerHTML = '';
    const { paginaAtual, totalDePaginas } = paginacao;
    if (totalDePaginas <= 1) return;

    const btnAnt = document.createElement('button');
    btnAnt.innerText  = '◀ Anterior';
    btnAnt.className  = 'btn-secundario';
    btnAnt.disabled   = paginaAtual === 1;
    btnAnt.onclick    = () => carregarApolices(paginaAtual - 1, termoBuscaGlobal);
    container.appendChild(btnAnt);

    const span = document.createElement('span');
    span.innerText = ` Página ${paginaAtual} de ${totalDePaginas} `;
    container.appendChild(span);

    const btnProx = document.createElement('button');
    btnProx.innerText = 'Próximo ▶';
    btnProx.className = 'btn-secundario';
    btnProx.disabled  = paginaAtual === totalDePaginas;
    btnProx.onclick   = () => carregarApolices(paginaAtual + 1, termoBuscaGlobal);
    container.appendChild(btnProx);
}

// ==========================================================================
// GERENCIAMENTO DE VISIBILIDADE DE TELAS
// ==========================================================================

/**
 * Alterna a exibição para a tela de formulário (cadastro/edição)
 * @param {string} titulo - Título descritivo a ser aplicado no cabeçalho
 */
function abrirFormulario(titulo = 'Cadastrar Nova Apólice') {
    document.getElementById('conteudo').style.display    = 'none';
    document.getElementById('telaCadastro').style.display = 'block';
    document.getElementById('telaCadastro').classList.remove('oculto');

    const elTitulo = document.getElementById('tituloPagina');
    if (elTitulo) elTitulo.innerText = titulo;

    const btnNova = document.getElementById('btnNovaApolice');
    if (btnNova) btnNova.style.display = 'none';

    carregarProdutoresNoSelect();
}

/**
 * Restaura a exibição para a tela de listagem padrão e limpa o formulário de dados
 */
function fecharFormularioCadastro() {
    document.getElementById('conteudo').style.display    = 'block';
    document.getElementById('telaCadastro').style.display = 'none';
    document.getElementById('telaCadastro').classList.add('oculto');

    const form = document.getElementById('formApolice');
    if (form) { form.reset(); form.removeAttribute('data-id-edicao'); }

    const elTitulo = document.getElementById('tituloPagina');
    if (elTitulo) elTitulo.innerText = 'Gerenciar Apólices';

    const btnNova = document.getElementById('btnNovaApolice');
    if (btnNova) btnNova.style.display = 'block';
}

// ==========================================================================
// INICIALIZAÇÃO DE EVENTOS E POLÍTICAS DE ACESSO
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
    // Verificação de perfil para controle de exibição do botão de inserção de apólices
    const token = localStorage.getItem('token');
    if (token) {
        try {
            const payload = JSON.parse(atob(token.split('.')[1]));
            const perfil = payload.perfil ? payload.perfil.toUpperCase() : '';
            if (perfil !== 'ADM' && perfil !== 'ADMINISTRADOR') {
                const btnNova = document.getElementById('btnNovaApolice');
                if (btnNova) btnNova.style.setProperty('display', 'none', 'important');
            }
        } catch (e) {
            console.error('[SEGURANÇA] Erro ao validar perfil do botão:', e);
        }
    }

    // Carga inicial de dados
    carregarApolices();

    // Associação de manipuladores de eventos do ciclo de vida do formulário
    document.getElementById('formApolice')?.addEventListener('submit', salvarDadosNoBanco);

    document.getElementById('btnNovaApolice')?.addEventListener('click', () => {
        document.getElementById('formApolice')?.removeAttribute('data-id-edicao');
        document.getElementById('formApolice')?.reset();
        abrirFormulario('Cadastrar Nova Apólice');
    });

    document.getElementById('btnVoltarLista')?.addEventListener('click', (e) => {
        e.preventDefault();
        fecharFormularioCadastro();
    });

    document.getElementById('btnLimparForm')?.addEventListener('click', () => {
        document.getElementById('formApolice')?.reset();
    });

    // Filtro reativo baseado no input do usuário com paginação resetada para o início
    document.getElementById('inputBusca')?.addEventListener('input', (e) => {
        carregarApolices(1, e.target.value);
    });

    /**
     * Escuta alterações no campo de início de vigência e calcula automaticamente
     * o término do período para um ano subsequente (+1 ano).
     */
    document.getElementById('formInicioVigencia')?.addEventListener('change', (e) => {
        const dataInicioVal = e.target.value;
        const campoFim = document.getElementById('formFimVigencia');

        if (dataInicioVal && campoFim) {
            const [ano, mes, dia] = dataInicioVal.split('-');
            const dataObjeto = new Date(ano, mes - 1, dia);
            dataObjeto.setFullYear(dataObjeto.getFullYear() + 1);

            const anoFim = dataObjeto.getFullYear();
            const mesFim = String(dataObjeto.getMonth() + 1).padStart(2, '0');
            const diaFim = String(dataObjeto.getDate()).padStart(2, '0');

            campoFim.value = `${anoFim}-${mesFim}-${diaFim}`;
        }
    });
});

// ==========================================================================
// LEITURA E EXTRAÇÃO DE DADOS DE PDF NO FRONT-END
// ==========================================================================

document.getElementById('uploadPdf')?.addEventListener('change', async function(evento) {
    const arquivo = evento.target.files[0];
    if (!arquivo) return;

    const statusLabel = document.getElementById('statusPdf');
    statusLabel.innerText = "Lendo arquivo... aguarde.";

    try {
        // Configuração obrigatória do worker do PDF.js
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js';

        // Converte o arquivo anexado para ArrayBuffer (formato que a biblioteca entende)
        const arrayBuffer = await arquivo.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        
        let textoCompleto = '';
        
        // Varre todas as páginas do PDF e junta os blocos de texto
        for (let i = 1; i <= pdf.numPages; i++) {
            const pagina = await pdf.getPage(i);
            const conteudo = await pagina.getTextContent();
            const textoPagina = conteudo.items.map(item => item.str).join(' ');
            textoCompleto += textoPagina + ' ';
        }

        // =====================================================================
        // REGRAS DE EXTRAÇÃO (Você precisará refinar conforme o padrão das seguradoras)
        // =====================================================================

        // Extraindo CPF (Procura pelo padrão xxx.xxx.xxx-xx)
        const regexCpf = /\d{3}\.\d{3}\.\d{3}-\d{2}/;
        const matchCpf = textoCompleto.match(regexCpf);
        if (matchCpf) definirCampo('formCpf', matchCpf[0]);

        // Extraindo Valor Total (Procura por "R$" seguido de números, ex: R$ 1.500,00)
        const regexValor = /R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})/;
        const matchValor = textoCompleto.match(regexValor);
        if (matchValor) {
            // Converte "1.500,00" para "1500.00" para o campo do tipo number
            const valorFormatado = matchValor[1].replace(/\./g, '').replace(',', '.');
            definirCampo('formValorApolice', parseFloat(valorFormatado));
        }

        // Extraindo Número da Apólice (Exemplo genérico buscando a palavra "Apólice")
        const regexApolice = /Apólice[:\s]*(\d+)/i;
        const matchApolice = textoCompleto.match(regexApolice);
        if (matchApolice) definirCampo('formNumero', matchApolice[1]);

        statusLabel.innerText = "Dados extraídos com sucesso! Por favor, revise.";
        
    } catch (erro) {
        console.error('[APOLICES] Erro ao processar PDF:', erro);
        statusLabel.innerText = "Falha ao ler o PDF. Tente preencher manualmente.";
    }
});