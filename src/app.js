import {
  BOT_DELAY,
  createInitialState,
  TRICK_PAUSE_DELAY,
} from "./state/store.js";
import {
  applyDailyCredits,
  clearSession,
  createNewAccount,
  normalizeAccount,
  persistSession,
  promoteAccountToAdmin,
  restoreSession,
  settleForfeitForUser,
  settleMatchForUser,
} from "./state/account.js";
import { canAffordStake, createTableSelection } from "./state/economy.js";
import {
  canCounter,
  canSurcounter,
  cardPoints,
  chooseBotBid,
  chooseBotCard,
  computeRoundScores,
  dealHands,
  determineTrickWinner,
  formatBid,
  formatCard,
  getValidCards,
  nextPlayer,
  otherTeam,
  prepareBeloteState,
  sortHand,
  teamLabel,
  teamOf,
} from "./game/engine.js";
import { renderGameScreen, renderHomeScreen, renderLoginScreen, renderModal } from "./components/renderers.js";
import { formatCurrency, formatSignedCurrency } from "./utils/format.js";
import { playSound, unlockAudio } from "./utils/audio.js";
import { readFileAsDataUrl } from "./utils/file.js";
import { apiClient } from "./services/api-client.js";

const app = document.querySelector("#app");
const state = createInitialState();

const selectors = {
  getDisplayName,
  getInitials,
};

function init() {
  restoreSession(state);
  if (apiClient.backendMode === "api") {
    void syncBootstrapConfig({ renderAfter: false });
  }
  if (state.user) {
    const promoted = state.user.authSource === "api" ? false : promoteAccountToAdmin(state.user);
    if (promoted) {
      state.homeNotice = "Compte admin activé: 50000 cesterce crédités.";
      persistSession(state);
    }
    goToHome();
    if (state.user.authSource === "api") {
      void Promise.all([
        syncServerUserState({ silent: true, renderAfter: false }),
        syncBootstrapConfig({ renderAfter: false }),
      ]).finally(() => render());
    }
  } else {
    state.screen = "login";
    if (apiClient.backendMode === "api" && state.auth.username) {
      state.auth.error = "Ancienne session locale détectée. Reconnecte-toi pour continuer avec le backend.";
    }
    render();
  }
}

function render() {
  document.body.classList.toggle("body-game-active", state.screen === "game");

  if (state.screen === "login") {
    app.innerHTML = `${renderLoginScreen(state)}${renderModal(state)}`;
    bindUI();
    return;
  }

  if (state.screen === "home") {
    app.innerHTML = `${renderHomeScreen(state, selectors)}${renderModal(state)}`;
    bindUI();
    return;
  }

  const currentTrump = state.play?.contract.suit ?? state.bidding?.highestBid?.suit ?? null;
  state.hands[state.humanSeat] = sortHand(state.hands[state.humanSeat], currentTrump);
  state.currentValidCards =
    state.phase === "playing"
      ? getValidCards(state.hands[state.humanSeat], state.play.trick, state.play.contract.suit, state.humanSeat)
      : [];

  app.innerHTML = `${renderGameScreen(state)}${renderModal(state)}`;
  bindUI();
}

