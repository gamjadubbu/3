import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePlayTierGapModifiers,
  computeQuickSimTierGapEdge,
  getTierGapDifficultyScale,
} from './tierGapBonus';
import {
  getCfbRivalryMeta,
  isCfbCampusGamedayMatchup,
  maybeTriggerRecruitingCommitFlip,
} from './cfbExtras';
import {
  completeCfbOffseasonAndStartNextSeason,
  computeApTop25,
  createCfbDynastySeason,
  enterCfbConferenceChampionships,
  getCfbUserWeekGame,
  openCfbOffseason,
  resolveCfbPostseasonRound,
  resolveCfbSeasonWeek,
  simulateCfbCpuGame,
  simulateRemainingCfbRegularSeason,
} from './cfbSeason';
import { buildCfbWeeklyRpgBriefing } from './cfbCoachBriefing';
import { evaluateCrowdNoiseStatus } from './halftimeAndInjury';
import { createInitialMatchState } from './simulator';
import { simulateCpuGame } from './season';
import { NFL_TEAMS } from '../data/nflTeams';
import { getCfbTeamById } from '../data/cfbTeams';
import type { BoxScoreSnapshot } from './types';

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeDummyBoxScore(homeScore: number, awayScore: number): BoxScoreSnapshot {
  const base = createInitialMatchState(NFL_TEAMS[0], NFL_TEAMS[1], 'season', createSeededRng(1));
  return {
    homeTeam: base.homeTeam,
    awayTeam: base.awayTeam,
    homeScore,
    awayScore,
    quarterScores: {
      home: [homeScore, 0, 0, 0],
      away: [awayScore, 0, 0, 0],
    },
    wentToOvertime: false,
    stats: base.stats,
    statusLabel: 'FINAL',
  };
}

const makeTeam = (ovr: number) => ({ offenseRating: ovr, defenseRating: ovr });

test('Tier Gap Bonus: exact baseline modifiers, difficulty scaling, and playoff/rivalry halving', () => {
  assert.equal(getTierGapDifficultyScale('ROOKIE'), 1.0);
  assert.equal(getTierGapDifficultyScale('PRO'), 1.0);
  assert.equal(getTierGapDifficultyScale('ALL_PRO'), 0.75);
  assert.equal(getTierGapDifficultyScale('HALL_OF_FAME'), 0.5);

  // Gap < 5 => no bonus
  const noGap = computePlayTierGapModifiers({
    offTeam: makeTeam(88),
    defTeam: makeTeam(84),
    difficulty: 'PRO',
  });
  assert.equal(noGap.level, 'NONE');
  assert.equal(noGap.offenseSuccessDelta, 0);
  assert.equal(noGap.offenseYardsMultiplier, 1);

  // Gap 6 (5-7 tier) at PRO => +6% success, +12% yards
  const tier1 = computePlayTierGapModifiers({
    offTeam: makeTeam(90),
    defTeam: makeTeam(84),
    difficulty: 'PRO',
  });
  assert.equal(tier1.level, 'MODERATE');
  assert.ok(Math.abs(tier1.offenseSuccessDelta - 0.06) < 1e-9);
  assert.ok(Math.abs(tier1.offenseYardsMultiplier - 1.12) < 1e-9);

  // Gap 10 (8-11 tier) at PRO => +11% success, +22% yards
  const tier2 = computePlayTierGapModifiers({
    offTeam: makeTeam(92),
    defTeam: makeTeam(82),
    difficulty: 'PRO',
  });
  assert.equal(tier2.level, 'MAJOR');
  assert.ok(Math.abs(tier2.offenseSuccessDelta - 0.11) < 1e-9);
  assert.ok(Math.abs(tier2.offenseYardsMultiplier - 1.22) < 1e-9);

  // Gap 13 (12+ dominant tier) at PRO => +16% success, +30% yards
  const tier3 = computePlayTierGapModifiers({
    offTeam: makeTeam(94),
    defTeam: makeTeam(81),
    difficulty: 'PRO',
  });
  assert.equal(tier3.level, 'DOMINANT');
  assert.ok(Math.abs(tier3.offenseSuccessDelta - 0.16) < 1e-9);
  assert.ok(Math.abs(tier3.offenseYardsMultiplier - 1.3) < 1e-9);

  // Difficulty scaling: ALL_PRO = 75%, HALL_OF_FAME = 50%
  const allPro = computePlayTierGapModifiers({
    offTeam: makeTeam(94),
    defTeam: makeTeam(81),
    difficulty: 'ALL_PRO',
  });
  assert.ok(Math.abs(allPro.offenseSuccessDelta - 0.12) < 1e-9);
  assert.ok(Math.abs(allPro.offenseYardsMultiplier - 1.225) < 1e-9);

  const hof = computePlayTierGapModifiers({
    offTeam: makeTeam(94),
    defTeam: makeTeam(81),
    difficulty: 'HALL_OF_FAME',
  });
  assert.ok(Math.abs(hof.offenseSuccessDelta - 0.08) < 1e-9);
  assert.ok(Math.abs(hof.offenseYardsMultiplier - 1.15) < 1e-9);

  // Exception clause: Playoff & CFB Week 12 Rivalry Week halve the bonus (0.5x)
  const playoffHalf = computePlayTierGapModifiers({
    offTeam: makeTeam(94),
    defTeam: makeTeam(81),
    difficulty: 'PRO',
    isPlayoff: true,
  });
  assert.ok(Math.abs(playoffHalf.offenseSuccessDelta - 0.08) < 1e-9);

  const rivalryHalf = computeQuickSimTierGapEdge({
    homeTeam: makeTeam(94),
    awayTeam: makeTeam(81),
    difficulty: 'PRO',
    isCfbRivalryWeek: true,
  });
  const regularFull = computeQuickSimTierGapEdge({
    homeTeam: makeTeam(94),
    awayTeam: makeTeam(81),
    difficulty: 'PRO',
  });
  assert.ok(
    Math.abs(rivalryHalf.homeScoreShift - regularFull.homeScoreShift * 0.5) < 1e-9
  );
});

