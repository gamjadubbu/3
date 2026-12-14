import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CFB_MAX_TEAM_OVR,
  applyCfbCollegeRatingCap,
  completeCfbOffseasonAndStartNextSeason,
  createCfbDynastySeason,
  enterCfbConferenceChampionships,
  openCfbOffseason,
  resolveCfbPostseasonRound,
  simulateRemainingCfbRegularSeason,
} from './cfbSeason';
import {
  generateCfbOffersForNflCoach,
  generateNflOffersForCfbCoach,
  transitionCfbCoachToNfl,
  transitionNflCoachToCfb,
} from './cfbToNflBridge';
import {
  applyTradeDeadline,
  completeOffseasonAndStartNextSeason,
  createFranchiseSeason,
  openOffseason,
  simulateRemainingRegularSeason,
} from './season';
import { ensureNflUserRoster, pickActiveNflUserMvpStar } from './nflRoster';
import { enterPostseason, generateSuperBowlMvp, resolvePlayoffRound } from './playoffs';
import { createInitialMatchState, toBoxScoreSnapshot } from './simulator';
import { getTeamById } from '../data/nflTeams';

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('CFB rating cap prevents 97/97 inflation across 6 consecutive powerhouse seasons', () => {
  const rng = createSeededRng(202607);

  // Soft-cap diminishing returns unit verification (84 + 15 raw is damped below raw 99 and strictly <= 94)
  const capped = applyCfbCollegeRatingCap(84, 15);
  assert.ok(capped < 99 && capped <= CFB_MAX_TEAM_OVR, `Expected diminishing return <= 94, got ${capped}`);
  assert.ok(applyCfbCollegeRatingCap(90, 20) <= CFB_MAX_TEAM_OVR);
  assert.equal(CFB_MAX_TEAM_OVR, 94);

  // Multi-year powerhouse dynasty loop (Georgia)
  let cfb = createCfbDynastySeason('UGA', rng, {
    coachName: '테스트 명장',
    coachStartAge: 42,
    difficulty: 'PRO',
  });

  for (let yr = 0; yr < 6; yr += 1) {
    cfb = simulateRemainingCfbRegularSeason(cfb, rng);
    cfb = enterCfbConferenceChampionships(cfb);
    let guard = 0;
    while (cfb.postseason && cfb.postseason.currentRound !== 'COMPLETE' && guard < 8) {
      cfb = resolveCfbPostseasonRound(cfb, undefined, rng);
      guard += 1;
    }
    cfb = openCfbOffseason(cfb, rng);
    assert.ok(cfb.offseason, 'offseason must open');

    // Spend maximum possible recruiting points on top-rated recruits + sign top transfer portal card
    let remainingPts = cfb.offseason.recruitingPoints;
    const signedRecruits = [];
    const sortedRecruits = [...cfb.offseason.recruits].sort(
      (a, b) => (b.offenseDelta + b.defenseDelta) - (a.offenseDelta + a.defenseDelta)
    );
    for (const r of sortedRecruits) {
      if (r.cost <= remainingPts) {
        signedRecruits.push(r);
        remainingPts -= r.cost;
      }
    }
    const topTransfer = cfb.offseason.transferPortalCandidates?.[0] ?? null;

    cfb = completeCfbOffseasonAndStartNextSeason(
      cfb,
      signedRecruits,
      rng,
      topTransfer
    );

    const userR = cfb.teamRatings[cfb.userTeamId];
    assert.ok(
      userR.offenseRating <= CFB_MAX_TEAM_OVR,
      `Year ${yr + 1}: user OFF (${userR.offenseRating}) exceeded max cap ${CFB_MAX_TEAM_OVR}`
    );
    assert.ok(
      userR.defenseRating <= CFB_MAX_TEAM_OVR,
      `Year ${yr + 1}: user DEF (${userR.defenseRating}) exceeded max cap ${CFB_MAX_TEAM_OVR}`
    );

    for (const [tid, r] of Object.entries(cfb.teamRatings)) {
      assert.ok(
        r.offenseRating <= CFB_MAX_TEAM_OVR && r.defenseRating <= CFB_MAX_TEAM_OVR,
        `Year ${yr + 1}: team ${tid} (${r.offenseRating}/${r.defenseRating}) exceeded cap ${CFB_MAX_TEAM_OVR}`
      );
    }
  }
});

