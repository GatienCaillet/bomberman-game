// Accueil : classement chargé depuis l'API, sans modifier les commandes du jeu.

// ===========================================================================
// Configuration et éléments du classement
// ===========================================================================

const PAGE_SIZE = 5;

function $(id) {
    return document.getElementById(id);
}

const pageButtons = [...document.querySelectorAll("#leaderboard-pagination button")];
let players = [];
let page = 0;

// ===========================================================================
// Affichage et pagination, repris du menu frontend-ui
// ===========================================================================

function renderScores() {
    const start = page * PAGE_SIZE;
    const body = $("leaderboard-body");
    body.replaceChildren();

    const visiblePlayers = players.slice(start, start + PAGE_SIZE);

    visiblePlayers.forEach((player, index) => {
        const row = body.insertRow();
        const rank = String(start + index + 1).padStart(2, "0");

        // Les nouvelles parties ont "score" ; les anciennes entrées ont "bestScore".
        const score = player.score ?? player.bestScore;
        const values = [rank, player.name, score];

        values.forEach((value) => {
            const cell = row.insertCell();

            // Les pseudos sont affichés comme du texte, sans interpréter de HTML.
            cell.textContent = value;
        });
    });

    // Les deux boutons respectent les limites du classement.
    pageButtons.forEach((button) => {
        if (Number(button.dataset.page) < 0) {
            button.disabled = page === 0;
        } else {
            button.disabled = start + PAGE_SIZE >= players.length;
        }
    });

    $("leaderboard-status").hidden = players.length > 0;

    if (players.length > 0) {
        const pageCount = Math.ceil(players.length / PAGE_SIZE);
        $("leaderboard-page").value = `Page ${page + 1} / ${pageCount}`;
    } else {
        $("leaderboard-page").value = "";
    }
}

pageButtons.forEach((button) => {
    button.onclick = () => {
        if (players.length === 0) {
            return;
        }

        const lastPage = Math.ceil(players.length / PAGE_SIZE) - 1;
        const requestedPage = page + Number(button.dataset.page);
        page = Math.max(0, Math.min(lastPage, requestedPage));
        renderScores();
    };
});

// ===========================================================================
// Chargement des données
// ===========================================================================

async function loadScores() {
    try {
        // Évite de laisser le chargement en attente si le serveur ne répond pas.
        const response = await fetch("/api/scores", {
            signal: AbortSignal.timeout(6000),
        });

        if (!response.ok) {
            throw new Error("Classement indisponible");
        }

        players = await response.json();

        if (!Array.isArray(players)) {
            throw new Error("Classement invalide");
        }

        $("leaderboard-status").textContent = "Aucun score pour le moment.";
        renderScores();
    } catch {
        players = [];
        $("leaderboard-status").textContent = "Le classement est momentanément indisponible.";
        renderScores();
    }
}

loadScores();
