// palete de cores usadas para distinguir visualmente cada equipa
const TEAM_COLORS = [
    "#2ecc71", "#3b82f6", "#f59e0b", "#ef4444",
    "#a855f7", "#14b8a6", "#ec4899", "#eab308",
    "#06b6d4", "#f97316", "#84cc16", "#6366f1",
    "#10b981", "#d946ef", "#fb7185", "#38bdf8"
];

// 16 nomes das equipas 
const DEFAULT_TEAM_NAMES = [
    "Leões de Santarém", "Falcões do Tejo", "União Scalabis", "Académica Ribatejo",
    "Dragões do Vale", "Estrelas da Serra", "Atlético Planalto", "Guerreiros do Sul",
    "Sporting Clube Alfange", "Vitória das Lezírias", "Real Cartaxo", "Juventude Almeirim",
    "Titãs da Ribeira", "Águias de São Bento", "Cometas FC", "Fénix Desportiva"
];

// mapeamento entre identificadores curtos e os respetivos ficheiros HTML
const PAGE_ROUTES = {
    inicio: "index.html",
    torneios: "torneios.html",
    equipas: "equipas.html",
    multimedia: "multimedia.html",
    contactos: "contactos.html"
};

// nomes das chaves usadas para guardar dados no localStorage do navegador
const STORAGE_KEY_TOURNAMENT = "arenaflex_active_tournament";
const STORAGE_KEY_TOTAL_CREATED = "arenaflex_total_created";

// Variáveis globais mutáveis (let) para acompanhar contadores e estados da interface
let totalTournamentsCreated = 3; // contador total de quadros criados (exibido na página inicial)
let isConfigCollapsed = false;   // indica se o painel de configuração em torneios.html está recolhido
let quickScoreHome = 0;          // pontuação atual da Equipa Casa no marcador rápido (multimedia.html)
let quickScoreAway = 0;          // pontuação atual da Equipa Fora no marcador rápido (multimedia.html)

// Objeto principal de estado que armazena toda a configuração, equipas e jogos do campeonato ativo
let activeTournament = {
    title: "Campeonato ArenaFlex 2026",      // nome oficial do campeonato
    modality: "Desporto Casual / Livre",     // modalidade ou tipo de jogo
    boardType: "knockout",                   // formato escolhido (knockout league e multistage)
    participantType: "Equipas",              // rótulo dos participantes (equipas e jogadores)
    participantCount: 8,                     // quantidade de participantes no quadro
    scoreMode: "points",                     // modo de pontuação (points, sets e winonly)
    scoreUnit: "Golos / Pts",                // unidade exibida nas métricas (golos, sets)
    ptsWin: 3,                               // pontos atribuídos por vitória na tabela classificativa
    ptsDraw: 1,                              // pontos atribuídos por empate
    ptsLoss: 0,                              // pontos atribuídos por derrota
    thirdPlaceMatch: true,                   // ativa ou desativa jogo extra de 3º/4º lugar na eliminatória
    doubleRoundRobin: false,                 // ativa jogos de ida e volta (2 voltas) na liga
    notes: "Em caso de empate nas eliminatórias, clique na equipa que venceu no desempate.", // regulamento
    participants: [],                        // lista de { id, seed, name, color }
    bracketRounds: [],                       // rondas e jogos da árvore de eliminatórias
    thirdPlaceGame: null,                    // dados do jogo de 3º/4º lugar
    leagueMatches: [],                       // lista de jogos todos-contra-todos da liga
    groupsData: null                         // equipas e jogos dos Grupos A e B no modo Multi-Fase
};

/* PERSISTÊNCIA ENTRE PÁGINAS
   Permite guardar o torneio ativo ao sair de torneios.html e carregá-lo
   automaticamente em equipas.html, index.html ou ao regressar a torneios.html.*/

// Guarda o objeto activeTournament (em JSON) e o contador totalTournamentsCreated no localStorage
function saveStateToStorage() {
    try {
        localStorage.setItem(STORAGE_KEY_TOURNAMENT, JSON.stringify(activeTournament));
        localStorage.setItem(STORAGE_KEY_TOTAL_CREATED, String(totalTournamentsCreated));
    } catch (err) {
        // Ignora silenciosamente caso o navegador bloqueie o acesso ao localStorage
    }
}

// Lê o estado previamente guardado no localStorage; devolve true se encontrou um torneio válido
function loadStateFromStorage() {
    try {
        // Recupera o contador de torneios criados
        const savedTotal = localStorage.getItem(STORAGE_KEY_TOTAL_CREATED);
        if (savedTotal !== null) {
            const parsedTotal = parseInt(savedTotal, 10);
            if (!isNaN(parsedTotal)) {
                totalTournamentsCreated = parsedTotal;
            }
        }

        // Recupera o objeto do campeonato ativo convertendo a string JSON de volta para Object
        const savedTourney = localStorage.getItem(STORAGE_KEY_TOURNAMENT);
        if (savedTourney) {
            const parsed = JSON.parse(savedTourney);
            // Valida se existem participantes guardados antes de substituir o estado atual
            if (parsed && Array.isArray(parsed.participants) && parsed.participants.length > 0) {
                activeTournament = parsed;
                return true;
            }
        }
    } catch (err) {
        // Ignora silenciosamente erros de leitura ou JSON corrompido
    }
    return false;
}

// Garante que existe uma lista inicial de 8 equipas caso o utilizador abra equipas.html diretamente
function ensureDefaultTournamentInitialized() {
    if (activeTournament.participants.length === 0) {
        const defaultList = [];
        for (let i = 0; i < 8; i++) {
            defaultList.push({
                id: "P" + (i + 1),
                seed: i + 1,
                name: DEFAULT_TEAM_NAMES[i],
                color: TEAM_COLORS[i % TEAM_COLORS.length]
            });
        }
        activeTournament.participants = defaultList;
        activeTournament.participantCount = defaultList.length;
        buildKnockoutBracketStructure(defaultList);
    }
}

/* NAVEGAÇÃO ENTRE PÁGINAS, MENU HAMBURGER E NOTIFICAÇÕES TOAST */

// Redireciona o navegador para o ficheiro HTML correspondente à chave recebida
function navigateToPage(pageId) {
    const targetUrl = PAGE_ROUTES[pageId];
    if (targetUrl) {
        window.location.href = targetUrl;
    }
}

// Abre ou fecha o menu de navegação móvel e anima o botão hamburger
function toggleMobileMenu() {
    const navMenu = document.getElementById('navMenu');
    const hamburgerBtn = document.getElementById('hamburgerBtn');
    if (navMenu && hamburgerBtn) {
        navMenu.classList.toggle('active-mobile-menu');
        hamburgerBtn.classList.toggle('open');
    }
}

// Mostra uma notificação flutuante temporária no canto inferior direito do ecrã
function showToast(message, icon = "✅") {
    const toast = document.getElementById('toastNotification');
    const toastMsg = document.getElementById('toastMessage');
    const toastIcon = document.getElementById('toastIcon');

    // Sai sem erro se a página atual não tiver o elemento toast
    if (!toast || !toastMsg || !toastIcon) return;

    toastMsg.textContent = message;
    toastIcon.textContent = icon;
    toast.style.display = 'flex';

    // Reinicia o temporizador se já houver uma notificação visível
    if (window.toastTimer) {
        clearTimeout(window.toastTimer);
    }
    window.toastTimer = setTimeout(function () {
        toast.style.display = 'none';
    }, 3800);
}

// Alterna entre mostrar e esconder o corpo do painel de configuração
function toggleConfigCollapse() {
    const body = document.getElementById('configPanelBody');
    if (!body) return;

    isConfigCollapsed = !isConfigCollapsed; // Inverte o valor booleano usando operador lógico NOT

    if (isConfigCollapsed === true) {
        body.style.display = 'none';
    } else {
        body.style.display = 'block';
    }
}

/* CONFIGURADOR DO CAMPEONATO  */

// Seleciona o formato do campeonato e ajusta as regras de quantidade
function selectBoardType(type) {
    activeTournament.boardType = type;

    const cardKnockout = document.getElementById('cardType-knockout');
    const cardLeague = document.getElementById('cardType-league');
    const cardMultistage = document.getElementById('cardType-multistage');
    const countInput = document.getElementById('participantCountInput');
    const hintText = document.getElementById('countHintText');

    if (!cardKnockout || !cardLeague || !cardMultistage || !countInput || !hintText) return;

    // Limpa as classes de seleção visual dos 3 cartões antes de ativar o escolhido
    cardKnockout.className = 'board-card';
    cardLeague.className = 'board-card';
    cardMultistage.className = 'board-card';

    let currentCount = parseInt(countInput.value, 10);

    // Aplica o destaque visual e valida o número de participantes permitido para cada formato
    if (type === 'knockout') {
        cardKnockout.classList.add('selected-bracket', 'active');
        hintText.textContent = "(Eliminatória: 4, 8 ou 16)";
        // Árvores eliminatórias perfeitas exigem potências de 2
        if (currentCount !== 4 && currentCount !== 8 && currentCount !== 16) {
            countInput.value = 8;
        }
    } else if (type === 'league') {
        cardLeague.classList.add('selected-league', 'active');
        hintText.textContent = "(Liga: 3 a 12 participantes)";
        // Ligas todos-contra-todos suportam entre 3 e 12 participantes
        if (currentCount < 3 || currentCount > 12) {
            countInput.value = 6;
        }
    } else {
        cardMultistage.classList.add('selected-multistage', 'active');
        hintText.textContent = "(2 Grupos de 4 = 8 participantes)";
        // Modo multi-fase usa sempre 8 participantes
        countInput.value = 8;
    }

    // Atualiza a grelha de caixas de texto de nomes para refletir a quantidade certa
    syncParticipantEditorInputs();
}

