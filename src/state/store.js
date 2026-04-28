export const BOT_DELAY = 1500;
export const TRICK_PAUSE_DELAY = 3200;
export const TABLE_STAKES = [200, 500, 1000];

export function createInitialState() {
  return {
    screen: "login",
    targetScore: 701,
    matchScores: [0, 0],
    dealer: 0,
    roundNumber: 0,
    phase: "boot",
    humanSeat: 0,
    hands: [[], [], [], []],
    currentValidCards: [],
    bidding: null,
    play: null,
    roundSummary: null,
    log: [],
    pendingTimer: null,
    turnTimer: null,
    message: "",
    soundEnabled: true,
    audioReady: false,
    audioContext: null,
    fx: { actionPlayer: null, actionLabel: "", winnerPlayer: null },
    cardSequence: 0,
    currentTable: null,
    matchResolved: false,
    matchStartedAt: null,
    homeNotice: "",
    modal: { type: null, error: "" },
    auth: { mode: "login", username: "", email: "", password: "", confirmPassword: "", error: "" },
    user: null,
    accounts: {},
    homePanel: "play",
    homeOverlay: { type: null, tab: "profile" },
    gameOverlay: { type: null },
    rewards: {
      daily: null,
      missions: [],
      summary: {
        claimableCount: 0,
        claimableCesterse: 0,
        missionCompletionRate: 0,
        claimedMissionCount: 0,
        totalMissionCount: 0,
      },
    },
    leaderboard: { entries: [], userEntry: null, updatedAt: null },
    gameConfig: {
      turnTimeLimitSeconds: 45,
      maxTimeoutsPerMatch: 3,
    },
    inactivity: {
      timeoutCount: 0,
    },
    admin: {
      overview: null,
      users: [],
      recentMatches: [],
      selectedUser: null,
      updatedAt: null,
      gameConfig: null,
    },
    pendingMissionId: null,
    bidDraft: { value: null, suit: null },
  };
}
