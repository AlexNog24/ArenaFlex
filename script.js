/* ========================================================================
   DEMONSTRAÇÃO DE VARIÁVEIS (const e let) E TIPOS DE DADOS EM JAVASCRIPT
   - const: constantes cuja referência não muda
   - let: variáveis cujo valor é atualizado ao longo da execução
   - Tipos de dados utilizados: String, Number, Boolean, Array, Object
   ======================================================================== */

// Constante (Array de Strings) com cores vibrantes para os emblemas das equipas
const TEAM_COLORS = [
    "#2ecc71", "#3b82f6", "#f59e0b", "#ef4444",
    "#a855f7", "#14b8a6", "#ec4899", "#eab308",
    "#06b6d4", "#f97316", "#84cc16", "#6366f1",
    "#10b981", "#d946ef", "#fb7185", "#38bdf8"
];

// Constante (Array de Strings) com nomes sugeridos para equipas e jogadores
const DEFAULT_TEAM_NAMES = [
    "Leões de Santarém", "Falcões do Tejo", "União Scalabis", "Académica Ribatejo",
    "Dragões do Vale", "Estrelas da Serra", "Atlético Planalto", "Guerreiros do Sul",
    "Sporting Clube Alfange", "Vitória das Lezírias", "Real Cartaxo", "Juventude Almeirim",
    "Titãs da Ribeira", "Águias de São Bento", "Cometas FC", "Fénix Desportiva"
];

// Mapa de páginas para navegação multi-página
const PAGE_ROUTES = {
    inicio: "index.html",
    torneios: "torneios.html",
    equipas: "equipas.html",
    multimedia: "multimedia.html",
    contactos: "contactos.html"
};

// Chaves de armazenamento local para manter sincronização entre páginas
const STORAGE_KEY_TOURNAMENT = "arenaflex_active_tournament";
const STORAGE_KEY_TOTAL_CREATED = "arenaflex_total_created";

// Variáveis com 'let' (Numbers, Booleans e Objects) para gerir o estado global
let totalTournamentsCreated = 3; // Tipo: Number
let isConfigCollapsed = false;   // Tipo: Boolean
let quickScoreHome = 0;          // Tipo: Number (Contador página Multimédia)
let quickScoreAway = 0;          // Tipo: Number

// Objeto principal que guarda toda a configuração e estado do campeonato ativo
let activeTournament = {
    title: "Campeonato ArenaFlex 2026",      // String
    modality: "Desporto Casual / Livre",     // String
    boardType: "knockout",                   // String: 'knockout' | 'league' | 'multistage'
    participantType: "Equipas",              // String: 'Equipas' | 'Jogadores'
    participantCount: 8,                     // Number
    scoreMode: "points",                     // String: 'points' | 'sets' | 'winonly'
    scoreUnit: "Golos / Pts",                // String
    ptsWin: 3,                               // Number
    ptsDraw: 1,                              // Number
    ptsLoss: 0,                              // Number
    thirdPlaceMatch: true,                   // Boolean
    doubleRoundRobin: false,                 // Boolean
    notes: "Em caso de empate nas eliminatórias, clique na equipa que venceu no desempate.",
    participants: [],                        // Array de Objetos { id, seed, name, color }
    bracketRounds: [],                       // Array de Rondas para Eliminatórias
    thirdPlaceGame: null,                    // Objeto do Jogo de 3º/4º lugar
    leagueMatches: [],                       // Array de Jogos para Liga
    groupsData: null                         // Objeto para Fase de Grupos + Playoff
};

/* ========================================================================
   PERSISTÊNCIA ENTRE PÁGINAS (localStorage)
   ======================================================================== */
function saveStateToStorage() {
    try {
        localStorage.setItem(STORAGE_KEY_TOURNAMENT, JSON.stringify(activeTournament));
        localStorage.setItem(STORAGE_KEY_TOTAL_CREATED, String(totalTournamentsCreated));
    } catch (err) {
        // Ignora silenciosamente se o navegador bloquear localStorage
    }
}