// Aumenta ou diminui o número de participantes 
function adjustParticipantCount(delta) {
    const type = activeTournament.boardType;
    const countInput = document.getElementById('participantCountInput');
    if (!countInput) return;

    let currentVal = parseInt(countInput.value, 10);

    if (type === 'knockout') {
        // Salta apenas entre os valores válidos
        const allowedBrackets = [4, 8, 16];
        let idx = allowedBrackets.indexOf(currentVal);
        if (idx === -1) {
            idx = 1; // Padrão: 8
        }
        let nextIdx = idx + delta; // Operador aritmético 
        if (nextIdx >= 0 && nextIdx < allowedBrackets.length) {
            countInput.value = allowedBrackets[nextIdx];
        } else {
            showToast("Nas eliminatórias diretas pode escolher 4, 8 ou 16 participantes.", "ℹ️");
        }
    } else if (type === 'league') {
        // Incrementa ou decrementa de 1 em 1 dentro do intervalo
        let nextVal = currentVal + delta;
        if (nextVal >= 3 && nextVal <= 12) {
            countInput.value = nextVal;
        } else {
            showToast("Na Liga de Pontos Corridos escolha entre 3 e 12 participantes.", "ℹ️");
        }
    } else {
        // No modo Multi-Fase a quantidade é fixa em 8
        showToast("O modo Multi-Fase (Grupos A/B + Playoff) utiliza 8 participantes (2 grupos de 4).", "ℹ️");
        countInput.value = 8;
    }

    syncParticipantEditorInputs();
}

// Chamada ao alternar os radio buttons entre equipas e jogadores
function handleParticipantTypeChange() {
    syncParticipantEditorInputs();
}

// Atualiza automaticamente o texto da unidade de score conforme o modo selecionado 
function updateScoreLabels() {
    const modeSelect = document.getElementById('scoreModeSelect');
    const unitInput = document.getElementById('scoreUnitInput');
    if (!modeSelect || !unitInput) return;

    const mode = modeSelect.value;

    if (mode === 'points') {
        unitInput.value = "Golos / Pts";
    } else if (mode === 'sets') {
        unitInput.value = "Sets";
    } else {
        unitInput.value = "Vitórias";
    }
}

// Gera ou atualiza dinamicamente os campos de edição de nome e cor na grelha
function syncParticipantEditorInputs(customParticipants) {
    const countEl = document.getElementById('participantCountInput');
    const grid = document.getElementById('participantsEditorGrid');
    if (!countEl || !grid) return;

    const count = parseInt(countEl.value, 10);
    const radios = document.getElementsByName('participantType');
    let pType = "Equipas";

    // Identifica qual o radio button selecionado 
    for (let r = 0; r < radios.length; r++) {
        if (radios[r].checked) {
            pType = radios[r].value;
        }
    }

    // Guarda os nomes e cores já escritos pelo utilizador
    let savedList = [];
    if (Array.isArray(customParticipants)) {
        savedList = customParticipants;
    } else {
        const existingInputs = grid.querySelectorAll('.participant-name-input');
        const existingColors = grid.querySelectorAll('.color-dot-picker');

        for (let i = 0; i < existingInputs.length; i++) {
            savedList.push({
                name: existingInputs[i].value,
                color: existingColors[i] ? existingColors[i].value : TEAM_COLORS[i % TEAM_COLORS.length]
            });
        }
    }

    // Limpa a grelha antes de gerar os novos campos
    grid.innerHTML = '';

    for (let i = 0; i < count; i++) {
        // Define nome sugerido adaptado a Jogadores ou Equipas
        const defaultLabel = (pType === 'Jogadores')
            ? "Jogador #" + (i + 1) + " (" + DEFAULT_TEAM_NAMES[i].split(' ')[0] + ")"
            : DEFAULT_TEAM_NAMES[i];

        const nameVal = (savedList[i] && savedList[i].name.trim() !== "") ? savedList[i].name : defaultLabel;
        const colorVal = (savedList[i] && savedList[i].color) ? savedList[i].color : TEAM_COLORS[i % TEAM_COLORS.length];

        const row = document.createElement('div');
        row.className = 'participant-input-row';
        row.innerHTML = `
            <span class="seed-badge">#${i + 1}</span>
            <input type="color" class="color-dot-picker" value="${colorVal}" title="Escolher cor do emblema">
            <input type="text" class="participant-name-input" value="${nameVal}" placeholder="Nome #${i + 1}">
        `;
        grid.appendChild(row);
    }
}

// Preenche todos os campos do formulário com os valores do torneio
function populateFormFromActiveTournament() {
    const titleInput = document.getElementById('tourneyTitleInput');
    if (!titleInput) return;

    titleInput.value = activeTournament.title;
    document.getElementById('customModalityInput').value = activeTournament.modality;
    document.getElementById('participantCountInput').value = activeTournament.participantCount;
    document.getElementById('scoreModeSelect').value = activeTournament.scoreMode;
    document.getElementById('scoreUnitInput').value = activeTournament.scoreUnit;
    document.getElementById('ptsWinInput').value = activeTournament.ptsWin;
    document.getElementById('ptsDrawInput').value = activeTournament.ptsDraw;
    document.getElementById('ptsLossInput').value = activeTournament.ptsLoss;
    document.getElementById('thirdPlaceCheck').checked = activeTournament.thirdPlaceMatch;
    document.getElementById('doubleRoundCheck').checked = activeTournament.doubleRoundRobin;
    document.getElementById('tourneyNotesInput').value = activeTournament.notes || "";

    // Seleciona o radio button correspondente ao tipo de participantes guardado
    const radios = document.getElementsByName('participantType');
    for (let r = 0; r < radios.length; r++) {
        radios[r].checked = (radios[r].value === activeTournament.participantType);
    }

    // Seleciona o cartão visual do formato e repõe a lista exata de participantes guardados
    selectBoardType(activeTournament.boardType);
    document.getElementById('participantCountInput').value = activeTournament.participantCount;
    syncParticipantEditorInputs(activeTournament.participants);
}

// Baralha aleatoriamente a ordem das equipas/jogadores
function shuffleParticipantInputs() {
    const grid = document.getElementById('participantsEditorGrid');
    if (!grid) return;

    const nameInputs = Array.from(grid.querySelectorAll('.participant-name-input'));
    const colorInputs = Array.from(grid.querySelectorAll('.color-dot-picker'));

    // Emparelha cada nome com a sua cor para que permaneçam juntos ao baralhar
    const combined = nameInputs.map(function (input, index) {
        return {
            name: input.value,
            color: colorInputs[index].value
        };
    });

    // troca cada posição com uma posição aleatória anterior
    for (let i = combined.length - 1; i > 0; i--) {
        const randomIndex = Math.floor(Math.random() * (i + 1));
        const temp = combined[i];
        combined[i] = combined[randomIndex];
        combined[randomIndex] = temp;
    }

    // Escreve a nova ordem baralhada de volta nos inputs do formulário
    for (let j = 0; j < combined.length; j++) {
        nameInputs[j].value = combined[j].name;
        colorInputs[j].value = combined[j].color;
    }

    showToast("Posições do sorteio baralhadas aleatoriamente!", "🎲");
}

// Limpa nomes editados manualmente e repõe os nomes padrão sugeridos
function resetDefaultParticipantNames() {
    const grid = document.getElementById('participantsEditorGrid');
    if (!grid) return;

    grid.innerHTML = '';
    syncParticipantEditorInputs();
    showToast("Nomes padrão repostos com sucesso.", "🔄");
}

/* GERAÇÃO DO SORTEIO (BRACKET), LIGA OU MULTI-FASE */

