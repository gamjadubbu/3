import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_CFB_TEAMS,
  CFB_OPPONENT_ONLY_TEAMS,
  CFB_PLAYABLE_TEAMS,
  cfbTeamToMatchTeam,
  getCfbTeamById,
} from '../data/cfbTeams';
import {
  CFB_REGULAR_WEEKS,
  applyCfbWeeklyRpgChoice,
  checkFieldStormingUpset,
  completeCfbOffseasonAndStartNextSeason,
  computeApTop25,
  createCfbDynastySeason,
  dismissCfbPrologue,
  enterCfbConferenceChampionships,
  generateCfbRegularSeasonSchedule,
  getCfbTeamWithRatings,
  getCfbUserWeekGame,
  openCfbOffseason,
  resolveCfbPostseasonRound,
  resolveCfbSeasonWeek,
  simulateRemainingCfbRegularSeason,
} from './cfbSeason';
import {
  buildCfbWeeklyRpgBriefing,
  computeCfbTeamOvr,
} from './cfbCoachBriefing';
import {
  reconcileCfbOvertimeTransition,
  simulateCfbMatchToEnd,
} from './cfbOvertime';
import {
  deleteCfbSaveSlot,
  loadAllCfbSaveSlots,
  loadCfbSaveSlot,
  saveCfbCareerToSlot,
} from './cfbStorage';
import { createInitialMatchState, executePat, executeScrimmagePlay, toBoxScoreSnapshot } from './simulator';
import type { StorageLike } from './careerStorage';

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

test('CFB 64-team 2-tier roster structure (36 playable across 4 conferences + 28 opponent-only)', () => {
  assert.equal(CFB_PLAYABLE_TEAMS.length, 36);
  assert.equal(CFB_OPPONENT_ONLY_TEAMS.length, 28);
  assert.equal(ALL_CFB_TEAMS.length, 64);

  const uniqueIds = new Set(ALL_CFB_TEAMS.map((t) => t.id));
  assert.equal(uniqueIds.size, 64, 'All 64 CFB team IDs must be unique');

  const sec = CFB_PLAYABLE_TEAMS.filter((t) => t.conference === 'SEC');
  const bigTen = CFB_PLAYABLE_TEAMS.filter((t) => t.conference === 'BIG_TEN');
  const big12 = CFB_PLAYABLE_TEAMS.filter((t) => t.conference === 'BIG_12');
  const accInd = CFB_PLAYABLE_TEAMS.filter((t) => t.conference === 'ACC_IND');

  assert.equal(sec.length, 10);
  assert.equal(bigTen.length, 10);
  assert.equal(big12.length, 8);
  assert.equal(accInd.length, 8);

  // Every playable team must have 2026 traits & 3 authentic star players
  for (const team of CFB_PLAYABLE_TEAMS) {
    assert.equal(team.playable, true);
    assert.ok(team.traitsKo.length >= 20, `${team.id} traitsKo should be descriptive`);
    assert.equal(
      team.starPlayers2026.length,
      3,
      `${team.id} should have 3 representative 2026 star players`
    );
  }
  for (const opp of CFB_OPPONENT_ONLY_TEAMS) {
    assert.equal(opp.playable, false);
  }
});

