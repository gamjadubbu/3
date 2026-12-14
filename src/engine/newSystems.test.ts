import assert from 'node:assert/strict';
import test from 'node:test';
import { getTeamById } from '../data/nflTeams';
import { createInitialMatchState } from './simulator';
import { createInitialTeamRatings } from './franchiseMeta';
import {
  applyLatePickDraftDowngrade,
  applySoftCapGain,
  computeNaturalOffseasonDecay,
  generateOffseasonTurnoverReport,
  LEAGUE_AI_MAX_OVR,
  LEAGUE_AI_MIN_OVR,
  rebalanceLeagueRatingsWithMeanReversion,
} from './offseasonRebalance';
import {
  advanceAutoDefenseWithClockAi,
  applyPostPlayTwoMinuteClockAi,
  executeBuzzerBeaterFg,
  isBuzzerBeaterFgWindow,
  isTwoMinuteHurryUpSituation,
  TWO_MINUTE_NO_HUDDLE_SECONDS,
} from './clockManagementAi';
import {
  applyGameResultToFanOwner,
  applyPlayoffBerthBonus,
  buildSeasonEndFanOwnerVerdict,
  getFanHomeAdvantageEffect,
  getWeeklyPressRpgEvent,
  INITIAL_FAN_SUPPORT,
  INITIAL_OWNER_TRUST,
} from './fanOwnerSystem';
import {
  DIFFICULTY_PROFILES,
  evaluatePlayRecognition,
  executeUserOffenseWithRules,
  isPlayAtRecognitionRisk,
  pushRecentUserPlay,
} from './difficultyAndRecognition';
import {
  applyPressEventChoice,
  completeOffseasonAndStartNextSeason,
  createFranchiseSeason,
  getSeasonTeam,
  openOffseason,
  resolveSeasonWeek,
  setSeasonDifficulty,
  simulateCpuGame,
  simulateRemainingRegularSeason,
} from './season';
import { enterPostseason } from './playoffs';
import type { MatchState, OffensePlayType } from './types';

function makeDetRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

// 1. Offseason Anti-Inflation, Soft Cap (>88), Mean Reversion & Super Bowl Hangover
test('Soft Cap (>88 OVR) halves gains above 88 in floating point before rounding', () => {
  const c1 = applySoftCapGain(88, 1); // 0.45 -> rounds to 0
  assert.equal(c1.finalRating, 88);
  assert.equal(c1.softCapped, true);

  const c2 = applySoftCapGain(88, 2); // 0.90 -> rounds to 1
  assert.equal(c2.finalRating, 89);

  const c3 = applySoftCapGain(88, 4); // 1.80 -> rounds to 2
  assert.equal(c3.finalRating, 90);

  const c4 = applySoftCapGain(86, 4); // 2 below cap + 2*0.45=0.90 above -> 2.90 -> rounds to 3
  assert.equal(c4.finalRating, 89);
  assert.equal(c4.softCapped, true);

  const c5 = applySoftCapGain(82, 3); // fully below 88
  assert.equal(c5.finalRating, 85);
  assert.equal(c5.softCapped, false);
});

test('Natural offseason decay is strictly 3..4 for 90+ elite rosters and 2..4 overall', () => {
  const rng = makeDetRng(404);
  for (let i = 0; i < 60; i++) {
    const eliteDecay = computeNaturalOffseasonDecay(92, rng);
    assert.ok(eliteDecay === 3 || eliteDecay === 4, `Expected 3 or 4, got ${eliteDecay}`);
    const midDecay = computeNaturalOffseasonDecay(82, rng);
    assert.ok(midDecay >= 2 && midDecay <= 3, `Expected 2..3, got ${midDecay}`);
  }
});

test('10-season League Mean Reversion prevents AI stat inflation and stays inside [75, 93]', () => {
  const rng = makeDetRng(2026);
  let ratings = createInitialTeamRatings();

  for (let yr = 0; yr < 10; yr++) {
    const res = rebalanceLeagueRatingsWithMeanReversion(ratings, 'KC', rng);
    ratings = res.nextRatings;
  }

  let offSum = 0;
  let defSum = 0;
  let count = 0;
  for (const [id, r] of Object.entries(ratings)) {
    if (id === 'KC') continue;
    assert.ok(
      r.offenseRating >= LEAGUE_AI_MIN_OVR && r.offenseRating <= LEAGUE_AI_MAX_OVR,
      `${id} OFF ${r.offenseRating} out of [${LEAGUE_AI_MIN_OVR}, ${LEAGUE_AI_MAX_OVR}]`
    );
    assert.ok(
      r.defenseRating >= LEAGUE_AI_MIN_OVR && r.defenseRating <= LEAGUE_AI_MAX_OVR,
      `${id} DEF ${r.defenseRating} out of [${LEAGUE_AI_MIN_OVR}, ${LEAGUE_AI_MAX_OVR}]`
    );
    offSum += r.offenseRating;
    defSum += r.defenseRating;
    count += 1;
  }

  const avgOff = offSum / count;
  const avgDef = defSum / count;
  assert.ok(avgOff >= 80 && avgOff <= 87, `10-season AI OFF avg drifted: ${avgOff}`);
  assert.ok(avgDef >= 80 && avgDef <= 87, `10-season AI DEF avg drifted: ${avgDef}`);
});