// Lê todas as opções do formulário, valida, constrói a competição e desenha o quadro
function generateCompetitionFromForm(isUserAction = true) {
    const titleEl = document.getElementById('tourneyTitleInput');
    if (!titleEl) return;

    const titleVal = titleEl.value.trim();
    const modalityVal = document.getElementById('customModalityInput').value.trim();

    // Validação do título
    if (titleVal === "" || titleVal.length < 3) {
        showToast("Por favor, indique um título válido para o campeonato (mín. 3 letras).", "⚠️");
        titleEl.focus();
        return;
    }

    // Recolhe todos os participantes personalizados do formulario
    const nameInputs = document.querySelectorAll('.participant-name-input');
    const colorInputs = document.querySelectorAll('.color-dot-picker');
    const participantsList = [];

    for (let i = 0; i < nameInputs.length; i++) {
        let pName = nameInputs[i].value.trim();
        if (pName === "") {
            pName = "Participante #" + (i + 1);
        }
        participantsList.push({
            id: "P" + (i + 1),
            seed: i + 1,
            name: pName,
            color: colorInputs[i].value
        });
    }

    // Obtém o tipo de participante selecionado nos radio buttons
    const radios = document.getElementsByName('participantType');
    let selectedPType = "Equipas";
    for (let r = 0; r < radios.length; r++) {
        if (radios[r].checked) {
            selectedPType = radios[r].value;
        }
    }

    // Converte as pontuações de Vitória/Empate/Derrota garantindo valores numéricos válidos 
    const parsedWin = parseInt(document.getElementById('ptsWinInput').value, 10);
    const parsedDraw = parseInt(document.getElementById('ptsDrawInput').value, 10);
    const parsedLoss = parseInt(document.getElementById('ptsLossInput').value, 10);

    // Atualiza todas as propriedades do objeto global activeTournament
    activeTournament.title = titleVal;
    activeTournament.modality = modalityVal !== "" ? modalityVal : "Desporto Livre";
    activeTournament.participantType = selectedPType;
    activeTournament.participantCount = participantsList.length;
    activeTournament.scoreMode = document.getElementById('scoreModeSelect').value;
    activeTournament.scoreUnit = document.getElementById('scoreUnitInput').value.trim() || "Pts";
    activeTournament.ptsWin = isNaN(parsedWin) ? 3 : parsedWin;
    activeTournament.ptsDraw = isNaN(parsedDraw) ? 1 : parsedDraw;
    activeTournament.ptsLoss = isNaN(parsedLoss) ? 0 : parsedLoss;
    activeTournament.thirdPlaceMatch = document.getElementById('thirdPlaceCheck').checked;
    activeTournament.doubleRoundRobin = document.getElementById('doubleRoundCheck').checked;
    activeTournament.notes = document.getElementById('tourneyNotesInput').value.trim();
    activeTournament.participants = participantsList;

    // Constrói a estrutura interna de jogos adequada ao formato escolhido
    if (activeTournament.boardType === 'knockout') {
        buildKnockoutBracketStructure(participantsList);
    } else if (activeTournament.boardType === 'league') {
        buildLeagueRoundRobinStructure(participantsList);
    } else {
        buildMultistageStructure(participantsList);
    }

    // Incrementa o contador global apenas quando o utilizador cria explicitamente um novo quadro
    if (isUserAction) {
        totalTournamentsCreated++;
    }

    // Atualiza o número na página inicial caso o elemento exista no DOM
    const statElem = document.getElementById('statTotalCreated');
    if (statElem) {
        statElem.textContent = totalTournamentsCreated;
    }

    // Persiste no localStorage e atualiza a interface
    saveStateToStorage();
    renderActiveWorkspace();
    renderRosterDirectory();

    // Mostra confirmação e desloca a página suavemente até ao quadro gerado
    if (isUserAction) {
        showToast("Quadro \"" + activeTournament.title + "\" gerado com sucesso!", "🏆");
        const workspace = document.getElementById('tournamentWorkspace');
        if (workspace) {
            workspace.scrollIntoView({ behavior: 'smooth' });
        }
    }
}

/* CONSTRUÇÃO E LÓGICA DE ELIMINATÓRIAS (KNOCKOUT BRACKET) */

// Cria todas as rondas da árvore eliminatória 
function buildKnockoutBracketStructure(participants) {
    const count = participants.length;
    const totalRounds = Math.log2(count); // rondas
    const rounds = [];

    // Dicionário de nomes oficiais conforme o número de equipas em prova nessa ronda
    const roundNamesByRemaining = {
        16: "Oitavos de Final",
        8: "Quartos de Final",
        4: "Meias Finais",
        2: "Grande Final"
    };

    let matchesInCurrentRound = count / 2;

    for (let r = 0; r < totalRounds; r++) {
        const teamsInStage = matchesInCurrentRound * 2;
        const roundTitle = roundNamesByRemaining[teamsInStage] || ("Fase " + (r + 1));
        const matches = [];

        for (let m = 0; m < matchesInCurrentRound; m++) {
            let teamA = null;
            let teamB = null;

            // Apenas a 1ª ronda (r === 0) começa preenchida; as seguintes recebem os vencedores automaticamente
            if (r === 0) {
                teamA = participants[m * 2];
                teamB = participants[m * 2 + 1];
            }

            matches.push({
                id: `R${r}_M${m}`,
                roundIndex: r,
                matchIndex: m,
                label: `Jogo #${m + 1}`,
                teamA: teamA,
                teamB: teamB,
                scoreA: "",
                scoreB: "",
                winnerId: null
            });
        }

        rounds.push({
            roundIndex: r,
            title: roundTitle,
            matches: matches
        });

        // Em cada ronda seguinte o número de jogos cai para metade
        matchesInCurrentRound = matchesInCurrentRound / 2;
    }

    activeTournament.bracketRounds = rounds;

    // Cria o jogo do 3º e 4º lugar se a checkbox estiver marcada
    if (activeTournament.thirdPlaceMatch === true && count >= 4) {
        activeTournament.thirdPlaceGame = {
            id: "THIRD_PLACE",
            label: "Disputa 3º e 4º Lugar",
            teamA: null,
            teamB: null,
            scoreA: "",
            scoreB: "",
            winnerId: null
        };
    } else {
        activeTournament.thirdPlaceGame = null;
    }
}

// Atualiza o resultado numérico de um jogo da eliminatória e promove automaticamente quem marcou mais
function updateBracketMatchScore(roundIndex, matchIndex, slot, value) {
    const match = activeTournament.bracketRounds[roundIndex].matches[matchIndex];
    if (slot === 'A') {
        match.scoreA = value;
    } else {
        match.scoreB = value;
    }

    const numA = parseInt(match.scoreA, 10);
    const numB = parseInt(match.scoreB, 10);

    // Só declara vencedor quando ambos os scores são números válidos e ambas as equipas já estão definidas
    if (!isNaN(numA) && !isNaN(numB) && match.teamA && match.teamB) {
        if (numA > numB) {
            match.winnerId = match.teamA.id;
        } else if (numB > numA) {
            match.winnerId = match.teamB.id;
        } else {
            // Empate numérico numa eliminatória: aguarda desempate ou clique direto no vencedor
            match.winnerId = null;
        }
        propagateBracketWinner(roundIndex, matchIndex);
    }

    saveStateToStorage();
    renderActiveWorkspace();
}

// Permite clicar diretamente no nome de uma equipa/jogador para o declarar vencedor e fazê-lo avançar de ronda
function selectBracketWinnerDirectly(roundIndex, matchIndex, side) {
    const match = activeTournament.bracketRounds[roundIndex].matches[matchIndex];
    if (!match.teamA || !match.teamB) {
        showToast("Aguarde que ambas as equipas desta fase estejam apuradas.", "ℹ️");
        return;
    }

    if (side === 'A') {
        match.winnerId = match.teamA.id;
        // Preenche 1-0 automaticamente se os campos estiverem vazios
        if (match.scoreA === "" && match.scoreB === "" && activeTournament.scoreMode !== 'winonly') {
            match.scoreA = 1;
            match.scoreB = 0;
        }
    } else {
        match.winnerId = match.teamB.id;
        if (match.scoreA === "" && match.scoreB === "" && activeTournament.scoreMode !== 'winonly') {
            match.scoreA = 0;
            match.scoreB = 1;
        }
    }

    propagateBracketWinner(roundIndex, matchIndex);
    saveStateToStorage();
    renderActiveWorkspace();
    const winnerName = (side === 'A') ? match.teamA.name : match.teamB.name;
    showToast(winnerName + " avançou para a fase seguinte!", "✅");
}

// Função recursiva que coloca o vencedor na vaga certa da ronda seguinte
function propagateBracketWinner(roundIndex, matchIndex) {
    const rounds = activeTournament.bracketRounds;
    const currentMatch = rounds[roundIndex].matches[matchIndex];

    let winnerObj = null;
    let loserObj = null;

    // Identifica os objetos do vencedor e do vencido da partida atual
    if (currentMatch.winnerId && currentMatch.teamA && currentMatch.teamB) {
        if (currentMatch.winnerId === currentMatch.teamA.id) {
            winnerObj = currentMatch.teamA;
            loserObj = currentMatch.teamB;
        } else if (currentMatch.winnerId === currentMatch.teamB.id) {
            winnerObj = currentMatch.teamB;
            loserObj = currentMatch.teamA;
        }
    }

    // Se existir uma ronda seguinte, calcula qual o jogo e vaga que recebe o vencedor
    const nextRoundIndex = roundIndex + 1;
    if (nextRoundIndex < rounds.length) {
        const nextMatchIndex = Math.floor(matchIndex / 2); // Jogos 0 e 1 alimentam jogo 0; 2 e 3 alimentam jogo 1
        const isFirstSlot = (matchIndex % 2 === 0);        // Índices pares vão para teamA, ímpares para teamB
        const nextMatch = rounds[nextRoundIndex].matches[nextMatchIndex];

        if (isFirstSlot) {
            nextMatch.teamA = winnerObj;
        } else {
            nextMatch.teamB = winnerObj;
        }

        // Limpa resultados futuros dessa ramificação para evitar incoerências se um jogo anterior for alterado
        nextMatch.winnerId = null;
        nextMatch.scoreA = "";
        nextMatch.scoreB = "";
        propagateBracketWinner(nextRoundIndex, nextMatchIndex);
    }

    // Se esta for a Meia-Final e existir jogo de 3º/4º lugar, envia o vencido para lá
    if (roundIndex === rounds.length - 2 && activeTournament.thirdPlaceGame !== null) {
        if (matchIndex === 0) {
            activeTournament.thirdPlaceGame.teamA = loserObj;
        } else if (matchIndex === 1) {
            activeTournament.thirdPlaceGame.teamB = loserObj;
        }
    }
}

