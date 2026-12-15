// Accueil : commandes de la console et classement.

// ===========================================================================
// Configuration et éléments du menu
// ===========================================================================

// Nombre de joueurs affichés sur une page du classement.
const PAGE_SIZE = 5;

// Données de démonstration conservées pour référence, sans être exécutées.
/*
const demoScores = [
    {
        name: "Bastille",
        score: 23,
    },
    {
        name: "Chartreuse",
        score: 21,
    },
    {
        name: "Belledonne",
        score: 20,
    },
    {
        name: "Vercors",
        score: 18,
    },
    {
        name: "Grenette",
        score: 17,
    },
    {
        name: "Isère",
        score: 15,
    },
    {
        name: "Drac",
        score: 14,
    },
    {
        name: "Mistral",
        score: 12,
    },
    {
        name: "Saint-Bruno",
        score: 11,
    },
    {
        name: "Victor-Hugo",
        score: 9,
    },
];
*/

function $(id) {
    return document.getElementById(id);
}

// Réutilise les libellés accessibles pour les infobulles au survol des boutons.
document.querySelectorAll(".console button[aria-label]").forEach((button) => {
    button.title = button.getAttribute("aria-label");
});

const rounds = $("rounds");
const lights = [...$("rounds-indicator").children];
const roundButtons = [...document.querySelectorAll("[data-step]")];
const pageButtons = [...document.querySelectorAll("[data-page]")];

// Joueurs du classement et numéro de la page courante (0 pour la première).
let players = [];
let page = 0;

// ===========================================================================
// Choix du nombre de manches
// ===========================================================================

// Le salon utilise aussi cet affichage pour montrer son nombre réel de manches.
export function renderRoundLights(count) {
    lights.forEach((light, index) => {
        light.classList.toggle("on", index < count);
    });

    $("rounds-label").value = `${count} MANCHES`;
    $("rounds-indicator").setAttribute("aria-label", `${count} manches`);
}

function changeRounds(step = 0) {
    // Une manche au minimum ; le nombre de voyants fixe le maximum (5).
    const requestedCount = Number(rounds.value) + Number(step);
    const count = Math.max(1, Math.min(lights.length, requestedCount));

    // Le champ caché est lu par main.js lors de la création du salon.
    rounds.value = String(count);
    renderRoundLights(count);

    // Signale les limites sur les boutons qui ajoutent ou retirent une manche.
    roundButtons.forEach((button) => {
        let disabled;

        if (Number(button.dataset.step) < 0) {
            disabled = count === 1;
        } else {
            disabled = count === lights.length;
        }

        button.setAttribute("aria-disabled", String(disabled));
    });
}

// Haut/droite ajoutent une manche ; bas/gauche en retirent une.
document.querySelector(".dpad").onclick = (event) => {
    const button = event.target.closest("[data-step]");

    if (button) {
        changeRounds(button.dataset.step);
    }
};

// Les flèches du clavier fonctionnent aussi lorsque la croix a le focus.
document.querySelector(".dpad").onkeydown = (event) => {
    const stepsByKey = {
        ArrowUp: 1,
        ArrowRight: 1,
        ArrowDown: -1,
        ArrowLeft: -1,
    };
    const step = stepsByKey[event.key];

    if (!step) {
        return;
    }

    event.preventDefault();
    changeRounds(step);
};

// Affiche les voyants et les libellés correspondant à la valeur initiale.
changeRounds();

// ===========================================================================
// Affichage et pagination du classement
// ===========================================================================

function renderScores() {
    const start = page * PAGE_SIZE;
    const body = $("leaderboard-body");

    // Remplace les lignes précédentes par les joueurs de la page demandée.
    body.replaceChildren();
    const visiblePlayers = players.slice(start, start + PAGE_SIZE);

    visiblePlayers.forEach((player, index) => {
        const row = body.insertRow();

        // Le rang continue d'une page à l'autre : 01 à 05, puis 06 à 10, etc.
        const rank = String(start + index + 1).padStart(2, "0");
        const name = player.name;

        // Le classement de l'API utilise le meilleur score enregistré du joueur.
        const score = player.bestScore;
        const values = [rank, name, score];

        values.forEach((value) => {
            const cell = row.insertCell();

            // Affiche les pseudos comme du texte, sans interpréter de HTML.
            cell.textContent = value;
        });
    });

    // Empêche de revenir avant la première page ou de dépasser la dernière.
    pageButtons.forEach((button) => {
        const action = button.dataset.page;

        if (action === "first" || action === "previous") {
            button.disabled = page === 0;
        } else {
            button.disabled = start + PAGE_SIZE >= players.length;
        }
    });

    // Le message d'état n'est visible que si le classement est vide.
    $("leaderboard-status").hidden = players.length > 0;

    if (players.length > 0) {
        const pageCount = Math.ceil(players.length / PAGE_SIZE);
        $("leaderboard-page").value = `Page ${page + 1} / ${pageCount}`;
    } else {
        $("leaderboard-page").value = "";
    }
}

// Les quatre boutons vont à la première, précédente, suivante ou dernière page.
pageButtons.forEach((button) => {
    button.onclick = () => {
        if (players.length === 0) {
            return;
        }

        const lastPage = Math.ceil(players.length / PAGE_SIZE) - 1;
        const destinations = {
            first: 0,
            previous: page - 1,
            next: page + 1,
            last: lastPage,
        };
        const requestedPage = destinations[button.dataset.page];

        page = Math.max(0, Math.min(lastPage, requestedPage));
        renderScores();
    };
});

// Navigation au clavier : flèches, Home pour le début, End pour la fin.
document.querySelector(".page-controls").onkeydown = (event) => {
    const actionsByKey = {
        ArrowUp: "first",
        Home: "first",
        ArrowLeft: "previous",
        ArrowRight: "next",
        ArrowDown: "last",
        End: "last",
    };
    const action = actionsByKey[event.key];

    if (!action) {
        return;
    }

    event.preventDefault();

    const button = pageButtons.find((button) => {
        return button.dataset.page === action;
    });

    button.click();
};

// ===========================================================================
// Chargement des données du classement
// ===========================================================================

async function loadScores() {
    try {
        // Abandonne la requête après 6 secondes si le serveur ne répond pas.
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
        // Retire les résultats et affiche une erreur si le chargement échoue.
        players = [];
        $("leaderboard-status").textContent = "Le classement est momentanément indisponible.";
        renderScores();
    }
}

// Charge le classement dès l'ouverture de la page d'accueil.
loadScores();
