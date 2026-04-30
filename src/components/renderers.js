import { canBidCapot, canCounter, canSurcounter, formatBid, formatCard, getAllowedBidValues, getValidCards, PLAYER_LAYOUT, SUITS, suitByKey, teamLabel, teamOf } from "../game/engine.js";
import { TABLE_STAKES } from "../state/store.js";
import { canAffordStake, getTablePayoutPerWinner } from "../state/economy.js";
import { escapeHtml, formatCurrency, formatDateTime, formatPercent, formatSignedCurrency } from "../utils/format.js";

export function renderLoginScreen(state) {
  const isRegister = state.auth.mode === "register";
  return `
    <main class="auth-shell auth-shell-mobile">
      <section class="panel auth-mobile-card">
        <div class="auth-mobile-hero">
          <span class="auth-kicker">Contrée Mobile V3</span>
          <h1 class="auth-title">Un parcours mobile pensé écran par écran.</h1>
          <p class="auth-text">Accédez à votre espace joueur, puis naviguez ensuite via des overlays plein écran sans scroll.</p>
        </div>

        <div class="auth-switch">
          <button class="${isRegister ? "auth-switch-button" : "auth-switch-button active"}" type="button" data-auth-mode="login">Connexion</button>
          <button class="${isRegister ? "auth-switch-button active" : "auth-switch-button"}" type="button" data-auth-mode="register">Inscription</button>
        </div>

        <form id="auth-form" class="auth-form auth-form-mobile">
          <label class="field">
            <span>Identifiant</span>
            <input name="username" type="text" placeholder="Pseudo ou email" value="${escapeHtml(state.auth.username)}" autocomplete="username" />
            <small class="field-note">La casse n'a pas d'importance pour le pseudo.</small>
          </label>

          ${isRegister ? `
            <label class="field">
              <span>Adresse mail</span>
              <input name="email" type="email" placeholder="nom@exemple.com" value="${escapeHtml(state.auth.email || "")}" autocomplete="email" />
            </label>
          ` : ""}

          <label class="field">
            <span>Mot de passe</span>
            <input name="password" type="password" placeholder="Au moins 4 caractères" value="${escapeHtml(state.auth.password)}" autocomplete="current-password" />
          </label>

          ${isRegister ? `
            <label class="field">
              <span>Confirmer</span>
              <input name="confirmPassword" type="password" placeholder="Répétez le mot de passe" value="${escapeHtml(state.auth.confirmPassword)}" autocomplete="new-password" />
            </label>
          ` : ""}

          ${state.auth.error ? `<div class="form-error">${escapeHtml(state.auth.error)}</div>` : ""}

          <button type="submit" class="primary-cta">${isRegister ? "Créer mon compte" : "Se connecter"}</button>
        </form>

        <div class="auth-mobile-footer">
          <span class="auth-benefit">Local first</span>
        </div>
      </section>
    </main>
  `;
}

export function renderHomeScreen(state, selectors) {
  const displayName = selectors.getDisplayName();
  return `
    <main class="home-shell home-shell-mobile">
      <section class="panel home-mobile-card">
        <div class="home-mobile-topbar">
          <div class="home-mobile-topbar-left">
            <div class="home-menu-anchor">
              <button class="home-top-icon home-menu-trigger" type="button" data-action="toggle-home-menu" aria-label="Menu">
                ${renderUiIcon("menu")}
              </button>
              ${state.homeMenuOpen ? `
                <button class="home-menu-backdrop" type="button" data-action="close-home-menu" aria-label="Fermer le menu"></button>
                <div class="home-menu-dropdown">
                  ${state.user?.isAdmin ? `
                    <button class="home-menu-item" type="button" data-home-overlay="admin">
                      <span class="home-menu-item-icon" aria-hidden="true">${renderUiIcon("admin")}</span>
                      <span>Backoffice</span>
                    </button>
                  ` : ""}
                  <button class="home-menu-item" type="button" data-home-overlay="settings">
                    <span class="home-menu-item-icon" aria-hidden="true">${renderUiIcon("settings")}</span>
                    <span>Configurer</span>
                  </button>
                  <button class="home-menu-item danger" type="button" data-action="logout">
                    <span class="home-menu-item-icon" aria-hidden="true">${renderUiIcon("exit")}</span>
                    <span>Se déconnecter</span>
                  </button>
                </div>
              ` : ""}
            </div>
            <div class="topbar-balance-coin">
              <span class="wallet-coin" aria-hidden="true">${renderUiIcon("coin")}</span>
              <strong>${state.user?.wallet?.balance ?? 0}</strong>
            </div>
          </div>
        </div>

        <div class="home-mobile-hero">
          <h1 class="title">Bonjour ${escapeHtml(displayName)}</h1>
        </div>

        ${state.homeNotice ? `<div class="form-success mobile-inline-message">${escapeHtml(state.homeNotice)}</div>` : ""}

        <div class="home-mobile-footer">
          <div class="home-mobile-footer-card">
            <small>Mode</small>
            <strong>Contrée</strong>
            <span>1 joueur + 3 bots</span>
          </div>
          <div class="home-mobile-footer-card">
            <small>Objectif</small>
            <strong>701</strong>
            <span>Partie rapide</span>
          </div>
        </div>

        <div class="home-mobile-spacer" aria-hidden="true"></div>

        <div class="home-mobile-actions home-mobile-actions-docked">
          <button class="home-mobile-action action-play" data-home-overlay="play" aria-label="Jouer">
            <span class="home-mobile-icon" aria-hidden="true">${renderUiIcon("cards")}</span>
            <span class="home-action-tooltip">Jouer</span>
          </button>
          <button class="home-mobile-action action-leaderboard" data-home-overlay="leaderboard" aria-label="Classement">
            <span class="home-mobile-icon" aria-hidden="true">${renderUiIcon("trophy")}</span>
            <span class="home-action-tooltip">Classement</span>
          </button>
          <button class="home-mobile-action action-account" data-home-overlay="account" aria-label="Mon compte">
            <span class="home-mobile-icon" aria-hidden="true">${renderUiIcon("user")}</span>
            <span class="home-action-tooltip">Mon compte</span>
          </button>
        </div>
      </section>
      ${renderHomeOverlay(state, selectors)}
    </main>
  `;
}

