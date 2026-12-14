import assert from 'node:assert/strict';
import test from 'node:test';
import { getTeamById } from '../data/nflTeams';
import {
  BAD_WEATHER_FG_PENALTY,
  calculateFieldGoalInfo,
  createInitialMatchState,
  createWeatherPreset,
  executeScrimmagePlay,
  generateMatchWeather,
  isTwoMinuteClutchActive,
} from './simulator';
import {
  checkScorigami,
  classifyScorigamiTier,
  createInitialCareerStats,
  createInitialTeamRatings,
  fluctuateAiTeamRatings,
  isHistoricRareScore,
} from './franchiseMeta';
import {
  applyTradeDeadline,
  completeOffseasonAndStartNextSeason,
  createFranchiseSeason,
  getSeasonTeam,
  openOffseason,
  resolveSeasonWeek,
  simulateRemainingRegularSeason,
} from './season';
import { enterPostseason, resolvePlayoffRound } from './playoffs';
import { applySoftCapGain } from './offseasonRebalance';

function makeDetRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('Weather generation respects Dome stadiums and winter cold climates', () => {
  const det = getTeamById('DET'); // Ford Field (DOME)
  const gb = getTeamById('GB'); // Lambeau Field (OUTDOOR, COLD)

  assert.equal(det.stadiumType, 'DOME');
  assert.equal(gb.stadiumType, 'OUTDOOR');
  assert.equal(gb.climate, 'COLD');

  // Dome stadium always generates DOME weather regardless of week or RNG
  for (let i = 0; i < 10; i += 1) {
    const w = generateMatchWeather(det, { seasonWeek: 16 }, () => i / 10);
    assert.equal(w.type, 'DOME');
    assert.equal(w.isBadWeather, false);
  }

  // Winter cold outdoor stadium generates SNOW on low RNG rolls
  const snow = generateMatchWeather(gb, { seasonWeek: 15 }, () => 0.1);
  assert.equal(snow.type, 'SNOW');
  assert.equal(snow.isBadWeather, true);

  // Bad weather penalizes 40+ yard FG by 15%
  const clearWeather = createWeatherPreset('CLEAR', gb.stadiumName, 64, 6);
  const fg45Clear = calculateFieldGoalInfo(72, clearWeather); // 45 yd FG
  const fg45Snow = calculateFieldGoalInfo(72, snow);
  assert.equal(fg45Clear.distance, 45);
  assert.equal(
    fg45Clear.successRate - fg45Snow.successRate,
    BAD_WEATHER_FG_PENALTY
  );
  assert.equal(fg45Snow.weatherPenaltyApplied, true);

  // Under 40 yd FG is not penalized by the 40+ yd bad-weather rule
  const fg32Clear = calculateFieldGoalInfo(85, clearWeather); // 32 yd FG
  const fg32Snow = calculateFieldGoalInfo(85, snow);
  assert.equal(fg32Clear.successRate, fg32Snow.successRate);
  assert.equal(fg32Snow.weatherPenaltyApplied, false);
});

test('Momentum (+3 OFF) activates on 4th Down Stop and clears when drive ends', () => {
  const kc = getTeamById('KC');
  const sf = getTeamById('SF');
  const base = createInitialMatchState(kc, sf, 'friendly', () => 0.1);

  // Force 4th & 10 for home at own 30 -> failed run -> turnover on downs -> away gets MOMENTUM
  const fourthDownState = {
    ...base,
    possession: 'home' as const,
    down: 4,
    yardsToGo: 10,
    ballYard: 30,
  };
  const afterFail = executeScrimmagePlay(
    fourthDownState,
    'INSIDE_RUN',
    'RUN_STOP',
    () => 0.5
  );

  // Away should now have possession and momentumSide === 'away'
  assert.equal(afterFail.possession, 'away');
  assert.equal(afterFail.momentumSide, 'away');

  // If away punts to end its drive, momentum should clear
  const afterPunt = executeScrimmagePlay(
    { ...afterFail, down: 4, yardsToGo: 8 },
    'PUNT',
    'ZONE_COVERAGE',
    () => 0.5
  );
  assert.equal(afterPunt.possession, 'home');
  assert.equal(afterPunt.momentumSide, null);
});