test('CFB 12-week schedule integrity: 32 games/week, 12 games/team, 0 double-bookings, includes opponent-only teams', () => {
  const rng = createSeededRng(202601);
  const weeks = generateCfbRegularSeasonSchedule('AUB', rng);
  assert.equal(weeks.length, CFB_REGULAR_WEEKS);

  const teamCounts = new Map<string, number>();
  let opponentOnlyAppearances = 0;
  const oppOnlyIds = new Set(CFB_OPPONENT_ONLY_TEAMS.map((t) => t.id));

  for (const week of weeks) {
    assert.equal(week.games.length, 32, `Week ${week.week} must have 32 games for 64 teams`);
    const seenThisWeek = new Set<string>();
    for (const g of week.games) {
      assert.notEqual(g.homeTeamId, g.awayTeamId);
      assert.equal(seenThisWeek.has(g.homeTeamId), false, `Double-booked ${g.homeTeamId} in W${week.week}`);
      assert.equal(seenThisWeek.has(g.awayTeamId), false, `Double-booked ${g.awayTeamId} in W${week.week}`);
      seenThisWeek.add(g.homeTeamId);
      seenThisWeek.add(g.awayTeamId);

      teamCounts.set(g.homeTeamId, (teamCounts.get(g.homeTeamId) ?? 0) + 1);
      teamCounts.set(g.awayTeamId, (teamCounts.get(g.awayTeamId) ?? 0) + 1);

      if (oppOnlyIds.has(g.homeTeamId) || oppOnlyIds.has(g.awayTeamId)) {
        opponentOnlyAppearances += 1;
      }
    }
  }

  assert.equal(teamCounts.size, 64);
  for (const [teamId, count] of teamCounts.entries()) {
    assert.equal(count, 12, `${teamId} must play exactly 12 regular-season games`);
  }
  assert.ok(opponentOnlyAppearances > 100, 'Opponent-only teams must appear across the schedule');
});

test('AP Top 25 updates weekly and NR beating Top 10 triggers Field Storming + Fan Support boost', () => {
  const rng = createSeededRng(202602);
  let state = createCfbDynastySeason('AUB', rng);
  assert.equal(state.apPoll.length, 25);
  assert.equal(state.apPoll[0].rank, 1);
  assert.equal(state.apPoll[24].rank, 25);

  // Direct Field Storming detector test: NR Auburn upsets #3 Georgia
  const storm = checkFieldStormingUpset({
    seasonYear: 2026,
    weekLabel: 'WEEK 5',
    homeTeamId: 'AUB',
    awayTeamId: 'UGA',
    homeScore: 27,
    awayScore: 24,
    homeRank: null,
    awayRank: 3,
    userTeamId: 'AUB',
  });
  assert.ok(storm !== null);
  assert.equal(storm.isUserUnderdog, true);
  assert.equal(storm.fanSupportDelta, 20);
  assert.ok(storm.headline.includes('UPSET! FIELD STORMING!'));

  // Inject NR user vs #2 opponent in Week 1 and verify resolveCfbSeasonWeek triggers Field Storming + boosts fanSupport
  const wk1Game = getCfbUserWeekGame(state, 1)!;
  const oppId = wk1Game.homeTeamId === 'AUB' ? wk1Game.awayTeamId : wk1Game.homeTeamId;
  const patchedApRanks: Record<string, number> = { ...state.apRanks, [oppId]: 2 };
  delete patchedApRanks['AUB'];
  state = { ...state, apRanks: patchedApRanks, fanSupport: 60 };

  const homeMatch = cfbTeamToMatchTeam(getCfbTeamById(wk1Game.homeTeamId));
  const awayMatch = cfbTeamToMatchTeam(getCfbTeamById(wk1Game.awayTeamId));
  const mockMatch = createInitialMatchState(homeMatch, awayMatch, 'season', rng);
  mockMatch.homeScore = wk1Game.homeTeamId === 'AUB' ? 31 : 21;
  mockMatch.awayScore = wk1Game.awayTeamId === 'AUB' ? 31 : 21;
  mockMatch.phase = 'FINAL';

  const afterWk1 = resolveCfbSeasonWeek(
    state,
    { gameId: wk1Game.id, boxScore: toBoxScoreSnapshot(mockMatch) },
    rng
  );
  assert.ok(afterWk1.pendingFieldStorming !== null, 'Field Storming should trigger on NR upset of #2');
  assert.ok(afterWk1.fanSupport >= 75, `Fan support should surge on Field Storming (got ${afterWk1.fanSupport})`);
  assert.equal(afterWk1.currentWeek, 2);

  const pollCheck = computeApTop25(afterWk1);
  assert.equal(pollCheck.apPoll.length, 25);
});

