import { runtimeConfig } from "../config/runtime.js";

async function request(path, options = {}) {
  const mergedHeaders = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  const response = await fetch(`${runtimeConfig.backend.apiBaseUrl}${path}`, {
    ...options,
    headers: mergedHeaders,
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(normalizeApiError(payload.error || "Erreur API."));
  }

  return payload.data;
}

function normalizeApiError(message) {
  const text = String(message || "Erreur API.");
  if (text.includes("Route introuvable")) {
    return "Le backend local n'est pas à jour. Redémarre l'API pour charger les dernières routes.";
  }
  return text;
}

export const apiClient = {
  backendMode: runtimeConfig.backend.mode,
  getBootstrapCatalog() {
    return request("/catalog/bootstrap");
  },
  login(input) {
    return request("/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  register(input) {
    return request("/auth/register", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  createMatch(userId, input) {
    return request("/matches", {
      method: "POST",
      headers: { "x-dev-user-id": userId },
      body: JSON.stringify(input),
    });
  },
  prepareMatch(userId, matchId) {
    return request(`/matches/${matchId}/prepare`, {
      method: "POST",
      headers: { "x-dev-user-id": userId },
    });
  },
  settleMatch(userId, matchId, input) {
    return request(`/matches/${matchId}/settle`, {
      method: "POST",
      headers: { "x-dev-user-id": userId },
      body: JSON.stringify(input),
    });
  },
  forfeitMatch(userId, matchId) {
    return request(`/matches/${matchId}/forfeit`, {
      method: "POST",
      headers: { "x-dev-user-id": userId },
    });
  },
  getProfile(userId) {
    return request("/me/profile", {
      headers: { "x-dev-user-id": userId },
    });
  },
  getWallet(userId) {
    return request("/me/wallet", {
      headers: { "x-dev-user-id": userId },
    });
  },
  getStats(userId) {
    return request("/me/stats", {
      headers: { "x-dev-user-id": userId },
    });
  },
  getHistory(userId) {
    return request("/me/history", {
      headers: { "x-dev-user-id": userId },
    });
  },
  getRewards(userId) {
    return request("/me/rewards", {
      headers: { "x-dev-user-id": userId },
    });
  },
  getLeaderboard(userId = null) {
    return request("/leaderboard", {
      headers: userId ? { "x-dev-user-id": userId } : {},
    });
  },
  getAdminDashboard(userId) {
    return request("/admin/dashboard", {
      headers: { "x-dev-user-id": userId },
    });
  },
  getAdminUser(userId, targetUserId) {
    return request(`/admin/users/${targetUserId}`, {
      headers: { "x-dev-user-id": userId },
    });
  },
  updateAdminGameConfig(userId, input) {
    return request("/admin/config/game", {
      method: "PATCH",
      headers: { "x-dev-user-id": userId },
      body: JSON.stringify(input),
    });
  },
  claimDailyReward(userId) {
    return request("/me/rewards/daily-claim", {
      method: "POST",
      headers: { "x-dev-user-id": userId },
    });
  },
  claimMissionReward(userId, missionId) {
    return request(`/me/missions/${missionId}/claim`, {
      method: "POST",
      headers: { "x-dev-user-id": userId },
    });
  },
  updateProfile(userId, input) {
    return request("/me/profile", {
      method: "PATCH",
      headers: { "x-dev-user-id": userId },
      body: JSON.stringify(input),
    });
  },
};
