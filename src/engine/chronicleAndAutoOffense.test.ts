import test from 'node:test';
import assert from 'node:assert/strict';
import { getTeamById } from '../data/nflTeams';
import { createInitialMatchState } from './simulator';
import { advanceAutoOffenseStep } from './autoOffense';
import {
  buildWeeklyRpgBriefing,
  evaluateRetirementEnding,
  generateCoachingCarouselOffers,
} from './coachChronicle';
import { buildOffseasonDraftAndFa } from './franchiseMeta';
import {
  applyWeeklyRpgChoice,
  completeOffseasonAndStartNextSeason,
  createFranchiseSeason,
  dismissPrologue,
  openOffseason,
  resolveSeasonWeek,
  simulateRemainingRegularSeason,
} from './season';
import { enterPostseason, resolvePlayoffRound } from './playoffs';

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('Offseason generates 5 distinct real-name Draft prospects & 5 real-name FAs that vary across seasons and eras', () => {
  const rng1 = createSeededRng(101);
  const off2027 = buildOffseasonDraftAndFa(2026, 14, 2, 'note', rng1);
  assert.equal(off2027.draftRounds.length, 2);
  assert.equal(off2027.draftRounds[0].length, 5);
  assert.equal(off2027.draftRounds[1].length, 5);
  assert.equal(off2027.freeAgents.length, 5);

  // Unique positions within Round 1 and zero name overlap between Round 1 & Round 2
  const r1Pos = new Set(off2027.draftRounds[0].map((c) => c.position));
  assert.equal(r1Pos.size, 5, 'Round 1 should have 5 distinct positions');
  const r1Names = new Set(off2027.draftRounds[0].map((c) => c.name));
  const r2Names = new Set(off2027.draftRounds[1].map((c) => c.name));
  for (const name of r2Names) {
    assert.ok(!r1Names.has(name), `Duplicate player ${name} across draft rounds`);
  }

  // Next season excluding seen names produces fresh real names
  const seen = [
    ...off2027.draftRounds.flat().map((c) => c.name),
    ...off2027.freeAgents.map((f) => f.name),
  ];
  const off2028 = buildOffseasonDraftAndFa(2027, 18, 1, 'note', createSeededRng(202), {
    excludePlayerNames: seen,
  });
  assert.equal(off2028.draftRounds[0].length, 5);
  const overlapDraft = off2028.draftRounds[0].filter((c) => seen.includes(c.name));
  assert.equal(overlapDraft.length, 0, 'Fresh season draft should avoid recently seen names');

  // Historical 1966 -> 1967 uses 1960s_70s legend pool (distinct from 2020s pool)
  const off1967 = buildOffseasonDraftAndFa(1966, 5, 1, 'note', createSeededRng(303));
  assert.equal(off1967.draftRounds[0].length, 5);
  assert.equal(off1967.freeAgents.length, 5);
  const modernSet = new Set(off2027.draftRounds[0].map((c) => c.name));
  assert.ok(
    off1967.draftRounds[0].every((c) => !modernSet.has(c.name)),
    '1967 historical class should draw from era-appropriate legends'
  );
});