function bindUI() {
  const authForm = app.querySelector("#auth-form");
  if (authForm) {
    authForm.addEventListener("submit", (event) => {
      event.preventDefault();
      unlockAudio(state);
      playSound(state, "button");
      const formData = new FormData(authForm);
      submitAuth({
        username: String(formData.get("username") || "").trim(),
        email: String(formData.get("email") || "").trim(),
        password: String(formData.get("password") || "").trim(),
        confirmPassword: String(formData.get("confirmPassword") || "").trim(),
      }).catch((error) => {
        state.auth.error = error.message || "Erreur d'authentification.";
        render();
      });
    });
  }

  app.querySelectorAll("[data-auth-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      unlockAudio(state);
      playSound(state, "button");
      state.auth.mode = button.getAttribute("data-auth-mode");
      state.auth.error = "";
      state.auth.email = "";
      state.auth.password = "";
      state.auth.confirmPassword = "";
      render();
    });
  });

  const profileForm = app.querySelector("#profile-form");
  if (profileForm) {
    profileForm.addEventListener("submit", (event) => {
      event.preventDefault();
      unlockAudio(state);
      playSound(state, "button");
      const formData = new FormData(profileForm);
      saveProfile({
        pseudo: String(formData.get("pseudo") || "").trim(),
        firstName: String(formData.get("firstName") || "").trim(),
        email: String(formData.get("email") || "").trim(),
        country: String(formData.get("country") || "").trim(),
        city: String(formData.get("city") || "").trim(),
      }).catch((error) => {
        state.auth.error = error.message || "Impossible d'enregistrer le profil.";
        render();
      });
    });
  }

  const adminConfigForm = app.querySelector("#admin-game-config-form");
  if (adminConfigForm) {
    adminConfigForm.addEventListener("submit", (event) => {
      event.preventDefault();
      unlockAudio(state);
      playSound(state, "button");
      const formData = new FormData(adminConfigForm);
      saveAdminGameConfig({
        turnTimeLimitSeconds: Number(formData.get("turnTimeLimitSeconds") || state.gameConfig.turnTimeLimitSeconds),
        maxTimeoutsPerMatch: Number(formData.get("maxTimeoutsPerMatch") || state.gameConfig.maxTimeoutsPerMatch),
      }).catch((error) => {
        state.auth.error = error.message || "Impossible d'enregistrer la configuration de jeu.";
        render();
      });
    });
  }

  const avatarInput = app.querySelector("#avatar-input");
  if (avatarInput) {
    avatarInput.addEventListener("change", async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      unlockAudio(state);
      playSound(state, "button");
      const avatarUrl = await readFileAsDataUrl(file);
      if (state.user?.authSource === "api" && state.user?.id) {
        try {
          const result = await apiClient.updateProfile(state.user.id, {
            pseudo: state.user.profile.pseudo,
            firstName: state.user.profile.firstName,
            email: state.user.profile.email,
            country: state.user.profile.country,
            city: state.user.profile.city,
            avatarUrl,
          });
          applyServerProfileSnapshot(result);
          state.homeNotice = "Avatar enregistré côté serveur.";
          persistSession(state);
          render();
          return;
        } catch (error) {
          state.auth.error = error.message || "Impossible d'envoyer l'avatar.";
          render();
          return;
        }
      }
      state.user.profile.avatar = avatarUrl;
      state.homeNotice = "Avatar mis à jour.";
      persistSession(state);
      render();
    });
  }

  const languageSelect = app.querySelector("#language-select");
  if (languageSelect) {
    languageSelect.addEventListener("change", () => {
      state.user.settings.language = languageSelect.value;
      state.homeNotice = `Langue définie sur ${languageSelect.options[languageSelect.selectedIndex].text}.`;
      persistSession(state);
      render();
    });
  }

  app.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.dataset.missionId) {
        state.pendingMissionId = button.dataset.missionId;
      }
      Promise.resolve(handleAction(button.getAttribute("data-action"))).catch((error) => {
        state.homeNotice = "";
        state.auth.error = error.message || "Action impossible.";
        render();
      });
    });
  });

  app.querySelectorAll("[data-home-panel]").forEach((button) => {
    button.addEventListener("click", () => {
      unlockAudio(state);
      playSound(state, "button");
      state.homePanel = button.getAttribute("data-home-panel");
      render();
    });
  });

  app.querySelectorAll("[data-social-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      unlockAudio(state);
      playSound(state, "button");
      const key = button.getAttribute("data-social-toggle");
      state.user.settings.social[key] = !state.user.settings.social[key];
      state.homeNotice = `${state.user.settings.social[key] ? "Connexion" : "Déconnexion"} ${key} enregistrée.`;
      persistSession(state);
      render();
    });
  });

  app.querySelectorAll("[data-stake-value]").forEach((button) => {
    button.addEventListener("click", () => {
      unlockAudio(state);
      playSound(state, "deal");
      enterTable(Number(button.getAttribute("data-stake-value"))).catch((error) => {
        state.modal.error = error.message || "Impossible d'entrer à cette table.";
        render();
      });
    });
  });

  app.querySelectorAll("[data-bid-action]").forEach((button) => {
    button.addEventListener("click", () => {
      unlockAudio(state);
      playSound(state, "button");
      const kind = button.getAttribute("data-bid-action");
      if (kind === "pass") resolveBid({ type: "pass", player: state.humanSeat });
      if (kind === "counter") resolveBid({ type: "counter", player: state.humanSeat });
      if (kind === "surcounter") resolveBid({ type: "surcounter", player: state.humanSeat });
      if (kind === "confirm") {
        if (!state.bidDraft?.value || !state.bidDraft?.suit) return;
        resolveBid({
          type: state.bidDraft.value === "capot" ? "capot" : "bid",
          player: state.humanSeat,
          suit: state.bidDraft.suit,
          value: state.bidDraft.value === "capot" ? "capot" : Number(state.bidDraft.value),
        });
      }
      if (kind === "bid" || kind === "capot") {
        resolveBid({
          type: kind,
          player: state.humanSeat,
          suit: button.getAttribute("data-bid-suit"),
          value: kind === "bid" ? Number(button.getAttribute("data-bid-value")) : "capot",
        });
      }
    });
  });

  app.querySelectorAll("[data-bid-value-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      unlockAudio(state);
      playSound(state, "button");
      state.bidDraft.value = button.getAttribute("data-bid-value-choice");
      render();
    });
  });

  app.querySelectorAll("[data-bid-suit-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      unlockAudio(state);
      playSound(state, "button");
      state.bidDraft.suit = button.getAttribute("data-bid-suit-choice");
      render();
    });
  });

  app.querySelectorAll("[data-card-id]").forEach((button) => {
    button.addEventListener("click", () => {
      unlockAudio(state);
      playCard(state.humanSeat, button.getAttribute("data-card-id"));
    });
  });

  app.querySelectorAll("[data-home-overlay]").forEach((button) => {
    button.addEventListener("click", () => {
      unlockAudio(state);
      playSound(state, "button");
      openHomeOverlay(button.getAttribute("data-home-overlay"));
    });
  });

  app.querySelectorAll("[data-admin-user-id]").forEach((button) => {
    button.addEventListener("click", () => {
      unlockAudio(state);
      playSound(state, "button");
      void syncAdminUserDetail(button.getAttribute("data-admin-user-id"), { silent: false, renderAfter: true });
    });
  });

  app.querySelectorAll("[data-overlay-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      unlockAudio(state);
      playSound(state, "button");
      state.homeOverlay.tab = button.getAttribute("data-overlay-tab");
      render();
    });
  });

  app.querySelectorAll("[data-game-overlay]").forEach((button) => {
    button.addEventListener("click", () => {
      unlockAudio(state);
      playSound(state, "button");
      openGameOverlay(button.getAttribute("data-game-overlay"));
    });
  });
}

async function handleAction(action) {
  if (!action) return;
  if (action !== "close-modal") {
    unlockAudio(state);
  }

  if (action === "new-match") {
    playSound(state, "button");
    if (state.matchResolved || state.phase === "match-end") {
      state.screen = "home";
      state.homePanel = "play";
      openHomeOverlay("play");
      return;
    }
    startMatch();
  }
  if (action === "new-round") {
    playSound(state, "button");
    startRound();
  }
  if (action === "next-round") {
    playSound(state, "button");
    startRound();
  }
  if (action === "toggle-sound") {
    state.soundEnabled = !state.soundEnabled;
    if (state.user) state.user.settings.soundEnabled = state.soundEnabled;
    if (state.soundEnabled) playSound(state, "button");
    persistSession(state);
    render();
  }
  if (action === "open-stake-modal") {
    playSound(state, "button");
    openStakeModal();
  }
  if (action === "close-modal") {
    closeModal();
  }
  if (action === "close-home-overlay") {
    if (state.matchmaking.status !== "idle") {
      return;
    }
    playSound(state, "button");
    closeHomeOverlay();
  }
  if (action === "toggle-home-menu") {
    playSound(state, "button");
    state.homeMenuOpen = !state.homeMenuOpen;
    render();
  }
  if (action === "close-home-menu") {
    state.homeMenuOpen = false;
    render();
  }
  if (action === "close-game-overlay") {
    playSound(state, "button");
    closeGameOverlay();
  }
  if (action === "go-home") {
    playSound(state, "button");
    await forfeitActiveMatchIfNeeded();
    goToHome();
  }
  if (action === "logout") {
    await logout();
  }
  if (action === "claim-daily-reward") {
    await claimDailyReward();
  }
  if (action === "claim-mission-reward") {
    await claimMissionReward(state.pendingMissionId);
  }
  if (action === "refresh-admin") {
    await syncAdminDashboard({ silent: false, renderAfter: true });
  }
}

