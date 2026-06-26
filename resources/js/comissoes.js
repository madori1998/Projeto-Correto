let todasAsApolicesGlobal = [];
let apoliceSelecionadaParaEdicao = null; 

/**
 * Mapeamento de propriedades estéticas por modalidade de contrato.
 * Associa as chaves de tipos de seguro às respectivas classes CSS estruturadas.
 */
const MAPA_TIPOS = {
    'Automóvel':   { classe: 'seguro-auto',       texto: 'Automóvel' },
    'Vida':        { classe: 'seguro-vida',        texto: 'Vida' },
    'Residencial': { classe: 'seguro-residencia',  texto: 'Residencial' },
    'Saúde':       { classe: 'seguro-saude',       texto: 'Saúde' },
    'Empresarial': { classe: 'seguro-empresarial', texto: 'Empresarial' },
    'Frota':       { classe: 'seguro-frota',       texto: 'Frota' },
};

/**
 * Atualiza o elemento datalist no DOM para fornecer sugestões de autocompletar.
 * Utiliza a estrutura de dados Set para garantir a unicidade dos nomes dos segurados.
 * @param {Array} apolices - Vetor contendo os objetos de apólices retornados pela API.
 */
function atualizarDatalistSugestoes(apolices) {
    const datalist = document.getElementById('lista-segurados-sugestao');
    if (!datalist) return;

    datalist.innerHTML = '';
    const nomesAdicionados = new Set();

    apolices.forEach(ap => {
        const nome = ap.nomeSegurado || ap.nomeCliente;
        
        if (nome && !nomesAdicionados.has(nome)) {
            nomesAdicionados.add(nome);
            
            const option = document.createElement('option');
            option.value = nome; 
            datalist.appendChild(option);
        }
    });
}

/**
 * Rotina de inicialização executada após o carregamento completo do DOM.
 * Realiza a decodificação do token JWT, configura visibilidade de componentes
 * baseada em nível de acesso (RBAC) e vincula escutadores de eventos.
 */
document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('token');
    let ehAdmin = false;
    let nomeUsuarioLogado = '';

    if (token) {
        try {
            // Decodificação da seção de payload do token JSON Web Token (JWT)
            const payload = JSON.parse(atob(token.split('.')[1]));
            const perfil = payload.perfil ? payload.perfil.toUpperCase() : '';
            ehAdmin = (perfil === 'ADM' || perfil === 'ADMINISTRADOR');
            nomeUsuarioLogado = payload.nome || ''; 
        } catch (e) {
            console.error('[COMISSOES] Erro ao validar perfil:', e);
        }
    }

    // Restrição de visibilidade: Bloco de operações administrativas do gerenciador
    const blocoGerenciador = document.querySelector('[data-aba-adm="gerenciador"]');
    if (blocoGerenciador && !ehAdmin) {
        blocoGerenciador.style.setProperty('display', 'none', 'important');
    }

    // Restrição de visibilidade: Filtro global de seleção de produtores
    const selectFiltro = document.getElementById('filtroProdutor');
    if (selectFiltro && !ehAdmin) {
        selectFiltro.style.setProperty('display', 'none', 'important');
    }

    // Invocação das cargas iniciais de dados assíncronos
    carregarPainelComissoes();
    carregarProdutoresNoSelect();

    // Vinculação de eventos para o elemento de filtragem por produtor
    document.getElementById('filtroProdutor')?.addEventListener('change', (e) => {
        aplicarFiltroPorProdutor(e.target.value);
    });

    // Vinculação de eventos associados ao formulário administrativo
    const formComissao = document.querySelector('.form-comissao');
    const inputBuscaApolice = formComissao?.querySelector('input[placeholder="Buscar cliente ou apólice..."]');

    inputBuscaApolice?.addEventListener('input', (e) => {
        vincularBuscaDeApolice(e.target.value);
    });

    formComissao?.addEventListener('submit', (e) => {
        e.preventDefault();
        salvarAlteracoesAdmin();
    });

    formComissao?.querySelector('.btn-secundario')?.addEventListener('click', () => {
        formComissao.reset();
        apoliceSelecionadaParaEdicao = null;
        document.getElementById('aviso-comissao')?.classList.add('oculto');
    });
});