function renderUiIcon(name) {
  if (name === "home") {
    return `
      <svg viewBox="0 0 24 24" class="ui-icon" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 10.5 12 3l9 7.5"></path>
        <path d="M5 9.5V21h14V9.5"></path>
        <path d="M10 21v-6h4v6"></path>
      </svg>
    `;
  }
  if (name === "exit") {
    return `
      <svg viewBox="0 0 24 24" class="ui-icon" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14 4h5v16h-5"></path>
        <path d="M10 12h9"></path>
        <path d="m15 7 5 5-5 5"></path>
        <path d="M4 4h6"></path>
        <path d="M4 20h6"></path>
      </svg>
    `;
  }
  if (name === "menu") {
    return `
      <svg viewBox="0 0 24 24" class="ui-icon" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <path d="M4 7h16"></path>
        <path d="M4 12h16"></path>
        <path d="M4 17h16"></path>
      </svg>
    `;
  }
  if (name === "close") {
    return `
      <svg viewBox="0 0 24 24" class="ui-icon" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M6 6 18 18"></path>
        <path d="M18 6 6 18"></path>
      </svg>
    `;
  }
  if (name === "cards") {
    return `
      <svg viewBox="0 0 24 24" class="ui-icon" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
        <path d="m6 18 3-11"></path>
        <rect x="4.5" y="7.5" width="6.5" height="11" rx="1.8" transform="rotate(-14 4.5 7.5)"></rect>
        <rect x="8.75" y="6.2" width="6.5" height="11.5" rx="1.8" transform="rotate(-4 8.75 6.2)"></rect>
        <rect x="13" y="6.5" width="6.5" height="11.5" rx="1.8" transform="rotate(8 13 6.5)"></rect>
      </svg>
    `;
  }
  if (name === "coin") {
    return `
      <svg viewBox="0 0 24 24" class="ui-icon" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="8"></circle>
        <circle cx="12" cy="12" r="4.4"></circle>
        <path d="M12 9.2v5.6"></path>
        <path d="M10.1 10.5c.3-.7 1.1-1.3 1.9-1.3 1 0 1.8.6 1.8 1.5 0 1.1-1 1.4-1.9 1.7-.9.3-1.9.6-1.9 1.7 0 .9.8 1.5 1.9 1.5.8 0 1.5-.4 1.8-1"></path>
      </svg>
    `;
  }
  if (name === "user") {
    return `
      <svg viewBox="0 0 24 24" class="ui-icon" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="8.3" r="3.2"></circle>
        <path d="M5.5 19.2c1.8-3 4-4.5 6.5-4.5s4.7 1.5 6.5 4.5"></path>
      </svg>
    `;
  }
  if (name === "trophy") {
    return `
      <svg viewBox="0 0 24 24" class="ui-icon" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M8 4h8v3a4 4 0 0 1-8 0z"></path>
        <path d="M8 5H5a2 2 0 0 0 2 2h1"></path>
        <path d="M16 5h3a2 2 0 0 1-2 2h-1"></path>
        <path d="M12 11v4"></path>
        <path d="M9 21h6"></path>
        <path d="M10 15h4l1 3H9z"></path>
      </svg>
    `;
  }
  if (name === "admin") {
    return `
      <svg viewBox="0 0 24 24" class="ui-icon" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 3 5 6v5c0 4.2 2.7 7.9 7 10 4.3-2.1 7-5.8 7-10V6z"></path>
        <path d="m9.5 12 1.7 1.7 3.3-3.4"></path>
      </svg>
    `;
  }
  if (name === "info") {
    return `
      <svg viewBox="0 0 24 24" class="ui-icon" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="9"></circle>
        <path d="M12 10v6"></path>
        <path d="M12 7.2h.01"></path>
      </svg>
    `;
  }
  if (name === "log") {
    return `
      <svg viewBox="0 0 24 24" class="ui-icon" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <path d="M7 6h13"></path>
        <path d="M7 12h13"></path>
        <path d="M7 18h13"></path>
        <path d="M4 6h.01"></path>
        <path d="M4 12h.01"></path>
        <path d="M4 18h.01"></path>
      </svg>
    `;
  }
  if (name === "sound") {
    return `
      <svg viewBox="0 0 24 24" class="ui-icon" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
        <path d="M5 14h3l4 4V6L8 10H5z"></path>
        <path d="M16 9.5a4.5 4.5 0 0 1 0 5"></path>
        <path d="M18.8 7a8 8 0 0 1 0 10"></path>
      </svg>
    `;
  }
  if (name === "settings") {
    return `
      <svg viewBox="0 0 24 24" class="ui-icon" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="2.6"></circle>
        <path d="M19.4 15a1 1 0 0 0 .2 1.1l.1.1a1.8 1.8 0 0 1 0 2.5 1.8 1.8 0 0 1-2.5 0l-.1-.1a1 1 0 0 0-1.1-.2 1 1 0 0 0-.6.9v.3A1.8 1.8 0 0 1 13.6 22h-3.2a1.8 1.8 0 0 1-1.8-1.8v-.2a1 1 0 0 0-.7-.9 1 1 0 0 0-1 .2l-.2.1a1.8 1.8 0 0 1-2.5 0 1.8 1.8 0 0 1 0-2.5l.1-.1a1 1 0 0 0 .2-1.1 1 1 0 0 0-.9-.6h-.3A1.8 1.8 0 0 1 2 13.6v-3.2a1.8 1.8 0 0 1 1.8-1.8h.2a1 1 0 0 0 .9-.7 1 1 0 0 0-.2-1l-.1-.2a1.8 1.8 0 0 1 0-2.5 1.8 1.8 0 0 1 2.5 0l.1.1a1 1 0 0 0 1.1.2h.1a1 1 0 0 0 .6-.9v-.3A1.8 1.8 0 0 1 10.4 2h3.2a1.8 1.8 0 0 1 1.8 1.8v.2a1 1 0 0 0 .7.9 1 1 0 0 0 1-.2l.2-.1a1.8 1.8 0 0 1 2.5 0 1.8 1.8 0 0 1 0 2.5l-.1.1a1 1 0 0 0-.2 1.1v.1a1 1 0 0 0 .9.6h.3A1.8 1.8 0 0 1 22 10.4v3.2a1.8 1.8 0 0 1-1.8 1.8H20a1 1 0 0 0-.9.7z"></path>
      </svg>
    `;
  }
  return `
    <svg viewBox="0 0 24 24" class="ui-icon" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="2.4"></circle>
      <path d="M12 3.5v2.4"></path>
      <path d="M12 18.1v2.4"></path>
      <path d="m5.99 5.99 1.7 1.7"></path>
      <path d="m16.31 16.31 1.7 1.7"></path>
      <path d="M3.5 12h2.4"></path>
      <path d="M18.1 12h2.4"></path>
      <path d="m5.99 18.01 1.7-1.7"></path>
      <path d="m16.31 7.69 1.7-1.7"></path>
    </svg>
  `;
}

export function renderGameScreen(state) {
  const contract = state.play?.contract
    ? `${formatBid(state.play.contract)} x${state.play.contract.multiplier}`
    : state.bidding?.highestBid
      ? formatBid(state.bidding.highestBid)
      : "Enchères";
  const currentHandScore = state.play
    ? [state.play.rawPoints[0] + state.play.teamBelote[0], state.play.rawPoints[1] + state.play.teamBelote[1]]
    : [0, 0];
  return `
    <main class="shell shell-game">
      <section class="panel game-mobile-card">
        <div class="game-mobile-topbar">
          <div class="game-mobile-topbar-left">
            <button class="secondary icon-only-button" data-action="go-home" aria-label="Accueil">${renderUiIcon("home")}</button>
            <div class="game-mobile-heading">
              <strong>Contrée</strong>
              <span>Donne ${state.roundNumber}${state.currentTable ? ` · ${formatCurrency(state.currentTable.stake)}` : ""}</span>
            </div>
          </div>
          <div class="toolbar game-mobile-toolbar">
            <button class="secondary icon-only-button" data-game-overlay="status" aria-label="Infos de manche">${renderUiIcon("info")}</button>
            <button class="secondary icon-only-button" data-game-overlay="log" aria-label="Journal">${renderUiIcon("log")}</button>
            <button class="secondary icon-only-button" data-game-overlay="menu" aria-label="Options">${state.soundEnabled ? renderUiIcon("sound") : renderUiIcon("settings")}</button>
          </div>
        </div>
        <div class="game-mobile-scorestrip">
          <div class="game-score-pill">
            <small>Main</small>
            <strong>${currentHandScore[0]} - ${currentHandScore[1]}</strong>
          </div>
          <div class="game-score-pill">
            <small>Partie</small>
            <strong>${state.matchScores[0]} - ${state.matchScores[1]}</strong>
          </div>
          <div class="game-score-pill game-score-pill-accent">
            <small>Contrat</small>
            <strong>${contract}</strong>
          </div>
        </div>
        <div class="game-mobile-table-shell">
          ${renderTable(state)}
        </div>
        ${renderGameFooter(state)}
      </section>
      ${renderGameOverlay(state)}
    </main>
  `;
}

function renderGameFooter(state) {
  let action = "";

  if (state.phase === "round-end") {
    action = `<button data-action="next-round">Lancer la donne suivante</button>`;
  } else if (state.phase === "match-end") {
    action = `<button data-action="new-match">Choisir une nouvelle table</button>`;
  }

  if (!action) {
    return "";
  }

  return `
    <div class="game-mobile-footer">
      <div class="game-mobile-footer-actions">${action}</div>
    </div>
  `;
}