// Atualiza o resultado numérico do jogo de disputa de 3º e 4º lugar
function updateThirdPlaceScore(slot, val) {
    const game = activeTournament.thirdPlaceGame;
    if (!game) return;

    if (slot === 'A') {
        game.scoreA = val;
    } else {
        game.scoreB = val;
    }

    const nA = parseInt(game.scoreA, 10);
    const nB = parseInt(game.scoreB, 10);

    if (!isNaN(nA) && !isNaN(nB) && game.teamA && game.teamB) {
        if (nA > nB) {
            game.winnerId = game.teamA.id;
        } else if (nB > nA) {
            game.winnerId = game.teamB.id;
        } else {
            game.winnerId = null;
        }
    }
    saveStateToStorage();
    renderActiveWorkspace();
}

// Declara diretamente o vencedor do 3º lugar ao clicar no nome da equipa
function selectThirdPlaceWinnerDirectly(side) {
    const game = activeTournament.thirdPlaceGame;
    if (!game || !game.teamA || !game.teamB) {
        showToast("As duas equipas do 3º/4º lugar vêm dos vencidos das Meias-Finais.", "ℹ️");
        return;
    }
    if (side === 'A') {
        game.winnerId = game.teamA.id;
        if (game.scoreA === "" && game.scoreB === "") { game.scoreA = 1; game.scoreB = 0; }
    } else {
        game.winnerId = game.teamB.id;
        if (game.scoreA === "" && game.scoreB === "") { game.scoreA = 0; game.scoreB = 1; }
    }
    saveStateToStorage();
    renderActiveWorkspace();
}

/* CONSTRUÇÃO E CÁLCULO DE LIGA (ROUND-ROBIN / PONTOS CORRIDOS) */

// Gera todos os confrontos todos-contra-todos
function buildLeagueRoundRobinStructure(participants) {
    const matches = [];
    let matchCounter = 1;

    // Ciclos aninhados para emparelhar cada participante com todos os restantes uma vez 
    for (let i = 0; i < participants.length; i++) {
        for (let j = i + 1; j < participants.length; j++) {
            matches.push({
                id: "L_M" + matchCounter,
                roundNumber: 1,
                home: participants[i],
                away: participants[j],
                scoreHome: "",
                scoreAway: ""
            });
            matchCounter++;
        }
    }

    // Se ida e volta estiver ativo, duplica os jogos invertendo Casa e Fora
    if (activeTournament.doubleRoundRobin === true) {
        const firstLegCount = matches.length;
        for (let k = 0; k < firstLegCount; k++) {
            matches.push({
                id: "L_M" + matchCounter,
                roundNumber: 2,
                home: matches[k].away,
                away: matches[k].home,
                scoreHome: "",
                scoreAway: ""
            });
            matchCounter++;
        }
    }

    activeTournament.leagueMatches = matches;
}

// Calcula a tabela classificativa completa e ordena por critérios de desempate
function computeStandingsForGroup(participantsSubset, matchesSubset) {
    const tableMap = {};

    // Inicializa uma linha a zeros para cada participante no mapa indexado por ID
    for (let i = 0; i < participantsSubset.length; i++) {
        const p = participantsSubset[i];
        tableMap[p.id] = {
            id: p.id,
            name: p.name,
            color: p.color,
            played: 0,
            wins: 0,
            draws: 0,
            losses: 0,
            scored: 0,
            conceded: 0,
            diff: 0,
            points: 0
        };
    }

    // Percorre todos os jogos concluídos e acumula estatísticas de Casa e Fora
    for (let m = 0; m < matchesSubset.length; m++) {
        const match = matchesSubset[m];
        const sH = parseInt(match.scoreHome, 10);
        const sA = parseInt(match.scoreAway, 10);

        // Só contabiliza o jogo se ambos os campos tiverem números válidos
        if (!isNaN(sH) && !isNaN(sA)) {
            const rowH = tableMap[match.home.id];
            const rowA = tableMap[match.away.id];

            if (rowH && rowA) {
                rowH.played += 1;
                rowA.played += 1;

                rowH.scored += sH;
                rowH.conceded += sA;
                rowA.scored += sA;
                rowA.conceded += sH;

                if (sH > sA) {
                    rowH.wins += 1;
                    rowA.losses += 1;
                } else if (sA > sH) {
                    rowA.wins += 1;
                    rowH.losses += 1;
                } else {
                    rowH.draws += 1;
                    rowA.draws += 1;
                }
            }
        }
    }

    const standingsArray = Object.values(tableMap);

    // Calcula diferença de golos e total de pontos usando operadores aritméticos 
    for (let s = 0; s < standingsArray.length; s++) {
        const item = standingsArray[s];
        item.diff = item.scored - item.conceded;
        item.points = (item.wins * activeTournament.ptsWin) +
                      (item.draws * activeTournament.ptsDraw) +
                      (item.losses * activeTournament.ptsLoss);
    }

    // 1º Pontos, 2º Diferença (+/-), 3º Golos/Pontos Marcados
    standingsArray.sort(function (a, b) {
        if (b.points !== a.points) return b.points - a.points;
        if (b.diff !== a.diff) return b.diff - a.diff;
        return b.scored - a.scored;
    });

    return standingsArray;
}

// Regista a alteração de resultado num jogo da Liga e redesenha a tabela classificativa
function updateLeagueMatchScore(matchIndex, side, val) {
    const match = activeTournament.leagueMatches[matchIndex];
    if (!match) return;

    if (side === 'home') {
        match.scoreHome = val;
    } else {
        match.scoreAway = val;
    }
    saveStateToStorage();
    renderActiveWorkspace();
}

/* CONSTRUÇÃO E LÓGICA MULTI-FASE (FASE DE GRUPOS A/B + PLAYOFF FINAL) */

// Divide 8 participantes em Grupo A e Grupo B e prepara o Playoff (Meias-Finais + Final)
function buildMultistageStructure(participants) {
    const groupA = participants.slice(0, 4);
    const groupB = participants.slice(4, 8);

    // Função auxiliar que gera os 6 jogos todos-contra-todos dentro de um grupo de 4 equipas
    function createGroupFixtures(groupTeams, prefix) {
        const list = [];
        let c = 1;
        for (let i = 0; i < groupTeams.length; i++) {
            for (let j = i + 1; j < groupTeams.length; j++) {
                list.push({
                    id: prefix + "_M" + c,
                    home: groupTeams[i],
                    away: groupTeams[j],
                    scoreHome: "",
                    scoreAway: ""
                });
                c++;
            }
        }
        return list;
    }

    activeTournament.groupsData = {
        groupATeams: groupA,
        groupBTeams: groupB,
        groupAMatches: createGroupFixtures(groupA, "GA"),
        groupBMatches: createGroupFixtures(groupB, "GB")
    };

    // Estrutura de Playoff cruzado: 1º Grupo A vs 2º Grupo B e 1º Grupo B vs 2º Grupo A
    activeTournament.bracketRounds = [
        {
            roundIndex: 0,
            title: "Meias-Finais (Cruzamento Grupos)",
            matches: [
                { id: "MS_SF1", roundIndex: 0, matchIndex: 0, label: "1º Grupo A vs 2º Grupo B", teamA: groupA[0], teamB: groupB[1], scoreA: "", scoreB: "", winnerId: null },
                { id: "MS_SF2", roundIndex: 0, matchIndex: 1, label: "1º Grupo B vs 2º Grupo A", teamA: groupB[0], teamB: groupA[1], scoreA: "", scoreB: "", winnerId: null }
            ]
        },
        {
            roundIndex: 1,
            title: "Grande Final",
            matches: [
                { id: "MS_FINAL", roundIndex: 1, matchIndex: 0, label: "Final do Torneio", teamA: null, teamB: null, scoreA: "", scoreB: "", winnerId: null }
            ]
        }
    ];
    activeTournament.thirdPlaceGame = null;
}

// Atualiza um resultado da fase de grupos e recalcula automaticamente os 4 apurados das Meias-Finais
function updateMultistageGroupScore(groupKey, matchIndex, side, val) {
    const matches = (groupKey === 'A')
        ? activeTournament.groupsData.groupAMatches
        : activeTournament.groupsData.groupBMatches;

    if (side === 'home') {
        matches[matchIndex].scoreHome = val;
    } else {
        matches[matchIndex].scoreAway = val;
    }

    // Recalcula as classificações de ambos os grupos e atualiza o cruzamento das Meias-Finais
    const standingsA = computeStandingsForGroup(activeTournament.groupsData.groupATeams, activeTournament.groupsData.groupAMatches);
    const standingsB = computeStandingsForGroup(activeTournament.groupsData.groupBTeams, activeTournament.groupsData.groupBMatches);

    const sf1 = activeTournament.bracketRounds[0].matches[0];
    const sf2 = activeTournament.bracketRounds[0].matches[1];

    sf1.teamA = standingsA[0]; // 1º do Grupo A
    sf1.teamB = standingsB[1]; // 2º do Grupo B
    sf2.teamA = standingsB[0]; // 1º do Grupo B
    sf2.teamB = standingsA[1]; // 2º do Grupo A

    saveStateToStorage();
    renderActiveWorkspace();
}

