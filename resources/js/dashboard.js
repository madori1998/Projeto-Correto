// ==========================================================================
// MÓDULO: CENTRAL LOGÍSTICA DO DASHBOARD
// REQUISITO: Consolidação de KPIs, Alertas de Renovação e Auditoria de Ações
// ==========================================================================

/**
 * Inicializador global do painel de controle.
 * Dispara concorrentemente as rotinas de parametrização da interface e 
 * requisição de dados de produção após a construção integral do DOM.
 */
document.addEventListener('DOMContentLoaded', () => {
    configurarSaudacaoUsuario();
    carregarDadosDashboard();
});

// ==========================================================================
// 1. GERENCIAMENTO DE IDENTIDADE E SESSÃO
// ==========================================================================

/**
 * Recupera o token de autenticação JWT armazenado no cliente, extrai a seção
 * de payload codificada em Base64 e injeta o nome do operador no elemento de saudação.
 */
function configurarSaudacaoUsuario() {
    const token = localStorage.getItem('token');
    const elNome = document.getElementById('nomeUsuarioLogado');
    
    if (token && elNome) {
        try {
            // Decodificação do segmento de dados (payload) do token JWT
            const payload = JSON.parse(atob(token.split('.')[1]));
            if (payload.nome) {
                elNome.innerText = payload.nome;
            }
        } catch (e) {
            console.error('[DASHBOARD] Erro ao decodificar token para saudação:', e);
            elNome.innerText = 'Corretor';
        }
    }
}

// ==========================================================================
// 2. ORQUESTRAÇÃO DE DADOS ASSÍNCRONOS
// ==========================================================================

/**
 * Executa a chamada à API para recuperar o histórico de registros delimitado.
 * Concentra o fluxo de dados e distribui os subconjuntos de objetos para os 
 * respectivos submódulos de renderização analítica.
 */
function carregarDadosDashboard() {
    const token = localStorage.getItem('token');

    // Requisição ao endpoint parametrizado. O escopo dos dados é validado pelo back-end via RBAC.
    fetch('/api/apolices?limite=500', {
        headers: { 'Authorization': `Bearer ${token}` },
    })
    .then(res => res.json())
    .then(resposta => {
        if (resposta.sucesso && resposta.dados) {
            const apolices = resposta.dados;
            
            // Distribuição reativa das coleções de dados recebidas
            calcularCardsDoMes(apolices);
            renderizarProximasRenovacoes(apolices);
            renderizarAtividadesDeHoje(apolices);
        }
    })
    .catch(err => {
        console.error('[DASHBOARD] Erro na carga de dados:', err);
        notificarErroInterface();
    });
}

// ==========================================================================
// 3. CONSOLIDAÇÃO DE METRICAS FINANCEIRAS E OPERACIONAIS (KPIs)
// ==========================================================================

/**
 * Processa a coleção de apólices e calcula os indicadores cumulativos associados ao mês corrente,
 * além de avaliar os prazos de vencimento globais projetados para a quinzena subsequente.
 * @param {Array} apolices - Vetor contendo a totalidade dos registros recuperados.
 */
function calcularCardsDoMes(apolices) {
    const hoje = new Date();
    const mesAtual = hoje.getMonth();
    const anoAtual = hoje.getFullYear();

    let totalApolicesMes = 0;
    let pagamentosPendentesMes = 0;
    let receitaEstimadaMes = 0;
    let totalRenovacoesProximas = 0;

    // Configuração do intervalo de corte cronológico para a janela de 15 dias futuros
    const limiteRenovacao = new Date();
    limiteRenovacao.setDate(hoje.getDate() + 15);

    apolices.forEach(ap => {
        // Bloco 1: Processamento de métricas baseadas no mês corrente de cadastro
        if (ap.createdAt) {
            const dataCadastro = new Date(ap.createdAt);
            if (dataCadastro.getMonth() === mesAtual && dataCadastro.getFullYear() === anoAtual) {
                totalApolicesMes++;
                
                // Acumulador de receita líquida projetada por comissões
                receitaEstimadaMes += parseFloat(ap.valorComissao) || 0;

                // Auditoria de pendências de compensação financeira
                if (ap.statusFinanceiro === 'Pendente' || !ap.statusFinanceiro) {
                    pagamentosPendentesMes++;
                }
            }
        }

        // Bloco 2: Avaliação de vencimento iminente de vigência contratual
        if (ap.fimVigencia) {
            // Normalização de string ISO 8601 para prevenir distorções de fuso horário local
            const stringData = ap.fimVigencia.split('T')[0].replace(/-/g, '\/');
            const dataFimVigencia = new Date(stringData);
            
            // Validação do registro dentro da janela temporal estrita da quinzena vigente
            if (dataFimVigencia >= hoje.setHours(0,0,0,0) && dataFimVigencia <= limiteRenovacao.setHours(23,59,59,999)) {
                totalRenovacoesProximas++;
            }
        }
    });

    // Formatação de valores flutuantes para padrão monetário geolocalizado (BRL)
    const fmtMoeda = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    
    // Atualização síncrona dos nós informativos no documento de interface
    document.getElementById('cardTotalApolices').innerText = totalApolicesMes;
    document.getElementById('cardPendentes').innerText = pagamentosPendentesMes;
    document.getElementById('cardRenovacoesContador').innerText = totalRenovacoesProximas;
    document.getElementById('cardReceita').innerText = fmtMoeda(receitaEstimadaMes);
}

// ==========================================================================
// 4. MONITORAMENTO E MAPEAMENTO CRONOLÓGICO DE RENOVAÇÕES
// ==========================================================================

