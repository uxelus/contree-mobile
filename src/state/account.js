import { runtimeConfig } from "../config/runtime.js";

export function createNewAccount(username) {
  const now = new Date().toISOString();
  return {
    id: null,
    username,
    isAdmin: false,
    authSource: "local",
    email: "",
    createdAt: now,
    profile: { avatar: "", pseudo: username, firstName: "", email: "", country: "", city: "" },
    wallet: { balance: 1000, lastDailyCreditAt: now },
    settings: {
      language: "fr",
      soundEnabled: true,
      social: { facebook: false, google: false, apple: false },
    },
    stats: {
      gamesPlayed: 0,
      wins: 0,
      losses: 0,
      totalPointsFor: 0,
      totalPointsAgainst: 0,
      netCesterse: 0,
      bestStakeWin: 0,
    },
    history: [],
  };
}

export function normalizeAccount(account, usernameFallback = "") {
  const createdAt = account.createdAt || new Date().toISOString();
  const email = account.email || account.profile?.email || "";
  const avatar = account.profile?.avatar || account.profile?.avatarUrl || "";
  return {
    id: account.id || null,
    username: account.username || usernameFallback || "joueur",
    isAdmin: Boolean(account.isAdmin),
    authSource: account.authSource || "local",
    email,
    createdAt,
    profile: {
      avatar,
      pseudo: account.profile?.pseudo || account.username || usernameFallback || "Joueur",
      firstName: account.profile?.firstName || "",
      email,
      country: account.profile?.country || "",
      city: account.profile?.city || "",
    },
    wallet: {
      balance: Number(account.wallet?.balance ?? 1000),
      lastDailyCreditAt: account.wallet?.lastDailyCreditAt || createdAt,
    },
    settings: {
      language: account.settings?.language || "fr",
      soundEnabled: typeof account.settings?.soundEnabled === "boolean" ? account.settings.soundEnabled : true,
      social: {
        facebook: Boolean(account.settings?.social?.facebook),
        google: Boolean(account.settings?.social?.google),
        apple: Boolean(account.settings?.social?.apple),
      },
    },
    stats: {
      gamesPlayed: Number(account.stats?.gamesPlayed || 0),
      wins: Number(account.stats?.wins || 0),
      losses: Number(account.stats?.losses || 0),
      totalPointsFor: Number(account.stats?.totalPointsFor || 0),
      totalPointsAgainst: Number(account.stats?.totalPointsAgainst || 0),
      netCesterse: Number(account.stats?.netCesterse || 0),
      bestStakeWin: Number(account.stats?.bestStakeWin || 0),
    },
    history: Array.isArray(account.history) ? account.history : [],
  };
}

export function promoteAccountToAdmin(user, targetBalance = 50000) {
  if (!user) return false;
  const nextBalance = Number(targetBalance || 50000);
  const changed = !user.isAdmin || Number(user.wallet?.balance || 0) !== nextBalance;
  user.isAdmin = true;
  user.wallet.balance = nextBalance;
  return changed;
}

export function applyDailyCredits(user, now = new Date()) {
  if (!user) return 0;
  let cursor = new Date(user.wallet.lastDailyCreditAt || user.createdAt);
  let granted = 0;
  let nextCredit = getNextDailyRewardAfter(cursor);
  while (nextCredit <= now) {
    user.wallet.balance += 400;
    user.wallet.lastDailyCreditAt = nextCredit.toISOString();
    granted += 400;
    cursor = nextCredit;
    nextCredit = getNextDailyRewardAfter(cursor);
  }
  return granted;
}

export function getNextDailyRewardDate(user) {
  if (!user) {
    return new Date();
  }
  return getNextDailyRewardAfter(user.wallet.lastDailyCreditAt || user.createdAt);
}