/* RENDERIZAÇÃO DA VISÃO GERAL, SORTEIO (BRACKET), LIGA E MULTI-FASE */

// Atualiza cabeçalho, estatísticas gerais, banner de campeão e injeta o HTML do quadro ativo no DOM
function renderActiveWorkspace() {
    const renderArea = document.getElementById('liveCompetitionRenderArea');
    if (!renderArea) return;

    // Atualiza textos informativos do cabeçalho do torneio
    document.getElementById('liveTourneyTitle').textContent = activeTournament.title;
    document.getElementById('liveModalityLabel').textContent = activeTournament.modality + " • " + activeTournament.participantCount + " " + activeTournament.participantType;
    document.getElementById('metricTotalScoreLabel').textContent = "Total " + activeTournament.scoreUnit;

    const formatNames = {
        knockout: "Eliminatória (Bracket)",
        league: "Liga (Pontos Corridos)",
        multistage: "Fase de Grupos + Playoff"
    };
    document.getElementById('liveFormatBadge').textContent = formatNames[activeTournament.boardType];

    const notesEl = document.getElementById('liveTourneyNotes');
    notesEl.textContent = activeTournament.notes !== ""
        ? activeTournament.notes
        : "Introduza os resultados nos campos numéricos ou clique no nome da equipa/jogador para avançar na fase!";

    // Esconde o banner de campeão por defeito 
    const championBanner = document.getElementById('championBanner');
    championBanner.style.display = 'none';

    // Acumuladores das métricas da barra de visão geral
    let totalMatches = 0;
    let completedMatches = 0;
    let totalScoreSum = 0;
    let currentLeaderText = "Em disputa";

    if (activeTournament.boardType === 'knockout') {
        // Percorre todas as rondas da eliminatória para somar jogos concluídos e pontuação total
        for (let r = 0; r < activeTournament.bracketRounds.length; r++) {
            const rMatches = activeTournament.bracketRounds[r].matches;
            for (let m = 0; m < rMatches.length; m++) {
                totalMatches++;
                const match = rMatches[m];
                const sA = parseInt(match.scoreA, 10);
                const sB = parseInt(match.scoreB, 10);
                if (!isNaN(sA) && !isNaN(sB)) {
                    totalScoreSum += (sA + sB);
                }
                if (match.winnerId !== null) {
                    completedMatches++;
                }
            }
        }

        // Contabiliza também o jogo de 3º e 4º lugar, se ativo
        if (activeTournament.thirdPlaceGame !== null) {
            totalMatches++;
            const tp = activeTournament.thirdPlaceGame;
            const tA = parseInt(tp.scoreA, 10);
            const tB = parseInt(tp.scoreB, 10);
            if (!isNaN(tA) && !isNaN(tB)) {
                totalScoreSum += (tA + tB);
            }
            if (tp.winnerId !== null) {
                completedMatches++;
            }
        }

        // Se a Grande Final já tiver vencedor, exibe o banner de campeão e vice-campeão
        const finalRound = activeTournament.bracketRounds[activeTournament.bracketRounds.length - 1];
        const finalMatch = finalRound.matches[0];
        if (finalMatch && finalMatch.winnerId !== null) {
            const champ = (finalMatch.winnerId === finalMatch.teamA.id) ? finalMatch.teamA : finalMatch.teamB;
            const runnerUp = (finalMatch.winnerId === finalMatch.teamA.id) ? finalMatch.teamB : finalMatch.teamA;
            currentLeaderText = "🏆 " + champ.name;

            championBanner.style.display = 'flex';
            document.getElementById('championNameDisplay').textContent = champ.name;
            document.getElementById('championRunnerUpDisplay').textContent = "Vice-Campeão: " + runnerUp.name;
        }

        renderArea.innerHTML = generateBracketTreeHTML();

    } else if (activeTournament.boardType === 'league') {
        // Calcula tabela da liga e contabiliza jogos jogados e total de pontos/golos
        const standings = computeStandingsForGroup(activeTournament.participants, activeTournament.leagueMatches);
        totalMatches = activeTournament.leagueMatches.length;

        for (let i = 0; i < activeTournament.leagueMatches.length; i++) {
            const lm = activeTournament.leagueMatches[i];
            const sh = parseInt(lm.scoreHome, 10);
            const sa = parseInt(lm.scoreAway, 10);
            if (!isNaN(sh) && !isNaN(sa)) {
                completedMatches++;
                totalScoreSum += (sh + sa);
            }
        }

        // Mostra o líder atual e consagra campeão quando todos os jogos da liga forem concluídos
        if (standings.length > 0 && completedMatches > 0) {
            currentLeaderText = "1º " + standings[0].name + " (" + standings[0].points + " pts)";
            if (completedMatches === totalMatches) {
                championBanner.style.display = 'flex';
                document.getElementById('championNameDisplay').textContent = standings[0].name + " (" + standings[0].points + " Pontos)";
                document.getElementById('championRunnerUpDisplay').textContent = "2º Classificado: " + (standings[1] ? standings[1].name : "—");
            }
        }

        renderArea.innerHTML = generateLeagueViewHTML(standings);

    } else {
        // calcula classificações dos Grupos A e B + estatísticas do Playoff
        const gData = activeTournament.groupsData;
        const standingsA = computeStandingsForGroup(gData.groupATeams, gData.groupAMatches);
        const standingsB = computeStandingsForGroup(gData.groupBTeams, gData.groupBMatches);

        const allGroupMatches = gData.groupAMatches.concat(gData.groupBMatches);
        totalMatches = allGroupMatches.length + 3; // 12 jogos da fase de grupos + 2 Meias-Finais + 1 Final

        for (let i = 0; i < allGroupMatches.length; i++) {
            const gm = allGroupMatches[i];
            const sh = parseInt(gm.scoreHome, 10);
            const sa = parseInt(gm.scoreAway, 10);
            if (!isNaN(sh) && !isNaN(sa)) {
                completedMatches++;
                totalScoreSum += (sh + sa);
            }
        }

        for (let r = 0; r < activeTournament.bracketRounds.length; r++) {
            for (let m = 0; m < activeTournament.bracketRounds[r].matches.length; m++) {
                const bm = activeTournament.bracketRounds[r].matches[m];
                const sA = parseInt(bm.scoreA, 10);
                const sB = parseInt(bm.scoreB, 10);
                if (!isNaN(sA) && !isNaN(sB)) totalScoreSum += (sA + sB);
                if (bm.winnerId !== null) completedMatches++;
            }
        }

        // Verifica se a Final do Playoff já definiu o campeão do torneio misto
        const finalMatch = activeTournament.bracketRounds[1].matches[0];
        if (finalMatch && finalMatch.winnerId !== null) {
            const champ = (finalMatch.winnerId === finalMatch.teamA.id) ? finalMatch.teamA : finalMatch.teamB;
            currentLeaderText = "🏆 " + champ.name;
            championBanner.style.display = 'flex';
            document.getElementById('championNameDisplay').textContent = champ.name;
            document.getElementById('championRunnerUpDisplay').textContent = "Vencedor da Fase de Grupos + Playoff!";
        } else {
            currentLeaderText = "GA: " + standingsA[0].name + " | GB: " + standingsB[0].name;
        }

        renderArea.innerHTML = generateMultistageViewHTML(standingsA, standingsB);
    }

    // Calcula percentagem de progresso e média de golos/pontos por partida
    const completionPct = totalMatches > 0 ? Math.round((completedMatches / totalMatches) * 100) : 0;
    const avgPerMatch = completedMatches > 0 ? (totalScoreSum / completedMatches).toFixed(1) : "0.0";

    // Atualiza os 4 indicadores da barra de visão geral no DOM
    document.getElementById('metricProgress').textContent = `${completionPct}% (${completedMatches}/${totalMatches} Jogos)`;
    document.getElementById('metricTotalScore').textContent = totalScoreSum;
    document.getElementById('metricAvgScore').textContent = avgPerMatch + " / jogo";
    document.getElementById('metricCurrentLeader').textContent = currentLeaderText;
}

