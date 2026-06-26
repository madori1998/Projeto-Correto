// ==========================================================================
// MÓDULO: NAVEGAÇÃO GLOBAL DA APLICAÇÃO
// REQUISITO: Controle de acessibilidade de rotas (RBAC) e renderização de menu dinâmico
// ==========================================================================

document.addEventListener('DOMContentLoaded', () => {
    // Recuperação das credenciais e metadados de sessão a partir do Web Storage
    const perfilLogado  = localStorage.getItem('perfil');       // Domínio de valores: 'ADM' ou 'CORRETOR'
    const nomeLogado    = localStorage.getItem('nomeUsuario');
    const listaMenu     = document.querySelector('#navegacao ul'); // Ajuste ortográfico aplicado na seleção do container

    // ------------------------------------------------------------------
    // 1. INJEÇÃO DOS METADADOS DO USUÁRIO NA VIEW
    // ------------------------------------------------------------------
    const elementoNome = document.getElementById('nomeUsuarioLogado');
    if (elementoNome) {
        elementoNome.innerText = nomeLogado || 'Corretor';
    }

    // ------------------------------------------------------------------
    // 2. RENDERIZAÇÃO CONDICIONAL BASEADA EM PAPÉIS (RBAC)
    // ------------------------------------------------------------------
    // Avalia o nível de privilégio para injeção de nós restritos a administradores
    if (perfilLogado === 'ADM' && listaMenu) {
        const itemCadastro = document.createElement('li');
        itemCadastro.className = 'item-menu';
        itemCadastro.setAttribute('pagina', '/cadastro');
        itemCadastro.innerText = 'Cadastrar Usuário';

        // Validação de correspondência de rota para aplicação de classe de estado ativo
        if (window.location.pathname === '/cadastro') {
            itemCadastro.classList.add('ativo');
        }

        listaMenu.appendChild(itemCadastro);
    }

    // ------------------------------------------------------------------
    // 3. DESPACHO DE ROTAS POR DELEGAÇÃO DE EVENTOS
    // ------------------------------------------------------------------
    // Centraliza a escuta de interações no container pai para otimização de memória
    if (listaMenu) {
        listaMenu.addEventListener('click', (evento) => {
            const item = evento.target.closest('.item-menu');
            if (!item) return;

            const rota = item.getAttribute('pagina');
            if (rota) window.location.href = rota;
        });
    }
});