/**
 * Realiza a requisição HTTP GET para obter o lote de registros de apólices cadastrados.
 * Atualiza o repositório em cache na memória do cliente e dispara rotinas dependentes.
 */
function carregarPainelComissoes() {
    const token = localStorage.getItem('token');

    fetch('/api/apolices?limite=500', {
        headers: { 'Authorization': `Bearer ${token}` },
    })
    .then(res => res.json())
    .then(resposta => {
        if (resposta.sucesso && resposta.dados) {
            todasAsApolicesGlobal = resposta.dados;
            atualizarDatalistSugestoes(todasAsApolicesGlobal);
            aplicarFiltrosUnificados();
        }
    })
    .catch(err => console.error('[COMISSOES] Erro ao carregar:', err));
}

/**
 * Consulta a lista completa de usuários e popula os seletores de formulário e filtros.
 * Filtra a coleção para omitir usuários com privilégios administrativos dos seletores de produção.
 */
function carregarProdutoresNoSelect() {
    const token         = localStorage.getItem('token');
    const selectFiltro  = document.getElementById('filtroProdutor');
    const selectForm    = document.getElementById('produtor-form'); 

    fetch('/api/usuarios', {
        headers: { 'Authorization': `Bearer ${token}` },
    })
    .then(res => res.json())
    .then(resposta => {
        const lista = resposta.dados || [];
        if (lista.length === 0) return;

        if (selectFiltro) selectFiltro.innerHTML = '<option value="Todos">Todos os produtores</option>';
        if (selectForm)   selectForm.innerHTML   = '<option value="">Selecione um produtor...</option>';

        lista.forEach(u => {
            const nome = u.nome;
            if (!nome) return;

            const perfil = u.perfil ? u.perfil.toUpperCase() : '';
            if (perfil === 'ADM' || perfil === 'ADMINISTRADOR') {
                return; 
            }

            if (selectFiltro) {
                const opt = document.createElement('option');
                opt.value    = nome;
                opt.innerText = nome;
                selectFiltro.appendChild(opt);
            }
            if (selectForm) {
                const opt = document.createElement('option');
                opt.value    = nome;
                opt.innerText = nome;
                selectForm.appendChild(opt);
            }
        });
    })
    .catch(err => console.error('[COMISSOES] Erro ao carregar moradores/produtores:', err));
}

// ==========================================================================
// ESTADO GLOBAL DOS FILTROS E REGRAS DE VIGÊNCIA UNIFICADAS
// ==========================================================================
let filtroProdutorAtual = 'Todos';
let filtroDataInicio = null;
let filtroDataFim = null;

function aplicarFiltroPorProdutor(produtor) {
    filtroProdutorAtual = produtor;
    aplicarFiltrosUnificados();
}

function aplicarFiltroPorPeriodo(dataInicio, dataFim) {
    if (dataInicio) {
        filtroDataInicio = new Date(dataInicio);
        filtroDataInicio.setHours(0, 0, 0, 0);
    } else {
        filtroDataInicio = null;
    }

    if (dataFim) {
        filtroDataFim = new Date(dataFim);
        filtroDataFim.setHours(23, 59, 59, 999);
    } else {
        filtroDataFim = null;
    }

    aplicarFiltrosUnificados();
}

/**
 * Lida especificamente com o formato DATEONLY ("YYYY-MM-DD") do Sequelize.
 * Impede que o fuso horário local jogue a vigência para o dia anterior.
 */