function startMatch() {
  clearPendingTimer();
  clearTurnTimer();
  state.homeNotice = "";
  state.homeMenuOpen = false;
  state.homeOverlay = { type: null, tab: "profile" };
  state.screen = "game";
  state.gameOverlay = { type: null };
  state.matchScores = [0, 0];
  state.dealer = randomInt(0, 3);
  state.roundNumber = 0;
  state.log = [];
  state.matchResolved = false;
  state.matchStartedAt = new Date().toISOString();
  state.inactivity = { timeoutCount: 0 };
  const matchmakingSummary = buildMatchmakingSummary();
  resetMatchmakingState();
  pushLog("Nouvelle partie en 701 points.");
  if (matchmakingSummary) {
    pushLog(matchmakingSummary);
  }
  startRound();
}

function startRound() {
  clearPendingTimer();
  clearTurnTimer();
  state.bidDraft = { value: null, suit: null };
  state.gameOverlay = { type: null };
  state.roundNumber += 1;
  state.roundSummary = null;
  state.play = null;
  state.phase = "bidding";
  state.hands = dealHands(state.dealer);
  state.bidding = {
    turn: nextPlayer(state.dealer),
    highestBid: null,
    multiplier: 1,
    counterTeam: null,
    passesSinceAction: 0,
    totalPasses: 0,
    history: [],
  };
  state.message = `Donne ${state.roundNumber}. ${getPlayerLabel(state.dealer)} distribue.`;
  pushLog(`Donne ${state.roundNumber}. ${getPlayerLabel(state.dealer)} distribue.`);
  render();
  maybeRunBotTurn();
}

function maybeRunBotTurn() {
  clearPendingTimer();
  clearTurnTimer();
  if (state.phase === "bidding" && state.bidding.turn === state.humanSeat) {
    startHumanTurnTimer("bidding");
    return;
  }
  if (state.phase === "playing" && state.play.turn === state.humanSeat) {
    startHumanTurnTimer("playing");
    return;
  }
  if (state.phase === "bidding" && state.bidding.turn !== state.humanSeat) {
    state.pendingTimer = window.setTimeout(() => {
      resolveBid(chooseBotBid(state.bidding.turn, state.hands[state.bidding.turn], state.bidding));
    }, BOT_DELAY);
  }
  if (state.phase === "playing" && state.play.turn !== state.humanSeat) {
    state.pendingTimer = window.setTimeout(() => {
      const card = chooseBotCard(state.play.turn, state.hands[state.play.turn], state.play);
      playCard(state.play.turn, card.id);
    }, BOT_DELAY);
  }
}

function resolveBid(action) {
  if (state.phase !== "bidding") return;
  clearPendingTimer();
  clearTurnTimer();
  state.bidDraft = { value: null, suit: null };
  const bidding = state.bidding;
  const player = action.player;
  let label = "";

  if (action.type === "pass") {
    bidding.passesSinceAction += 1;
    bidding.totalPasses += 1;
    label = "Passe";
  }
  if (action.type === "bid" || action.type === "capot") {
    bidding.highestBid = {
      bidder: player,
      team: teamOf(player),
      value: action.value,
      suit: action.suit,
      capot: action.type === "capot",
    };
    bidding.multiplier = 1;
    bidding.counterTeam = null;
    bidding.passesSinceAction = 0;
    label = formatBid(bidding.highestBid);
  }
  if (action.type === "counter") {
    bidding.counterTeam = teamOf(player);
    bidding.multiplier = 2;
    bidding.passesSinceAction = 0;
    label = "Contre";
  }
  if (action.type === "surcounter") {
    bidding.multiplier = 4;
    label = "Surcontre";
  }

  bidding.history.push({ player, label });
  registerActionFx(player, `${getPlayerLabel(player)} ${label.toLowerCase()}`);
  playSound(state, action.type === "counter" || action.type === "surcounter" ? "counter" : action.type === "pass" ? "pass" : "bid");
  pushLog(`${getPlayerLabel(player)}: ${label}.`);

  if (!bidding.highestBid && bidding.totalPasses >= 4) {
    pushLog("Tous les joueurs ont passé. Donne blanche.");
    state.message = "Personne n'a pris.";
    state.dealer = nextPlayer(state.dealer);
    startRound();
    return;
  }
  if (action.type === "surcounter" || (bidding.highestBid && bidding.passesSinceAction >= 3)) {
    launchPlay();
    return;
  }

  bidding.turn = nextPlayer(player);
  state.message = `Enchères en cours. ${getPlayerLabel(bidding.turn)} parle.`;
  render();
  maybeRunBotTurn();
}

function launchPlay() {
  const contract = state.bidding.highestBid;
  state.phase = "playing";
  state.play = {
    contract: { ...contract, multiplier: state.bidding.multiplier },
    turn: nextPlayer(state.dealer),
    leader: nextPlayer(state.dealer),
    trick: [],
    completedTricks: [],
    tricksWon: [0, 0],
    rawPoints: [0, 0],
    teamBelote: [0, 0],
    beloteState: prepareBeloteState(state.hands, contract.suit),
    lastWinner: null,
  };
  state.message = `${teamLabel(contract.team)} joue ${formatBid(contract)} x${state.bidding.multiplier}.`;
  pushLog(`Contrat final: ${formatBid(contract)} x${state.bidding.multiplier}.`);
  registerActionFx(contract.bidder, `Contrat final ${formatBid(contract)} x${state.bidding.multiplier}`);
  playSound(state, "deal");
  render();
  maybeRunBotTurn();
}