test('Full CFB season -> Conference Championships -> 12-team CFP & Bowl Games -> Senior Graduation & High School Recruiting', () => {
  const rng = createSeededRng(202603);
  let state = createCfbDynastySeason('OSU', rng, { coachName: '테스트감독', coachStartAge: 28 });

  // Simulate 12-week regular season
  state = simulateRemainingCfbRegularSeason(state, rng);
  assert.equal(state.currentWeek, 13);

  // Enter Conference Championships (SEC, Big Ten, Big 12, ACC)
  state = enterCfbConferenceChampionships(state);
  assert.ok(state.postseason !== null);
  assert.equal(state.postseason.currentRound, 'CONF_CHAMP');
  assert.equal(state.postseason.confChampGames.length, 4);

  // Resolve Conference Championships -> builds 12-team CFP + Bowl Games
  state = resolveCfbPostseasonRound(state, undefined, rng);
  assert.equal(state.postseason!.currentRound, 'CFP_R1');
  assert.equal(state.postseason!.cfpSeeds.length, 12, 'CFP must seed exactly 12 teams');
  const r1Games = state.postseason!.cfpMatchups.filter((m) => m.round === 'CFP_R1');
  assert.equal(r1Games.length, 4, 'Seeds 5-12 play 4 First Round games (1-4 have Bye)');
  assert.ok(state.postseason!.bowlGames.length >= 4, 'Non-CFP Bowl Games should be generated for 6+ win teams');

  // Verify seeds #1-#4 got First Round Byes
  const r1Teams = new Set(
    r1Games.flatMap((m) => [m.homeTeamId, m.awayTeamId])
  );
  for (let i = 0; i < 4; i += 1) {
    assert.equal(
      r1Teams.has(state.postseason!.cfpSeeds[i].teamId),
      false,
      `Seed #${i + 1} must receive a CFP First-Round Bye`
    );
  }

  // Advance CFP R1 -> QF -> SF -> National Championship -> COMPLETE
  let guard = 0;
  while (state.postseason!.currentRound !== 'COMPLETE' && guard < 8) {
    state = resolveCfbPostseasonRound(state, undefined, rng);
    guard += 1;
  }
  assert.equal(state.postseason!.currentRound, 'COMPLETE');
  assert.ok(state.postseason!.nationalChampionId !== null);
  assert.equal(
    state.postseason!.cfpMatchups.filter((m) => m.round === 'CFP_QF').length,
    4
  );
  assert.equal(
    state.postseason!.cfpMatchups.filter((m) => m.round === 'CFP_SF').length,
    2
  );
  assert.equal(
    state.postseason!.cfpMatchups.filter((m) => m.round === 'CFP_FINAL').length,
    1
  );

  // Offseason: Senior Graduation + High School Recruiting
  const beforeOff = state.teamRatings[state.userTeamId];
  state = openCfbOffseason(state, rng);
  assert.ok(state.offseason !== null);
  assert.ok(state.offseason.graduationOffLoss >= 1 && state.offseason.graduationDefLoss >= 1);
  assert.ok(state.offseason.recruitingPoints >= 300);
  assert.ok(state.offseason.recruits.length >= 10);

  // Pick affordable recruits
  let remaining = state.offseason.recruitingPoints;
  const signed = [];
  for (const card of state.offseason.recruits) {
    if (card.cost <= remaining && signed.length < 4) {
      signed.push(card);
      remaining -= card.cost;
    }
  }
  assert.ok(signed.length >= 1);

  const nextSeason = completeCfbOffseasonAndStartNextSeason(state, signed, rng);
  assert.equal(nextSeason.seasonYear, 2027);
  assert.equal(nextSeason.currentWeek, 1);
  assert.equal(nextSeason.postseason, null);
  assert.equal(nextSeason.offseason, null);
  assert.equal(nextSeason.career.careerYear, 2);
  assert.equal(nextSeason.career.currentAge, 29);
  assert.equal(nextSeason.career.seasonHistory.length, 1);
  assert.ok(nextSeason.teamRatings[nextSeason.userTeamId].offenseRating >= 68);
  assert.ok(beforeOff.offenseRating > 0);
});