test('Auto-Offense advances user offensive drives including 4th-down & PAT decisions and pauses on clutch', () => {
  const rng = createSeededRng(404);
  const kc = getTeamById('KC');
  const sf = getTeamById('SF');
  let state = createInitialMatchState(kc, sf, 'friendly', () => 0.1);
  assert.equal(state.possession, state.userSide);

  // Run up to 15 OC steps and verify plays advance without error
  const startSeq = state.playSequence;
  let steps = 0;
  while (
    steps < 15 &&
    state.phase !== 'FINAL' &&
    ((state.phase === 'REGULAR' && state.possession === state.userSide) ||
      (state.phase === 'PAT' && state.patScoringSide === state.userSide))
  ) {
    const res = advanceAutoOffenseStep(state, rng, {
      pauseOnClutch: true,
      continuousSimCast: false,
    });
    state = res.state;
    steps += 1;
    if (res.stopReason === 'POSSESSION_CHANGE' || res.stopReason === 'FINAL') break;
  }
  assert.ok(state.playSequence > startSeq, 'OC Auto-Offense should execute scrimmage plays');

  // Clutch pause check: Q4 <= 2:00 while trailing by 3 triggers CLUTCH_MOMENT pause
  const clutchState = {
    ...createInitialMatchState(kc, sf, 'friendly', () => 0.1),
    quarter: 4,
    clockSeconds: 95,
    homeScore: 17,
    awayScore: 20,
    possession: 'home' as const,
    userSide: 'home' as const,
  };
  const clutchRes = advanceAutoOffenseStep(clutchState, rng, {
    pauseOnClutch: true,
    clutchAcknowledged: false,
  });
  assert.equal(clutchRes.stopReason, 'CLUTCH_MOMENT');

  // When clutchAcknowledged=true, OC proceeds to execute a play
  const resumeRes = advanceAutoOffenseStep(clutchState, rng, {
    pauseOnClutch: true,
    clutchAcknowledged: true,
  });
  assert.ok(resumeRes.state.playSequence > clutchState.playSequence);
});