/**
 * Filtra, ordena ascendentemente por criticidade e injeta no DOM a listagem de apólices 
 * cujos prazos de vigência expiram no intervalo prospectivo de até 15 dias.
 * @param {Array} apolices - Vetor de objetos contendo os dados de contratos.
 */
function renderizarProximasRenovacoes(apolices) {
    const container = document.getElementById('containerRenovacoes');
    if (!container) return;

    const hoje = new Date();
    const limite15Dias = new Date();
    limite15Dias.setDate(hoje.getDate() + 15);

    // Filtragem seletiva e ordenação cronológica linear (data mais próxima primeiro)
    const renovacoesFiltradas = apolices.filter(ap => {
        if (!ap.fimVigencia) return false;
        const stringData = ap.fimVigencia.split('T')[0].replace(/-/g, '\/');
        const dataVence = new Date(stringData);
        return dataVence >= hoje.setHours(0,0,0,0) && dataVence <= limite15Dias.setHours(23,59,59,999);
    }).sort((a, b) => new Date(a.fimVigencia) - new Date(b.fimVigencia));

    // Exibição de estado nulo caso a coleção resultante seja vazia
    if (renovacoesFiltradas.length === 0) {
        container.innerHTML = '<p style="color:#888; padding: 10px;">Nenhuma apólice vencendo nos próximos 15 dias.</p>';
        return;
    }

    container.innerHTML = ''; 

    // Mapeamento e cálculo do delta de dias restantes para cada apólice qualificada
    renovacoesFiltradas.forEach(ap => {
        const stringData = ap.fimVigencia.split('T')[0].replace(/-/g, '\/');
        const diferencaTempo = new Date(stringData).getTime() - new Date().setHours(0,0,0,0);
        const diasRestantes = Math.ceil(diferencaTempo / (1000 * 60 * 60 * 24));

        let textoDias = diasRestantes === 0 ? 'Vence hoje!' : `Vence em ${diasRestantes} dias`;
        if (diasRestantes === 1) textoDias = 'Vence amanhã!';

        const div = document.createElement('div');
        div.className = 'item-lista';
        div.innerHTML = `
            <span class="label-tipo">${ap.tipoSeguro || 'SEGURO'}</span>
            <span class="label-principal">${ap.nomeSegurado || '—'}</span>
            <span class="label-data">${textoDias}</span>
        `;
        container.appendChild(div);
    });
}

// ==========================================================================
// 5. TRILHA DE AUDITORIA DE ATIVIDADES DIÁRIAS
// ==========================================================================

/**
 * Identifica e renderiza as modificações ocorridas exclusivamente na data vigente,
 * operando uma classificação heurística para rotular o tipo de evento executado.
 * Limita o resultado visual aos 5 registros mais recentes.
 * @param {Array} apolices - Vetor de registros de apólices do sistema.
 */
function renderizarAtividadesDeHoje(apolices) {
    const container = document.getElementById('containerAtividades');
    if (!container) return;

    const hojeStr = new Date().toDateString();

    // Filtra registros cujo timestamp de atualização corresponda ao dia civil atual
    const atividadesDeHoje = apolices.filter(ap => {
        if (!ap.updatedAt) return false;
        return new Date(ap.updatedAt).toDateString() === hojeStr;
    });

    // Classificação por ordem cronológica decrescente e truncamento de matriz
    const ultimasAtividades = atividadesDeHoje
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
        .slice(0, 5);

    if (ultimasAtividades.length === 0) {
        container.innerHTML = '<p style="color:#888; padding: 10px;">Nenhuma atualização registrada hoje.</p>';
        return;
    }

    container.innerHTML = ''; 

    // Processamento interpretativo do estado do objeto para definição de rótulos (Tags)
    ultimasAtividades.forEach(ap => {
        const dataUpdate = new Date(ap.updatedAt);
        const horaMinuto = dataUpdate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

        let acaoTag = 'APÓLICE';
        let detalheMeta = `Atualizada às ${horaMinuto}`;

        // Estrutura condicional de validação de estado operacional/financeiro
        if (ap.statusFinanceiro === 'Pago') {
            acaoTag = 'PAGO';
            detalheMeta = `Comissão paga às ${horaMinuto}`;
        } else if (ap.statusFinanceiro === 'Estornado') {
            acaoTag = 'ESTORNO';
            detalheMeta = 'Comissão estornada';
        } else if (ap.status === 'Cancelado' || ap.status === 'Inativo') {
            acaoTag = 'CANCELADO';
            detalheMeta = 'Seguro cancelado';
        } else if (new Date(ap.createdAt).getTime() === dataUpdate.getTime()) {
            acaoTag = 'CADASTRO';
            detalheMeta = `Emitida às ${horaMinuto}`;
        }

        const div = document.createElement('div');
        div.className = 'item-lista';
        div.innerHTML = `
            <span class="label-acao">${acaoTag}</span>
            <span class="label-principal">${ap.nomeSegurado || '—'}</span>
            <span class="label-meta">${detalheMeta}</span>
        `;
        container.appendChild(div);
    });
}

// ==========================================================================
// 6. GESTÃO DE EXCEÇÕES E TOLERÂNCIA A FALHAS
// ==========================================================================

/**
 * Modifica os containers de exibição do DOM para apresentar mensagens de falha controlada,
 * garantindo a integridade visual da interface do usuário em cenários de interrupção de rede ou da API.
 */
function notificarErroInterface() {
    const aviso = '<p style="color:#d9534f; padding:10px;">Falha ao carregar informações.</p>';
    const cRenovacoes = document.getElementById('containerRenovacoes');
    const cAtividades = document.getElementById('containerAtividades');
    
    if (cRenovacoes) cRenovacoes.innerHTML = aviso;
    if (cAtividades) cAtividades.innerHTML = aviso;
}