// Constrói e devolve a string HTML completa da Árvore de Eliminatórias
function generateBracketTreeHTML() {
    // No modo 'winonly' substitui os inputs numéricos por botões "Venceu"
    const hideScoreInputs = (activeTournament.scoreMode === 'winonly');
    let html = `<div class="bracket-scroll-container"><div class="bracket-tree">`;

    for (let r = 0; r < activeTournament.bracketRounds.length; r++) {
        const round = activeTournament.bracketRounds[r];
        html += `
            <div class="bracket-round">
                <div class="round-header">${round.title}</div>
                <div class="round-matches">
        `;

        for (let m = 0; m < round.matches.length; m++) {
            const match = round.matches[m];
            const isAWin = (match.winnerId && match.teamA && match.winnerId === match.teamA.id);
            const isBWin = (match.winnerId && match.teamB && match.winnerId === match.teamB.id);

            const teamAName = match.teamA ? match.teamA.name : "A aguardar vencedor...";
            const teamBName = match.teamB ? match.teamB.name : "A aguardar vencedor...";
            const colorA = match.teamA ? match.teamA.color : "#475569";
            const colorB = match.teamB ? match.teamB.color : "#475569";

            html += `
                <div class="match-card ${match.winnerId ? 'match-completed' : ''}">
                    <div class="match-header">
                        <span>${match.label}</span>
                        <span>${match.winnerId ? '✔ Concluído' : 'Clique no vencedor ou insira score'}</span>
                    </div>

                    <div class="match-slot ${isAWin ? 'winner-slot' : ''}">
                        <div class="slot-team-info" onclick="selectBracketWinnerDirectly(${r}, ${m}, 'A')" title="Clique para declarar ${teamAName} vencedor e passar à fase seguinte">
                            <span class="team-color-pill" style="background:${colorA};"></span>
                            <span class="slot-name">${teamAName}</span>
                        </div>
                        ${!hideScoreInputs ? `
                            <input type="number" min="0" max="999" class="slot-score-input" 
                                   value="${match.scoreA}" placeholder="-"
                                   ${!match.teamA || !match.teamB ? 'disabled' : ''}
                                   onchange="updateBracketMatchScore(${r}, ${m}, 'A', this.value)">
                        ` : `
                            <button class="btn btn-secondary btn-sm" style="padding:0.2rem 0.5rem; font-size:0.75rem;" onclick="selectBracketWinnerDirectly(${r}, ${m}, 'A')">Venceu</button>
                        `}
                    </div>

                    <div class="match-slot ${isBWin ? 'winner-slot' : ''}">
                        <div class="slot-team-info" onclick="selectBracketWinnerDirectly(${r}, ${m}, 'B')" title="Clique para declarar ${teamBName} vencedor e passar à fase seguinte">
                            <span class="team-color-pill" style="background:${colorB};"></span>
                            <span class="slot-name">${teamBName}</span>
                        </div>
                        ${!hideScoreInputs ? `
                            <input type="number" min="0" max="999" class="slot-score-input" 
                                   value="${match.scoreB}" placeholder="-"
                                   ${!match.teamA || !match.teamB ? 'disabled' : ''}
                                   onchange="updateBracketMatchScore(${r}, ${m}, 'B', this.value)">
                        ` : `
                            <button class="btn btn-secondary btn-sm" style="padding:0.2rem 0.5rem; font-size:0.75rem;" onclick="selectBracketWinnerDirectly(${r}, ${m}, 'B')">Venceu</button>
                        `}
                    </div>
                </div>
            `;
        }

        // Na última coluna (Grande Final), acrescenta o cartão do jogo de 3º e 4º lugar logo abaixo
        if (r === activeTournament.bracketRounds.length - 1 && activeTournament.thirdPlaceGame !== null) {
            const tp = activeTournament.thirdPlaceGame;
            const tpAWin = (tp.winnerId && tp.teamA && tp.winnerId === tp.teamA.id);
            const tpBWin = (tp.winnerId && tp.teamB && tp.winnerId === tp.teamB.id);
            const tpAName = tp.teamA ? tp.teamA.name : "Vencido Meia-Final 1";
            const tpBName = tp.teamB ? tp.teamB.name : "Vencido Meia-Final 2";

            html += `
                <div style="margin-top:1.25rem;">
                    <div class="round-header" style="color:var(--accent-amber); border-color:rgba(245,158,11,0.4);">🥉 Disputa 3º e 4º Lugar</div>
                    <div class="match-card ${tp.winnerId ? 'match-completed' : ''}">
                        <div class="match-slot ${tpAWin ? 'winner-slot' : ''}">
                            <div class="slot-team-info" onclick="selectThirdPlaceWinnerDirectly('A')">
                                <span class="team-color-pill" style="background:${tp.teamA ? tp.teamA.color : '#475569'};"></span>
                                <span class="slot-name">${tpAName}</span>
                            </div>
                            <input type="number" min="0" class="slot-score-input" value="${tp.scoreA}" placeholder="-"
                                   ${!tp.teamA || !tp.teamB ? 'disabled' : ''}
                                   onchange="updateThirdPlaceScore('A', this.value)">
                        </div>
                        <div class="match-slot ${tpBWin ? 'winner-slot' : ''}">
                            <div class="slot-team-info" onclick="selectThirdPlaceWinnerDirectly('B')">
                                <span class="team-color-pill" style="background:${tp.teamB ? tp.teamB.color : '#475569'};"></span>
                                <span class="slot-name">${tpBName}</span>
                            </div>
                            <input type="number" min="0" class="slot-score-input" value="${tp.scoreB}" placeholder="-"
                                   ${!tp.teamA || !tp.teamB ? 'disabled' : ''}
                                   onchange="updateThirdPlaceScore('B', this.value)">
                        </div>
                    </div>
                </div>
            `;
        }

        html += `</div></div>`;
    }

    html += `</div></div>`;
    return html;
}

// Constrói e devolve o HTML da Tabela Classificativa + Calendário de Partidas da Liga
function generateLeagueViewHTML(standings) {
    // Linhas da tabela classificativa ordenadas do 1º ao último lugar
    let tableRows = '';
    for (let i = 0; i < standings.length; i++) {
        const row = standings[i];
        const diffFormatted = row.diff > 0 ? `+${row.diff}` : row.diff;
        tableRows += `
            <tr class="${i === 0 ? 'top-qualified' : ''}">
                <td><span class="pos-badge ${i === 0 ? 'pos-1' : ''}">${i + 1}</span></td>
                <td>
                    <div style="display:flex; align-items:center; gap:0.55rem; font-weight:600;">
                        <span class="team-color-pill" style="background:${row.color};"></span>
                        <span>${row.name}</span>
                    </div>
                </td>
                <td>${row.played}</td>
                <td style="color:var(--accent-green); font-weight:600;">${row.wins}</td>
                <td>${row.draws}</td>
                <td style="color:#f87171;">${row.losses}</td>
                <td>${row.scored}:${row.conceded}</td>
                <td>${diffFormatted}</td>
                <td style="font-weight:700; font-size:1rem; color:var(--accent-green);">${row.points}</td>
            </tr>
        `;
    }

    // Lista interativa de todos os jogos da liga com caixas de resultado
    let fixturesHTML = '';
    for (let m = 0; m < activeTournament.leagueMatches.length; m++) {
        const match = activeTournament.leagueMatches[m];
        fixturesHTML += `
            <div class="fixture-row">
                <div class="fixture-team-home">${match.home.name}</div>
                <div class="fixture-scores">
                    <input type="number" min="0" class="slot-score-input" value="${match.scoreHome}" placeholder="-"
                           onchange="updateLeagueMatchScore(${m}, 'home', this.value)">
                    <span style="color:var(--text-muted); font-weight:700;">:</span>
                    <input type="number" min="0" class="slot-score-input" value="${match.scoreAway}" placeholder="-"
                           onchange="updateLeagueMatchScore(${m}, 'away', this.value)">
                </div>
                <div class="fixture-team-away">${match.away.name}</div>
                <span style="font-size:0.75rem; color:var(--text-muted);">${match.roundNumber === 2 ? '2ªV' : '1ªV'}</span>
            </div>
        `;
    }

    return `
        <div class="league-layout">
            <div>
                <h3 style="margin-bottom:0.85rem; font-size:1.2rem;">📊 Tabela Classificativa Oficial</h3>
                <div class="table-responsive">
                    <table class="standings-table">
                        <thead>
                            <tr>
                                <th>Pos</th>
                                <th>${activeTournament.participantType}</th>
                                <th title="Jogos Disputados">J</th>
                                <th title="Vitórias">V</th>
                                <th title="Empates">E</th>
                                <th title="Derrotas">D</th>
                                <th title="Marcados : Sofridos">M:S</th>
                                <th title="Diferença">+/-</th>
                                <th title="Pontos Totais">Pts</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${tableRows}
                        </tbody>
                    </table>
                </div>
            </div>

            <div>
                <h3 style="margin-bottom:0.85rem; font-size:1.2rem;">📅 Calendário de Partidas (${activeTournament.leagueMatches.length} Jogos)</h3>
                <div class="fixtures-list">
                    ${fixturesHTML}
                </div>
            </div>
        </div>
    `;
}