test('Super Bowl Hangover triggers coordinator poach, resets userPerks, and downgrades late draft cards', () => {
  const rng = makeDetRng(777);
  const ratings = createInitialTeamRatings();
  const report = generateOffseasonTurnoverReport({
    seasonYear: 2026,
    mode: 'modern',
    userTeamId: 'KC',
    activeTeamIds: Object.keys(ratings),
    teamRatings: ratings,
    madePlayoffs: true,
    wonSuperBowl: true,
    rng,
  });

  assert.ok(report.hangoverEvent, 'Hangover event must trigger on Super Bowl win');
  assert.equal(report.hangoverEvent.perksReset, true);
  assert.equal(report.hangoverEvent.latePickGradeApplied, true);
  assert.ok(report.userEvents.some((e) => e.category === 'STAFF_POACH'));
  assert.ok(report.leagueEvents.length >= 2);

  // Verify draft downgrade removes bonus perk on SB win & lowers OVR delta
  const downgraded = applyLatePickDraftDowngrade(
    [
      [
        {
          id: 'p1',
          name: 'Test Rookie',
          position: 'QB',
          college: 'Ohio State',
          archetype: '프랜차이즈 쿼터백',
          tagline: 'Elite prospect',
          offenseDelta: 3,
          defenseDelta: 0,
          perk: { deepPassBonus: 3, label: '딥 패스 +3%' },
        },
      ],
    ],
    true
  );
  assert.equal(downgraded[0][0].offenseDelta, 2);
  assert.equal(downgraded[0][0].perk, undefined);
  assert.ok(downgraded[0][0].archetype.includes('하위 픽'));

  // Verify completeOffseasonAndStartNextSeason resets userPerks when hangover triggers
  let season = createFranchiseSeason('KC', makeDetRng(55), {
    startYear: 2026,
    mode: 'modern',
  });
  season = {
    ...season,
    userPerks: {
      deepPassBonus: 3,
      sackReduction: 2,
      fgBonus: 4,
      labels: ['딥 패스 +3%', '색 억제 +2%'],
    },
  };
  season = simulateRemainingRegularSeason(season, makeDetRng(56));
  const postSeasonEntered = enterPostseason(season);
  assert.ok(postSeasonEntered.postseason);
  const withSb = {
    ...postSeasonEntered,
    postseason: {
      ...postSeasonEntered.postseason,
      currentRound: 'COMPLETE' as const,
      championTeamId: 'KC',
    },
  };
  const inOffseason = openOffseason(withSb, makeDetRng(57));
  assert.ok(inOffseason.offseason?.turnoverReport?.hangoverEvent?.perksReset);
  assert.equal(inOffseason.offseason?.latePickDowngraded, true);

  const nextSeason = completeOffseasonAndStartNextSeason(
    inOffseason,
    [],
    [],
    makeDetRng(58)
  );
  // Perks reset (since no rookie perk was drafted)
  assert.equal(nextSeason.userPerks.deepPassBonus, 0);
  assert.equal(nextSeason.userPerks.sackReduction, 0);
  assert.equal(nextSeason.userPerks.fgBonus, 0);
  assert.equal(nextSeason.userPerks.labels.length, 0);
});

