document.addEventListener('DOMContentLoaded', function () {

    const dataAtual = new Date();
    let mesAtual = dataAtual.getMonth();
    let anoAtual = dataAtual.getFullYear();

    const MESES = [
        'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
    ];

    let dataInicio = null;
    let dataFim = null;

    const elNomeMes = document.getElementById('nomeMes');
    // CORREÇÃO AQUI: Agora aponta exatamente para o ID que está no seu HTML
    const containerDias = document.getElementById('containerDias');

    atualizarCalendario();

    // ------------------------------------------------------------------
    // CONTROLE DE NAVEGAÇÃO ENTRE MESES
    // ------------------------------------------------------------------
    document.getElementById('btnMesAnterior')?.addEventListener('click', () => {
        if (mesAtual === 0) {
            mesAtual = 11;
            anoAtual--;
        } else {
            mesAtual--;
        }
        atualizarCalendario();
    });

    document.getElementById('btnProximoMes')?.addEventListener('click', () => {
        if (mesAtual === 11) {
            mesAtual = 0;
            anoAtual++;
        } else {
            mesAtual++;
        }
        atualizarCalendario();
    });

    // ------------------------------------------------------------------
    // RENDERIZAÇÃO DINÂMICA E SINCRONIZADA COM O HTML
    // ------------------------------------------------------------------
    function atualizarCalendario() {
        if (elNomeMes) elNomeMes.innerText = `${MESES[mesAtual]} ${anoAtual}`;
        if (!containerDias) return;

        containerDias.innerHTML = '';

        const primeiroDiaSemana = new Date(anoAtual, mesAtual, 1).getDay();
        const totalDiasMes = new Date(anoAtual, mesAtual + 1, 0).getDate();

        // No JS o Domingo é 0. O seu HTML começa na Segunda-feira!
        // Precisamos alinhar os espaços vazios iniciais
        let espacosVazios = (primeiroDiaSemana === 0) ? 6 : primeiroDiaSemana - 1;

        // Cria os espaços em branco (dias do mês anterior) com a classe "cinza" do seu HTML
        for (let i = 0; i < espacosVazios; i++) {
            const vazio = document.createElement('p');
            vazio.className = 'cinza';
            containerDias.appendChild(vazio);
        }

        // Renderiza os dias reais (usando tag <p> para não quebrar seu CSS)
        for (let dia = 1; dia <= totalDiasMes; dia++) {
            const elDia = document.createElement('p');
            elDia.className = 'dia';
            
            // Coloca um zero à esquerda (ex: 01, 02) para manter o seu padrão visual
            elDia.innerText = dia.toString().padStart(2, '0');
            
            // Salva o tempo real de forma invisível, blindando o fuso horário
            const dataElemento = new Date(anoAtual, mesAtual, dia);
            elDia.setAttribute('data-time', dataElemento.getTime());

            containerDias.appendChild(elDia);
        }

        vincularEventosNosDias();
        pintarIntervalo();
    }

    // ------------------------------------------------------------------
    // EVENTOS DE CLIQUE DOS DIAS
    // ------------------------------------------------------------------
    function vincularEventosNosDias() {
        const elementosDias = containerDias.querySelectorAll('.dia');

        elementosDias.forEach(el => {
            const novoEl = el.cloneNode(true);
            el.parentNode.replaceChild(novoEl, el);

            novoEl.addEventListener('click', () => {
                const timestamp = novoEl.getAttribute('data-time');
                if (!timestamp) return;

                const clique = new Date(parseInt(timestamp));

                // 1º Clique ou reiniciar filtro
                if (dataInicio === null || (dataInicio !== null && dataFim !== null)) {
                    limparSelecoes();
                    dataInicio = clique;
                    dataFim = null;
                    novoEl.classList.add('selecao');

                    // Aplica filtro de dia único imediatamente no 1º clique
                    if (typeof aplicarFiltroPorPeriodo === 'function') {
                        aplicarFiltroPorPeriodo(dataInicio, null);
                    }
                } 
                // 2º Clique (Fechando o intervalo)
                else if (clique >= dataInicio) {
                    dataFim = clique;
                    pintarIntervalo();
                    
                    if (typeof aplicarFiltroPorPeriodo === 'function') {
                        aplicarFiltroPorPeriodo(dataInicio, dataFim);
                    }
                } 
                // Clicou numa data anterior ao início atual
                else {
                    limparSelecoes();
                    dataInicio = clique;
                    dataFim = null;
                    novoEl.classList.add('selecao');

                    // Aplica filtro de dia único imediatamente
                    if (typeof aplicarFiltroPorPeriodo === 'function') {
                        aplicarFiltroPorPeriodo(dataInicio, null);
                    }
                }
            });
        });
    }

    function limparSelecoes() {
        const elementosDias = containerDias.querySelectorAll('.dia');
        elementosDias.forEach(d => d.classList.remove('selecao'));
    }

    function pintarIntervalo() {
        limparSelecoes();
        if (!dataInicio) return;

        const elementosDias = containerDias.querySelectorAll('.dia');

        elementosDias.forEach(d => {
            const timestamp = d.getAttribute('data-time');
            if (!timestamp) return;
            
            const dataElemento = new Date(parseInt(timestamp));

            if (dataInicio && !dataFim) {
                if (dataElemento.getTime() === dataInicio.getTime()) {
                    d.classList.add('selecao');
                }
            } else if (dataInicio && dataFim) {
                if (dataElemento >= dataInicio && dataElemento <= dataFim) {
                    d.classList.add('selecao');
                }
            }
        });
    }

    // ------------------------------------------------------------------
    // SINCRONIZAÇÃO COM BOTÃO LIMPAR DO FORMULÁRIO
    // ------------------------------------------------------------------
    document.querySelector('.form-comissao .btn-secundario')?.addEventListener('click', () => {
        dataInicio = null;
        dataFim = null;
        limparSelecoes();
        
        if (typeof aplicarFiltroPorPeriodo === 'function') {
            aplicarFiltroPorPeriodo(null, null);
        }
    });
});