function playCard(player, cardId) {
  if (state.phase !== "playing" || state.play.turn !== player) return;
  const hand = state.hands[player];
  const card = hand.find((item) => item.id === cardId);
  if (!card) return;
  const valid = getValidCards(hand, state.play.trick, state.play.contract.suit, player);
  if (!valid.some((item) => item.id === cardId)) return;

  clearPendingTimer();
  clearTurnTimer();
  state.hands[player] = state.hands[player].filter((entry) => entry.id !== cardId);
  handleBelote(player, card);
  state.play.trick.push({ player, card, seq: ++state.cardSequence });
  registerActionFx(player, `${getPlayerLabel(player)} pose ${formatCard(card)}`);
  playSound(state, "card");
  pushLog(`${getPlayerLabel(player)} joue ${formatCard(card)}.`);

  if (state.play.trick.length === 4) {
    render();
    state.pendingTimer = window.setTimeout(() => {
      closeTrick();
    }, TRICK_PAUSE_DELAY);
    return;
  }
  state.play.turn = nextPlayer(player);
  state.message = `${getPlayerLabel(state.play.turn)} doit jouer.`;
  render();
  maybeRunBotTurn();
}

function handleBelote(player, card) {
  const belote = state.play.beloteState[player];
  if (!belote?.active || !["Q", "K"].includes(card.rank)) return;
  if (!belote.first) {
    belote.first = card.rank;
    pushLog(`${getPlayerLabel(player)} annonce Belote.`);
    return;
  }
  if (!belote.announced && belote.first !== card.rank) {
    belote.announced = true;
    state.play.teamBelote[teamOf(player)] = 20;
    pushLog(`${getPlayerLabel(player)} annonce Rebelote.`);
  }
}

function closeTrick() {
  clearTurnTimer();
  const trick = [...state.play.trick];
  const winner = determineTrickWinner(trick, state.play.contract.suit);
  const winnerTeam = teamOf(winner.player);
  const points = trick.reduce((sum, entry) => sum + cardPoints(entry.card, state.play.contract.suit), 0);
  state.play.rawPoints[winnerTeam] += points;
  state.play.tricksWon[winnerTeam] += 1;
  state.play.completedTricks.push(trick);
  state.play.trick = [];
  state.play.turn = winner.player;
  state.play.leader = winner.player;
  state.play.lastWinner = winner.player;
  state.fx.winnerPlayer = winner.player;

  registerActionFx(winner.player, `${getPlayerLabel(winner.player)} prend le pli`);
  playSound(state, "trick");
  pushLog(`${getPlayerLabel(winner.player)} remporte le pli (${points} points).`);

  if (state.play.completedTricks.length === 8) {
    finishRound();
    return;
  }
  state.message = `${getPlayerLabel(winner.player)} entame le pli suivant.`;
  render();
  maybeRunBotTurn();
}

function finishRound() {
  clearTurnTimer();
  const attackTeam = state.play.contract.team;
  const defenseTeam = otherTeam(attackTeam);
  const capot = state.play.tricksWon[attackTeam] === 8 || state.play.tricksWon[defenseTeam] === 8;
  const lastWinnerTeam = teamOf(state.play.lastWinner);
  state.play.rawPoints[lastWinnerTeam] += capot ? 100 : 10;

  const attackTotal = state.play.rawPoints[attackTeam] + state.play.teamBelote[attackTeam];
  const defenseTotal = state.play.rawPoints[defenseTeam] + state.play.teamBelote[defenseTeam];
  const success = state.play.contract.capot ? state.play.tricksWon[attackTeam] === 8 : attackTotal >= state.play.contract.value;
  const roundScores = computeRoundScores({
    contract: state.play.contract,
    success,
    rawPoints: [...state.play.rawPoints],
    belote: [...state.play.teamBelote],
    capot,
  });

  state.matchScores[0] += roundScores[0];
  state.matchScores[1] += roundScores[1];
  state.phase = didTeamWinMatch() ? "match-end" : "round-end";
  state.roundSummary = {
    title: success ? "Contrat réussi" : "Contrat chuté",
    roundScores,
    details: `${teamLabel(attackTeam)} avait ${formatBid(state.play.contract)} x${state.play.contract.multiplier}. Total fait: ${attackTotal} à ${defenseTotal}.`,
  };
  state.message = `${state.roundSummary.title}. ${roundScores[0]} / ${roundScores[1]} points de manche.`;
  registerActionFx(state.play.lastWinner, state.roundSummary.title);
  playSound(state, state.phase === "match-end" ? "victory" : "roundEnd");
  pushLog(state.message);

  if (state.phase === "match-end" && !state.matchResolved) {
    settleCurrentMatch();
  }
  if (state.phase === "round-end") {
    state.dealer = nextPlayer(state.dealer);
  }
  render();
}

function didTeamWinMatch() {
  const [teamA, teamB] = state.matchScores;
  if (teamA < state.targetScore && teamB < state.targetScore) return false;
  if (teamA === teamB) return false;
  return true;
}

async function submitAuth({ username, email, password, confirmPassword }) {
  state.auth.username = username;
  state.auth.email = email;
  state.auth.password = password;
  state.auth.confirmPassword = confirmPassword;
  state.auth.error = "";

  if (!username) {
    state.auth.error = "Veuillez saisir votre identifiant.";
    render();
    return;
  }
  if (password.length < 4) {
    state.auth.error = "Le mot de passe doit contenir au moins 4 caractères.";
    render();
    return;
  }

  if (apiClient.backendMode === "api") {
    if (state.auth.mode === "register" && password !== confirmPassword) {
      state.auth.error = "Les mots de passe ne correspondent pas.";
      render();
      return;
    }

    try {
      const result =
        state.auth.mode === "login"
          ? await apiClient.login({ username, password })
          : await apiClient.register({ username, email, password });

      state.user = normalizeAccount(
        {
          ...result.user,
          authSource: "api",
        },
        result.user?.username || username
      );
      state.soundEnabled = state.user.settings.soundEnabled;
      state.auth.email = "";
      state.auth.confirmPassword = "";
      await syncServerUserState({ silent: true, renderAfter: false });
      state.homeNotice =
        state.auth.mode === "register"
          ? `Compte créé côté serveur: ${formatCurrency(state.user.wallet.balance)} crédités.`
          : "Connexion serveur réussie.";
      await syncBootstrapConfig({ renderAfter: false });
      persistSession(state);
      goToHome();
      return;
    } catch (error) {
      state.auth.error = error.message || "Impossible de joindre l'API.";
      render();
      return;
    }
  }

  const existingAccount = state.accounts[username];
  if (state.auth.mode === "login") {
    if (!existingAccount) {
      state.auth.error = "Aucun compte trouvé avec cet identifiant.";
      render();
      return;
    }
    state.user = normalizeAccount(structuredClone(existingAccount), username);
    const granted = applyDailyCredits(state.user);
    state.soundEnabled = state.user.settings.soundEnabled;
    state.auth.error = "";
    state.auth.email = "";
    state.auth.confirmPassword = "";
    state.homeNotice = granted ? `${formatCurrency(granted)} crédités automatiquement.` : "Connexion réussie.";
    persistSession(state);
    goToHome();
    return;
  }

  if (existingAccount) {
    state.auth.error = "Un compte existe déjà avec cet identifiant.";
    render();
    return;
  }
  if (password !== confirmPassword) {
    state.auth.error = "Les mots de passe ne correspondent pas.";
    render();
    return;
  }

  state.user = createNewAccount(username);
  state.soundEnabled = state.user.settings.soundEnabled;
  state.auth.error = "";
  state.auth.email = "";
  state.auth.confirmPassword = "";
  state.homeNotice = "Compte créé: 1000 cesterse crédités.";
  persistSession(state);
  goToHome();
}