// Constrói e devolve o HTML do Modo Multi-Fase 
function generateMultistageViewHTML(standingsA, standingsB) {
    // Função auxiliar para desenhar a classificação e os 6 jogos de um grupo específico
    function renderMiniGroupCard(title, groupKey, standings, matches) {
        let rows = '';
        for (let i = 0; i < standings.length; i++) {
            const r = standings[i];
            // Destaca os 2 primeiros classificados que avançam para as Meias-Finais
            rows += `
                <tr class="${i < 2 ? 'top-qualified' : ''}">
                    <td><span class="pos-badge ${i < 2 ? 'pos-1' : ''}">${i + 1}</span></td>
                    <td style="font-weight:600;">${r.name}</td>
                    <td>${r.played}</td>
                    <td>${r.wins}-${r.draws}-${r.losses}</td>
                    <td>${r.diff > 0 ? '+' + r.diff : r.diff}</td>
                    <td style="font-weight:700; color:var(--accent-green);">${r.points}</td>
                </tr>
            `;
        }

        let games = '';
        for (let m = 0; m < matches.length; m++) {
            const gm = matches[m];
            games += `
                <div class="fixture-row" style="padding:0.45rem 0.65rem;">
                    <div class="fixture-team-home">${gm.home.name}</div>
                    <div class="fixture-scores">
                        <input type="number" min="0" class="slot-score-input" value="${gm.scoreHome}" placeholder="-"
                               onchange="updateMultistageGroupScore('${groupKey}', ${m}, 'home', this.value)">
                        <span>:</span>
                        <input type="number" min="0" class="slot-score-input" value="${gm.scoreAway}" placeholder="-"
                               onchange="updateMultistageGroupScore('${groupKey}', ${m}, 'away', this.value)">
                    </div>
                    <div class="fixture-team-away">${gm.away.name}</div>
                </div>
            `;
        }

        return `
            <div style="background:var(--bg-input); border:1px solid var(--border-color); border-radius:var(--radius-md); padding:1.25rem;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem;">
                    <h4 style="color:var(--accent-teal); font-size:1.1rem;">${title}</h4>
                    <span style="font-size:0.75rem; color:var(--accent-green);">Top 2 passam às Meias-Finais</span>
                </div>
                <div class="table-responsive" style="margin-bottom:1rem;">
                    <table class="standings-table">
                        <thead>
                            <tr><th>#</th><th>Equipa</th><th>J</th><th>V-E-D</th><th>+/-</th><th>Pts</th></tr>
                        </thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
                <div style="display:flex; flex-direction:column; gap:0.4rem;">${games}</div>
            </div>
        `;
    }

    return `
        <div class="form-grid-2" style="margin-bottom:2rem;">
            ${renderMiniGroupCard("Grupo A", "A", standingsA, activeTournament.groupsData.groupAMatches)}
            ${renderMiniGroupCard("Grupo B", "B", standingsB, activeTournament.groupsData.groupBMatches)}
        </div>
        <h3 style="margin-bottom:0.75rem; font-size:1.25rem; color:var(--accent-green);">🏆 Fase Final Eliminatória (Playoff Apurados)</h3>
        ${generateBracketTreeHTML()}
    `;
}

/* FUNÇÕES UTILITÁRIAS: SIMULAR RESULTADOS, LIMPAR E CARREGAR MODELOS */

// Preenche aleatoriamente os resultados dos jogos ainda por disputar no torneio ativo
function autoSimulateRemainingMatches() {
    // Limita a pontuação aleatória a 0-2 em modo Sets ou 0-4 em modo Pontos/Golos
    const maxRandomScore = (activeTournament.scoreMode === 'sets') ? 3 : 5;

    if (activeTournament.boardType === 'knockout') {
        for (let r = 0; r < activeTournament.bracketRounds.length; r++) {
            const round = activeTournament.bracketRounds[r];
            for (let m = 0; m < round.matches.length; m++) {
                const match = round.matches[m];
                if (match.teamA && match.teamB && match.winnerId === null) {
                    let sA = Math.floor(Math.random() * maxRandomScore);
                    let sB = Math.floor(Math.random() * maxRandomScore);
                    if (sA === sB) {
                        sA += 1; // Evita empates nas eliminatórias para garantir sempre um vencedor
                    }
                    match.scoreA = sA;
                    match.scoreB = sB;
                    match.winnerId = (sA > sB) ? match.teamA.id : match.teamB.id;
                    propagateBracketWinner(r, m);
                }
            }
        }
        // Simula também a disputa do 3º/4º lugar quando ambas as equipas vencidas estiverem definidas
        if (activeTournament.thirdPlaceGame && activeTournament.thirdPlaceGame.teamA && activeTournament.thirdPlaceGame.teamB) {
            const tp = activeTournament.thirdPlaceGame;
            tp.scoreA = 2;
            tp.scoreB = 1;
            tp.winnerId = tp.teamA.id;
        }
    } else if (activeTournament.boardType === 'league') {
        for (let i = 0; i < activeTournament.leagueMatches.length; i++) {
            const lm = activeTournament.leagueMatches[i];
            if (lm.scoreHome === "" || lm.scoreAway === "") {
                lm.scoreHome = Math.floor(Math.random() * maxRandomScore);
                lm.scoreAway = Math.floor(Math.random() * maxRandomScore);
            }
        }
    } else {
        // Simula todos os jogos dos Grupos A e B e atualiza os apurados para as Meias-Finais
        const gData = activeTournament.groupsData;
        for (let i = 0; i < gData.groupAMatches.length; i++) {
            gData.groupAMatches[i].scoreHome = Math.floor(Math.random() * 4);
            gData.groupAMatches[i].scoreAway = Math.floor(Math.random() * 4);
            gData.groupBMatches[i].scoreHome = Math.floor(Math.random() * 4);
            gData.groupBMatches[i].scoreAway = Math.floor(Math.random() * 4);
        }
        updateMultistageGroupScore('A', 0, 'home', gData.groupAMatches[0].scoreHome);
    }

    saveStateToStorage();
    renderActiveWorkspace();
    showToast("Resultados simulados automaticamente!", "⚡");
}

// Reinicia todos os resultados do torneio atual mantendo as mesmas equipas e formato
function clearAllScores() {
    if (activeTournament.boardType === 'knockout') {
        buildKnockoutBracketStructure(activeTournament.participants);
    } else if (activeTournament.boardType === 'league') {
        buildLeagueRoundRobinStructure(activeTournament.participants);
    } else {
        buildMultistageStructure(activeTournament.participants);
    }
    saveStateToStorage();
    renderActiveWorkspace();
    showToast("Todos os resultados foram limpos.", "🧹");
}

// Baralha novamente os participantes e gera um novo quadro com novos confrontos
function shuffleActiveCompetition() {
    shuffleParticipantInputs();
    generateCompetitionFromForm(true);
}

// Preenche o formulário com um dos 3 modelos pré-configurados e gera o quadro
function applyPresetOnTorneiosPage(presetName) {
    if (presetName === 'knockout8') {
        selectBoardType('knockout');
        document.getElementById('tourneyTitleInput').value = "Taça Inter-Turmas Santarém (Eliminatória)";
        document.getElementById('customModalityInput').value = "Futsal / Futebol 7";
        document.getElementById('participantCountInput').value = 8;
        syncParticipantEditorInputs();
        generateCompetitionFromForm(true);
    } else if (presetName === 'league6') {
        selectBoardType('league');
        document.getElementById('tourneyTitleInput').value = "Liga Ribatejana de Padel & Ténis";
        document.getElementById('customModalityInput').value = "Padel (Sets)";
        document.getElementById('scoreModeSelect').value = "sets";
        document.getElementById('scoreUnitInput').value = "Sets";
        document.getElementById('participantCountInput').value = 6;
        syncParticipantEditorInputs();
        generateCompetitionFromForm(true);
    } else if (presetName === 'multistage8') {
        selectBoardType('multistage');
        document.getElementById('tourneyTitleInput').value = "Copa Mista ISLA (Grupos + Playoff)";
        document.getElementById('customModalityInput').value = "Competição Multi-Fase";
        document.getElementById('participantCountInput').value = 8;
        syncParticipantEditorInputs();
        generateCompetitionFromForm(true);
    }
}

// Carrega um modelo rápido: aplica diretamente se já estiver em torneios.html ou redireciona 
function loadPresetTournament(presetName) {
    if (document.getElementById('participantsEditorGrid')) {
        applyPresetOnTorneiosPage(presetName);
    } else {
        window.location.href = "torneios.html?preset=" + encodeURIComponent(presetName);
    }
}

/* DIRETÓRIO DE EQUIPAS & SIMULADOR DE PREÇOS / DESCONTOS / IDADE (equipas.html) */

// Desenha os cartões de todos os participantes do campeonato ativo na página equipas.html
function renderRosterDirectory() {
    const container = document.getElementById('rosterDirectoryGrid');
    if (!container) return;

    // Se ainda não houver torneio guardado, inicializa um conjunto padrão de 8 equipas
    ensureDefaultTournamentInitialized();

    container.innerHTML = '';
    for (let i = 0; i < activeTournament.participants.length; i++) {
        const p = activeTournament.participants[i];
        const card = document.createElement('div');
        card.className = 'roster-card';
        card.innerHTML = `
            <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:0.75rem;">
                <span class="badge-pill" style="margin:0;">Cabeça de Série #${p.seed}</span>
                <span style="width:18px; height:18px; border-radius:50%; background:${p.color}; display:inline-block;"></span>
            </div>
            <h4 style="font-size:1.15rem; margin-bottom:0.25rem;">${p.name}</h4>
            <p style="font-size:0.84rem; color:var(--text-muted);">
                Registado em: <strong>${activeTournament.title}</strong> (${activeTournament.modality})
            </p>
        `;
        container.appendChild(card);
    }
}