// Converte qualquer formato de data (string DATEONLY "YYYY-MM-DD", Date object, ou ISO)
// para um número inteiro YYYYMMDD, eliminando qualquer ambiguidade de horas e fuso horário.
// Ex: "2024-03-15" -> 20240315 | new Date(2024,2,15) -> 20240315
function toDateInt(valor) {
    if (!valor) return null;
    let s;
    if (typeof valor === 'string') {
        // Pega só a parte da data, descartando horas se vier ISO completo
        s = valor.split('T')[0];
    } else if (valor instanceof Date) {
        // Se já for Date, usa o fuso local para extrair ano/mês/dia
        const a = valor.getFullYear();
        const m = String(valor.getMonth() + 1).padStart(2, '0');
        const d = String(valor.getDate()).padStart(2, '0');
        s = `${a}-${m}-${d}`;
    } else {
        return null;
    }
    // Remove os hífens e converte para número: "2024-03-15" -> 20240315
    return parseInt(s.replace(/-/g, ''), 10);
}

// Converte um objeto Date do calendário (já no fuso local) para inteiro YYYYMMDD
function dateToInt(d) {
    if (!d) return null;
    const a = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dia = String(d.getDate()).padStart(2, '0');
    return parseInt(`${a}${m}${dia}`, 10);
}

function aplicarFiltrosUnificados() {
    const filtradas = todasAsApolicesGlobal.filter(ap => {
        
        // 1. REGRA DO PRODUTOR
        const matchProdutor = filtroProdutorAtual === 'Todos'
            ? true
            : ap.nomeCorretor?.trim().toLowerCase() === filtroProdutorAtual.trim().toLowerCase();

        if (!matchProdutor) return false;

        // 2. SE NÃO HOUVER NENHUM FILTRO DE DATA, EXIBE TUDO DO PRODUTOR
        if (!filtroDataInicio) return true;

        // Converte as datas do filtro (Date objects) para inteiros YYYYMMDD
        const inicioFiltroInt = dateToInt(filtroDataInicio);
        const fimFiltroInt    = filtroDataFim ? dateToInt(filtroDataFim) : inicioFiltroInt;

        // Converte inicioVigencia da apólice (string DATEONLY do Sequelize) para inteiro
        const inicioVigenciaInt = toDateInt(ap.inicioVigencia || ap.dataVigencia);

        // Se a apólice não tem data de vigência, filtra pelo createdAt
        if (!inicioVigenciaInt) {
            if (!ap.createdAt) return false;
            const criadoInt = toDateInt(ap.createdAt);
            return criadoInt >= inicioFiltroInt && criadoInt <= fimFiltroInt;
        }

        // 3. REGRA DE VIGÊNCIA:
        // Exibe apólices cujo início de vigência cai dentro do período selecionado.
        return inicioVigenciaInt >= inicioFiltroInt && inicioVigenciaInt <= fimFiltroInt;
    });

    // Atualiza o ecrã com o resultado final
    atualizarCardsResumo(filtradas);
    renderizarTabelaDetalhamento(filtradas);
    renderizarListaRecentes(filtradas); 
}

/**
 * Calcula e updates cumulativamente os somatórios por categoria financeira.
 * Realiza a formatação monetária padrão para a moeda local BRL (pt-BR).
 * @param {Array} apolices - Subconjunto de apólices filtradas.
 */
function atualizarCardsResumo(apolices) {
    let total     = 0;
    let aReceber  = 0;
    let pago      = 0;
    let estornado = 0;

    apolices.forEach(ap => {
        const valor = parseFloat(ap.valorComissao || ap.comissaoValor) || 0;
        total += valor;

        switch (ap.statusFinanceiro) {
            case 'Pago':      pago      += valor; break;
            case 'Estornado': estornado += valor; break;
            default:          aReceber  += valor; break; 
        }
    });

    const fmt = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };

    set('resumoTotal',     fmt(total));
    set('resumoAReceber',  fmt(aReceber));
    set('resumoPago',      fmt(pago));
    set('resumoEstornado', fmt(estornado));
}

/**
 * Renderiza dinamicamente as linhas e colunas da tabela de detalhamento principal
 * Substitui o conteúdo anterior do corpo da tabela injetando nós formatados no DOM
 * @param {Array} apolices - Vetor contendo os registros de apólices
 */