async function saveProfile(profile) {
  if (state.user?.authSource === "api" && state.user?.id) {
    try {
      const result = await apiClient.updateProfile(state.user.id, {
        pseudo: profile.pseudo,
        firstName: profile.firstName,
        email: profile.email,
        country: profile.country,
        city: profile.city,
      });
      applyServerProfileSnapshot(result);
      await syncServerUserState({ silent: true, renderAfter: false });
      state.homeNotice = "Profil enregistré côté serveur.";
      persistSession(state);
      render();
      return;
    } catch (error) {
      state.homeNotice = "";
      state.auth.error = error.message || "Impossible d'enregistrer le profil.";
      render();
      return;
    }
  }

  state.user.profile = { ...state.user.profile, ...profile };
  state.homeNotice = "Profil enregistré.";
  persistSession(state);
  render();
}

function goToHome() {
  clearPendingTimer();
  clearTurnTimer();
  state.screen = "home";
  state.homeMenuOpen = false;
  state.homeOverlay = { type: null, tab: "profile" };
  state.gameOverlay = { type: null };
  resetMatchmakingState();
  if (state.user) {
    if (state.user.authSource !== "api") {
      const granted = applyDailyCredits(state.user);
      if (granted) state.homeNotice = `${formatCurrency(granted)} crédités automatiquement.`;
    }
    persistSession(state);
  }
  state.message = "";
  render();
}

async function logout() {
  clearPendingTimer();
  clearTurnTimer();
  playSound(state, "pass");
  await forfeitActiveMatchIfNeeded();
  state.user = null;
  state.screen = "login";
  state.auth.mode = "login";
  state.auth.password = "";
  state.auth.confirmPassword = "";
  state.auth.error = "";
  state.currentTable = null;
  state.modal = { type: null, error: "" };
  state.homeMenuOpen = false;
  state.homeOverlay = { type: null, tab: "profile" };
  state.gameOverlay = { type: null };
  resetMatchmakingState();
  clearSession();
  render();
}

function openStakeModal() {
  state.homeMenuOpen = false;
  state.modal = { type: "stake", error: "" };
  render();
}

function closeModal() {
  state.modal = { type: null, error: "" };
  render();
}

function openHomeOverlay(type) {
  const defaultTab =
    type === "account"
      ? "profile"
      : type === "settings"
        ? "general"
        : type === "leaderboard"
          ? "global"
          : type === "admin"
            ? "dashboard"
            : "tables";
  state.homeMenuOpen = false;
  state.homeOverlay = { type, tab: defaultTab };
  if (type === "leaderboard") {
    void syncLeaderboard({ silent: true, renderAfter: true });
  }
  if (type === "admin") {
    void syncAdminDashboard({ silent: true, renderAfter: true });
  }
  render();
}

function closeHomeOverlay() {
  if (state.matchmaking.status !== "idle") {
    return;
  }
  state.homeMenuOpen = false;
  state.homeOverlay = { type: null, tab: "profile" };
  render();
}

function openGameOverlay(type) {
  state.gameOverlay = { type };
  render();
}

function closeGameOverlay() {
  state.gameOverlay = { type: null };
  render();
}

async function enterTable(stake) {
  if (!canAffordStake(state.user?.wallet?.balance ?? 0, stake)) {
    state.modal.error = "Solde insuffisant pour cette table.";
    state.homeNotice = "Solde insuffisant pour cette table.";
    render();
    return;
  }

  if (state.user?.authSource === "api" && !state.user?.id) {
    state.homeNotice = "Session serveur incomplète. Déconnecte-toi puis reconnecte-toi.";
    render();
    return;
  }

  if (state.user?.authSource === "api" && state.user?.id) {
    try {
      const result = await apiClient.createMatch(state.user.id, { stake });
      state.currentTable = result.table;
      state.user.wallet = {
        ...state.user.wallet,
        balance: Number(result.wallet?.balance ?? state.user.wallet.balance),
        lastDailyCreditAt: result.wallet?.lastDailyCreditAt || state.user.wallet.lastDailyCreditAt,
      };
      state.modal = { type: null, error: "" };
      state.homeNotice = "";
      persistSession(state);
      await beginMatchmaking({
        stake,
        matchId: result.table.matchId,
        authSource: "api",
      });
      return;
    } catch (error) {
      const message = error.message || "Impossible de créer le match côté serveur.";
      state.modal.error = message;
      state.homeNotice = message;
      render();
      return;
    }
  }

  state.user.wallet.balance -= stake;
  state.currentTable = createTableSelection(stake);
  state.modal = { type: null, error: "" };
  state.homeNotice = "";
  persistSession(state);
  await beginMatchmaking({
    stake,
    matchId: null,
    authSource: "local",
  });
}

function settleCurrentMatch() {
  state.matchResolved = true;

  if (state.user?.authSource === "api" && state.user?.id && state.currentTable?.matchId) {
    void settleCurrentMatchOnServer();
    return;
  }

  const result = settleMatchForUser(state.user, state.currentTable, state.matchScores, state.matchStartedAt);
  state.roundSummary.details += ` ${result.humanWon ? `Vous gagnez ${formatCurrency(result.payout)}.` : `Vous perdez votre mise de ${formatCurrency(result.stake)}.`}`;
  state.homeNotice = result.humanWon
    ? `Victoire à ${formatCurrency(result.stake)}: ${formatCurrency(result.payout)} crédités.`
    : `Défaite à ${formatCurrency(result.stake)}: mise perdue.`;
  state.currentTable = null;
  persistSession(state);
}