function renderGameOverlay(state) {
  if (!state.gameOverlay?.type) return "";

  const title =
    state.gameOverlay.type === "status"
      ? "Infos de manche"
      : state.gameOverlay.type === "log"
        ? "Journal"
        : "Options";

  const contract = state.play?.contract
    ? `${formatBid(state.play.contract)} x${state.play.contract.multiplier}`
    : state.bidding?.highestBid
      ? formatBid(state.bidding.highestBid)
      : "Enchères";
  const currentHandScore = state.play
    ? [state.play.rawPoints[0] + state.play.teamBelote[0], state.play.rawPoints[1] + state.play.teamBelote[1]]
    : [0, 0];

  let content = "";

  if (state.gameOverlay.type === "status") {
    content = `
      <div class="overlay-stack">
        <div class="overlay-kpi-grid overlay-kpi-grid-2">
          <div class="overlay-kpi-card">
            <small>Main</small>
            <strong>${currentHandScore[0]} - ${currentHandScore[1]}</strong>
            <span>Vous · Bots</span>
          </div>
          <div class="overlay-kpi-card">
            <small>Partie</small>
            <strong>${state.matchScores[0]} - ${state.matchScores[1]}</strong>
            <span>Objectif ${state.targetScore}</span>
          </div>
          <div class="overlay-kpi-card">
            <small>Contrat</small>
            <strong>${contract}</strong>
            <span>Donne ${state.roundNumber}</span>
          </div>
          <div class="overlay-kpi-card">
            <small>Table</small>
            <strong>${formatCurrency(state.currentTable?.stake ?? 0)}</strong>
            <span>${formatCurrency(state.user?.wallet?.balance ?? 0)} restants</span>
          </div>
        </div>
        <div class="panel overlay-info-card">
          <h3 class="section-title">État de la manche</h3>
          ${renderStatus(state)}
        </div>
      </div>
    `;
  } else if (state.gameOverlay.type === "log") {
    content = `
      <div class="overlay-stack">
        <div class="panel overlay-info-card">
          <h3 class="section-title">Derniers événements</h3>
          <div class="game-log-list">${state.log.slice(0, 18).map((line) => `<div class="log-item">${line}</div>`).join("") || `<p class="hint">Le journal sera alimenté au fil de la donne.</p>`}</div>
        </div>
        <div class="overlay-footnote">Belote, contre, surcontre et score officiel continuent d’être appliqués exactement comme avant.</div>
      </div>
    `;
  } else {
    content = `
      <div class="overlay-stack">
        <div class="overlay-kpi-grid">
          <div class="overlay-kpi-card">
            <small>Solde</small>
            <strong>${formatCurrency(state.user?.wallet?.balance ?? 0)}</strong>
            <span>${state.currentTable ? `Table ${formatCurrency(state.currentTable.stake)}` : "Hors table"}</span>
          </div>
          <div class="overlay-kpi-card">
            <small>Audio</small>
            <strong>${state.soundEnabled ? "Actif" : "Coupé"}</strong>
            <span>Ambiance de table</span>
          </div>
        </div>
        <div class="game-overlay-action-list">
          <button class="secondary" data-action="toggle-sound">${state.soundEnabled ? "Couper le son" : "Activer le son"}</button>
          <button class="secondary" data-action="new-round">Relancer la donne</button>
          <button class="secondary" data-action="new-match">Nouvelle partie</button>
        </div>
        <div class="overlay-footnote">Retour accueil: un match en cours est considéré comme abandonné et la mise reste perdue.</div>
      </div>
    `;
  }

  return `
    <div class="screen-overlay game-screen-overlay">
      <section class="panel screen-overlay-card game-screen-overlay-card" role="dialog" aria-modal="true" aria-label="${title}">
        <div class="screen-overlay-head">
          <div class="screen-overlay-title-group">
            <span class="home-top-icon" aria-hidden="true">${renderUiIcon("home")}</span>
            <h2 class="section-title">${title}</h2>
          </div>
          <button class="secondary icon-only-button" data-action="close-game-overlay" aria-label="Fermer">${renderUiIcon("close")}</button>
        </div>
        <div class="screen-overlay-body">
          ${content}
        </div>
      </section>
    </div>
  `;
}

export function renderModal(state) {
  if (state.modal.type !== "stake") return "";
  return `
    <div class="modal-backdrop" data-action="close-modal">
      <section class="panel modal-card" role="dialog" aria-modal="true" aria-label="Choix de table">
        <h2 class="section-title">Choisir une table</h2>
        <p class="hint">Sélectionnez votre mise en cesterse avant d’entrer en partie.</p>
        <div class="stake-grid">
          ${TABLE_STAKES.map((stake) => {
            const affordable = canAffordStake(state.user?.wallet?.balance ?? 0, stake);
            const totalPot = stake * 4;
            const winnerShare = getTablePayoutPerWinner(stake);
            return `
              <button class="${affordable ? "stake-card" : "stake-card disabled"}" ${affordable ? `data-stake-value="${stake}"` : "disabled"}>
                <strong>${formatCurrency(stake)}</strong>
                <span>Mise par joueur</span>
                <span>Pot table: ${formatCurrency(totalPot)}</span>
                <span>Gain gagnant: ${formatCurrency(winnerShare)}</span>
              </button>
            `;
          }).join("")}
        </div>
        ${state.modal.error ? `<div class="form-error">${escapeHtml(state.modal.error)}</div>` : ""}
        <div class="action-row"><button class="secondary" data-action="close-modal">Annuler</button></div>
      </section>
    </div>
  `;
}

function renderHomeOverlay(state, selectors) {
  if (!state.homeOverlay?.type) return "";
  const overlayLocked = state.homeOverlay.type === "play" && state.matchmaking?.status !== "idle";

  const title =
    state.homeOverlay.type === "play"
      ? "Jouer"
      : state.homeOverlay.type === "leaderboard"
        ? "Classement"
      : state.homeOverlay.type === "admin"
        ? "Admin"
      : state.homeOverlay.type === "account"
        ? "Mon compte"
        : "Configurer";

  const content =
    state.homeOverlay.type === "play"
      ? renderPlayOverlay(state)
      : state.homeOverlay.type === "leaderboard"
        ? renderLeaderboardOverlay(state)
      : state.homeOverlay.type === "admin"
        ? renderAdminOverlay(state)
      : state.homeOverlay.type === "account"
        ? renderAccountOverlay(state, selectors)
        : renderSettingsOverlay(state);

  return `
    <div class="screen-overlay">
      <section class="panel screen-overlay-card" role="dialog" aria-modal="true" aria-label="${title}">
        <div class="screen-overlay-head">
          <div class="screen-overlay-title-group">
            ${overlayLocked
              ? `<span class="home-top-icon home-top-icon-static" aria-hidden="true">${renderUiIcon("cards")}</span>`
              : `<button class="secondary icon-only-button" type="button" data-action="close-home-overlay" aria-label="Retour à l'accueil">${renderUiIcon("home")}</button>`}
            <h2 class="section-title">${title}</h2>
          </div>
          ${overlayLocked
            ? `<span class="home-top-icon home-top-icon-static" aria-hidden="true">${renderUiIcon("log")}</span>`
            : `<button class="secondary icon-only-button" data-action="close-home-overlay" aria-label="Fermer">${renderUiIcon("close")}</button>`}
        </div>
        <div class="screen-overlay-body">
          ${content}
        </div>
      </section>
    </div>
  `;
}

function renderLeaderboardOverlay(state) {
  const leaderboard = state.leaderboard || { entries: [], userEntry: null, updatedAt: null };
  const topThree = leaderboard.entries.slice(0, 3);
  const others = leaderboard.entries.slice(3, 10);
  return `
    <div class="overlay-stack leaderboard-overlay-stack">
      <div class="panel overlay-info-card leaderboard-hero-card">
        <small>Classement serveur</small>
        <strong>Top joueurs Contrée</strong>
        <span>${leaderboard.updatedAt ? `Mise à jour ${formatDateTime(leaderboard.updatedAt)}` : "Le classement sera visible après les premières parties."}</span>
      </div>

      ${leaderboard.userEntry ? `
        <div class="panel overlay-info-card leaderboard-user-card">
          <small>Ta position</small>
          <div class="leaderboard-row leaderboard-row-highlight">
            <div class="leaderboard-rank">#${leaderboard.userEntry.rank}</div>
            <div class="leaderboard-main">
              <strong>${escapeHtml(leaderboard.userEntry.displayName)}</strong>
              <span>${leaderboard.userEntry.wins} victoires · ${leaderboard.userEntry.winRate}% winrate</span>
            </div>
            <div class="leaderboard-score">${leaderboard.userEntry.rankingScore}</div>
          </div>
        </div>
      ` : ""}

      <div class="leaderboard-podium">
        ${topThree.length ? topThree.map((entry, index) => `
          <article class="leaderboard-podium-card leaderboard-podium-${index + 1}">
            <span class="leaderboard-podium-rank">#${entry.rank}</span>
            <strong>${escapeHtml(entry.displayName)}</strong>
            <span>${entry.wins} victoires</span>
            <span>${entry.rankingScore} pts</span>
          </article>
        `).join("") : `<p class="hint">Le classement se remplira dès que plusieurs joueurs auront terminé des parties.</p>`}
      </div>

      <div class="panel overlay-info-card">
        <h3 class="section-title">Top 10</h3>
        <div class="leaderboard-list">
          ${others.length ? others.map((entry) => `
            <article class="leaderboard-row">
              <div class="leaderboard-rank">#${entry.rank}</div>
              <div class="leaderboard-main">
                <strong>${escapeHtml(entry.displayName)}</strong>
                <span>${entry.gamesPlayed} parties · ${entry.wins} victoires · ${entry.netCesterse > 0 ? "+" : ""}${entry.netCesterse} cesterse</span>
              </div>
              <div class="leaderboard-score">${entry.rankingScore}</div>
            </article>
          `).join("") : `<p class="hint">Pas encore assez de résultats pour afficher un top complet.</p>`}
        </div>
      </div>
    </div>
  `;
}

