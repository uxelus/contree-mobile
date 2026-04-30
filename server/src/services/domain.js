export const DEFAULT_GAME_CODE = "CONTREE";
export const DEFAULT_TABLE_STAKES = [200, 500, 1000];
export const DEFAULT_GAME_MODE_SLUG = "contree-701-bots";
export const HUMAN_TEAM_INDEX = 0;

export function buildAuthPayload(user, extras = {}) {
  return {
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      isAdmin: user.isAdmin,
      createdAt: user.createdAt,
      profile: user.profile,
      settings: user.settings,
      wallet: user.wallet,
      stats: user.stats,
    },
    ...extras,
  };
}

export function createStarterWalletEntries(userId, walletId, initialAmount) {
  const now = new Date();
  return [
    {
      userId,
      walletId,
      kind: "GRANT",
      amount: initialAmount,
      balanceAfter: initialAmount,
      reason: initialAmount >= 50000 ? "ADMIN_BOOTSTRAP" : "ACCOUNT_CREATION",
      metadataJson: JSON.stringify({
        source: initialAmount >= 50000 ? "admin-bootstrap" : "account-creation",
      }),
      createdAt: now,
    },
  ];
}

export function getTablePayoutPerWinner(stake) {
  return Math.round((Number(stake || 0) * 4 * 0.66) / 2);
}

export function createServerTableSelection(stake, matchId, startedAt = null, extras = {}) {
  return {
    matchId,
    stake,
    payoutPerWinner: getTablePayoutPerWinner(stake),
    startedAt,
    ...extras,
  };
}