test('2-Minute Clutch activates only in 4Q <= 2:00 for the trailing offense', () => {
  const kc = getTeamById('KC');
  const sf = getTeamById('SF');
  const base = createInitialMatchState(kc, sf, 'friendly', () => 0.1);

  // 4Q 1:55, home trailing 17-20 with ball -> Clutch ACTIVE
  assert.equal(
    isTwoMinuteClutchActive({
      ...base,
      quarter: 4,
      clockSeconds: 115,
      homeScore: 17,
      awayScore: 20,
      possession: 'home',
    }),
    true
  );

  // Leading team -> NOT clutch
  assert.equal(
    isTwoMinuteClutchActive({
      ...base,
      quarter: 4,
      clockSeconds: 115,
      homeScore: 24,
      awayScore: 20,
      possession: 'home',
    }),
    false
  );

  // More than 2:00 remaining -> NOT clutch
  assert.equal(
    isTwoMinuteClutchActive({
      ...base,
      quarter: 4,
      clockSeconds: 145,
      homeScore: 17,
      awayScore: 20,
      possession: 'home',
    }),
    false
  );
});

test('Scorigami 5-tier classification and pure session-first tracking across seasons', () => {
  const career = createInitialCareerStats();

  // Verify all 5 distinct tiers
  assert.equal(classifyScorigamiTier(7, 3), 'NORMAL');
  assert.equal(classifyScorigamiTier(24, 21), 'NORMAL');
  assert.equal(classifyScorigamiTier(33, 16), 'UNCOMMON');
  assert.equal(classifyScorigamiTier(29, 17), 'RARE');
  assert.equal(classifyScorigamiTier(42, 20), 'SPECIAL');
  assert.equal(classifyScorigamiTier(19, 11), 'SPECIAL');
  assert.equal(classifyScorigamiTier(39, 38), 'LEGENDARY');
  assert.equal(classifyScorigamiTier(4, 2), 'LEGENDARY');
  assert.equal(classifyScorigamiTier(48, 21), 'LEGENDARY');

  // First time ANY score appears in the session (even 24-21), it IS a Scorigami
  const firstCommon = checkScorigami(career.seenScoreKeys, 24, 21);
  assert.equal(firstCommon.isScorigami, true);
  assert.equal(firstCommon.scoreKey, '24-21');
  assert.equal(firstCommon.tier, 'NORMAL');
  assert.equal(firstCommon.winnerScore, 24);
  assert.equal(firstCommon.loserScore, 21);

  assert.equal(isHistoricRareScore(39, 38), true);
  assert.equal(isHistoricRareScore(4, 2), true);
  assert.equal(isHistoricRareScore(19, 11), true);

  const firstRare = checkScorigami(career.seenScoreKeys, 39, 38);
  assert.equal(firstRare.isScorigami, true);
  assert.equal(firstRare.scoreKey, '39-38');
  assert.equal(firstRare.tier, 'LEGENDARY');
  assert.equal(firstRare.rarity, 'HISTORIC_RARE');

  // Once recorded in seenScoreKeys, same score (even flipped 21-24 or 38-39) is NO LONGER a Scorigami
  const seenAfter = [...career.seenScoreKeys, firstCommon.scoreKey, firstRare.scoreKey];
  assert.equal(checkScorigami(seenAfter, 21, 24).isScorigami, false);
  assert.equal(checkScorigami(seenAfter, 38, 39).isScorigami, false);

  // Multi-season auto-sim: Season 1 records many unique scores; Season 2 naturally produces fewer new ones
  const rng = makeDetRng(5050);
  let s1 = simulateRemainingRegularSeason(createFranchiseSeason('GB', rng), rng);
  const s1Count = s1.career.scorigamis.length;
  assert.equal(s1Count, s1.career.seenScoreKeys.length);
  assert.ok(s1Count > 50, `Expected >50 unique scores in Season 1, got ${s1Count}`);
  const totalGamesCountedS1 = Object.values(s1.career.scoreCounts).reduce(
    (sum, n) => sum + n,
    0
  );
  assert.equal(totalGamesCountedS1, 272);

  // Authentic NFL score distribution check: NORMAL dominates, impossible score 1 never happens
  const s1TierGames: Record<string, number> = {
    NORMAL: 0,
    UNCOMMON: 0,
    RARE: 0,
    SPECIAL: 0,
    LEGENDARY: 0,
  };
  for (const wk of s1.weeks) {
    for (const g of wk.games) {
      assert.notEqual(g.homeScore, 1, 'Impossible NFL score of 1 must never occur');
      assert.notEqual(g.awayScore, 1, 'Impossible NFL score of 1 must never occur');
      s1TierGames[g.scorigamiTier!] += 1;
    }
  }
  assert.ok(
    s1TierGames.NORMAL > s1TierGames.UNCOMMON &&
      s1TierGames.NORMAL > s1TierGames.RARE &&
      s1TierGames.RARE > s1TierGames.SPECIAL &&
      s1TierGames.SPECIAL >= s1TierGames.LEGENDARY,
    `Expected realistic NFL rarity pyramid, got ${JSON.stringify(s1TierGames)}`
  );

  s1 = enterPostseason(s1);
  while (s1.postseason && s1.postseason.currentRound !== 'COMPLETE') {
    s1 = resolvePlayoffRound(s1, undefined, rng);
  }
  const s1Total = s1.career.scorigamis.length;
  s1 = openOffseason(s1, rng);
  let s2 = completeOffseasonAndStartNextSeason(s1, [], [], rng);
  s2 = simulateRemainingRegularSeason(s2, rng);
  const s2NewCount = s2.career.scorigamis.length - s1Total;
  assert.equal(s2.career.scorigamis.length, s2.career.seenScoreKeys.length);
  assert.ok(
    s2NewCount < s1Count,
    `Expected Season 2 new Scorigamis (${s2NewCount}) to be fewer than Season 1 (${s1Count})`
  );
});