test('Coach Chronicle: 20s prologue, weekly dilemma buff, aging, Coaching Carousel transfer, and 4 retirement tiers', () => {
  const rng = createSeededRng(505);
  let season = createFranchiseSeason('KC', rng, {
    mode: 'modern',
    coachName: '박전술',
    coachStartAge: 25,
  });

  // 1. Coach starts at age 25, year 1, with Prologue briefing
  assert.equal(season.career.coachProfile?.coachName, '박전술');
  assert.equal(season.career.coachProfile?.startAge, 25);
  assert.equal(season.career.coachProfile?.currentAge, 25);
  assert.equal(season.career.coachProfile?.careerYear, 1);
  assert.equal(season.prologueDismissed, false);

  const prologue = buildWeeklyRpgBriefing({
    seasonYear: season.seasonYear,
    currentWeek: 1,
    totalWeeks: season.totalWeeks,
    mode: season.mode,
    userTeamName: 'Kansas City Chiefs',
    userTeamOff: 90,
    userTeamDef: 86,
    opponent: {
      name: 'Buffalo Bills',
      abbr: 'BUF',
      offenseRating: 91,
      defenseRating: 85,
      isDivisionGame: false,
      isHome: true,
    },
    isPostseason: false,
    coachProfile: season.career.coachProfile!,
    prologueDismissed: Boolean(season.prologueDismissed),
    retirementAdviceDismissedYear: null,
    weeklyEventAlreadyResolved: false,
  });
  assert.equal(prologue.kind, 'PROLOGUE');
  assert.ok(prologue.dialogue.includes('25세'));

  season = dismissPrologue(season);
  assert.equal(season.prologueDismissed, true);

  // 2. Advance to Week 3 -> Locker Room Dilemma triggers & applies weekly buff
  season = resolveSeasonWeek(season, undefined, rng); // W1 -> W2
  season = resolveSeasonWeek(season, undefined, rng); // W2 -> W3
  assert.equal(season.currentWeek, 3);

  const week3Briefing = buildWeeklyRpgBriefing({
    seasonYear: season.seasonYear,
    currentWeek: 3,
    totalWeeks: season.totalWeeks,
    mode: season.mode,
    userTeamName: 'Kansas City Chiefs',
    userTeamOff: 90,
    userTeamDef: 86,
    opponent: {
      name: 'Denver Broncos',
      abbr: 'DEN',
      offenseRating: 80,
      defenseRating: 84,
      isDivisionGame: true,
      isHome: false,
    },
    isPostseason: false,
    coachProfile: season.career.coachProfile!,
    prologueDismissed: true,
    retirementAdviceDismissedYear: null,
    weeklyEventAlreadyResolved: false,
  });
  assert.equal(week3Briefing.kind, 'DILEMMA');
  assert.ok(week3Briefing.choices && week3Briefing.choices.length === 2);

  season = applyWeeklyRpgChoice(season, week3Briefing.choices![0]);
  assert.equal(season.weeklyBuff?.week, 3);
  assert.ok(season.resolvedWeeklyEventWeeks?.includes(3));

  // Resolving week 3 clears weeklyBuff
  season = resolveSeasonWeek(season, undefined, rng);
  assert.equal(season.weeklyBuff, null);

  // 3. Finish regular season + playoffs + open Offseason -> Coaching Carousel offers 2-3 teams
  season = simulateRemainingRegularSeason(season, rng);
  season = enterPostseason(season);
  while (season.postseason && season.postseason.currentRound !== 'COMPLETE') {
    season = resolvePlayoffRound(season, undefined, rng);
  }
  season = openOffseason(season, rng);
  const offers = season.offseason?.jobOffers ?? [];
  assert.ok(offers.length >= 2 && offers.length <= 3, `Expected 2-3 job offers, got ${offers.length}`);
  assert.ok(offers.every((o) => o.teamId !== 'KC'));

  // 4. Transfer to first offered team -> age +1, careerYear +1, 2 teamStints tracked
  const targetOfferTeam = offers[0].teamId;
  const nextSeason = completeOffseasonAndStartNextSeason(
    season,
    season.offseason!.draftRounds[0] ? [season.offseason!.draftRounds[0][0]] : [],
    [season.offseason!.freeAgents[0]],
    rng,
    targetOfferTeam
  );
  assert.equal(nextSeason.userTeamId, targetOfferTeam);
  assert.equal(nextSeason.career.coachProfile?.currentAge, 26);
  assert.equal(nextSeason.career.coachProfile?.careerYear, 2);
  assert.equal(nextSeason.career.coachProfile?.teamStints.length, 2);
  assert.equal(nextSeason.career.coachProfile?.teamStints[0].teamId, 'KC');
  assert.equal(nextSeason.career.coachProfile?.teamStints[1].teamId, targetOfferTeam);

  // 5. All 4 Retirement Ending grades
  const hof = evaluateRetirementEnding({
    coachName: '박전술',
    startAge: 25,
    currentAge: 55,
    superBowlWins: 4,
    totalWins: 320,
    totalLosses: 140,
    totalTies: 2,
    playoffAppearances: 20,
    scorigamiCount: 15,
  });
  assert.equal(hof.grade, 'HALL_OF_FAME');

  const broadcaster = evaluateRetirementEnding({
    coachName: '박전술',
    startAge: 25,
    currentAge: 45,
    superBowlWins: 2,
    totalWins: 180,
    totalLosses: 130,
    totalTies: 0,
    playoffAppearances: 11,
    scorigamiCount: 8,
  });
  assert.equal(broadcaster.grade, 'BROADCAST_LEGEND');

  const college = evaluateRetirementEnding({
    coachName: '박전술',
    startAge: 25,
    currentAge: 42,
    superBowlWins: 0,
    totalWins: 120,
    totalLosses: 100,
    totalTies: 0,
    playoffAppearances: 6,
    scorigamiCount: 5,
  });
  assert.equal(college.grade, 'COLLEGE_LEGEND');

  const academy = evaluateRetirementEnding({
    coachName: '박전술',
    startAge: 25,
    currentAge: 38,
    superBowlWins: 0,
    totalWins: 65,
    totalLosses: 110,
    totalTies: 1,
    playoffAppearances: 1,
    scorigamiCount: 3,
  });
  assert.equal(academy.grade, 'ROMANTIC_ACADEMY');

  // Verify Coaching Carousel offer generator directly
  const directOffers = generateCoachingCarouselOffers({
    nextSeasonYear: 2028,
    mode: 'modern',
    currentUserTeamId: 'KC',
    activeTeamIds: season.activeTeamIds,
    teamRatings: season.teamRatings,
    worstToBestTeamIds: season.activeTeamIds,
    careerWinPct: 0.72,
    superBowlWins: 2,
    rng: createSeededRng(777),
  });
  assert.equal(directOffers.length, 3);
  assert.equal(directOffers[0].offerType, 'CONTENDER');
});