// 2. Post-2-Minute-Warning Clock Management AI
test('2-Minute Clock AI detects hurry-up, fires Auto Timeout & Auto No-Huddle, and triggers <10s Buzzer-Beater FG on 1st down', () => {
  const kc = getTeamById('KC');
  const buf = getTeamById('BUF');
  const base = createInitialMatchState(kc, buf, undefined, makeDetRng(10), { userSide: 'home' });

  // Leading in Q4 <= 2:00 -> NOT hurry-up
  const leadingState: MatchState = {
    ...base,
    quarter: 4,
    clockSeconds: 85,
    possession: 'home',
    homeScore: 24,
    awayScore: 17,
  };
  assert.equal(isTwoMinuteHurryUpSituation(leadingState), false);

  // Trailing in Q4 <= 2:00 -> hurry-up active
  const trailingState: MatchState = {
    ...base,
    quarter: 4,
    clockSeconds: 85,
    clockRunning: true,
    possession: 'home',
    homeScore: 17,
    awayScore: 20,
    homeTimeouts: 2,
    noHuddle: false,
  };
  assert.equal(isTwoMinuteHurryUpSituation(trailingState), true);

  // Auto Timeout when TOs > 0 and clockRunning
  const afterTo = applyPostPlayTwoMinuteClockAi(trailingState, 'home');
  assert.equal(afterTo.usedAutoTimeout, true);
  assert.equal(afterTo.state.homeTimeouts, 1);
  assert.equal(afterTo.state.clockRunning, false);
  assert.equal(afterTo.state.noHuddle, true);

  // Auto No-Huddle when TOs === 0 and clockRunning
  const noToState: MatchState = {
    ...trailingState,
    homeTimeouts: 0,
    huddleMaxSeconds: 35,
    huddleReadySeconds: 18,
  };
  const afterNoHuddle = applyPostPlayTwoMinuteClockAi(noToState, 'home');
  assert.equal(afterNoHuddle.usedAutoTimeout, false);
  assert.equal(afterNoHuddle.activatedAutoNoHuddle, true);
  assert.equal(afterNoHuddle.state.noHuddle, true);
  assert.ok(afterNoHuddle.state.huddleMaxSeconds <= TWO_MINUTE_NO_HUDDLE_SECONDS);

  // <10s Buzzer-Beater FG on 1st down in Q4 trailing by 2 (ballYard 65 = 52-yd FG)
  const q4Buzzer: MatchState = {
    ...base,
    quarter: 4,
    clockSeconds: 6,
    clockRunning: true,
    possession: 'home',
    down: 1,
    yardsToGo: 10,
    ballYard: 65,
    homeScore: 20,
    awayScore: 22,
    homeTimeouts: 1,
  };
  assert.equal(isBuzzerBeaterFgWindow(q4Buzzer), true);

  // Q4 trailing by 7 -> NOT buzzer-beater FG window
  assert.equal(
    isBuzzerBeaterFgWindow({ ...q4Buzzer, homeScore: 15, awayScore: 22 }),
    false
  );
  // Outside FG range (ballYard 50 = 67-yd FG) -> NOT buzzer-beater FG window
  assert.equal(isBuzzerBeaterFgWindow({ ...q4Buzzer, ballYard: 50 }), false);

  // Q2 trailing by 10 -> IS buzzer-beater FG window (take points before halftime!)
  assert.equal(
    isBuzzerBeaterFgWindow({ ...q4Buzzer, quarter: 2, homeScore: 7, awayScore: 17 }),
    true
  );

  // Execute buzzer-beater FG directly -> logs BUZZER-BEATER FG
  const afterFg = executeBuzzerBeaterFg(q4Buzzer, 'ZONE_COVERAGE', makeDetRng(12));
  assert.ok(
    afterFg.logs.some((l) => l.tags.some((t) => t.label === 'BUZZER-BEATER FG')),
    'Expected BUZZER-BEATER FG tag in play log'
  );

  // Auto-Defense Clock AI fires AI Buzzer-Beater FG on 1st down with 5s left without expiring clock
  const aiOffBuzzer: MatchState = {
    ...base,
    quarter: 4,
    clockSeconds: 5,
    clockRunning: true,
    possession: 'away',
    down: 1,
    yardsToGo: 10,
    ballYard: 72,
    homeScore: 21,
    awayScore: 20,
    awayTimeouts: 0,
  };
  const autoDefStep = advanceAutoDefenseWithClockAi(aiOffBuzzer, makeDetRng(19));
  assert.ok(
    autoDefStep.state.logs.some((l) =>
      l.tags.some((t) => t.label === 'BUZZER-BEATER FG')
    ),
    'AI offense should fire BUZZER-BEATER FG on 1st down with 5s left'
  );
});