test('Tier Gap Bonus Monte Carlo win-rate calibration (NFL & CFB quick sims)', () => {
  const baseStrong = { ...NFL_TEAMS[0], offenseRating: 91, defenseRating: 91 }; // 91 OVR
  const oppGap6 = { ...NFL_TEAMS[1], offenseRating: 85, defenseRating: 85 }; // 85 OVR (gap 6)
  const oppGap10 = { ...NFL_TEAMS[2], offenseRating: 81, defenseRating: 81 }; // 81 OVR (gap 10)
  const oppGap13 = { ...NFL_TEAMS[3], offenseRating: 78, defenseRating: 78 }; // 78 OVR (gap 13)

  const rng1 = createSeededRng(101);
  let winsGap6 = 0;
  for (let i = 0; i < 400; i++) {
    const res = simulateCpuGame(baseStrong, oppGap6, rng1, {
      neutralSite: true,
      difficulty: 'PRO',
    });
    if (res.homeScore > res.awayScore) winsGap6++;
  }
  const wr6 = winsGap6 / 400;
  assert.ok(
    wr6 >= 0.68 && wr6 <= 0.85,
    `Expected gap-6 win rate around 72-78%, got ${(wr6 * 100).toFixed(1)}%`
  );

  const rng2 = createSeededRng(202);
  let winsGap10 = 0;
  for (let i = 0; i < 400; i++) {
    const res = simulateCpuGame(baseStrong, oppGap10, rng2, {
      neutralSite: true,
      difficulty: 'PRO',
    });
    if (res.homeScore > res.awayScore) winsGap10++;
  }
  const wr10 = winsGap10 / 400;
  assert.ok(
    wr10 >= 0.82,
    `Expected gap-10 win rate >= 82% (target 85%+), got ${(wr10 * 100).toFixed(1)}%`
  );

  const rng3 = createSeededRng(303);
  let winsGap13 = 0;
  for (let i = 0; i < 400; i++) {
    const res = simulateCpuGame(baseStrong, oppGap13, rng3, {
      neutralSite: true,
      difficulty: 'PRO',
    });
    if (res.homeScore > res.awayScore) winsGap13++;
  }
  const wr13 = winsGap13 / 400;
  assert.ok(
    wr13 >= 0.89,
    `Expected gap-13 dominant win rate >= 89%, got ${(wr13 * 100).toFixed(1)}%`
  );

  // CFB quick sim also reflects clear OVR gap dominance
  const cfbStrong = { ...getCfbTeamById('OSU'), offenseRating: 93, defenseRating: 93 };
  const cfbWeak = { ...getCfbTeamById('WIS'), offenseRating: 82, defenseRating: 82 };
  const rng4 = createSeededRng(404);
  let cfbWins = 0;
  for (let i = 0; i < 300; i++) {
    const res = simulateCfbCpuGame(cfbStrong, cfbWeak, {
      neutralSite: true,
      rng: rng4,
      difficulty: 'PRO',
    });
    if (res.homeScore > res.awayScore) cfbWins++;
  }
  assert.ok(
    cfbWins / 300 >= 0.82,
    `Expected CFB gap-11 win rate >= 82%, got ${((cfbWins / 300) * 100).toFixed(1)}%`
  );
});