function loadStateFromStorage() {
    try {
        const savedTotal = localStorage.getItem(STORAGE_KEY_TOTAL_CREATED);
        if (savedTotal !== null) {
            const parsedTotal = parseInt(savedTotal, 10);
            if (!isNaN(parsedTotal)) {
                totalTournamentsCreated = parsedTotal;
            }
        }

        const savedTourney = localStorage.getItem(STORAGE_KEY_TOURNAMENT);
        if (savedTourney) {
            const parsed = JSON.parse(savedTourney);
            if (parsed && Array.isArray(parsed.participants) && parsed.participants.length > 0) {
                activeTournament = parsed;
                return true;
            }
        }
    } catch (err) {
        // Ignora silenciosamente erros de leitura/JSON
    }
    return false;
}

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

/* ========================================================================
   1. NAVEGAÇÃO ENTRE PÁGINAS E MENU HAMBURGER RESPONSIVO
   ======================================================================== */
function navigateToPage(pageId) {
    const targetUrl = PAGE_ROUTES[pageId];
    if (targetUrl) {
        window.location.href = targetUrl;
    }
}

function toggleMobileMenu() {
    const navMenu = document.getElementById('navMenu');
    const hamburgerBtn = document.getElementById('hamburgerBtn');
    if (navMenu && hamburgerBtn) {
        navMenu.classList.toggle('active-mobile-menu');
        hamburgerBtn.classList.toggle('open');
    }
}

function showToast(message, icon = "✅") {
    const toast = document.getElementById('toastNotification');
    const toastMsg = document.getElementById('toastMessage');
    const toastIcon = document.getElementById('toastIcon');

    if (!toast || !toastMsg || !toastIcon) return;

    toastMsg.textContent = message;
    toastIcon.textContent = icon;
    toast.style.display = 'flex';

    if (window.toastTimer) {
        clearTimeout(window.toastTimer);
    }
    window.toastTimer = setTimeout(function () {
        toast.style.display = 'none';
    }, 3800);
}

function toggleConfigCollapse() {
    const body = document.getElementById('configPanelBody');
    if (!body) return;

    isConfigCollapsed = !isConfigCollapsed; // Operador lógico NOT (!)

    if (isConfigCollapsed === true) {
        body.style.display = 'none';
    } else {
        body.style.display = 'block';
    }
}

/* ========================================================================
   2. CONFIGURADOR DO CAMPEONATO (Seletores Visuais, Stepper e Participantes)
   ======================================================================== */
function selectBoardType(type) {
    activeTournament.boardType = type;

    // Remove classes de seleção visual dos 3 cartões
    const cardKnockout = document.getElementById('cardType-knockout');
    const cardLeague = document.getElementById('cardType-league');
    const cardMultistage = document.getElementById('cardType-multistage');
    const countInput = document.getElementById('participantCountInput');
    const hintText = document.getElementById('countHintText');

    if (!cardKnockout || !cardLeague || !cardMultistage || !countInput || !hintText) return;

    cardKnockout.className = 'board-card';
    cardLeague.className = 'board-card';
    cardMultistage.className = 'board-card';

    let currentCount = parseInt(countInput.value, 10);

    // Estrutura condicional if...else if...else com operadores de comparação
    if (type === 'knockout') {
        cardKnockout.classList.add('selected-bracket', 'active');
        hintText.textContent = "(Eliminatória: 4, 8 ou 16)";
        // Garante que o número de participantes é 4, 8 ou 16 para árvore perfeita
        if (currentCount !== 4 && currentCount !== 8 && currentCount !== 16) {
            countInput.value = 8;
        }
    } else if (type === 'league') {
        cardLeague.classList.add('selected-league', 'active');
        hintText.textContent = "(Liga: 3 a 12 participantes)";
        if (currentCount < 3 || currentCount > 12) {
            countInput.value = 6;
        }
    } else {
        cardMultistage.classList.add('selected-multistage', 'active');
        hintText.textContent = "(2 Grupos de 4 = 8 participantes)";
        countInput.value = 8;
    }

    syncParticipantEditorInputs();
}