test('CFB coach can review 4 tailored NFL offers and jump to NFL preserving identity & college legacy', () => {
  const rng = createSeededRng(88421);
  let cfb = createCfbDynastySeason('OSU', rng, {
    coachName: '김대학',
    coachStartAge: 39,
    difficulty: 'ALL_PRO',
  });
  cfb = simulateRemainingCfbRegularSeason(cfb, rng);
  cfb = enterCfbConferenceChampionships(cfb);
  let guard = 0;
  while (cfb.postseason && cfb.postseason.currentRound !== 'COMPLETE' && guard < 8) {
    cfb = resolveCfbPostseasonRound(cfb, undefined, rng);
    guard += 1;
  }

  const offers = generateNflOffersForCfbCoach(cfb, rng);
  assert.equal(offers.length, 4);
  const uniqueOfferIds = new Set(offers.map((o) => o.teamId));
  assert.equal(uniqueOfferIds.size, 4);

  const chosen = offers[0];
  const nfl = transitionCfbCoachToNfl(cfb, chosen.teamId, chosen, rng);
  assert.equal(nfl.userTeamId, chosen.teamId);
  assert.equal(nfl.career.coachProfile?.coachName, '김대학');
  assert.equal(nfl.career.coachProfile?.currentAge, cfb.career.currentAge);
  assert.equal(nfl.difficulty, 'ALL_PRO');
  assert.ok(nfl.career.collegeCareerSummary);
  assert.equal(nfl.career.collegeCareerSummary?.schoolId, 'OSU');
  assert.ok((nfl.userRoster?.length ?? 0) >= 6);
  assert.equal(nfl.departedPlayers?.length ?? 0, 0);
});

test('NFL roster dynamically adds Trade/Draft/FA acquisitions, removes traded/FA/retired players, and blocks retired/traded MVPs', () => {
  const rng = createSeededRng(424242);
  let nfl = createFranchiseSeason('KC', rng, {
    mode: 'modern',
    coachName: '박감독',
    coachStartAge: 44,
    difficulty: 'PRO',
  });

  const initialCount = ensureNflUserRoster(nfl).active.length;
  assert.ok(initialCount >= 6);

  // 1) Trade Deadline BUYER adds a named trade player
  const buyerSeason = applyTradeDeadline(nfl, { type: 'BUYER', target: 'OFF' });
  const buyerRoster = ensureNflUserRoster(buyerSeason);
  assert.equal(buyerRoster.active.length, initialCount + 1);
  assert.ok(buyerRoster.active.some((p) => p.origin === 'TRADE'));
  assert.ok(
    buyerSeason.tradeDeadlineSummary?.detail.includes(
      buyerRoster.active.find((p) => p.origin === 'TRADE')!.name
    )
  );

  // 2) Trade Deadline SELLER removes an active veteran and logs them in departedPlayers as TRADED
  const sellerSeason = applyTradeDeadline(nfl, { type: 'SELLER', target: 'DEF' });
  const sellerRoster = ensureNflUserRoster(sellerSeason);
  assert.equal(sellerRoster.active.length, initialCount - 1);
  assert.equal(sellerRoster.departed.length, 1);
  assert.equal(sellerRoster.departed[0].departureReason, 'TRADED');
  const tradedName = sellerRoster.departed[0].name;
  assert.ok(!sellerRoster.active.some((p) => p.name === tradedName));

  // 3) Offseason adds drafted rookie + signed FA, removes retired/FA-exited veteran, and never gives retired star MVP
  // Age a Key QB to 36 so retirement triggers cleanly
  const agedSeason = {
    ...buyerSeason,
    keyPlayers: buyerSeason.keyPlayers?.map((kp) =>
      kp.slot === 'QB' ? { ...kp, age: 36 } : kp
    ),
    userRoster: buyerSeason.userRoster?.map((p) =>
      p.keySlot === 'QB' ? { ...p, age: 36 } : p
    ),
  };
  const retiredQbName = agedSeason.keyPlayers!.find((k) => k.slot === 'QB')!.name;

  let finished = simulateRemainingRegularSeason(agedSeason, rng);
  finished = enterPostseason(finished);
  let poGuard = 0;
  while (finished.postseason && finished.postseason.currentRound !== 'COMPLETE' && poGuard < 6) {
    finished = resolvePlayoffRound(finished, undefined, rng);
    poGuard += 1;
  }

  const withOffseason = openOffseason(finished, rng);
  assert.ok(withOffseason.offseason);
  const draftPick = withOffseason.offseason.draftRounds[0]?.[0];
  const faPick = withOffseason.offseason.freeAgents[0];
  assert.ok(faPick, 'free agent pool must exist');

  const nextSeason = completeOffseasonAndStartNextSeason(
    withOffseason,
    draftPick ? [draftPick] : [],
    [faPick],
    rng
  );

  const nextRoster = ensureNflUserRoster(nextSeason);
  // Newly acquired FA (and Draft if available) must be on active roster
  assert.ok(
    nextRoster.active.some((p) => p.name === faPick.name && p.origin === 'FREE_AGENCY'),
    'Signed FA must be added to active NFL userRoster'
  );
  if (draftPick) {
    assert.ok(
      nextRoster.active.some((p) => p.name === draftPick.name && p.origin === 'DRAFT'),
      'Drafted rookie must be added to active NFL userRoster'
    );
  }
  // Retired QB must NOT be on active roster and MUST be in departedPlayers
  assert.ok(
    !nextRoster.active.some((p) => p.name === retiredQbName),
    'Retired QB must be removed from active NFL roster'
  );
  assert.ok(
    nextRoster.departed.some(
      (p) => p.name === retiredQbName && p.departureReason === 'RETIRED'
    ),
    'Retired QB must be recorded in departedPlayers'
  );

  // Active MVP pick & Super Bowl MVP must never pick the retired QB
  const mvpCandidate = pickActiveNflUserMvpStar(nextRoster.active);
  assert.ok(mvpCandidate);
  assert.notEqual(mvpCandidate.name, retiredQbName);

  const mockMatch = createInitialMatchState(
    getTeamById('KC'),
    getTeamById('SF'),
    'season',
    rng
  );
  const sbMvp = generateSuperBowlMvp(
    'KC',
    nextSeason,
    toBoxScoreSnapshot(mockMatch),
    rng
  );
  assert.notEqual(sbMvp.playerName, retiredQbName);
});