function renderizarTabelaDetalhamento(apolices) {
    const corpo = document.getElementById('corpoTabelaComissoes');
    if (!corpo) return;

    corpo.innerHTML = '';

    if (apolices.length === 0) {
        corpo.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:20px">Nenhuma comissão encontrada.</td></tr>`;
        return;
    }

    apolices.forEach(ap => {
        const valor = parseFloat(ap.valorComissao || ap.comissaoValor) || 0;
        const dataVig = ap.inicioVigencia || ap.dataVigencia;
        // Formata a string DATEONLY 'YYYY-MM-DD' para 'DD/MM/YYYY' sem passar por Date object
        const data = dataVig
            ? dataVig.split('T')[0].split('-').reverse().join('/')
            : '—';

        const tipo = ap.tipoSeguro || 'Automóvel';
        const tagSeguro = MAPA_TIPOS[tipo] || { classe: 'seguro-auto', texto: tipo };

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${ap.nomeSegurado || '—'}</td>
            <td><span class="tag ${tagSeguro.classe}">${tagSeguro.texto}</span></td>
            <td>${valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
            <td><span class="badge status-${(ap.statusFinanceiro || 'Pendente').toLowerCase()}">${ap.statusFinanceiro || 'Pendente'}</span></td>
            <td>${data}</td>
        `;
        corpo.appendChild(tr);
    });
}

/**
 * Popula a tabela de atividades de comissão recentes, exibindo até cinco registros ordenados
 * Garante que a renderização compartilhe as diretrizes estruturais da tabela principal
 * @param {Array} listaApolices - Vetor contendo a totalidade das apólices do escopo corrente
 */
function renderizarListaRecentes(listaApolices) {
    const corpoTabelaRecentes = document.getElementById('lista-comissoes-recentes');
    if (!corpoTabelaRecentes) return;

    corpoTabelaRecentes.innerHTML = '';

    if (listaApolices.length === 0) {
        corpoTabelaRecentes.innerHTML = `<tr><td colspan="3" style="text-align:center;padding:10px">Nenhuma comissão recente.</td></tr>`;
        return;
    }

    const recentes = listaApolices.slice(0, 5);

    recentes.forEach(ap => {
        const valor = parseFloat(ap.valorComissao || ap.comissaoValor) || 0;
        const valorFormatado = valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

        const tr = document.createElement('tr');
        
        tr.innerHTML = `
            <td>${ap.nomeSegurado || 'Cliente oculto'}</td>
            <td>${valorFormatado}</td>
            <td><span class="badge status-${(ap.statusFinanceiro || 'Pendente').toLowerCase()}">${ap.statusFinanceiro || 'Pendente'}</span></td>
        `;
        corpoTabelaRecentes.appendChild(tr);
    });
}

/**
 * Executa uma busca indexada no array de estado global com base em texto de pesquisa
 * Se houver correspondência de dados, popula os inputs do formulário administrativo
 * correspondente para agilizar a edição dos metadados financeiros da apólice
 * @param {string} termo - Texto fornecido pelo usuário no campo de entrada
 */
function vincularBuscaDeApolice(termo) {
    if (!termo || termo.trim().length < 2) {
        apoliceSelecionadaParaEdicao = null;
        document.getElementById('aviso-comissao')?.classList.add('oculto');
        return;
    }

    const termoLimpo = termo.toLowerCase().trim();
    
    const apoliceEncontrada = todasAsApolicesGlobal.find(ap => {
        const nome = (ap.nomeSegurado || ap.nomeCliente || '').toLowerCase();
        const numero = (ap.numeroApolice || '').toLowerCase();
        return nome.includes(termoLimpo) || numero.includes(termoLimpo);
    });

    if (apoliceEncontrada) {
        apoliceSelecionadaParaEdicao = apoliceEncontrada;
        
        const elProdutor = document.getElementById('produtor-form');
        if (elProdutor) elProdutor.value = apoliceEncontrada.nomeCorretor || '';
        
        const elValor = document.getElementById('valor');
        if (elValor) {
            elValor.value = apoliceEncontrada.valorTotal || apoliceEncontrada.premioBruto || 0;
        }
        
        const elPorcentagem = document.getElementById('porcentagem');
        if (elPorcentagem) {
            elPorcentagem.value = apoliceEncontrada.porcentagemComissao ?? 15; 
        }
        
        const elStatus = document.getElementById('status');
        if (elStatus) {
            elStatus.value = apoliceEncontrada.statusFinanceiro || 'Pendente';
        }

        const aviso = document.getElementById('aviso-comissao');
        if (aviso) {
            aviso.innerHTML = `Apólice de <strong>${apoliceEncontrada.nomeSegurado}</strong> (Nº ${apoliceEncontrada.numeroApolice}) vinculada!`;
            aviso.classList.remove('oculto');
        }
    } else {
        apoliceSelecionadaParaEdicao = null;
        
        const aviso = document.getElementById('aviso-comissao');
        if (aviso) {
            aviso.innerHTML = `Nenhuma apólice ativa encontrada para este termo.`;
            aviso.classList.remove('oculto');
        }
    }
}

/**
 * Agrupa os inputs modificados pelo administrador, monta o payload corporativo e realiza
 * a postagem via método POST para persistência permanente das alterações no banco de dados.
 */
function salvarAlteracoesAdmin() {
    if (!apoliceSelecionadaParaEdicao) {
        alert('Por favor, digite e selecione uma apólice/cliente válida antes de salvar.');
        return;
    }

    const token = localStorage.getItem('token');
    
    // Construção do objeto de payload mapeando referências do formulário e histórico do estado
    const dadosAtualizados = {
        id: apoliceSelecionadaParaEdicao.id,
        nomeCliente: apoliceSelecionadaParaEdicao.nomeSegurado,
        cpfCliente: apoliceSelecionadaParaEdicao.Cliente?.cpf || '',
        companhiaSeguro: apoliceSelecionadaParaEdicao.companhiaSeguradora,
        numeroApolice: apoliceSelecionadaParaEdicao.numeroApolice,
        tipoSeguro: apoliceSelecionadaParaEdicao.tipoSeguro,
        inicioVigencia: apoliceSelecionadaParaEdicao.inicioVigencia || apoliceSelecionadaParaEdicao.dataVigencia,
        fimVigencia: apoliceSelecionadaParaEdicao.fimVigencia,
        
        nomeCorretor: document.getElementById('produtor-form')?.value || '',
        valorTotal: parseFloat(document.getElementById('valor')?.value) || 0,
        porcentagemComissao: parseFloat(document.getElementById('porcentagem')?.value) || 0,
        status: apoliceSelecionadaParaEdicao.status,
        statusFinanceiro: document.getElementById('status')?.value || 'Pendente'
    };

    fetch('/api/salvar-apolice', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(dadosAtualizados)
    })
    .then(res => res.json())
    .then(retorno => {
        if (retorno.sucesso) {
            // Atualiza o objeto no array global imediatamente, sem esperar o reload
            // Isso garante que a tabela já reflita o novo status na re-renderização
            const idx = todasAsApolicesGlobal.findIndex(ap => ap.id === dadosAtualizados.id);
            if (idx !== -1) {
                todasAsApolicesGlobal[idx] = {
                    ...todasAsApolicesGlobal[idx],
                    nomeCorretor:        dadosAtualizados.nomeCorretor,
                    valorTotal:          dadosAtualizados.valorTotal,
                    porcentagemComissao: dadosAtualizados.porcentagemComissao,
                    statusFinanceiro:    dadosAtualizados.statusFinanceiro,
                };
            }
            alert('Mudanças salvas com sucesso no banco!');
            document.getElementById('aviso-comissao')?.classList.add('oculto');
            document.querySelector('.form-comissao')?.reset();
            apoliceSelecionadaParaEdicao = null;
            // Re-renderiza imediatamente com os dados atualizados no array local
            // Não recarrega da API aqui para evitar sobrescrever antes do banco confirmar
            aplicarFiltrosUnificados();
        } else {
            alert(retorno.mensagem);
        }
    })
    .catch(erro => {
        console.error('[ADM-COMISSOES] Erro ao salvar:', erro);
        alert('Erro de comunicação com o servidor.');
    });
}