function renderAdminOverlay(state) {
  const admin = state.admin || { overview: null, users: [], recentMatches: [], selectedUser: null, updatedAt: null, gameConfig: null };
  const overview = admin.overview;
  const selectedUser = admin.selectedUser;
  const gameConfig = admin.gameConfig || state.gameConfig;

  return `
    <div class="overlay-stack admin-overlay-stack">
      <div class="panel overlay-info-card admin-hero-card">
        <small>Back-office V1</small>
        <strong>Pilotage joueurs, économie et activité.</strong>
        <span>${admin.updatedAt ? `Mise à jour ${formatDateTime(admin.updatedAt)}` : "Charge le tableau de bord admin."}</span>
        <div class="action-row admin-hero-actions">
          <button class="secondary" data-action="refresh-admin">Actualiser</button>
        </div>
      </div>

      ${overview ? `
        <div class="overlay-kpi-grid overlay-kpi-grid-2 admin-kpi-grid">
          <div class="overlay-kpi-card">
            <small>Joueurs</small>
            <strong>${overview.totalUsers}</strong>
            <span>${overview.activePlayers} actifs · ${overview.adminUsers} admins</span>
          </div>
          <div class="overlay-kpi-card">
            <small>Économie</small>
            <strong>${formatCurrency(overview.totalWalletBalance)}</strong>
            <span>${overview.rewardClaims} rewards distribués</span>
          </div>
          <div class="overlay-kpi-card">
            <small>Parties</small>
            <strong>${overview.totalMatches}</strong>
            <span>${overview.finishedMatches} finies · ${overview.liveMatches} en cours</span>
          </div>
          <div class="overlay-kpi-card">
            <small>Missions</small>
            <strong>${overview.activeMissionDefinitions}</strong>
            <span>missions actives</span>
          </div>
        </div>
      ` : `<div class="panel overlay-info-card"><p class="hint">Chargement du tableau de bord admin...</p></div>`}

      <div class="panel overlay-info-card admin-section-card">
        <div class="admin-section-head">
          <h3 class="section-title">Timer & inactivité</h3>
          <span>Réglage global du jeu</span>
        </div>
        <form id="admin-game-config-form" class="admin-config-form">
          <label class="field">
            <span>Temps par action (secondes)</span>
            <input name="turnTimeLimitSeconds" type="number" min="10" max="120" step="5" value="${gameConfig.turnTimeLimitSeconds}" />
          </label>
          <label class="field">
            <span>Expulsion après</span>
            <input name="maxTimeoutsPerMatch" type="number" min="1" max="10" step="1" value="${gameConfig.maxTimeoutsPerMatch}" />
          </label>
          <div class="action-row">
            <button type="submit">Enregistrer</button>
          </div>
        </form>
      </div>

      <div class="panel overlay-info-card admin-section-card">
        <div class="admin-section-head">
          <h3 class="section-title">Joueurs</h3>
          <span>${admin.users.length} comptes visibles</span>
        </div>
        <div class="admin-user-list">
          ${admin.users.length ? admin.users.map((user) => `
            <button class="admin-user-row ${selectedUser?.id === user.id ? "active" : ""}" data-admin-user-id="${user.id}">
              <div class="admin-user-main">
                <strong>${escapeHtml(user.displayName)}</strong>
                <span>@${escapeHtml(user.username)}${user.isAdmin ? " · admin" : ""}</span>
              </div>
              <div class="admin-user-side">
                <strong>${formatCurrency(user.balance)}</strong>
                <span>${user.gamesPlayed} parties · ${user.wins} victoires</span>
              </div>
            </button>
          `).join("") : `<p class="hint">Aucun joueur à afficher pour le moment.</p>`}
        </div>
      </div>

      ${selectedUser ? `
        <div class="panel overlay-info-card admin-section-card">
          <div class="admin-section-head">
            <h3 class="section-title">${escapeHtml(selectedUser.profile?.pseudo || selectedUser.username)}</h3>
            <span>${selectedUser.isAdmin ? "Compte admin" : "Compte joueur"}</span>
          </div>
          <div class="overlay-kpi-grid overlay-kpi-grid-2 admin-kpi-grid">
            <div class="overlay-kpi-card">
              <small>Solde</small>
              <strong>${formatCurrency(selectedUser.wallet?.balance || 0)}</strong>
              <span>${selectedUser.email || "aucun email"}</span>
            </div>
            <div class="overlay-kpi-card">
              <small>Stats</small>
              <strong>${selectedUser.stats?.gamesPlayed || 0}</strong>
              <span>${selectedUser.stats?.wins || 0} victoires · ${selectedUser.stats?.losses || 0} défaites</span>
            </div>
            <div class="overlay-kpi-card">
              <small>Net</small>
              <strong>${formatSignedCurrency(selectedUser.stats?.netCesterse || 0)}</strong>
              <span>best stake ${formatCurrency(selectedUser.stats?.bestStakeWin || 0)}</span>
            </div>
            <div class="overlay-kpi-card">
              <small>Rewards</small>
              <strong>${selectedUser.rewards?.summary?.claimableCount || 0}</strong>
              <span>${selectedUser.rewards?.summary?.claimedMissionCount || 0}/${selectedUser.rewards?.summary?.totalMissionCount || 0} missions réclamées</span>
            </div>
          </div>

          <div class="admin-detail-grid">
            <div class="admin-detail-panel">
              <h4>Transactions récentes</h4>
              <div class="admin-mini-list">
                ${selectedUser.transactions?.length ? selectedUser.transactions.map((entry) => `
                  <article class="admin-mini-item">
                    <strong>${formatSignedCurrency(entry.amount)}</strong>
                    <span>${escapeHtml(entry.reason)} · ${formatDateTime(entry.createdAt)}</span>
                  </article>
                `).join("") : `<p class="hint">Aucune transaction récente.</p>`}
              </div>
            </div>
            <div class="admin-detail-panel">
              <h4>Parties récentes</h4>
              <div class="admin-mini-list">
                ${selectedUser.history?.length ? selectedUser.history.map((entry) => `
                  <article class="admin-mini-item">
                    <strong>${escapeHtml(entry.resultLabel)} · ${formatCurrency(entry.stake)}</strong>
                    <span>${entry.teamScore}-${entry.opponentScore} · ${formatDateTime(entry.playedAt)}</span>
                  </article>
                `).join("") : `<p class="hint">Aucune partie récente.</p>`}
              </div>
            </div>
          </div>
        </div>
      ` : ""}

      <div class="panel overlay-info-card admin-section-card">
        <div class="admin-section-head">
          <h3 class="section-title">Activité récente</h3>
          <span>Derniers matchs</span>
        </div>
        <div class="admin-mini-list">
          ${admin.recentMatches.length ? admin.recentMatches.map((match) => `
            <article class="admin-mini-item">
              <strong>${escapeHtml(match.gameMode)} · ${formatCurrency(match.stake)}</strong>
              <span>${match.humanPlayers.join(", ") || "Aucun humain"} · ${escapeHtml(match.status)} · ${formatDateTime(match.endedAt || match.startedAt || match.createdAt)}</span>
            </article>
          `).join("") : `<p class="hint">Aucun match récent.</p>`}
        </div>
      </div>
    </div>
  `;
}

function renderPlayOverlay(state) {
  if (state.matchmaking?.status && state.matchmaking.status !== "idle") {
    return renderMatchmakingOverlay(state);
  }

  return `
    <div class="overlay-stack account-overlay-stack">
      <div class="overlay-kpi-grid">
        <div class="overlay-kpi-card">
          <small>Solde</small>
          <strong>${formatCurrency(state.user.wallet.balance)}</strong>
          <span>Disponible immédiatement</span>
        </div>
        <div class="overlay-kpi-card">
          <small>Format</small>
          <strong>701 pts</strong>
          <span>4 joueurs · 3 bots</span>
        </div>
      </div>

      <div class="panel overlay-info-card">
        <h3 class="section-title">Choisir une table</h3>
        ${state.modal.error ? `<div class="form-error">${escapeHtml(state.modal.error)}</div>` : ""}
        ${!state.modal.error && state.homeNotice ? `<div class="form-success">${escapeHtml(state.homeNotice)}</div>` : ""}
        <div class="compact-stake-grid">
          ${TABLE_STAKES.map((stake) => {
            const affordable = canAffordStake(state.user?.wallet?.balance ?? 0, stake);
            return `
              <button
                class="${affordable ? "compact-stake-card" : "compact-stake-card disabled"}"
                data-stake-value="${stake}"
                aria-disabled="${affordable ? "false" : "true"}"
              >
                <strong>${formatCurrency(stake)}</strong>
                <span>${formatCurrency(getTablePayoutPerWinner(stake))} en gain max</span>
                ${affordable ? `<span>Entrer à la table</span>` : `<span>Solde insuffisant</span>`}
              </button>
            `;
          }).join("")}
        </div>
      </div>

      <div class="overlay-footnote">Perdants: mise perdue. Gagnants: 66% de la table partagée.</div>
    </div>
  `;
}