test('Week 8 Trade Deadline applies Buyer/Seller/Pass OVR and draft pick rules', () => {
  const rng = makeDetRng(777);
  let season = createFranchiseSeason('GB', rng);
  const initialGb = getSeasonTeam(season, 'GB');

  for (let w = 0; w < 8; w += 1) {
    season = resolveSeasonWeek(season, undefined, rng);
  }
  assert.equal(season.currentWeek, 9);
  assert.equal(season.tradeDeadlineResolved, false);

  // Buyer OFF: +3 OFF, 0 draft picks next offseason
  const buyer = applyTradeDeadline(season, { type: 'BUYER', target: 'OFF' });
  assert.equal(buyer.tradeDeadlineResolved, true);
  assert.equal(buyer.nextDraftPickCount, 0);
  assert.equal(
    getSeasonTeam(buyer, 'GB').offenseRating,
    Math.min(96, initialGb.offenseRating + 3)
  );

  // Seller DEF: -2 DEF, 2 first-round picks next offseason
  const seller = applyTradeDeadline(season, { type: 'SELLER', target: 'DEF' });
  assert.equal(seller.tradeDeadlineResolved, true);
  assert.equal(seller.nextDraftPickCount, 2);
  assert.equal(
    getSeasonTeam(seller, 'GB').defenseRating,
    Math.max(70, initialGb.defenseRating - 2)
  );

  // Pass: ratings unchanged, 1 first-round pick
  const pass = applyTradeDeadline(season, { type: 'PASS' });
  assert.equal(pass.tradeDeadlineResolved, true);
  assert.equal(pass.nextDraftPickCount, 1);
  assert.equal(
    getSeasonTeam(pass, 'GB').offenseRating,
    initialGb.offenseRating
  );
});