// Calcula orçamento de inscrição, aplica descontos acumuláveis, verifica escalão etário e sugere prémio final
function calculateTournamentBudget() {
    // Leitura dos campos numéricos e checkboxes do simulador
    const captainAge = parseInt(document.getElementById('simCaptainAge').value, 10);
    const teamCount = parseInt(document.getElementById('simTeamCount').value, 10);
    const feePerTeam = parseFloat(document.getElementById('simFeePerTeam').value);
    const isStudent = document.getElementById('simStudentDiscount').checked;
    const isEarlyBird = document.getElementById('simEarlyBird').checked;
    const hasRefereePack = document.getElementById('simRefereePack').checked;

    const resultDiv = document.getElementById('simResultText');

    // Validação dos valores introduzidos
    if (isNaN(captainAge) || isNaN(teamCount) || isNaN(feePerTeam) || teamCount < 2) {
        resultDiv.innerHTML = `<span style="color:#f87171;">⚠️ Por favor, preencha valores numéricos válidos (mínimo 2 equipas).</span>`;
        return;
    }

    // Classificação do escalão etário do capitão com base na idade introduzida
    let ageStatusMessage = "";
    if (captainAge < 18) {
        ageStatusMessage = "⚠️ <strong>Escalão Sub-18 (Menor de Idade):</strong> Requer autorização do encarregado de educação.";
    } else if (captainAge >= 18 && captainAge <= 65) {
        ageStatusMessage = "✅ <strong>Escalão Sénior Validado:</strong> Capitão maior de idade (" + captainAge + " anos).";
    } else {
        ageStatusMessage = "🏅 <strong>Escalão Veteranos / Masters:</strong> Benefício de seguro desportivo incluído.";
    }

    // Cálculo aritmético do total bruto e da percentagem total de descontos aplicáveis
    let grossTotal = teamCount * feePerTeam;
    let discountPercentage = 0;

    if (isStudent === true) {
        discountPercentage = discountPercentage + 20; // -20% Estudante
    }
    if (isEarlyBird === true) {
        discountPercentage = discountPercentage + 10; // -10% Inscrição Antecipada
    }

    const discountAmount = grossTotal * (discountPercentage / 100);
    let finalTotal = grossTotal - discountAmount;

    // Soma taxa fixa de 25€ caso o utilizador inclua o Kit Árbitro & Bolas
    if (hasRefereePack === true) {
        finalTotal = finalTotal + 25;
    }

    // Calcula sugestão de prémio final correspondente a 60% do valor total angariado
    const suggestedPrizePool = (finalTotal * 0.60).toFixed(2);

    // Apresenta o resumo detalhado dentro da caixa 
    resultDiv.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:0.35rem;">
            <div>${ageStatusMessage}</div>
            <div>
                Valor Bruto: <strong>${grossTotal.toFixed(2)}€</strong> | 
                Desconto Aplicado (${discountPercentage}%): <strong style="color:var(--accent-green);">-${discountAmount.toFixed(2)}€</strong> | 
                Total Final: <strong style="font-size:1.15rem; color:var(--accent-green);">${finalTotal.toFixed(2)}€</strong>
            </div>
            <div style="font-size:0.84rem; color:var(--text-muted);">
                🏆 Prémio Sugerido para o Vencedor (60% do pote): <strong>${suggestedPrizePool}€</strong>
            </div>
        </div>
    `;

    showToast("Cálculo de inscrição e descontos efetuado!", "🧮");
}

/* CONTADOR AO VIVO (multimedia.html) E VALIDAÇÃO DE FORMULÁRIO (contactos.html)*/

// Atualiza o marcador rápido de bancada (Casa/Fora) impedindo valores negativos
function updateQuickScore(target, delta) {
    if (target === 'reset') {
        quickScoreHome = 0;
        quickScoreAway = 0;
    } else if (target === 'home') {
        quickScoreHome = Math.max(0, quickScoreHome + delta);
    } else if (target === 'away') {
        quickScoreAway = Math.max(0, quickScoreAway + delta);
    }

    const homeEl = document.getElementById('liveCounterHome');
    const awayEl = document.getElementById('liveCounterAway');
    if (homeEl) homeEl.textContent = quickScoreHome;
    if (awayEl) awayEl.textContent = quickScoreAway;
}

// Valida todos os campos do formulário de contactos
function validateAndSubmitContactForm(event) {
    // Impede o recarregamento padrão da página ao submeter o formulário
    event.preventDefault();

    const name = document.getElementById('contactName').value.trim();
    const email = document.getElementById('contactEmail').value.trim();
    const message = document.getElementById('contactMessage').value.trim();
    const termsAccepted = document.getElementById('contactTerms').checked;
    const feedbackBox = document.getElementById('contactFeedbackBox');

    const interestChecks = document.querySelectorAll('input[name="contactInterest"]:checked');
    const profileRadio = document.querySelector('input[name="contactProfile"]:checked');

    // Torna visível a caixa de feedback de erro ou sucesso
    feedbackBox.style.display = 'block';

    // Validação sequencial com mensagens de erro específicas para cada campo obrigatório
    if (name.length < 3) {
        feedbackBox.style.background = "rgba(239, 68, 68, 0.15)";
        feedbackBox.style.border = "1px solid #ef4444";
        feedbackBox.style.color = "#fca5a5";
        feedbackBox.innerHTML = "❌ <strong>Erro de Validação:</strong> Por favor, introduza o seu nome completo (mínimo 3 caracteres).";
        return;
    } else if (email === "" || !email.includes("@") || !email.includes(".")) {
        feedbackBox.style.background = "rgba(239, 68, 68, 0.15)";
        feedbackBox.style.border = "1px solid #ef4444";
        feedbackBox.style.color = "#fca5a5";
        feedbackBox.innerHTML = "❌ <strong>Erro de Validação:</strong> Introduza um endereço de e-mail válido (ex: aluno@islasantarem.pt).";
        return;
    } else if (interestChecks.length === 0) {
        feedbackBox.style.background = "rgba(239, 68, 68, 0.15)";
        feedbackBox.style.border = "1px solid #ef4444";
        feedbackBox.style.color = "#fca5a5";
        feedbackBox.innerHTML = "❌ <strong>Erro de Validação:</strong> Selecione pelo menos uma funcionalidade de interesse nas Checkboxes.";
        return;
    } else if (message.length < 10) {
        feedbackBox.style.background = "rgba(239, 68, 68, 0.15)";
        feedbackBox.style.border = "1px solid #ef4444";
        feedbackBox.style.color = "#fca5a5";
        feedbackBox.innerHTML = "❌ <strong>Erro de Validação:</strong> A sua mensagem deve conter pelo menos 10 caracteres.";
        return;
    } else if (!termsAccepted) {
        feedbackBox.style.background = "rgba(239, 68, 68, 0.15)";
        feedbackBox.style.border = "1px solid #ef4444";
        feedbackBox.style.color = "#fca5a5";
        feedbackBox.innerHTML = "❌ <strong>Erro de Validação:</strong> Deve aceitar o tratamento dos dados antes de submeter.";
        return;
    } else {
        // Todos os campos são válidos: constrói mensagem personalizada de confirmação
        const selectedInterests = Array.from(interestChecks).map(function (c) { return c.value; }).join(", ");
        const profileLabel = profileRadio ? profileRadio.value : "Utilizador";

        feedbackBox.style.background = "rgba(46, 204, 113, 0.15)";
        feedbackBox.style.border = "1px solid #2ecc71";
        feedbackBox.style.color = "#d1fae5";
        feedbackBox.innerHTML = `
            ✅ <strong>Obrigado pelo seu contacto, ${name}!</strong><br>
            Recebemos o seu pedido com o perfil <em>"${profileLabel}"</em> interessado em: <strong>${selectedInterests}</strong>.
            Enviaremos uma resposta para <u>${email}</u> brevemente!
        `;

        showToast("Formulário validado e enviado com sucesso!", "✉️");
        document.getElementById('contactForm').reset();
    }
}

/* INICIALIZAÇÃO AUTOMÁTICA QUANDO CADA PÁGINA TERMINA DE CARREGAR
   Deteta quais os elementos presentes no DOM para executar apenas a lógica
   da página atualmente aberta */
window.onload = function () {
    // Carrega primeiro o estado guardado no localStorage
    const hasSavedTournament = loadStateFromStorage();

    // Página 1 (index.html): atualiza o contador de quadros/torneios criados
    const statElem = document.getElementById('statTotalCreated');
    if (statElem) {
        statElem.textContent = totalTournamentsCreated;
    }

    // Página 2 (torneios.html): aplica modelo recebido via URL, restaura torneio guardado ou gera o padrão
    if (document.getElementById('participantsEditorGrid')) {
        const params = new URLSearchParams(window.location.search);
        const presetParam = params.get('preset');

        if (presetParam === 'knockout8' || presetParam === 'league6' || presetParam === 'multistage8') {
            applyPresetOnTorneiosPage(presetParam);
        } else if (hasSavedTournament) {
            populateFormFromActiveTournament();
            renderActiveWorkspace();
        } else {
            syncParticipantEditorInputs();
            generateCompetitionFromForm(false);
        }
    }

    // Página 3 (equipas.html): preenche o diretório com os participantes do torneio ativo
    if (document.getElementById('rosterDirectoryGrid')) {
        renderRosterDirectory();
    }
};
