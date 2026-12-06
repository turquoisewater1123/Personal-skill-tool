/**
 * 通用游戏数值与抽卡经济蒙特卡洛仿真脚本（Node ESM）
 * 用法：node economy-sim.mjs
 * 可按具体游戏替换下方 CONFIG 参数，验证 30 天产出/消耗通胀比与抽卡保底概率。
 */

const CONFIG = {
  pullsToSimulate: 10000,
  srBaseRate: 0.12,
  ssrBaseRate: 0.03,
  srPity: 10,
  ssrPity: 30,
  daysToSimulate: 30,
  dailyRounds: 12,
  avgBaseRewardPerRound: 75,
  dailyAd3xRounds: 3,
  dailySignInAvg: 120,
  totalSinkBudget: 58000,
};

function simulateGacha(n) {
  let sinceSR = 0, sinceSSR = 0, srCount = 0, ssrCount = 0;
  for (let i = 0; i < n; i++) {
    sinceSR++;
    sinceSSR++;
    const r = Math.random();
    if (sinceSSR >= CONFIG.ssrPity || r < CONFIG.ssrBaseRate) {
      ssrCount++;
      sinceSSR = 0;
      sinceSR = 0;
    } else if (sinceSR >= CONFIG.srPity || r < CONFIG.ssrBaseRate + CONFIG.srBaseRate) {
      srCount++;
      sinceSR = 0;
    }
  }
  return {
    totalPulls: n,
    effectiveSSRRate: ((ssrCount / n) * 100).toFixed(2) + '%',
    effectiveSRRate: ((srCount / n) * 100).toFixed(2) + '%',
    avgPullsPerSSR: (n / Math.max(1, ssrCount)).toFixed(1),
  };
}

function simulate30DayEconomy() {
  const dailyFaucet =
    (CONFIG.dailyRounds - CONFIG.dailyAd3xRounds) * CONFIG.avgBaseRewardPerRound +
    CONFIG.dailyAd3xRounds * CONFIG.avgBaseRewardPerRound * 3 +
    CONFIG.dailySignInAvg;
  const total30DayFaucet = dailyFaucet * CONFIG.daysToSimulate;
  const sinkCoverage = ((CONFIG.totalSinkBudget / total30DayFaucet) * 100).toFixed(1) + '%';
  return {
    dailyFaucet,
    total30DayFaucet,
    totalSinkBudget: CONFIG.totalSinkBudget,
    sinkCoverage,
    verdict: CONFIG.totalSinkBudget >= total30DayFaucet * 0.85 ? 'HEALTHY' : 'INFLATION_RISK',
  };
}

console.log('=== Gacha Pity Simulation ===');
console.table(simulateGacha(CONFIG.pullsToSimulate));
console.log('=== 30-Day Faucet vs Sink Simulation ===');
console.table(simulate30DayEconomy());