function registerActionFx(player, label) {
  state.fx.actionPlayer = player;
  state.fx.actionLabel = label;
  window.clearTimeout(registerActionFx.resetTimer);
  registerActionFx.resetTimer = window.setTimeout(() => {
    state.fx.actionPlayer = null;
    state.fx.actionLabel = "";
    state.fx.winnerPlayer = null;
    render();
  }, 900);
}

function pushLog(text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 40);
}

function clearPendingTimer() {
  if (state.pendingTimer) {
    window.clearTimeout(state.pendingTimer);
    state.pendingTimer = null;
  }
}

function clearTurnTimer() {
  if (state.turnTimer?.timeoutId) {
    window.clearTimeout(state.turnTimer.timeoutId);
  }
  if (state.turnTimer?.intervalId) {
    window.clearInterval(state.turnTimer.intervalId);
  }
  state.turnTimer = null;
}

function startHumanTurnTimer(context) {
  clearTurnTimer();

  const durationSeconds = Number(state.gameConfig?.turnTimeLimitSeconds || 45);
  const expiresAt = Date.now() + durationSeconds * 1000;
  const turnTimer = {
    context,
    seat: state.humanSeat,
    remainingSeconds: durationSeconds,
    expiresAt,
    timeoutId: null,
    intervalId: null,
  };

  turnTimer.intervalId = window.setInterval(() => {
    if (!state.turnTimer) {
      return;
    }
    const nextRemaining = Math.max(0, Math.ceil((state.turnTimer.expiresAt - Date.now()) / 1000));
    if (nextRemaining !== state.turnTimer.remainingSeconds) {
      state.turnTimer.remainingSeconds = nextRemaining;
      render();
    }
  }, 250);

  turnTimer.timeoutId = window.setTimeout(() => {
    void handleHumanTurnTimeout(context);
  }, durationSeconds * 1000);

  state.turnTimer = turnTimer;
  render();
}

async function handleHumanTurnTimeout(context) {
  if (!state.turnTimer) {
    return;
  }

  clearTurnTimer();

  if (context === "bidding") {
    if (state.phase !== "bidding" || state.bidding.turn !== state.humanSeat) {
      return;
    }
  } else if (state.phase !== "playing" || state.play.turn !== state.humanSeat) {
    return;
  }

  state.inactivity.timeoutCount += 1;
  const timeoutLimit = Number(state.gameConfig?.maxTimeoutsPerMatch || 3);
  const timeoutLabel = `Inactivité ${state.inactivity.timeoutCount}/${timeoutLimit}`;
  pushLog(`${timeoutLabel}.`);

  if (state.inactivity.timeoutCount >= timeoutLimit) {
    pushLog("Expulsion automatique après trop d'inactivités.");
    state.homeNotice = `Expulsé après ${timeoutLimit} dépassements de temps.`;
    await forfeitActiveMatchIfNeeded();
    goToHome();
    return;
  }

  if (context === "bidding") {
    state.message = `Temps écoulé: passe automatique (${state.inactivity.timeoutCount}/${timeoutLimit}).`;
    resolveBid({ type: "pass", player: state.humanSeat, auto: true });
    return;
  }

  const validCards = getValidCards(state.hands[state.humanSeat], state.play.trick, state.play.contract.suit, state.humanSeat);
  const randomCard = validCards[randomInt(0, validCards.length - 1)];
  if (!randomCard) {
    return;
  }
  state.message = `Temps écoulé: carte jouée au hasard (${state.inactivity.timeoutCount}/${timeoutLimit}).`;
  playCard(state.humanSeat, randomCard.id);
}

async function forfeitActiveMatchIfNeeded() {
  clearTurnTimer();
  if (!state.user || state.screen !== "game" || state.matchResolved || state.phase === "match-end" || !state.currentTable) {
    return;
  }

  if (state.user.authSource === "api" && state.user.id && state.currentTable.matchId) {
    try {
      const result = await apiClient.forfeitMatch(state.user.id, state.currentTable.matchId);
      state.homeNotice = `Match abandonné: ${formatCurrency(result.stake)} perdus.`;
      state.matchResolved = true;
      state.currentTable = null;
      await syncServerUserState({ silent: true, renderAfter: false });
      persistSession(state);
      return;
    } catch (error) {
      state.homeNotice = "";
      state.auth.error = error.message || "Impossible d'abandonner le match côté serveur.";
      render();
      return;
    }
  }

  const result = settleForfeitForUser(state.user, state.currentTable, state.matchStartedAt);
  state.homeNotice = `Match abandonné: ${formatCurrency(result.stake)} perdus.`;
  state.matchResolved = true;
  state.currentTable = null;
  persistSession(state);
}

function getDisplayName() {
  return state.user?.profile?.pseudo || state.user?.profile?.firstName || state.user?.username || "Joueur";
}

function getInitials() {
  const source = state.user?.profile?.pseudo || state.user?.username || "JO";
  return source.slice(0, 2).toUpperCase();
}

async function beginMatchmaking({ stake, matchId, authSource }) {
  const requestId = Date.now();
  state.homeMenuOpen = false;
  state.modal = { type: null, error: "" };
  state.homeOverlay = { type: "play", tab: "tables" };
  state.matchmaking = {
    status: "searching",
    requestId,
    stake,
    matchId,
    seats: createWaitingSeats(),
    humansFound: 0,
    botsFilled: 0,
    noPlayersFound: false,
    message: "Recherche de joueurs en cours.",
  };
  render();

  await wait(1200);
  if (state.matchmaking.requestId !== requestId) {
    return;
  }

  const result =
    authSource === "api" && state.user?.id && matchId
      ? await apiClient.prepareMatch(state.user.id, matchId)
      : simulateLocalMatchmaking(stake);

  if (state.matchmaking.requestId !== requestId) {
    return;
  }

  state.currentTable = {
    ...(state.currentTable || createTableSelection(stake)),
    ...(result.table || {}),
    seatAssignments: result.lobby.seats,
    humansFound: result.lobby.humanOpponentsFound,
    botsFilled: result.lobby.botsFilled,
  };
  state.matchmaking = {
    status: "ready",
    requestId,
    stake,
    matchId: result.table?.matchId || matchId,
    seats: result.lobby.seats,
    humansFound: result.lobby.humanOpponentsFound,
    botsFilled: result.lobby.botsFilled,
    noPlayersFound: result.lobby.noPlayersFound,
    message: result.lobby.message,
  };
  render();

  await wait(state.matchmaking.noPlayersFound ? 1800 : 1000);
  if (state.matchmaking.requestId !== requestId) {
    return;
  }

  startMatch();
}