test('NCAA College Football Overtime rules: OPP 25 alternating (OT1/OT2) -> 3OT+ 2-Point Conversion Shootout from OPP 3', () => {
  const aub = cfbTeamToMatchTeam(getCfbTeamById('AUB'));
  const bama = cfbTeamToMatchTeam(getCfbTeamById('BAMA'));
  const base = createInitialMatchState(aub, bama, 'friendly', () => 0.1, {
    userSide: 'home',
    twoPointConversionAllowed: true,
  });

  // 1. Q4 tie -> enters CFB OT1 at OPP 25 (ballYard: 75), untimed, NFL OT disabled
  const prevQ4 = { ...base, isCfbMatch: true, quarter: 4, clockSeconds: 0, homeScore: 24, awayScore: 24 };
  const rawEnterOt = { ...prevQ4, quarter: 5, overtime: { ...prevQ4.overtime, active: true } };
  const ot1Start = reconcileCfbOvertimeTransition(prevQ4, rawEnterOt);

  assert.equal(ot1Start.cfbOvertime?.active, true);
  assert.equal(ot1Start.cfbOvertime?.otPeriod, 1);
  assert.equal(ot1Start.cfbOvertime?.half, 'TOP');
  assert.equal(ot1Start.cfbOvertime?.isTwoPointShootout, false);
  assert.equal(ot1Start.ballYard, 75, 'OT1 must start at OPP 25 (ballYard 75)');
  assert.equal(ot1Start.overtime.active, false, 'NFL sudden-death OT must stay disabled');

  // 2. Simulate tied OT2 BOTTOM ending -> must enter 3OT 2-Point Conversion Shootout at OPP 3 (ballYard: 97)
  const ot2BotPat = {
    ...ot1Start,
    quarter: 6,
    phase: 'PAT' as const,
    patScoringSide: 'home' as const,
    possession: 'home' as const,
    homeScore: 30,
    awayScore: 32,
    cfbOvertime: {
      active: true,
      otPeriod: 2,
      half: 'BOTTOM' as const,
      firstOffenseSide: 'away' as const,
      topPoints: 8,
      bottomPoints: 0,
      isTwoPointShootout: false,
    },
  };
  // Force successful 2PT to tie 32-32 at end of 2OT
  const afterPatTie = executePat(ot2BotPat, 'TWO_POINT', () => 0.01);
  const ot3Start = reconcileCfbOvertimeTransition(ot2BotPat, afterPatTie);

  assert.equal(ot3Start.homeScore, 32);
  assert.equal(ot3Start.awayScore, 32);
  assert.equal(ot3Start.cfbOvertime?.active, true);
  assert.equal(ot3Start.cfbOvertime?.otPeriod, 3);
  assert.equal(ot3Start.cfbOvertime?.isTwoPointShootout, true);
  assert.equal(ot3Start.ballYard, 97, '3OT+ 2-Point Shootout must start at OPP 3 (ballYard 97)');

  // 3. In 3OT TOP, a single play either adds +2 or +0 and immediately flips to BOTTOM at OPP 3
  const after3OtTopRaw = executeScrimmagePlay(ot3Start, 'SHORT_PASS', 'RUN_STOP', () => 0.05);
  const after3OtTop = reconcileCfbOvertimeTransition(ot3Start, after3OtTopRaw);
  assert.equal(after3OtTop.cfbOvertime?.half, 'BOTTOM');
  assert.equal(after3OtTop.ballYard, 97);
  const topScoreDelta =
    (after3OtTop.homeScore - ot3Start.homeScore) +
    (after3OtTop.awayScore - ot3Start.awayScore);
  assert.ok(topScoreDelta === 0 || topScoreDelta === 2, `3OT shootout must award 0 or 2 pts (got ${topScoreDelta})`);

  // 4. Mid-match Skip (`simulateCfbMatchToEnd`) from tied Q4 resolves cleanly to FINAL without ties
  const tiedMatch = {
    ...base,
    isCfbMatch: true,
    quarter: 4,
    clockSeconds: 5,
    homeScore: 21,
    awayScore: 21,
    possession: 'home' as const,
  };
  const skipped = simulateCfbMatchToEnd(tiedMatch, {
    difficulty: 'PRO',
    rng: createSeededRng(202699),
  });
  assert.equal(skipped.finalState.phase, 'FINAL');
  assert.notEqual(
    skipped.finalState.homeScore,
    skipped.finalState.awayScore,
    'CFB games must never end in a tie'
  );
});