// 3. Fan Support & Owner Trust + Retro RPG Press Conference Events
test('Fan Support & Owner Trust gauges, home advantage, firing warning, and press conference bet work', () => {
  assert.equal(INITIAL_FAN_SUPPORT, 65);
  assert.equal(INITIAL_OWNER_TRUST, 65);

  // Home advantage thresholds
  assert.equal(getFanHomeAdvantageEffect(82).ratingDelta, 2);
  assert.equal(getFanHomeAdvantageEffect(65).ratingDelta, 0);
  assert.equal(getFanHomeAdvantageEffect(24).ratingDelta, -2);

  // Rival win bonus
  const rivalWin = applyGameResultToFanOwner({
    fanSupport: 65,
    ownerTrust: 65,
    outcome: 'WIN',
    isDivisionRival: true,
    rng: makeDetRng(1),
  });
  assert.ok(rivalWin.fanDelta >= 6 && rivalWin.fanDelta <= 8);
  assert.equal(rivalWin.ownerDelta, 5);

  // 3-game losing streak penalty
  const streakLoss = applyGameResultToFanOwner({
    fanSupport: 65,
    ownerTrust: 65,
    outcome: 'LOSS',
    losingStreakAfterGame: 3,
    rng: makeDetRng(2),
  });
  assert.ok(streakLoss.fanDelta <= -7);
  assert.equal(streakLoss.ownerDelta, -6);

  // Playoff berth bonus
  const poBonus = applyPlayoffBerthBonus(65, 65);
  assert.equal(poBonus.fanSupport, 70);
  assert.equal(poBonus.ownerTrust, 71);

  // Owner firing threshold (< 25%)
  const firedVerdict = buildSeasonEndFanOwnerVerdict({
    fanSupport: 30,
    ownerTrust: 22,
    wonSuperBowl: false,
    madePlayoffs: false,
  });
  assert.equal(firedVerdict.isFired, true);
  assert.equal(firedVerdict.tone, 'DANGER');

  // Press RPG Event on Week 3 + Choice C next-game bet
  let season = createFranchiseSeason('KC', makeDetRng(99), {
    startYear: 2026,
    mode: 'modern',
  });
  // Advance Week 1 and Week 2 so we reach Week 3
  season = resolveSeasonWeek(season, undefined, makeDetRng(100));
  season = resolveSeasonWeek(season, undefined, makeDetRng(101));
  assert.equal(season.currentWeek, 3);

  const pressEvent = getWeeklyPressRpgEvent({
    seasonYear: season.seasonYear,
    currentWeek: season.currentWeek,
    totalWeeks: season.totalWeeks,
    isPostseason: false,
    resolvedPressEventWeeks: season.resolvedPressEventWeeks ?? [],
  });
  assert.ok(pressEvent, 'Week 3 should produce a Press/Owner RPG event');

  // Choose C (next-game bet)
  const choiceC = pressEvent.choices[2];
  assert.equal(choiceC.id, 'C');
  assert.equal(choiceC.activateNextGameBet, true);

  const afterChoice = applyPressEventChoice(season, choiceC);
  assert.ok(afterChoice.pressChallengeBet);
  assert.ok((afterChoice.resolvedPressEventWeeks ?? []).includes(3));

  // Win Week 3 -> bet triggers +7 bonus on top of normal win!
  const beforeFan = afterChoice.fanSupport ?? INITIAL_FAN_SUPPORT;
  const beforeOwner = afterChoice.ownerTrust ?? INITIAL_OWNER_TRUST;
  const userGameW3 = afterChoice.weeks[2].games.find(
    (g) => g.homeTeamId === 'KC' || g.awayTeamId === 'KC'
  )!;
  const kcIsHome = userGameW3.homeTeamId === 'KC';
  const baseBox = simulateCpuGame(
    getSeasonTeam(afterChoice, userGameW3.homeTeamId),
    getSeasonTeam(afterChoice, userGameW3.awayTeamId),
    makeDetRng(102)
  );
  const winBox = {
    ...baseBox,
    homeScore: kcIsHome ? 31 : 10,
    awayScore: kcIsHome ? 10 : 31,
  };
  const afterWin = resolveSeasonWeek(
    afterChoice,
    {
      gameId: userGameW3.id,
      boxScore: winBox,
    },
    makeDetRng(103)
  );
  assert.equal(afterWin.pressChallengeBet, null);
  assert.ok((afterWin.fanSupport ?? 0) >= Math.min(100, beforeFan + 11));
  assert.ok((afterWin.ownerTrust ?? 0) >= Math.min(100, beforeOwner + 10));
});