function resetMatchmakingState() {
  state.matchmaking = {
    status: "idle",
    requestId: 0,
    stake: null,
    matchId: null,
    seats: [],
    humansFound: 0,
    botsFilled: 0,
    noPlayersFound: false,
    message: "",
  };
}

function createWaitingSeats() {
  return [
    { seat: 0, team: 0, role: "YOU", displayName: "Vous", isCurrentUser: true },
    { seat: 1, team: 1, role: "WAITING", displayName: "Recherche...", isCurrentUser: false },
    { seat: 2, team: 0, role: "WAITING", displayName: "Recherche...", isCurrentUser: false },
    { seat: 3, team: 1, role: "WAITING", displayName: "Recherche...", isCurrentUser: false },
  ];
}

function simulateLocalMatchmaking(stake) {
  const roll = Math.random();
  const humanOpponentsFound = roll < 0.2 ? 0 : roll < 0.55 ? 1 : roll < 0.8 ? 2 : 3;
  const remoteNames = ["Clara", "Noah", "Lina", "Mael", "Jade", "Sacha"];
  const seatTemplates = [
    { seat: 1, team: 1, botName: "Bot droite" },
    { seat: 2, team: 0, botName: "Partenaire" },
    { seat: 3, team: 1, botName: "Bot gauche" },
  ];
  const seats = [
    { seat: 0, team: 0, role: "YOU", displayName: "Vous", isCurrentUser: true },
    ...seatTemplates.map((slot, index) => ({
      seat: slot.seat,
      team: slot.team,
      role: index < humanOpponentsFound ? "HUMAN" : "BOT",
      displayName: index < humanOpponentsFound ? remoteNames[index] : slot.botName,
      isCurrentUser: false,
    })),
  ];
  const botsFilled = 3 - humanOpponentsFound;

  return {
    table: {
      ...createTableSelection(stake),
      matchId: `local-${Date.now()}`,
      status: "IN_PROGRESS",
      startedAt: new Date().toISOString(),
      humansFound: humanOpponentsFound,
      botsFilled,
    },
    lobby: {
      seats,
      humanOpponentsFound,
      botsFilled,
      noPlayersFound: humanOpponentsFound === 0,
      message:
        humanOpponentsFound === 0
          ? "Aucun joueur disponible n'a été trouvé. La table est complétée par des bots."
          : botsFilled > 0
            ? `Table complétée avec ${humanOpponentsFound} joueur${humanOpponentsFound > 1 ? "s" : ""} et ${botsFilled} bot${botsFilled > 1 ? "s" : ""}.`
            : "Quatre joueurs sont prêts. La partie démarre.",
    },
  };
}

function buildMatchmakingSummary() {
  if (!state.currentTable) return "";
  if (state.currentTable.humansFound === 0) {
    return "Aucun joueur disponible n'a été trouvé. La table démarre contre trois bots.";
  }
  if (state.currentTable.botsFilled > 0) {
    return `Table prête: ${state.currentTable.humansFound} joueur(s) trouvé(s), ${state.currentTable.botsFilled} bot(s) ajoutés.`;
  }
  return "Table complète: quatre places ont été attribuées.";
}

function wait(durationMs) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, durationMs);
  });
}

function getPlayerLabel(player) {
  return ["Vous", "Bot droite", "Partenaire", "Bot gauche"][player];
}

async function syncServerUserState({ silent = false, renderAfter = true } = {}) {
  if (state.user?.authSource !== "api" || !state.user?.id) {
    return false;
  }

  try {
    const [profile, wallet, stats, history, rewards, leaderboard] = await Promise.all([
      apiClient.getProfile(state.user.id),
      apiClient.getWallet(state.user.id),
      apiClient.getStats(state.user.id),
      apiClient.getHistory(state.user.id),
      apiClient.getRewards(state.user.id),
      apiClient.getLeaderboard(state.user.id),
    ]);

    applyServerProfileSnapshot(profile);
    state.user.wallet = {
      ...state.user.wallet,
      balance: Number(wallet.balance ?? state.user.wallet.balance ?? 0),
      lastDailyCreditAt: wallet.lastDailyCreditAt || state.user.wallet.lastDailyCreditAt || state.user.createdAt,
    };
    state.user.stats = {
      ...state.user.stats,
      gamesPlayed: Number(stats.gamesPlayed || 0),
      wins: Number(stats.wins || 0),
      losses: Number(stats.losses || 0),
      totalPointsFor: Number(stats.totalPointsFor || 0),
      totalPointsAgainst: Number(stats.totalPointsAgainst || 0),
      netCesterse: Number(stats.netCesterse || 0),
      bestStakeWin: Number(stats.bestStakeWin || 0),
    };
    state.user.history = Array.isArray(history) ? history : [];
    state.rewards = rewards || {
      daily: null,
      missions: [],
      summary: {
        claimableCount: 0,
        claimableCesterse: 0,
        missionCompletionRate: 0,
        claimedMissionCount: 0,
        totalMissionCount: 0,
      },
    };
    state.leaderboard = leaderboard || { entries: [], userEntry: null, updatedAt: null };
    persistSession(state);
    if (renderAfter) render();
    return true;
  } catch (error) {
    const message = String(error?.message || "");
    if (state.user?.authSource === "api" && (message.includes("Utilisateur de développement introuvable") || message.includes("Authentification requise"))) {
      state.user = null;
      state.screen = "login";
      state.auth.mode = "login";
      state.auth.password = "";
      state.auth.confirmPassword = "";
      state.auth.error = "Ta session serveur a expiré ou a été fusionnée. Reconnecte-toi.";
      clearSession();
      if (renderAfter) render();
      return false;
    }
    if (!silent) {
      state.homeNotice = "Synchronisation serveur indisponible.";
      if (renderAfter) render();
    }
    return false;
  }
}