test('CFB 3-slot save storage persists, loads, and deletes cleanly across slots 1..3', () => {
  const storage = createMemoryStorage();
  const cfb = createCfbDynastySeason('TEX', createSeededRng(202604), {
    coachName: '대학감독',
  });

  const saved = saveCfbCareerToSlot(2, cfb, storage);
  assert.ok(saved !== null);
  assert.equal(saved.summary.teamId, 'TEX');
  assert.equal(saved.summary.conferenceShort, 'SEC');

  const loaded = loadCfbSaveSlot(2, storage);
  assert.ok(loaded !== null);
  assert.equal(loaded.cfbSeason.userTeamId, 'TEX');
  assert.equal(loaded.summary.coachName, '대학감독');

  const allSlots = loadAllCfbSaveSlots(storage);
  assert.equal(allSlots[1], null);
  assert.ok(allSlots[2] !== null);
  assert.equal(allSlots[3], null);

  deleteCfbSaveSlot(2, storage);
  assert.equal(loadCfbSaveSlot(2, storage), null);
});

test('CFB coaching RPG briefings, weekly dilemma buffs, and Week 1-12 opponent OVRs work end-to-end', () => {
  const rng = createSeededRng(202605);
  let state = createCfbDynastySeason('ALA', rng, { coachName: '닉감독' });

  // 1. All 12 scheduled opponents have valid live OVR (OFF/DEF) ratings
  assert.equal(state.weeks.length, 12);
  for (let wk = 1; wk <= 12; wk += 1) {
    const game = getCfbUserWeekGame(state, wk);
    assert.ok(game !== null, `Week ${wk} must have a scheduled game`);
    const oppId = game.homeTeamId === 'ALA' ? game.awayTeamId : game.homeTeamId;
    const opp = getCfbTeamWithRatings(state, oppId);
    const ovr = computeCfbTeamOvr(opp.offenseRating, opp.defenseRating);
    assert.ok(ovr >= 68 && ovr <= 99, `Week ${wk} opponent OVR should be valid (got ${ovr})`);
  }

  // 2. Year 1 Week 1 shows AD debut prologue, then dismissing reveals matchup tip with OVR
  const prologue = buildCfbWeeklyRpgBriefing(state);
  assert.equal(prologue.kind, 'PROLOGUE');
  assert.equal(prologue.speaker, 'GM');

  state = dismissCfbPrologue(state);
  const wk1Tip = buildCfbWeeklyRpgBriefing(state);
  assert.equal(wk1Tip.kind, 'TIP');
  assert.ok(wk1Tip.dialogue.includes('OVR'), 'Weekly scouting tip should mention opponent OVR');

  // 3. Advancing to Week 2 triggers interactive locker room dilemma with 2 choices
  state = resolveCfbSeasonWeek(state, undefined, rng);
  assert.equal(state.currentWeek, 2);
  const wk2Dilemma = buildCfbWeeklyRpgBriefing(state);
  assert.equal(wk2Dilemma.kind, 'DILEMMA');
  assert.ok(wk2Dilemma.choices && wk2Dilemma.choices.length === 2);

  // 4. Selecting choice A stores weeklyBuff for Week 2 and switches briefing to TIP
  const chosen = wk2Dilemma.choices[0];
  state = applyCfbWeeklyRpgChoice(state, chosen);
  assert.ok(state.weeklyBuff && state.weeklyBuff.week === 2);
  assert.equal(state.weeklyChoiceResolvedWeek, 2);
  const afterChoice = buildCfbWeeklyRpgBriefing(state);
  assert.equal(afterChoice.kind, 'TIP');

  // 5. Advancing past Week 2 clears the weekly buff cleanly
  state = resolveCfbSeasonWeek(state, undefined, rng);
  assert.equal(state.currentWeek, 3);
  assert.equal(state.weeklyBuff, null);
});