test('CFB Week 12 Rivalry Week schedules iconic rivalries cleanly and awards trophy + +12% Fan Support', () => {
  const rng = createSeededRng(777);
  const season = createCfbDynastySeason('AUB', rng);

  // Verify 32 games per week, 12 games per team
  assert.equal(season.weeks.length, 12);
  const wk12 = season.weeks[11];
  assert.equal(wk12.week, 12);
  assert.equal(wk12.games.length, 32);

  // Check iconic rivalries pinned to Week 12
  const hasMatchupInWk12 = (a: string, b: string) =>
    wk12.games.some(
      (g) =>
        (g.homeTeamId === a && g.awayTeamId === b) ||
        (g.homeTeamId === b && g.awayTeamId === a)
    );

  assert.ok(hasMatchupInWk12('AUB', 'ALA'), 'Iron Bowl should be in Week 12');
  assert.ok(hasMatchupInWk12('OSU', 'MICH'), 'The Game should be in Week 12');
  assert.ok(hasMatchupInWk12('UTAH', 'BYU'), 'Holy War should be in Week 12');
  assert.ok(hasMatchupInWk12('TEX', 'OU'), 'Red River Rivalry should be in Week 12');
  assert.ok(hasMatchupInWk12('ND', 'USC'), 'Jeweled Shillelagh should be in Week 12');

  const ironBowl = wk12.games.find(
    (g) =>
      (g.homeTeamId === 'AUB' && g.awayTeamId === 'ALA') ||
      (g.homeTeamId === 'ALA' && g.awayTeamId === 'AUB')
  );
  assert.ok(ironBowl);
  assert.equal(ironBowl.isRivalryGame, true);
  assert.equal(ironBowl.rivalryName, 'Iron Bowl');
  assert.ok(ironBowl.rivalryTrophy);

  // Simulate weeks 1-11, then win Week 12 Iron Bowl by 24 points (triggers Trophy + +12% Fan Support + Style Points)
  let cur = season;
  for (let w = 1; w <= 11; w++) {
    cur = resolveCfbSeasonWeek(cur, undefined, rng);
  }
  const fanBefore = cur.fanSupport;
  const wk12Game = getCfbUserWeekGame(cur, 12)!;
  const isAubHome = wk12Game.homeTeamId === 'AUB';
  const afterIronBowl = resolveCfbSeasonWeek(
    cur,
    {
      gameId: wk12Game.id,
      boxScore: makeDummyBoxScore(isAubHome ? 38 : 14, isAubHome ? 14 : 38),
    },
    rng
  );

  // Verify Iron Bowl trophy collected & fanSupport boosted by at least +12 (plus any ranked/storming bonus)
  const trophies = afterIronBowl.career.rivalryTrophies ?? [];
  assert.ok(trophies.some((t) => t.rivalryId === 'iron-bowl' && t.winsCount === 1));
  assert.ok(
    afterIronBowl.fanSupport >= Math.min(100, fanBefore + 12),
    `Expected rivalry win fanSupport >= ${Math.min(100, fanBefore + 12)}, got ${afterIronBowl.fanSupport}`
  );

  const resolvedWk12Game = afterIronBowl.weeks[11].games.find(
    (g) => g.id === wk12Game.id
  )!;
  assert.equal(resolvedWk12Game.isStylePointsWin, true);
});