function renderMatchmakingOverlay(state) {
  const matchmaking = state.matchmaking;
  const searching = matchmaking.status === "searching";
  const waitingCopy = searching
    ? "Patiente pendant que nous attribuons les places autour de la table."
    : matchmaking.message;

  return `
    <div class="overlay-stack matchmaking-overlay-stack">
      <div class="panel overlay-info-card matchmaking-hero-card">
        <small>Recherche de table</small>
        <strong>${searching ? "Nous cherchons des joueurs..." : "Table prête"}</strong>
        <span>${escapeHtml(waitingCopy)}</span>
        <div class="chip-row">
          <span class="badge highlight">Table ${formatCurrency(matchmaking.stake || 0)}</span>
          <span class="badge">${searching ? "Attribution en cours" : "4 places attribuées"}</span>
        </div>
      </div>

      <div class="panel overlay-info-card matchmaking-seat-card">
        <h3 class="section-title">Places attribuées</h3>
        <div class="matchmaking-seat-grid">
          ${matchmaking.seats.map((seat) => `
            <article class="matchmaking-seat-item matchmaking-seat-${String(seat.role || "WAITING").toLowerCase()}">
              <small>Place ${seat.seat + 1}</small>
              <strong>${escapeHtml(seat.displayName || "En attente")}</strong>
              <span>${renderSeatRoleLabel(seat)}</span>
            </article>
          `).join("")}
        </div>
      </div>

      <div class="panel overlay-info-card matchmaking-status-card">
        <div class="overlay-kpi-grid overlay-kpi-grid-2">
          <div class="overlay-kpi-card">
            <small>Joueurs trouvés</small>
            <strong>${1 + Number(matchmaking.humansFound || 0)}</strong>
            <span>toi inclus</span>
          </div>
          <div class="overlay-kpi-card">
            <small>Bots ajoutés</small>
            <strong>${matchmaking.botsFilled || 0}</strong>
            <span>${matchmaking.noPlayersFound ? "aucun joueur dispo" : "table complétée"}</span>
          </div>
        </div>
        ${matchmaking.noPlayersFound ? `<div class="form-success matchmaking-info-banner">Aucun joueur disponible n'a été trouvé. La partie démarre contre des bots.</div>` : ""}
      </div>
    </div>
  `;
}

function renderSeatRoleLabel(seat) {
  if (seat.isCurrentUser || seat.role === "YOU") return "Toi";
  if (seat.role === "HUMAN") return "Joueur trouvé";
  if (seat.role === "BOT") return "Bot de complétion";
  return "En attente";
}

function renderRewardsPanel(state) {
  const rewards = state.rewards || { daily: null, missions: [], summary: null };
  const daily = rewards.daily;
  const summary = rewards.summary || {
    claimableCount: 0,
    claimableCesterse: 0,
    missionCompletionRate: 0,
    claimedMissionCount: 0,
    totalMissionCount: (rewards.missions || []).length,
  };

  if (state.user?.authSource !== "api") {
    return `
      <div class="overlay-stack reward-overlay-stack">
        <div class="panel overlay-info-card reward-overview-card">
          <small class="reward-eyebrow">Progression</small>
          <strong>Connecte ton compte serveur pour activer la progression persistante.</strong>
          <span class="reward-subtitle">Bonus quotidien, missions, récompenses et classement resteront synchronisés entre tes appareils.</span>
        </div>
        <div class="panel overlay-info-card reward-info-card">
          <div class="reward-locked-card">
            <strong>Compte local détecté</strong>
            <span>Déconnecte-toi puis reconnecte-toi avec un compte serveur pour activer bonus, missions et progression persistante.</span>
            <button data-action="logout">Se reconnecter</button>
          </div>
        </div>
      </div>
    `;
  }

  const missions = rewards.missions || [];
  const dailyMissions = missions.filter((mission) => mission.period === "DAILY");
  const weeklyMissions = missions.filter((mission) => mission.period === "WEEKLY");

  return `
    <div class="overlay-stack reward-overlay-stack">
      <div class="panel overlay-info-card reward-overview-card">
        <small class="reward-eyebrow">Progression</small>
        <div class="reward-overview-head">
          <div class="reward-overview-copy">
            <strong>${summary.claimableCesterse > 0 ? `${formatCurrency(summary.claimableCesterse)} à récupérer` : "Aucune récompense en attente"}</strong>
            <span class="reward-subtitle">${summary.claimableCount ? `${summary.claimableCount} récompense${summary.claimableCount > 1 ? "s" : ""} prête${summary.claimableCount > 1 ? "s" : ""} à être récupérée${summary.claimableCount > 1 ? "s" : ""}.` : "Continue à jouer pour débloquer le prochain palier."}</span>
          </div>
          <div class="reward-overview-meter">
            <strong>${summary.missionCompletionRate}%</strong>
            <span>missions validées</span>
          </div>
        </div>
        <div class="chip-row reward-summary-chips">
          <span class="badge highlight">${summary.claimedMissionCount}/${summary.totalMissionCount} missions prises</span>
          <span class="badge">${daily?.claimable ? "Bonus du jour prêt" : "Bonus quotidien en recharge"}</span>
        </div>
      </div>

      <div class="panel overlay-info-card reward-info-card reward-daily-panel">
        <div class="reward-card-head">
          <div class="reward-card-copy">
            <small class="reward-eyebrow">Quotidien</small>
            <h3 class="section-title">Bonus quotidien</h3>
          </div>
          ${daily ? `<span class="badge highlight">${formatCurrency(daily.amount)}</span>` : ""}
        </div>
        ${daily ? `
          <div class="reward-daily-card ${daily.claimable ? "claimable" : ""}">
            <strong>${daily.claimable ? "Le bonus du jour est prêt." : "Recharge en cours"}</strong>
            <span>${daily.claimable ? "Réclame maintenant tes cesterse pour relancer ta session." : `Disponible le ${formatDateTime(daily.availableAt)}`}</span>
            <button ${daily.claimable ? `data-action="claim-daily-reward"` : "disabled"}>${daily.claimable ? "Réclamer 400 cesterse" : "Déjà récupéré"}</button>
          </div>
        ` : `<p class="hint">Le bonus quotidien sera disponible dès que la session serveur sera active.</p>`}
      </div>

      ${renderMissionGroup("Missions du jour", "Objectifs rapides pour entretenir le retour quotidien.", dailyMissions)}
      ${renderMissionGroup("Missions de la semaine", "Volume, performance et économie pour la rétention long terme.", weeklyMissions)}
    </div>
  `;
}

function renderMissionGroup(title, subtitle, missions) {
  return `
    <div class="panel overlay-info-card reward-info-card reward-mission-group-card">
      <div class="reward-card-head">
        <div class="reward-card-copy">
          <small class="reward-eyebrow">Missions</small>
          <h3 class="section-title">${title}</h3>
        </div>
      </div>
      <span class="reward-section-subtitle">${subtitle}</span>
      <div class="reward-mission-list">
        ${missions.length ? missions.map((mission) => renderMissionCard(mission)).join("") : `<p class="hint">Aucune mission active pour ce segment.</p>`}
      </div>
    </div>
  `;
}

function renderMissionCard(mission) {
  const progressPercent = Math.round((mission.progressRatio || 0) * 100);
  const stateLabel = mission.claimed ? "Réclamée" : mission.completed ? "Récupérer" : "En cours";
  const rarityLabel = mission.rarity === "epic"
    ? "Épique"
    : mission.rarity === "rare"
      ? "Rare"
      : mission.rarity === "uncommon"
        ? "Élite"
        : "Standard";

  return `
    <article class="reward-mission-item reward-tone-${escapeHtml(mission.accent || "mint")} reward-status-${escapeHtml(mission.status || "active")}">
      <div class="reward-mission-topline">
        <div class="badge-row reward-mission-meta">
          <span class="badge">${escapeHtml(mission.periodLabel || "Mission")}</span>
          <span class="badge reward-rarity-pill reward-rarity-${escapeHtml(mission.rarity || "common")}">${rarityLabel}</span>
        </div>
        <span class="badge highlight">${formatCurrency(mission.rewardAmount)}</span>
      </div>
      <div class="reward-mission-copy">
        <strong>${escapeHtml(mission.title)}</strong>
        <span>${escapeHtml(mission.description)}</span>
      </div>
      <div class="reward-progressbar" aria-hidden="true">
        <span style="width:${progressPercent}%"></span>
      </div>
      <div class="reward-mission-side">
        <span class="reward-mission-progress">${mission.progress}/${mission.target}</span>
        <button ${mission.completed && !mission.claimed ? `data-action="claim-mission-reward" data-mission-id="${mission.id}"` : "disabled"}>
          ${stateLabel}
        </button>
      </div>
    </article>
  `;
}

function renderAccountOverlay(state, selectors) {
  const { profile, stats } = state.user;
  const recentHistory = state.user.history.slice(0, 3);
  const currentTab = state.homeOverlay.tab || "profile";
  return `
    <div class="overlay-stack">
      ${state.auth.error ? `<div class="form-error">${escapeHtml(state.auth.error)}</div>` : ""}
      ${!state.auth.error && state.homeNotice ? `<div class="form-success">${escapeHtml(state.homeNotice)}</div>` : ""}
      <div class="overlay-tabs account-overlay-tabs">
        <button class="${currentTab === "profile" ? "overlay-tab active" : "overlay-tab"}" data-overlay-tab="profile">Profil</button>
        <button class="${currentTab === "stats" ? "overlay-tab active" : "overlay-tab"}" data-overlay-tab="stats">Stats</button>
        <button class="${currentTab === "rewards" ? "overlay-tab active" : "overlay-tab"}" data-overlay-tab="rewards">Récompenses</button>
        <button class="${currentTab === "history" ? "overlay-tab active" : "overlay-tab"}" data-overlay-tab="history">Historique</button>
      </div>

      ${currentTab === "profile" ? `
        <form id="profile-form" class="overlay-form account-profile-form">
          <div class="overlay-profile-head account-profile-head">
            <div class="overlay-profile-avatar">${profile.avatar ? `<img src="${escapeHtml(profile.avatar)}" alt="Avatar du joueur" class="avatar-image" />` : `<span>${selectors.getInitials()}</span>`}</div>
            <div class="overlay-profile-copy">
              <strong>${escapeHtml(profile.pseudo || selectors.getDisplayName())}</strong>
              <span class="account-balance-chip">${formatCurrency(state.user.wallet.balance)}</span>
            </div>
            <label class="mini-upload">
              <span>Avatar</span>
              <input id="avatar-input" type="file" accept="image/*" />
            </label>
          </div>
          <div class="overlay-form-grid">
            <label class="field"><span>Pseudo</span><input name="pseudo" type="text" value="${escapeHtml(profile.pseudo)}" placeholder="Pseudo" /></label>
            <label class="field"><span>Prénom</span><input name="firstName" type="text" value="${escapeHtml(profile.firstName)}" placeholder="Prénom" /></label>
            <label class="field"><span>Email</span><input name="email" type="email" value="${escapeHtml(profile.email)}" placeholder="nom@exemple.com" /></label>
            <label class="field"><span>Pays</span><input name="country" type="text" value="${escapeHtml(profile.country)}" placeholder="France" /></label>
            <label class="field"><span>Ville</span><input name="city" type="text" value="${escapeHtml(profile.city)}" placeholder="Paris" /></label>
          </div>
          <div class="action-row"><button type="submit">Enregistrer</button></div>
        </form>
      ` : ""}

      ${currentTab === "stats" ? `
        <div class="overlay-kpi-grid overlay-kpi-grid-2 account-stats-grid">
          <div class="overlay-kpi-card">
            <small>Parties</small>
            <strong>${stats.gamesPlayed}</strong>
            <span>${stats.wins} victoires · ${stats.losses} défaites</span>
          </div>
          <div class="overlay-kpi-card">
            <small>Winrate</small>
            <strong>${formatPercent(stats.gamesPlayed ? (stats.wins / stats.gamesPlayed) * 100 : 0)}</strong>
            <span>performance globale</span>
          </div>
          <div class="overlay-kpi-card">
            <small>Points</small>
            <strong>${stats.totalPointsFor}</strong>
            <span>${stats.totalPointsAgainst} encaissés</span>
          </div>
          <div class="overlay-kpi-card">
            <small>Net</small>
            <strong>${formatSignedCurrency(stats.netCesterse)}</strong>
            <span>best stake ${formatCurrency(stats.bestStakeWin)}</span>
          </div>
        </div>
      ` : ""}

      ${currentTab === "rewards" ? `
        ${renderRewardsPanel(state)}
      ` : ""}

      ${currentTab === "history" ? `
        <div class="overlay-history-list account-history-list">
          ${recentHistory.length ? recentHistory.map((entry) => `
            <article class="overlay-history-item">
              <strong>${escapeHtml(entry.resultLabel)}</strong>
              <span>${formatCurrency(entry.stake)} · ${entry.teamScore}-${entry.opponentScore}</span>
              <span>${formatSignedCurrency(entry.netChange)}</span>
            </article>
          `).join("") : `<p class="hint">Aucune partie terminée pour le moment.</p>`}
        </div>
      ` : ""}
    </div>
  `;
}

function renderSettingsOverlay(state) {
  const settings = state.user.settings;
  const currentTab = state.homeOverlay.tab || "general";
  return `
    <div class="overlay-stack">
      <div class="overlay-tabs">
        <button class="${currentTab === "general" ? "overlay-tab active" : "overlay-tab"}" data-overlay-tab="general">Général</button>
        <button class="${currentTab === "social" ? "overlay-tab active" : "overlay-tab"}" data-overlay-tab="social">Réseaux</button>
      </div>

      ${currentTab === "general" ? `
        <div class="overlay-stack">
          <div class="setting-row">
            <div><strong>Audio</strong><div class="subtitle">Ambiance sonore de la table.</div></div>
            <button class="secondary" data-action="toggle-sound">${state.soundEnabled ? "Couper" : "Activer"}</button>
          </div>
          <div class="setting-row">
            <div><strong>Langue</strong><div class="subtitle">Prépare la version multilingue.</div></div>
            <select id="language-select" class="settings-select">
              <option value="fr" ${settings.language === "fr" ? "selected" : ""}>Français</option>
              <option value="en" ${settings.language === "en" ? "selected" : ""}>English</option>
              <option value="es" ${settings.language === "es" ? "selected" : ""}>Español</option>
            </select>
          </div>
        </div>
      ` : ""}

      ${currentTab === "social" ? `
        <div class="social-list">
          ${renderSocialButton("facebook", "Facebook", settings.social.facebook)}
          ${renderSocialButton("google", "Google", settings.social.google)}
          ${renderSocialButton("apple", "Apple", settings.social.apple)}
        </div>
      ` : ""}
    </div>
  `;
}

function renderHomePanel(state, selectors) {
  if (state.homePanel === "account") {
    const { profile, stats } = state.user;
    const recentHistory = state.user.history.slice(0, 6);
    const winRate = stats.gamesPlayed ? (stats.wins / stats.gamesPlayed) * 100 : 0;
    const averagePointsFor = stats.gamesPlayed ? Math.round(stats.totalPointsFor / stats.gamesPlayed) : 0;
    const averagePointsAgainst = stats.gamesPlayed ? Math.round(stats.totalPointsAgainst / stats.gamesPlayed) : 0;
    const lastMatch = recentHistory[0] ?? null;
    const bestNet = state.user.history.reduce((best, entry) => Math.max(best, Number(entry.netChange || 0)), 0);
    return `
      <h2 class="section-title">Mon compte</h2>
      <div class="home-stack">
        <section class="panel account-overview">
          <div class="account-overview-head">
            <div>
              <small>Profil joueur</small>
              <h3>${escapeHtml(profile.pseudo || selectors.getDisplayName())}</h3>
              <div class="subtitle">
                ${profile.firstName ? escapeHtml(profile.firstName) : "Prénom non renseigné"}
                ${profile.city || profile.country ? ` · ${escapeHtml([profile.city, profile.country].filter(Boolean).join(", "))}` : ""}
              </div>
            </div>
            <div class="badge-row">
              <span class="badge highlight">${formatCurrency(state.user.wallet.balance)}</span>
              <span class="badge">${stats.gamesPlayed} parties</span>
            </div>
          </div>
          <div class="overview-grid">
            <div class="overview-card">
              <small>Taux de victoire</small>
              <strong>${formatPercent(winRate)}</strong>
              <div class="subtitle">${stats.wins} gains · ${stats.losses} pertes</div>
            </div>
            <div class="overview-card">
              <small>Moyenne de points</small>
              <strong>${averagePointsFor}</strong>
              <div class="subtitle">${averagePointsAgainst} encaissés en moyenne</div>
            </div>
            <div class="overview-card">
              <small>Meilleure perf</small>
              <strong>${formatSignedCurrency(bestNet)}</strong>
              <div class="subtitle">Sur table max ${formatCurrency(stats.bestStakeWin)}</div>
            </div>
            <div class="overview-card">
              <small>Dernière partie</small>
              <strong>${lastMatch ? escapeHtml(lastMatch.resultLabel) : "Aucune"}</strong>
              <div class="subtitle">${lastMatch ? `${formatCurrency(lastMatch.stake)} · ${lastMatch.teamScore}-${lastMatch.opponentScore}` : "Jouez votre première table"}</div>
            </div>
          </div>
        </section>

        <form id="profile-form" class="profile-grid">
          <div class="panel profile-avatar-card">
            <div class="profile-avatar-large">${profile.avatar ? `<img src="${escapeHtml(profile.avatar)}" alt="Avatar du joueur" class="avatar-image" />` : `<span>${selectors.getInitials()}</span>`}</div>
            <label class="field"><span>Photo / avatar</span><input id="avatar-input" type="file" accept="image/*" /></label>
          </div>

          <div class="profile-fields">
            <label class="field"><span>Pseudo</span><input name="pseudo" type="text" value="${escapeHtml(profile.pseudo)}" placeholder="Pseudo visible à table" /></label>
            <label class="field"><span>Prénom</span><input name="firstName" type="text" value="${escapeHtml(profile.firstName)}" placeholder="Prénom" /></label>
            <label class="field"><span>Adresse mail</span><input name="email" type="email" value="${escapeHtml(profile.email)}" placeholder="nom@exemple.com" /></label>
            <label class="field"><span>Pays</span><input name="country" type="text" value="${escapeHtml(profile.country)}" placeholder="France" /></label>
            <label class="field"><span>Ville</span><input name="city" type="text" value="${escapeHtml(profile.city)}" placeholder="Paris" /></label>
            <div class="action-row"><button type="submit">Enregistrer le profil</button></div>
          </div>
        </form>

        <div class="stats-grid">
          <div class="score-card"><small>Cesterse</small><strong>${formatCurrency(state.user.wallet.balance)}</strong><div class="subtitle">Crédit initial 1000, puis 400 chaque jour à 00h30</div></div>
          <div class="score-card"><small>Parties jouées</small><strong>${stats.gamesPlayed}</strong><div class="subtitle">${stats.wins} victoires · ${stats.losses} défaites</div></div>
          <div class="score-card"><small>Points cumulés</small><strong>${stats.totalPointsFor}</strong><div class="subtitle">Pour · ${stats.totalPointsAgainst} contre</div></div>
          <div class="score-card"><small>Résultat net</small><strong>${formatSignedCurrency(stats.netCesterse)}</strong><div class="subtitle">Meilleure table gagnée: ${formatCurrency(stats.bestStakeWin)}</div></div>
        </div>

        <div class="panel history-panel">
          <div class="history-head">
            <div>
              <h3 class="section-title">Historique des parties</h3>
              <div class="subtitle">Vos 6 derniers résultats enregistrés localement.</div>
            </div>
            <span class="badge">${recentHistory.length} entrées</span>
          </div>
          ${
            recentHistory.length
              ? `<div class="history-list">${recentHistory
                  .map(
                    (entry) => `
                      <div class="history-item">
                        <div class="history-main">
                          <div class="history-result-row">
                            <strong>${escapeHtml(entry.resultLabel)}</strong>
                            <span class="badge ${entry.won ? "highlight" : entry.resultLabel === "Abandon" ? "" : ""}">${entry.won ? "Gagné" : entry.resultLabel === "Abandon" ? "Abandon" : "Perdu"}</span>
                          </div>
                          <div class="subtitle">${formatDateTime(entry.playedAt)} · Table ${formatCurrency(entry.stake)}</div>
                          <div class="history-meta">
                            <span class="history-metric">Score ${entry.teamScore} - ${entry.opponentScore}</span>
                            <span class="history-metric">${entry.payout ? `Gain brut ${formatCurrency(entry.payout)}` : "Aucun gain"}</span>
                          </div>
                        </div>
                        <div class="history-side">
                          <span class="badge ${entry.won ? "highlight" : ""}">${formatSignedCurrency(entry.netChange)}</span>
                          <span class="subtitle">${entry.won ? "Equipe victorieuse" : "Equipe battue"}</span>
                        </div>
                      </div>
                    `
                  )
                  .join("")}</div>`
              : `<p class="hint">Aucune partie terminée pour le moment.</p>`
          }
        </div>
      </div>
    `;
  }

  if (state.homePanel === "settings") {
    const settings = state.user.settings;
    return `
      <h2 class="section-title">Configurer</h2>
      <div class="home-stack">
        <div class="setting-row">
          <div><strong>Audio</strong><div class="subtitle">Activer ou couper l’ambiance sonore de la table.</div></div>
          <button class="secondary" data-action="toggle-sound">${state.soundEnabled ? "Couper" : "Activer"}</button>
        </div>
        <div class="setting-row">
          <div><strong>Langue</strong><div class="subtitle">Prépare le futur support multilingue de l’application.</div></div>
          <select id="language-select" class="settings-select">
            <option value="fr" ${settings.language === "fr" ? "selected" : ""}>Français</option>
            <option value="en" ${settings.language === "en" ? "selected" : ""}>English</option>
            <option value="es" ${settings.language === "es" ? "selected" : ""}>Español</option>
          </select>
        </div>
        <div class="panel social-panel">
          <h3 class="section-title">Réseaux sociaux</h3>
          <div class="social-list">
            ${renderSocialButton("facebook", "Facebook", settings.social.facebook)}
            ${renderSocialButton("google", "Google", settings.social.google)}
            ${renderSocialButton("apple", "Apple", settings.social.apple)}
          </div>
        </div>
      </div>
    `;
  }

  return `
    <h2 class="section-title">Jouer</h2>
    <p class="hint">Choisissez une table selon votre mise en cesterse. Les gains et pertes alimentent ensuite vos stats.</p>
    <div class="home-stack">
      <div class="score-grid">
        <div class="score-card"><small>Mode</small><strong>Contrée</strong><div class="subtitle">4 joueurs, 1 humain + 3 bots</div></div>
        <div class="score-card"><small>Solde</small><strong>${formatCurrency(state.user.wallet.balance)}</strong><div class="subtitle">Utilisable pour entrer à une table</div></div>
      </div>
      <div class="panel economy-card">
        <h3 class="section-title">Règles de table</h3>
        <div class="subtitle">Crédit initial: 1000 cesterse. Bonus quotidien: 400 cesterse à 00h30. Les perdants perdent leur mise, les gagnants se partagent 66% de la mise totale de la table.</div>
      </div>
      <div class="action-row"><button data-action="open-stake-modal">Choisir une table</button></div>
    </div>
  `;
}

function renderSocialButton(key, label, connected) {
  return `<button class="${connected ? "home-action active" : "home-action"}" data-social-toggle="${key}">${connected ? "Connecté" : "Connecter"} ${label}</button>`;
}

function renderTable(state) {
  const trick = state.play?.trick ?? [];
  const contract = state.play?.contract ?? null;
  const contractLabel = contract ? `${formatBid(contract)} x${contract.multiplier}` : "Enchères en cours";
  const pulseClass = state.fx.actionPlayer !== null ? `table-pulse-${state.fx.actionPlayer}` : "";
  const trickProgress = state.play ? `Pli ${state.play.completedTricks.length + 1}/8` : "Pli 1/8";
  const currentHandScore = state.play
    ? [state.play.rawPoints[0] + state.play.teamBelote[0], state.play.rawPoints[1] + state.play.teamBelote[1]]
    : [0, 0];
  const sideInfo = state.play
    ? `<span class="table-side-pill">${contractLabel}</span>`
    : `<span class="table-side-pill">${contractLabel}</span>
       <span class="table-side-pill">À parler: ${PLAYER_LAYOUT[state.bidding.turn].label}</span>`;
  const inactivityInfo = state.turnTimer
    ? `<span class="table-side-pill table-side-pill-timer ${state.turnTimer.remainingSeconds <= 5 ? "danger" : ""}">⏱ ${state.turnTimer.remainingSeconds}s · AFK ${state.inactivity.timeoutCount}/${state.gameConfig.maxTimeoutsPerMatch}</span>`
    : "";
  const topRightInfo = `<strong>Main</strong>
       <span>Vous ${currentHandScore[0]} - ${currentHandScore[1]} Bots</span>
       <strong>Partie</strong>
       <span>Vous ${state.matchScores[0]} - ${state.matchScores[1]} Bots</span>`;

  return `
    <div class="table ${pulseClass}">
      <div class="table-aura"></div>
      <div class="table-oval"></div>
      <div class="table-rail"></div>
      <div class="table-top-left-info">
        <span class="table-side-pill">${trickProgress}</span>
        ${inactivityInfo}
      </div>
      <div class="table-side-info">
        ${sideInfo}
      </div>
      <div class="table-topright-info">
        ${topRightInfo}
      </div>
      ${[2, 3, 1, 0].map((player) => renderSeat(state, player)).join("")}
      <div class="table-center">
        <div class="trick-grid">${trick.map((entry) => renderTrickCard(entry)).join("")}</div>
      </div>
      ${renderHandDock(state, true)}
      ${renderAnnouncementOverlay(state)}
    </div>
  `;
}

function renderSeat(state, player) {
  const isDealer = state.dealer === player;
  const isTurn = state.phase === "bidding" ? state.bidding.turn === player : state.play?.turn === player;
  const handCount = state.hands[player]?.length ?? 0;
  const won = state.play ? state.play.tricksWon[teamOf(player)] : 0;
  const highestBid = state.bidding?.highestBid ?? null;
  const seatBid = highestBid?.bidder === player ? formatBid(highestBid) : "";
  const isHuman = player === state.humanSeat;
  const actionPulse = state.fx.actionPlayer === player ? "seat-acting" : "";
  const winnerPulse = state.fx.winnerPlayer === player ? "seat-winner" : "";
  return `
    <div class="player-seat ${PLAYER_LAYOUT[player].seatClass} ${actionPulse} ${winnerPulse}" tabindex="0">
      <div class="player-avatar">${isHuman ? "VO" : player === 2 ? "PA" : "BT"}</div>
      <div class="seat-tags">
        ${isDealer ? `<div class="dealer-chip" aria-label="Donneur" title="Donneur"></div>` : ""}
        ${seatBid ? `<div class="seat-bid">${seatBid}</div>` : ""}
        ${isTurn ? `<div class="turn-marker">${state.phase === "bidding" ? "Parle" : "Joue"}</div>` : ""}
      </div>
      <div class="seat-tooltip">
        <h3>${PLAYER_LAYOUT[player].label}</h3>
        <p>${handCount} carte${handCount > 1 ? "s" : ""} · ${won} pli${won > 1 ? "s" : ""}</p>
      </div>
    </div>
  `;
}

function renderTrickCard(entry) {
  const suit = suitByKey(entry.card.suit);
  const red = entry.card.suit === "hearts" || entry.card.suit === "diamonds" ? "red" : "";
  return `<div class="trick-card ${PLAYER_LAYOUT[entry.player].trickClass}" style="--entry-seq:${entry.seq ?? 0}"><div class="playing-card ${red}"><div class="card-corner"><span class="rank">${entry.card.rank}</span><span class="corner-suit">${suit.symbol}</span></div><span class="suit">${suit.symbol}</span></div></div>`;
}

function renderStatus(state) {
  if (state.phase === "bidding") {
    return `<div class="chip-row">${state.bidding.history.slice(-8).map((event) => `<span class="chip">${PLAYER_LAYOUT[event.player].label}: ${event.label}</span>`).join("") || `<span class="empty-state">Les enchères commencent.</span>`}</div><p class="hint">Les bots évaluent leur main avec une heuristique simple. Vous pouvez passer, enchérir, contrer ou surcontrer selon les règles officielles.</p>`;
  }
  if (state.phase === "round-end" || state.phase === "match-end") {
    return `<div class="chip-row"><span class="chip active">${state.roundSummary.title}</span><span class="chip">Vous: ${state.roundSummary.roundScores[0]} pts</span><span class="chip">Bots: ${state.roundSummary.roundScores[1]} pts</span></div><p class="hint">${state.roundSummary.details}</p>`;
  }
  const belote = state.play.teamBelote;
  const attackTeam = state.play.contract.team;
  const defenseTeam = teamLabel(attackTeam === 0 ? 1 : 0);
  return `<div class="chip-row"><span class="chip">Preneurs: ${teamLabel(attackTeam)}</span><span class="chip">Défense: ${defenseTeam}</span><span class="chip">Belote vous: ${belote[0]}</span><span class="chip">Belote bots: ${belote[1]}</span><span class="chip">Points faits: ${state.play.rawPoints[0]} / ${state.play.rawPoints[1]}</span></div><p class="hint">Les cartes jouables respectent la fourniture, la coupe et la surcoupe. La V1 gère le dix de der, le capot, la belote, le contre et le surcontre.</p>`;
}

function renderBiddingControls(state) {
  const options = getAllowedBidValues(state.humanSeat, state.bidding);
  const counterAllowed = canCounter(state.humanSeat, state.bidding);
  const surcounterAllowed = canSurcounter(state.humanSeat, state.bidding);
  const capotAllowed = canBidCapot(state.humanSeat, state.bidding);
  const selectedValue = state.bidDraft?.value ?? null;
  const selectedSuit = state.bidDraft?.suit ?? null;
  const canConfirm = Boolean(selectedValue && selectedSuit);
  const valueChoices = [...options, ...(capotAllowed ? ["capot"] : [])];
  return `
    <div class="action-row announcement-top-actions">
      <button class="secondary" data-bid-action="pass">Je passe</button>
      ${counterAllowed ? `<button class="warn" data-bid-action="counter">Je contre</button>` : ""}
      ${surcounterAllowed ? `<button class="danger" data-bid-action="surcounter">Je surcontre</button>` : ""}
    </div>
    <div class="announcement-builder">
      <div class="announcement-choice-row announcement-values">
        ${valueChoices
          .map((value) => {
            const active = String(selectedValue) === String(value);
            const label = value === "capot" ? "Capot" : String(value);
            return `<button type="button" class="${active ? "announcement-choice active" : "announcement-choice"}" data-bid-value-choice="${value}">${label}</button>`;
          })
          .join("")}
      </div>
      <div class="announcement-choice-row announcement-suits">
        ${SUITS.map((suit) => {
          const active = selectedSuit === suit.key;
          const redSuit = suit.key === "hearts" || suit.key === "diamonds" ? "announcement-suit-red" : "";
          return `<button type="button" class="${active ? "announcement-suit active" : "announcement-suit"} ${redSuit}" data-bid-suit-choice="${suit.key}" aria-label="${suit.label}">${suit.symbol}</button>`;
        }).join("")}
      </div>
      <div class="announcement-confirm-row">
        <span class="announcement-preview">${selectedValue ? (selectedValue === "capot" ? "Capot" : selectedValue) : "Annonce"}${selectedSuit ? ` ${suitByKey(selectedSuit).symbol}` : ""}</span>
        <button type="button" ${canConfirm ? `data-bid-action="confirm"` : "disabled"}>Valider</button>
      </div>
    </div>
  `;
}

function renderAnnouncementOverlay(state) {
  if (state.phase !== "bidding" || state.bidding.turn !== state.humanSeat) {
    return "";
  }
  return `
    <div class="announcement-layer">
      <section class="announcement-card">
        <div class="announcement-head">
          <strong>Votre annonce</strong>
          <span class="subtitle">Choisissez votre contrat directement sur la table.${state.turnTimer ? ` Temps restant: ${state.turnTimer.remainingSeconds}s.` : ""}</span>
        </div>
        ${renderBiddingControls(state)}
      </section>
    </div>
  `;
}

function renderInlineControls(state) {
  if (state.phase === "round-end") {
    return `<section class="panel controls-panel"><div class="action-row"><button data-action="next-round">Lancer la donne suivante</button></div></section>`;
  }
  if (state.phase === "match-end") {
    return `<section class="panel controls-panel"><div class="action-row"><button data-action="new-match">Choisir une nouvelle table</button></div></section>`;
  }
  if (state.phase === "playing") {
    return `<section class="panel controls-panel"><p class="hint">${state.play.turn === state.humanSeat ? "Touchez une carte visible en bas d'écran pour jouer." : "Les bots jouent. Préparez votre prochain pli."}</p></section>`;
  }
  if (state.phase === "bidding" && state.bidding.turn !== state.humanSeat) {
    return `<section class="panel controls-panel"><p class="hint">Les bots enchérissent. La fenêtre d'annonce apparaîtra au-dessus de la table quand ce sera votre tour.</p></section>`;
  }
  return "";
}

