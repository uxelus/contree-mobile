export function canAffordStake(balance, stake) {
  return Number(balance || 0) >= Number(stake || 0);
}

export function getTablePayoutPerWinner(stake) {
  return Math.round((Number(stake || 0) * 4 * 0.66) / 2);
}

export function createTableSelection(stake) {
  return {
    stake,
    payoutPerWinner: getTablePayoutPerWinner(stake),
    startedAt: new Date().toISOString(),
  };
}