function adjustParticipantCount(delta) {
    const type = activeTournament.boardType;
    const countInput = document.getElementById('participantCountInput');
    if (!countInput) return;

    let currentVal = parseInt(countInput.value, 10);

    if (type === 'knockout') {
        const allowedBrackets = [4, 8, 16];
        let idx = allowedBrackets.indexOf(currentVal);
        if (idx === -1) {
            idx = 1;
        }
        let nextIdx = idx + delta; // Operador aritmético (+)
        if (nextIdx >= 0 && nextIdx < allowedBrackets.length) {
            countInput.value = allowedBrackets[nextIdx];
        } else {
            showToast("Nas eliminatórias diretas pode escolher 4, 8 ou 16 participantes.", "ℹ️");
        }
    } else if (type === 'league') {
        let nextVal = currentVal + delta;
        if (nextVal >= 3 && nextVal <= 12) {
            countInput.value = nextVal;
        } else {
            showToast("Na Liga de Pontos Corridos escolha entre 3 e 12 participantes.", "ℹ️");
        }
    } else {
        showToast("O modo Multi-Fase (Grupos A/B + Playoff) utiliza 8 participantes (2 grupos de 4).", "ℹ️");
        countInput.value = 8;
    }

    syncParticipantEditorInputs();
}

function handleParticipantTypeChange() {
    syncParticipantEditorInputs();
}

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