async function syncBootstrapConfig({ renderAfter = true } = {}) {
  if (apiClient.backendMode !== "api") {
    return false;
  }

  try {
    const bootstrap = await apiClient.getBootstrapCatalog();
    if (bootstrap?.gameConfig) {
      state.gameConfig = {
        ...state.gameConfig,
        ...bootstrap.gameConfig,
      };
    }
    if (renderAfter) render();
    return true;
  } catch {
    return false;
  }
}

function applyServerProfileSnapshot(result) {
  state.user = normalizeAccount(
    {
      ...state.user,
      ...result,
      authSource: "api",
      profile: {
        ...state.user.profile,
        ...result.profile,
      },
      settings: result.settings || state.user.settings,
      email: result.email || state.user.email,
    },
    state.user.username
  );
}

async function settleCurrentMatchOnServer() {
  try {
    const result = await apiClient.settleMatch(state.user.id, state.currentTable.matchId, {
      teamScores: state.matchScores,
    });
    state.roundSummary.details += ` ${result.humanWon ? `Tu gagnes ${formatCurrency(result.payout)}.` : `Tu perds ta mise de ${formatCurrency(result.stake)}.`}`;
    state.homeNotice = result.humanWon
      ? `Victoire à ${formatCurrency(result.stake)}: ${formatCurrency(result.payout)} crédités.`
      : `Défaite à ${formatCurrency(result.stake)}: mise perdue.`;
    state.currentTable = null;
    await syncServerUserState({ silent: true, renderAfter: false });
    persistSession(state);
    render();
  } catch (error) {
    state.homeNotice = "";
    state.auth.error = error.message || "Impossible de régler le match côté serveur.";
    render();
  }
}

async function claimDailyReward() {
  if (state.user?.authSource !== "api" || !state.user?.id) return;
  try {
    state.auth.error = "";
    const result = await apiClient.claimDailyReward(state.user.id);
    state.user.wallet.balance = Number(result.wallet?.balance ?? state.user.wallet.balance);
    state.homeNotice = `${formatCurrency(result.amount)} crédités via le bonus quotidien.`;
    await syncServerUserState({ silent: true, renderAfter: false });
    persistSession(state);
    render();
  } catch (error) {
    state.homeNotice = "";
    state.auth.error = error.message || "Impossible de réclamer le bonus quotidien.";
    render();
  }
}

async function claimMissionReward(missionId) {
  if (state.user?.authSource !== "api" || !state.user?.id || !missionId) return;
  try {
    state.auth.error = "";
    const result = await apiClient.claimMissionReward(state.user.id, missionId);
    state.user.wallet.balance = Number(result.wallet?.balance ?? state.user.wallet.balance);
    state.homeNotice = `Mission récompensée: ${formatCurrency(result.rewardAmount)} crédités.`;
    state.pendingMissionId = null;
    await syncServerUserState({ silent: true, renderAfter: false });
    persistSession(state);
    render();
  } catch (error) {
    state.homeNotice = "";
    state.auth.error = error.message || "Impossible de récupérer cette récompense.";
    render();
  }
}

async function syncLeaderboard({ silent = false, renderAfter = true } = {}) {
  try {
    state.leaderboard = await apiClient.getLeaderboard(state.user?.authSource === "api" ? state.user.id : null);
    if (renderAfter) render();
    return true;
  } catch (error) {
    if (!silent) {
      state.auth.error = error.message || "Impossible de charger le classement.";
      if (renderAfter) render();
    }
    return false;
  }
}

async function syncAdminDashboard({ silent = false, renderAfter = true } = {}) {
  if (state.user?.authSource !== "api" || !state.user?.id || !state.user?.isAdmin) {
    return false;
  }

  try {
    const dashboard = await apiClient.getAdminDashboard(state.user.id);
    state.admin = {
      overview: dashboard.overview || null,
      users: Array.isArray(dashboard.users) ? dashboard.users : [],
      recentMatches: Array.isArray(dashboard.recentMatches) ? dashboard.recentMatches : [],
      selectedUser: state.admin.selectedUser,
      updatedAt: dashboard.updatedAt || new Date().toISOString(),
      gameConfig: dashboard.gameConfig || state.admin.gameConfig || state.gameConfig,
    };
    if (dashboard.gameConfig) {
      state.gameConfig = {
        ...state.gameConfig,
        ...dashboard.gameConfig,
      };
    }

    if (!state.admin.selectedUser && state.admin.users.length) {
      await syncAdminUserDetail(state.admin.users[0].id, { silent: true, renderAfter: false });
    }

    if (renderAfter) render();
    return true;
  } catch (error) {
    if (!silent) {
      state.auth.error = error.message || "Impossible de charger l'espace admin.";
      if (renderAfter) render();
    }
    return false;
  }
}

async function syncAdminUserDetail(targetUserId, { silent = false, renderAfter = true } = {}) {
  if (state.user?.authSource !== "api" || !state.user?.id || !state.user?.isAdmin || !targetUserId) {
    return false;
  }

  try {
    state.admin.selectedUser = await apiClient.getAdminUser(state.user.id, targetUserId);
    if (renderAfter) render();
    return true;
  } catch (error) {
    if (!silent) {
      state.auth.error = error.message || "Impossible de charger ce joueur.";
      if (renderAfter) render();
    }
    return false;
  }
}

async function saveAdminGameConfig(input) {
  if (state.user?.authSource !== "api" || !state.user?.id || !state.user?.isAdmin) {
    return false;
  }

  try {
    const config = await apiClient.updateAdminGameConfig(state.user.id, input);
    state.admin.gameConfig = config;
    state.gameConfig = {
      ...state.gameConfig,
      ...config,
    };
    state.homeNotice = `Timer joueur réglé à ${config.turnTimeLimitSeconds}s · expulsion après ${config.maxTimeoutsPerMatch} délais.`;
    render();
    return true;
  } catch (error) {
    state.homeNotice = "";
    state.auth.error = error.message || "Impossible d'enregistrer la configuration admin.";
    render();
    return false;
  }
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

init();