function renderHandDock(state, embedded = false) {
  const humanHand = state.hands[state.humanSeat];
  if (!humanHand.length) {
    return "";
  }
  const validSet = new Set(state.currentValidCards.map((card) => card.id));
  return `
    <section class="hand-dock ${embedded ? "hand-dock-embedded" : ""}">
      ${embedded ? "" : `<div class="hand-dock-head">
        <span class="dock-title">Votre main</span>
        <span class="dock-subtitle">${state.phase === "playing" && state.play.turn === state.humanSeat ? "Touchez une carte pour jouer" : "Cartes visibles en bas de l'écran"}</span>
      </div>`}
      <div class="hand hand-overlap">${humanHand
    .map((card) => {
      const suit = suitByKey(card.suit);
      const red = card.suit === "hearts" || card.suit === "diamonds" ? "red" : "";
      const clickable = state.phase === "playing" && state.play.turn === state.humanSeat;
      const valid = !clickable || validSet.has(card.id);
      return `<button class="hand-card hand-card-overlap ${valid ? "hand-card-valid" : "hand-card-muted"}" style="--hand-index:${humanHand.indexOf(card)}" ${clickable && valid ? `data-card-id="${card.id}"` : ""}><div class="playing-card ${red} ${clickable ? "clickable" : ""} ${valid ? "" : "invalid"}"><div class="card-corner"><span class="rank">${card.rank}</span><span class="corner-suit">${suit.symbol}</span></div><span class="suit">${suit.symbol}</span></div></button>`;
    })
    .join("")}</div>
    </section>
  `;
}