test('CFB Style Points (+21pt blowout) boosts AP poll ranking & AD delivers weekly CFP cutline briefing', () => {
  const rng = createSeededRng(888);
  const season = createCfbDynastySeason('TEX', rng);
  const wk1Game = getCfbUserWeekGame(season, 1)!;
  const isHome = wk1Game.homeTeamId === 'TEX';

  // Compare identical record with a 3-point win vs a 28-point Style Points blowout
  const closeWinSeason = resolveCfbSeasonWeek(
    season,
    {
      gameId: wk1Game.id,
      boxScore: makeDummyBoxScore(isHome ? 24 : 21, isHome ? 21 : 24),
    },
    createSeededRng(999)
  );
  const blowoutSeason = resolveCfbSeasonWeek(
    season,
    {
      gameId: wk1Game.id,
      boxScore: makeDummyBoxScore(isHome ? 42 : 14, isHome ? 14 : 42),
    },
    createSeededRng(999)
  );

  const closePoll = computeApTop25(closeWinSeason).apPoll.find(
    (p) => p.teamId === 'TEX'
  );
  const blowoutPoll = computeApTop25(blowoutSeason).apPoll.find(
    (p) => p.teamId === 'TEX'
  );
  assert.ok(closePoll && blowoutPoll);
  assert.ok(
    blowoutPoll.pollScore > closePoll.pollScore + 4,
    `Expected Style Points win to raise pollScore (${blowoutPoll.pollScore} vs ${closePoll.pollScore})`
  );

  // AD weekly CFP cutline briefing appears in RPG dialogue (Week 3 or non-dilemma week)
  const wk3Season = resolveCfbSeasonWeek(blowoutSeason, undefined, createSeededRng(991));
  const briefing = buildCfbWeeklyRpgBriefing({
    ...wk3Season,
    prologueDismissed: true,
  });
  assert.equal(briefing.speaker, 'GM');
  assert.ok(
    briefing.dialogue.includes('CFP') || briefing.dialogue.includes('커트라인'),
    `AD briefing should mention CFP cutline, got: ${briefing.dialogue}`
  );
});

test('CFB Campus GameDay maximizes Crowd Noise on 2nd down & Commit Flip / Transfer Portal work in offseason', () => {
  // Campus GameDay detection
  assert.equal(isCfbCampusGamedayMatchup(3, 7), true);
  assert.equal(isCfbCampusGamedayMatchup(1, 10), true);
  assert.equal(isCfbCampusGamedayMatchup(3, 14), false);
  assert.equal(isCfbCampusGamedayMatchup(null, 5), false);

  const match = createInitialMatchState(NFL_TEAMS[0], NFL_TEAMS[1], 'season', createSeededRng(11), {
    userSide: 'away',
  });
  const gamedayState = {
    ...match,
    isCfbMatch: true,
    cfbIsCampusGameday: true,
    possession: 'away' as const,
    down: 2 as const,
    noHuddle: false,
  };
  const noise = evaluateCrowdNoiseStatus({
    state: gamedayState,
    userFanSupport: 50,
    isDivisionRivalry: false,
  });
  assert.equal(noise.active, true);
  assert.equal(noise.intensity, 'DEAFENING');
  assert.equal(noise.isHighRiskSnap, true);

  // Commit Flip deterministic trigger (rng < 0.16)
  const flip = maybeTriggerRecruitingCommitFlip({
    userTeamId: 'AUB',
    seasonYear: 2026,
    alreadyFlippedThisOffseason: false,
    rng: () => 0.05,
  });
  assert.ok(flip);
  assert.equal(flip.recruit.stars, 5);
  assert.equal(flip.recruit.cost, 0);
  assert.equal(flip.flippedFromSchool, 'Alabama');

  // Offseason Transfer Portal: 3 candidates & applied to next season
  const rng = createSeededRng(555);
  let cur = createCfbDynastySeason('OSU', rng);
  cur = simulateRemainingCfbRegularSeason(cur, rng);
  cur = enterCfbConferenceChampionships(cur);
  while (cur.postseason && cur.postseason.currentRound !== 'COMPLETE') {
    cur = resolveCfbPostseasonRound(cur, undefined, rng);
  }
  cur = openCfbOffseason(cur);
  assert.ok(cur.offseason);
  const candidates = cur.offseason.transferPortalCandidates ?? [];
  assert.equal(candidates.length, 3);

  const chosenTransfer = candidates[0];
  const offBefore = cur.offseason.postGradOffense;
  const defBefore = cur.offseason.postGradDefense;

  const nextSeason = completeCfbOffseasonAndStartNextSeason(
    cur,
    [],
    rng,
    chosenTransfer
  );
  assert.equal(nextSeason.seasonYear, 2027);
  const nextRatings = nextSeason.teamRatings['OSU'];
  assert.ok(
    nextRatings.offenseRating >= offBefore && nextRatings.defenseRating >= defBefore
  );
  assert.ok(
    nextRatings.offenseRating > offBefore || nextRatings.defenseRating > defBefore,
    'Selected Transfer Portal player should improve next season team ratings'
  );

  // Rivalry metadata catalog check
  assert.equal(getCfbRivalryMeta('TEX', 'OU')?.name, 'Red River Rivalry');
  assert.equal(getCfbRivalryMeta('UTAH', 'BYU')?.name, 'Holy War');
  assert.equal(getCfbRivalryMeta('ND', 'USC')?.name, 'Jeweled Shillelagh');
});