test('Full Season -> Playoffs -> 2-Step Offseason transitions to 2027 with career stats and AI fluctuations', () => {
  const rng = makeDetRng(202601);
  let season = createFranchiseSeason('KC', rng);

  // Play through Week 8, choose Seller OFF to test 2 first-round picks
  for (let w = 0; w < 8; w += 1) {
    season = resolveSeasonWeek(season, undefined, rng);
  }
  season = applyTradeDeadline(season, { type: 'SELLER', target: 'OFF' });
  assert.equal(season.nextDraftPickCount, 2);

  // Sim remainder of regular season + all 4 playoff rounds
  season = simulateRemainingRegularSeason(season, rng);
  season = enterPostseason(season);
  while (season.postseason && season.postseason.currentRound !== 'COMPLETE') {
    season = resolvePlayoffRound(season, undefined, rng);
  }
  assert.equal(season.postseason?.currentRound, 'COMPLETE');

  // Open 2-step Offseason
  season = openOffseason(season, rng);
  assert.ok(season.offseason);
  assert.equal(season.offseason.totalFirstRoundPicks, 2);
  assert.equal(season.offseason.draftRounds.length, 2);
  assert.equal(season.offseason.freeAgents.length, 5);
  assert.equal(season.offseason.faBudget, 100);

  // Pick 2 rookies (one from each round) and sign 1 affordable FA
  const drafted = [
    season.offseason.draftRounds[0][0],
    season.offseason.draftRounds[1][0],
  ];
  const signedFa = [season.offseason.freeAgents[0]];

  const preRatings = season.teamRatings['KC'];
  const nextSeason = completeOffseasonAndStartNextSeason(
    season,
    drafted,
    signedFa,
    rng
  );

  assert.equal(nextSeason.seasonYear, 2027);
  assert.equal(nextSeason.currentWeek, 1);
  assert.equal(nextSeason.postseason, null);
  assert.equal(nextSeason.offseason, null);
  assert.equal(nextSeason.tradeDeadlineResolved, false);
  assert.equal(nextSeason.nextDraftPickCount, 1);

  // Career stats accumulated (17 regular season games recorded)
  assert.equal(nextSeason.career.seasonsCompleted, 1);
  assert.equal(
    nextSeason.career.totalWins +
      nextSeason.career.totalLosses +
      nextSeason.career.totalTies,
    17
  );
  assert.equal(nextSeason.career.seasonHistory.length, 1);

  // User team ratings reflect natural offseason decay + Soft Cap (>88) on drafted + FA deltas
  const turnover = season.offseason.turnoverReport;
  assert.ok(turnover, 'offseason turnoverReport should be generated');
  assert.equal(turnover.preDecayOff, preRatings.offenseRating);
  assert.equal(turnover.preDecayDef, preRatings.defenseRating);
  const expectedOffGain =
    drafted.reduce((s, p) => s + p.offenseDelta, 0) +
    signedFa.reduce((s, f) => s + f.offenseDelta, 0);
  const expectedDefGain =
    drafted.reduce((s, p) => s + p.defenseDelta, 0) +
    signedFa.reduce((s, f) => s + f.defenseDelta, 0);
  assert.equal(
    nextSeason.teamRatings['KC'].offenseRating,
    applySoftCapGain(turnover.postDecayOff, expectedOffGain).finalRating
  );
  assert.equal(
    nextSeason.teamRatings['KC'].defenseRating,
    applySoftCapGain(turnover.postDecayDef, expectedDefGain).finalRating
  );

  // AI 31-team rating fluctuations stay clamped in [74, 94] and produce risers
  const baseRatings = createInitialTeamRatings();
  const { nextRatings, topRisers } = fluctuateAiTeamRatings(
    baseRatings,
    'KC',
    makeDetRng(909)
  );
  assert.equal(topRisers.length > 0, true);
  for (const [id, r] of Object.entries(nextRatings)) {
    if (id === 'KC') {
      assert.deepEqual(r, baseRatings['KC']);
    } else {
      assert.ok(r.offenseRating >= 74 && r.offenseRating <= 94);
      assert.ok(r.defenseRating >= 74 && r.defenseRating <= 94);
    }
  }
});