// 4. 4-Tier Difficulty & In-Game Play Recognition
test('4-Tier Difficulty profiles and In-Game AI Defense Play Recognition (>=3 of last 5)', () => {
  assert.equal(DIFFICULTY_PROFILES.ROOKIE.opponentOvrBoost, -1);
  assert.equal(DIFFICULTY_PROFILES.PRO.opponentOvrBoost, 0);
  assert.equal(DIFFICULTY_PROFILES.ALL_PRO.aiPredictionRate, 0.3);
  assert.equal(DIFFICULTY_PROFILES.HALL_OF_FAME.opponentOvrBoost, 3);
  assert.equal(DIFFICULTY_PROFILES.HALL_OF_FAME.clutchResistanceBonus, 3);

  // Play Recognition window: >= 3 of last 5
  const r1 = evaluatePlayRecognition(['INSIDE_RUN', 'INSIDE_RUN'], 'INSIDE_RUN');
  assert.equal(r1.recognized, true);
  assert.equal(r1.countInWindow, 3);
  assert.equal(r1.counterDefense, 'RUN_STOP');

  assert.equal(isPlayAtRecognitionRisk(['INSIDE_RUN', 'INSIDE_RUN'], 'INSIDE_RUN'), true);
  assert.equal(isPlayAtRecognitionRisk(['INSIDE_RUN', 'SHORT_PASS'], 'INSIDE_RUN'), false);

  const r2 = evaluatePlayRecognition(
    ['INSIDE_RUN', 'SHORT_PASS', 'OUTSIDE_RUN', 'DEEP_PASS'],
    'INSIDE_RUN'
  );
  assert.equal(r2.recognized, false);
  assert.equal(r2.countInWindow, 2);

  // Rolling history keeps max 5 trackable plays & ignores PUNT/FG
  let hist: OffensePlayType[] = [];
  for (const p of [
    'INSIDE_RUN',
    'SHORT_PASS',
    'PUNT',
    'DEEP_PASS',
    'PLAY_ACTION',
    'OUTSIDE_RUN',
    'SHORT_PASS',
  ] as OffensePlayType[]) {
    hist = pushRecentUserPlay(hist, p);
  }
  assert.equal(hist.length, 5);
  assert.ok(!hist.includes('PUNT'));

  // executeUserOffenseWithRules tags PLAY RECOGNIZED and spikes TFL/Turnover rate
  const kc = getTeamById('KC');
  const buf = getTeamById('BUF');
  const baseMatch = createInitialMatchState(kc, buf, undefined, makeDetRng(303), { userSide: 'home' });
  const offenseState: MatchState = {
    ...baseMatch,
    possession: 'home',
    down: 1,
    yardsToGo: 10,
    ballYard: 45,
    quarter: 2,
    clockSeconds: 400,
  };

  let recognizedAmbushCount = 0;
  let normalNegativeCount = 0;
  const rngA = makeDetRng(12345);
  const rngB = makeDetRng(12345);

  for (let i = 0; i < 200; i++) {
    const resRecog = executeUserOffenseWithRules({
      state: offenseState,
      offensePlay: 'INSIDE_RUN',
      recentUserPlays: ['INSIDE_RUN', 'INSIDE_RUN'],
      difficulty: 'PRO',
      rng: rngA,
    });
    assert.equal(resRecog.recognized, true);
    assert.ok(
      resRecog.nextState.logs[0].tags.some((t) => t.label === 'PLAY RECOGNIZED')
    );
    if (
      resRecog.nextState.possession !== 'home' ||
      resRecog.nextState.ballYard < offenseState.ballYard
    ) {
      recognizedAmbushCount += 1;
    }

    const resNormal = executeUserOffenseWithRules({
      state: offenseState,
      offensePlay: 'INSIDE_RUN',
      recentUserPlays: ['SHORT_PASS', 'DEEP_PASS'],
      difficulty: 'PRO',
      rng: rngB,
    });
    assert.equal(resNormal.recognized, false);
    if (
      resNormal.nextState.possession !== 'home' ||
      resNormal.nextState.ballYard < offenseState.ballYard
    ) {
      normalNegativeCount += 1;
    }
  }

  assert.ok(
    recognizedAmbushCount > normalNegativeCount + 15,
    `Recognized ambush (${recognizedAmbushCount}) should significantly exceed normal (${normalNegativeCount})`
  );

  // setSeasonDifficulty updates FranchiseSeasonState
  const season = createFranchiseSeason('KC', makeDetRng(7), {
    startYear: 2026,
    mode: 'modern',
    difficulty: 'ALL_PRO',
  });
  assert.equal(season.difficulty, 'ALL_PRO');
  const updated = setSeasonDifficulty(season, 'HALL_OF_FAME');
  assert.equal(updated.difficulty, 'HALL_OF_FAME');
});
