import { createNewAccount, applyDailyCredits, settleForfeitForUser, settleMatchForUser } from "../src/state/account.js";
import { createTableSelection, getTablePayoutPerWinner } from "../src/state/economy.js";

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

const user = createNewAccount("smoke");
assert(user.wallet.balance === 1000, "New account should start with 1000 cesterse");

const credited = applyDailyCredits(user, new Date("2026-04-26T00:31:00Z"));
assert(credited >= 400, "Daily credit should grant at least 400 after 00:30 on a later day");
assert(user.wallet.balance === 1000 + credited, "Balance should include daily credit");

const table = createTableSelection(500);
assert(table.payoutPerWinner === getTablePayoutPerWinner(500), "Table payout should match helper");

user.wallet.balance -= table.stake;
const win = settleMatchForUser(user, table, [710, 620], new Date("2026-04-26T09:00:00Z").toISOString());
assert(win.humanWon === true, "Winning scenario should mark user as winner");
assert(user.stats.gamesPlayed === 1, "Winning scenario should increment games played");
assert(user.history[0].resultLabel === "Victoire", "Winning scenario should enter history");

const table2 = createTableSelection(200);
user.wallet.balance -= table2.stake;
const forfeit = settleForfeitForUser(user, table2, new Date("2026-04-26T10:00:00Z").toISOString());
assert(forfeit.netChange === -200, "Forfeit should lose the full stake");
assert(user.stats.gamesPlayed === 2, "Forfeit should count as a game played");
assert(user.history[0].resultLabel === "Abandon", "Forfeit should be recorded as abandon");

console.log("smoke-test: ok");