// Sincroniza a lista de caixas de texto para editar os nomes das equipas/jogadores
function syncParticipantEditorInputs(customParticipants) {
    const countEl = document.getElementById('participantCountInput');
    const grid = document.getElementById('participantsEditorGrid');
    if (!countEl || !grid) return;

    const count = parseInt(countEl.value, 10);
    const radios = document.getElementsByName('participantType');
    let pType = "Equipas";

    for (let r = 0; r < radios.length; r++) {
        if (radios[r].checked) {
            pType = radios[r].value;
        }
    }

    // Preserva nomes já editados pelo utilizador (ou usa lista fornecida ao restaurar estado)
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

    grid.innerHTML = '';

    for (let i = 0; i < count; i++) {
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

    const radios = document.getElementsByName('participantType');
    for (let r = 0; r < radios.length; r++) {
        radios[r].checked = (radios[r].value === activeTournament.participantType);
    }

    selectBoardType(activeTournament.boardType);
    document.getElementById('participantCountInput').value = activeTournament.participantCount;
    syncParticipantEditorInputs(activeTournament.participants);
}

function shuffleParticipantInputs() {
    const grid = document.getElementById('participantsEditorGrid');
    if (!grid) return;

    const nameInputs = Array.from(grid.querySelectorAll('.participant-name-input'));
    const colorInputs = Array.from(grid.querySelectorAll('.color-dot-picker'));

    const combined = nameInputs.map(function (input, index) {
        return {
            name: input.value,
            color: colorInputs[index].value
        };
    });

    // Algoritmo Fisher-Yates para baralhar o sorteio aleatoriamente
    for (let i = combined.length - 1; i > 0; i--) {
        const randomIndex = Math.floor(Math.random() * (i + 1));
        const temp = combined[i];
        combined[i] = combined[randomIndex];
        combined[randomIndex] = temp;
    }

    for (let j = 0; j < combined.length; j++) {
        nameInputs[j].value = combined[j].name;
        colorInputs[j].value = combined[j].color;
    }

    showToast("Posições do sorteio baralhadas aleatoriamente!", "🎲");
}

function resetDefaultParticipantNames() {
    const grid = document.getElementById('participantsEditorGrid');
    if (!grid) return;

    grid.innerHTML = '';
    syncParticipantEditorInputs();
    showToast("Nomes padrão repostos com sucesso.", "🔄");
}

/* ========================================================================
   3. GERAÇÃO DO SORTEIO (BRACKET), LIGA OU MULTI-FASE
   ======================================================================== */
function generateCompetitionFromForm(isUserAction = true) {
    const titleEl = document.getElementById('tourneyTitleInput');
    if (!titleEl) return;

    const titleVal = titleEl.value.trim();
    const modalityVal = document.getElementById('customModalityInput').value.trim();

    // Validação com operadores lógicos e if...else
    if (titleVal === "" || titleVal.length < 3) {
        showToast("Por favor, indique um título válido para o campeonato (mín. 3 letras).", "⚠️");
        titleEl.focus();
        return;
    }

    // Recolhe os participantes personalizados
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

    const radios = document.getElementsByName('participantType');
    let selectedPType = "Equipas";
    for (let r = 0; r < radios.length; r++) {
        if (radios[r].checked) {
            selectedPType = radios[r].value;
        }
    }

    const parsedWin = parseInt(document.getElementById('ptsWinInput').value, 10);
    const parsedDraw = parseInt(document.getElementById('ptsDrawInput').value, 10);
    const parsedLoss = parseInt(document.getElementById('ptsLossInput').value, 10);

    // Atualiza o objeto principal activeTournament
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

    // Constrói a estrutura de jogos conforme o formato escolhido
    if (activeTournament.boardType === 'knockout') {
        buildKnockoutBracketStructure(participantsList);
    } else if (activeTournament.boardType === 'league') {
        buildLeagueRoundRobinStructure(participantsList);
    } else {
        buildMultistageStructure(participantsList);
    }

    if (isUserAction) {
        // Incrementa contador estatístico (Operador aritmético ++)
        totalTournamentsCreated++;
    }

    const statElem = document.getElementById('statTotalCreated');
    if (statElem) {
        statElem.textContent = totalTournamentsCreated;
    }

    saveStateToStorage();
    renderActiveWorkspace();
    renderRosterDirectory();

    if (isUserAction) {
        showToast("Quadro \"" + activeTournament.title + "\" gerado com sucesso!", "🏆");
        const workspace = document.getElementById('tournamentWorkspace');
        if (workspace) {
            workspace.scrollIntoView({ behavior: 'smooth' });
        }
    }
}

/* ------------------------------------------------------------------------
   CONSTRUÇÃO E LÓGICA DE ELIMINATÓRIAS (KNOCKOUT BRACKET)
   ------------------------------------------------------------------------ */
function buildKnockoutBracketStructure(participants) {
    const count = participants.length;
    const totalRounds = Math.log2(count);
    const rounds = [];

    const roundNamesByRemaining = {
        16: "Oitavos-de-Final",
        8: "Quartos-de-Final",
        4: "Meias-Finais",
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

            // Na primeira ronda (r === 0), coloca as equipas sorteadas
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

        matchesInCurrentRound = matchesInCurrentRound / 2;
    }

    activeTournament.bracketRounds = rounds;

    // Configura jogo de 3º e 4º lugar se houver pelo menos Meias-Finais (count >= 4)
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

// Determina o vencedor de um jogo da árvore e passa-o automaticamente à fase seguinte!
function updateBracketMatchScore(roundIndex, matchIndex, slot, value) {
    const match = activeTournament.bracketRounds[roundIndex].matches[matchIndex];
    if (slot === 'A') {
        match.scoreA = value;
    } else {
        match.scoreB = value;
    }

    const numA = parseInt(match.scoreA, 10);
    const numB = parseInt(match.scoreB, 10);

    // Verifica se ambos os scores são números válidos e se existem ambas as equipas
    if (!isNaN(numA) && !isNaN(numB) && match.teamA && match.teamB) {
        if (numA > numB) {
            match.winnerId = match.teamA.id;
        } else if (numB > numA) {
            match.winnerId = match.teamB.id;
        } else {
            // Em caso de empate numérico nas eliminatórias, mantém sem vencedor até desempate ou clique
            match.winnerId = null;
        }
        propagateBracketWinner(roundIndex, matchIndex);
    }

    saveStateToStorage();
    renderActiveWorkspace();
}

// Permite clicar diretamente numa equipa/jogador para o declarar vencedor e passar de fase
function selectBracketWinnerDirectly(roundIndex, matchIndex, side) {
    const match = activeTournament.bracketRounds[roundIndex].matches[matchIndex];
    if (!match.teamA || !match.teamB) {
        showToast("Aguarde que ambas as equipas desta fase estejam apuradas.", "ℹ️");
        return;
    }

    if (side === 'A') {
        match.winnerId = match.teamA.id;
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

// Propaga o vencedor para a ronda seguinte (e o vencido da meia-final para o 3º/4º lugar)
function propagateBracketWinner(roundIndex, matchIndex) {
    const rounds = activeTournament.bracketRounds;
    const currentMatch = rounds[roundIndex].matches[matchIndex];

    let winnerObj = null;
    let loserObj = null;

    if (currentMatch.winnerId && currentMatch.teamA && currentMatch.teamB) {
        if (currentMatch.winnerId === currentMatch.teamA.id) {
            winnerObj = currentMatch.teamA;
            loserObj = currentMatch.teamB;
        } else if (currentMatch.winnerId === currentMatch.teamB.id) {
            winnerObj = currentMatch.teamB;
            loserObj = currentMatch.teamA;
        }
    }

    // Se existir uma ronda seguinte, coloca o vencedor na vaga correspondente
    const nextRoundIndex = roundIndex + 1;
    if (nextRoundIndex < rounds.length) {
        const nextMatchIndex = Math.floor(matchIndex / 2);
        const isFirstSlot = (matchIndex % 2 === 0); // Operador módulo (%)
        const nextMatch = rounds[nextRoundIndex].matches[nextMatchIndex];

        if (isFirstSlot) {
            nextMatch.teamA = winnerObj;
        } else {
            nextMatch.teamB = winnerObj;
        }

        // Se mudarmos um vencedor anterior, limpa o resultado futuro para manter consistência
        nextMatch.winnerId = null;
        nextMatch.scoreA = "";
        nextMatch.scoreB = "";
        propagateBracketWinner(nextRoundIndex, nextMatchIndex);
    }

    // Se esta ronda for a Meia-Final (penúltima ronda) e houver jogo de 3º/4º lugar:
    if (roundIndex === rounds.length - 2 && activeTournament.thirdPlaceGame !== null) {
        if (matchIndex === 0) {
            activeTournament.thirdPlaceGame.teamA = loserObj;
        } else if (matchIndex === 1) {
            activeTournament.thirdPlaceGame.teamB = loserObj;
        }
    }
}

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

/* ------------------------------------------------------------------------
   CONSTRUÇÃO E CÁLCULO DE LIGA (ROUND-ROBIN STANDINGS)
   ------------------------------------------------------------------------ */
function buildLeagueRoundRobinStructure(participants) {
    const matches = [];
    let matchCounter = 1;

    // Gera todos os confrontos (Todos contra Todos)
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

    // Se a opção "Ida e Volta (2 Voltas)" estiver ativa, adiciona os jogos inversos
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

// Calcula a tabela classificativa em tempo real usando operadores aritméticos (+, -, *, /)
function computeStandingsForGroup(participantsSubset, matchesSubset) {
    const tableMap = {};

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

    for (let m = 0; m < matchesSubset.length; m++) {
        const match = matchesSubset[m];
        const sH = parseInt(match.scoreHome, 10);
        const sA = parseInt(match.scoreAway, 10);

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

    // Cálculo aritmético de Diferença de Golos/Pontos e Total de Pontos
    for (let s = 0; s < standingsArray.length; s++) {
        const item = standingsArray[s];
        item.diff = item.scored - item.conceded; // Subtração (-)
        item.points = (item.wins * activeTournament.ptsWin) +
                      (item.draws * activeTournament.ptsDraw) +
                      (item.losses * activeTournament.ptsLoss); // Multiplicação (*) e Adição (+)
    }

    // Ordena por: 1º Pontos, 2º Diferença de Score, 3º Golos Marcados
    standingsArray.sort(function (a, b) {
        if (b.points !== a.points) return b.points - a.points;
        if (b.diff !== a.diff) return b.diff - a.diff;
        return b.scored - a.scored;
    });

    return standingsArray;
}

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

/* ------------------------------------------------------------------------
   CONSTRUÇÃO E LÓGICA MULTI-FASE (FASE DE GRUPOS A/B + PLAYOFF)
   ------------------------------------------------------------------------ */
function buildMultistageStructure(participants) {
    const groupA = participants.slice(0, 4);
    const groupB = participants.slice(4, 8);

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

    // Cria também o Playoff (Meias-Finais e Final) alimentado pelo Top 2 de cada grupo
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

function updateMultistageGroupScore(groupKey, matchIndex, side, val) {
    const matches = (groupKey === 'A')
        ? activeTournament.groupsData.groupAMatches
        : activeTournament.groupsData.groupBMatches;

    if (side === 'home') {
        matches[matchIndex].scoreHome = val;
    } else {
        matches[matchIndex].scoreAway = val;
    }

    // Atualiza automaticamente os apurados para as Meias-Finais com base na classificação dos grupos!
    const standingsA = computeStandingsForGroup(activeTournament.groupsData.groupATeams, activeTournament.groupsData.groupAMatches);
    const standingsB = computeStandingsForGroup(activeTournament.groupsData.groupBTeams, activeTournament.groupsData.groupBMatches);

    const sf1 = activeTournament.bracketRounds[0].matches[0];
    const sf2 = activeTournament.bracketRounds[0].matches[1];

    sf1.teamA = standingsA[0];
    sf1.teamB = standingsB[1];
    sf2.teamA = standingsB[0];
    sf2.teamB = standingsA[1];

    saveStateToStorage();
    renderActiveWorkspace();
}

/* ========================================================================
   4. RENDERIZAÇÃO DA VISÃO GERAL, SORTEIO (BRACKET) E TABELA DE LIGA
   ======================================================================== */
function renderActiveWorkspace() {
    const renderArea = document.getElementById('liveCompetitionRenderArea');
    if (!renderArea) return;

    // Atualiza cabeçalho da competição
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

    const championBanner = document.getElementById('championBanner');
    championBanner.style.display = 'none';

    // Variáveis para calcular as estatísticas da Visão Geral (Overview)
    let totalMatches = 0;
    let completedMatches = 0;
    let totalScoreSum = 0;
    let currentLeaderText = "Em disputa";

    if (activeTournament.boardType === 'knockout') {
        // Contabiliza estatísticas da Eliminatória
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

        // Verifica se a Grande Final já tem vencedor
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
        // Modo Multi-Fase (Grupos A/B + Playoff)
        const gData = activeTournament.groupsData;
        const standingsA = computeStandingsForGroup(gData.groupATeams, gData.groupAMatches);
        const standingsB = computeStandingsForGroup(gData.groupBTeams, gData.groupBMatches);

        const allGroupMatches = gData.groupAMatches.concat(gData.groupBMatches);
        totalMatches = allGroupMatches.length + 3; // 12 jogos de grupo + 2 Meias + 1 Final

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

    // Cálculos aritméticos para a barra de Visão Geral
    const completionPct = totalMatches > 0 ? Math.round((completedMatches / totalMatches) * 100) : 0;
    const avgPerMatch = completedMatches > 0 ? (totalScoreSum / completedMatches).toFixed(1) : "0.0";

    document.getElementById('metricProgress').textContent = `${completionPct}% (${completedMatches}/${totalMatches} Jogos)`;
    document.getElementById('metricTotalScore').textContent = totalScoreSum;
    document.getElementById('metricAvgScore').textContent = avgPerMatch + " / jogo";
    document.getElementById('metricCurrentLeader').textContent = currentLeaderText;
}

// Gera o HTML da Árvore de Eliminatórias (Bracket)
function generateBracketTreeHTML() {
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

        // Se estivermos na coluna da Grande Final e existir jogo de 3º e 4º lugar, mostra-o abaixo da Final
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

// Gera o HTML da Tabela Classificativa e Lista de Jogos da Liga
function generateLeagueViewHTML(standings) {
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

// Gera o HTML do Modo Multi-Fase (Grupos A e B + Playoff)
function generateMultistageViewHTML(standingsA, standingsB) {
    function renderMiniGroupCard(title, groupKey, standings, matches) {
        let rows = '';
        for (let i = 0; i < standings.length; i++) {
            const r = standings[i];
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

/* ========================================================================
   5. FUNÇÕES UTILITÁRIAS: SIMULAR RESULTADOS, LIMPAR E CARREGAR MODELOS
   ======================================================================== */
function autoSimulateRemainingMatches() {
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
                        sA += 1; // Garante um vencedor na eliminatória
                    }
                    match.scoreA = sA;
                    match.scoreB = sB;
                    match.winnerId = (sA > sB) ? match.teamA.id : match.teamB.id;
                    propagateBracketWinner(r, m);
                }
            }
        }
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

function shuffleActiveCompetition() {
    shuffleParticipantInputs();
    generateCompetitionFromForm(true);
}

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

function loadPresetTournament(presetName) {
    // Se já estivermos na página de torneios, aplica diretamente; caso contrário redireciona com parâmetro
    if (document.getElementById('participantsEditorGrid')) {
        applyPresetOnTorneiosPage(presetName);
    } else {
        window.location.href = "torneios.html?preset=" + encodeURIComponent(presetName);
    }
}

/* ========================================================================
   6. DIRETÓRIO DE EQUIPAS & SIMULADOR DE PREÇOS / DESCONTOS / IDADE
   (Cumpre os exemplos explícitos do PDF: Cálculo de preços, descontos e idade)
   ======================================================================== */
function renderRosterDirectory() {
    const container = document.getElementById('rosterDirectoryGrid');
    if (!container) return;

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

function calculateTournamentBudget() {
    // Variáveis let e const com tipos Number e Boolean
    const captainAge = parseInt(document.getElementById('simCaptainAge').value, 10);
    const teamCount = parseInt(document.getElementById('simTeamCount').value, 10);
    const feePerTeam = parseFloat(document.getElementById('simFeePerTeam').value);
    const isStudent = document.getElementById('simStudentDiscount').checked;
    const isEarlyBird = document.getElementById('simEarlyBird').checked;
    const hasRefereePack = document.getElementById('simRefereePack').checked;

    const resultDiv = document.getElementById('simResultText');

    // Estrutura if...else com operadores lógicos (||) e de comparação (<, >) para validar idade e valores
    if (isNaN(captainAge) || isNaN(teamCount) || isNaN(feePerTeam) || teamCount < 2) {
        resultDiv.innerHTML = `<span style="color:#f87171;">⚠️ Por favor, preencha valores numéricos válidos (mínimo 2 equipas).</span>`;
        return;
    }

    // Verificação de idade (Exemplo PDF: Verificação da idade)
    let ageStatusMessage = "";
    if (captainAge < 18) {
        ageStatusMessage = "⚠️ <strong>Escalão Sub-18 (Menor de Idade):</strong> Requer autorização do encarregado de educação.";
    } else if (captainAge >= 18 && captainAge <= 65) {
        ageStatusMessage = "✅ <strong>Escalão Sénior Validado:</strong> Capitão maior de idade (" + captainAge + " anos).";
    } else {
        ageStatusMessage = "🏅 <strong>Escalão Veteranos / Masters:</strong> Benefício de seguro desportivo incluído.";
    }

    // Operadores aritméticos (*, +, -) para cálculo de preços e sistema de descontos
    let grossTotal = teamCount * feePerTeam;
    let discountPercentage = 0;

    if (isStudent === true) {
        discountPercentage = discountPercentage + 20;
    }
    if (isEarlyBird === true) {
        discountPercentage = discountPercentage + 10;
    }

    const discountAmount = grossTotal * (discountPercentage / 100);
    let finalTotal = grossTotal - discountAmount;

    if (hasRefereePack === true) {
        finalTotal = finalTotal + 25;
    }

    // Sugestão de Prize Pool (60% do valor recolhido para o 1º e 2º classificados)
    const suggestedPrizePool = (finalTotal * 0.60).toFixed(2);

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

/* ========================================================================
   7. CONTADOR DE JOGO AO VIVO (PÁGINA MULTIMÉDIA) E VALIDAÇÃO DE FORMULÁRIO
   ======================================================================== */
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

function validateAndSubmitContactForm(event) {
    event.preventDefault();

    const name = document.getElementById('contactName').value.trim();
    const email = document.getElementById('contactEmail').value.trim();
    const message = document.getElementById('contactMessage').value.trim();
    const termsAccepted = document.getElementById('contactTerms').checked;
    const feedbackBox = document.getElementById('contactFeedbackBox');

    const interestChecks = document.querySelectorAll('input[name="contactInterest"]:checked');
    const profileRadio = document.querySelector('input[name="contactProfile"]:checked');

    feedbackBox.style.display = 'block';

    // Estrutura if...else com operadores lógicos (&&, ||, !) e comparação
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
        // Mensagem personalizada ao utilizador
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

/* ========================================================================
   INICIALIZAÇÃO AUTOMÁTICA QUANDO CADA PÁGINA CARREGA
   ======================================================================== */
window.onload = function () {
    const hasSavedTournament = loadStateFromStorage();

    // Página 1: Início — atualiza contador de torneios criados
    const statElem = document.getElementById('statTotalCreated');
    if (statElem) {
        statElem.textContent = totalTournamentsCreated;
    }

    // Página 2: Torneios — aplica preset via URL, restaura torneio guardado ou inicia padrão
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

    // Página 3: Equipas — mostra participantes do campeonato ativo
    if (document.getElementById('rosterDirectoryGrid')) {
        renderRosterDirectory();
    }
};