test('NFL coach can review 4 tailored CFB offers and jump to CFB preserving identity, age, and NFL career legacy', () => {
  const rng = createSeededRng(77531);
  let nfl = createFranchiseSeason('PHI', rng, {
    mode: 'modern',
    coachName: '이프로',
    coachStartAge: 48,
    difficulty: 'HALL_OF_FAME',
  });
  nfl = simulateRemainingRegularSeason(nfl, rng);
  nfl = enterPostseason(nfl);
  let guard = 0;
  while (nfl.postseason && nfl.postseason.currentRound !== 'COMPLETE' && guard < 6) {
    nfl = resolvePlayoffRound(nfl, undefined, rng);
    guard += 1;
  }

  const offers = generateCfbOffersForNflCoach(nfl, rng);
  assert.equal(offers.length, 4);
  assert.equal(new Set(offers.map((o) => o.schoolId)).size, 4);

  const chosen = offers[0];
  const cfb = transitionNflCoachToCfb(nfl, chosen.schoolId, chosen, rng);
  assert.equal(cfb.userTeamId, chosen.schoolId);
  assert.equal(cfb.career.coachName, '이프로');
  assert.equal(cfb.career.currentAge, nfl.career.coachProfile?.currentAge);
  assert.equal(cfb.difficulty, 'HALL_OF_FAME');
  assert.ok(cfb.career.nflCareerSummary);
  assert.equal(cfb.career.nflCareerSummary?.lastTeamId, 'PHI');
  assert.ok(
    (cfb.career.nflCareerSummary?.totalWins ?? 0) +
      (cfb.career.nflCareerSummary?.totalLosses ?? 0) >=
      17
  );
  assert.ok((cfb.userRoster?.length ?? 0) >= 1);

  // Round-trip back to NFL works cleanly too
  const backOffers = generateNflOffersForCfbCoach(cfb, rng);
  const backToNfl = transitionCfbCoachToNfl(cfb, backOffers[0].teamId, backOffers[0], rng);
  assert.equal(backToNfl.userTeamId, backOffers[0].teamId);
  assert.equal(backToNfl.career.coachProfile?.coachName, '이프로');
  assert.equal(backToNfl.career.collegeCareerSummary?.schoolId, chosen.schoolId);
});