export function restoreSession(state) {
  try {
    const accountsRaw = window.localStorage.getItem("contree-mobile-accounts");
    state.accounts = accountsRaw ? JSON.parse(accountsRaw) : {};
    const raw = window.localStorage.getItem("contree-mobile-session");
    if (!raw) return;
    const parsed = JSON.parse(raw);
    const serverMode = runtimeConfig.backend.mode === "api";
    if (parsed.user) {
      const restoredUser = normalizeAccount(parsed.user, parsed.user.username || parsed.user.profile?.pseudo || parsed.username || "joueur");
      if (!serverMode || restoredUser.authSource === "api") {
        state.user = restoredUser;
      }
      state.auth.username = restoredUser.username || "";
    } else if (parsed.username && state.accounts[parsed.username]) {
      const restoredUser = normalizeAccount(structuredClone(state.accounts[parsed.username]), parsed.username);
      if (!serverMode || restoredUser.authSource === "api") {
        state.user = restoredUser;
      }
      state.auth.username = restoredUser.username || parsed.username;
    }
    if (state.user && state.user.authSource !== "api") applyDailyCredits(state.user);
    if (typeof parsed.soundEnabled === "boolean") {
      state.soundEnabled = parsed.soundEnabled;
    }
    if (state.user) {
      state.auth.username = state.user.username;
    }
  } catch {}
}

export function persistSession(state) {
  try {
    if (state.user) {
      state.accounts[state.user.username] = structuredClone(state.user);
    }
    window.localStorage.setItem("contree-mobile-accounts", JSON.stringify(state.accounts));
    window.localStorage.setItem(
      "contree-mobile-session",
      JSON.stringify({
        user: state.user ? structuredClone(state.user) : null,
        username: state.user?.username ?? null,
        soundEnabled: state.soundEnabled,
      })
    );
  } catch {}
}

export function shouldUseApiAuth() {
  return runtimeConfig.backend.mode === "api";
}

export function clearSession() {
  try {
    window.localStorage.removeItem("contree-mobile-session");
  } catch {}
}

export function settleMatchForUser(user, currentTable, matchScores, matchStartedAt) {
  const humanWon = matchScores[0] > matchScores[1];
  const stake = currentTable?.stake ?? 0;
  const payout = humanWon ? currentTable?.payoutPerWinner ?? 0 : 0;
  const netChange = humanWon ? payout - stake : -stake;

  if (humanWon) {
    user.wallet.balance += payout;
  }

  const stats = user.stats;
  stats.gamesPlayed += 1;
  stats.wins += humanWon ? 1 : 0;
  stats.losses += humanWon ? 0 : 1;
  stats.totalPointsFor += matchScores[0];
  stats.totalPointsAgainst += matchScores[1];
  stats.netCesterse += netChange;
  if (humanWon) {
    stats.bestStakeWin = Math.max(stats.bestStakeWin, stake);
  }

  user.history.unshift({
    playedAt: new Date().toISOString(),
    startedAt: matchStartedAt,
    stake,
    won: humanWon,
    resultLabel: humanWon ? "Victoire" : "Défaite",
    netChange,
    payout,
    teamScore: matchScores[0],
    opponentScore: matchScores[1],
  });
  user.history = user.history.slice(0, 30);

  return { humanWon, stake, payout, netChange };
}

export function settleForfeitForUser(user, currentTable, matchStartedAt) {
  const stake = currentTable?.stake ?? 0;
  const netChange = -stake;

  user.stats.gamesPlayed += 1;
  user.stats.losses += 1;
  user.history.unshift({
    playedAt: new Date().toISOString(),
    startedAt: matchStartedAt,
    stake,
    won: false,
    resultLabel: "Abandon",
    netChange,
    payout: 0,
    teamScore: 0,
    opponentScore: 701,
  });
  user.history = user.history.slice(0, 30);

  return { stake, netChange };
}

function getNextDailyRewardAfter(dateLike) {
  const value = new Date(dateLike);
  const next = new Date(value);
  next.setHours(0, 30, 0, 0);
  if (next <= value) {
    next.setDate(next.getDate() + 1);
  }
  return next;
}
