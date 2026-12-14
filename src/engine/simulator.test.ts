import test from 'node:test';
import assert from 'node:assert/strict';
import { NFL_TEAMS, getTeamById } from '../data/nflTeams';
import {
  DEFAULT_DEFENSIVE_GAMEPLAN,
  NORMAL_HUDDLE_MAX_SECONDS,
  NORMAL_HUDDLE_MIN_SECONDS,
  NO_HUDDLE_MAX_SECONDS,
  NO_HUDDLE_MIN_SECONDS,
  advanceAutoDefenseStep,
  calculateFieldGoalInfo,
  callTimeout,
  chooseDefenseFromGameplan,
  createInitialMatchState,
  executePat,
  executeScrimmagePlay,
  flushRemainingHuddleClock,
  formatBallSpot,
  formatClock,
  formatDownAndDistance,
  isExactDefensiveCounter,
  tickGameClock,
  toggleNoHuddle,
} from './simulator';
import type { DefensiveGameplan } from './types';
import { getBigPlayVisualMeta } from '../utils/bigPlayBadge';

function makeSequenceRng(values: number[]): () => number {
  let idx = 0;
  return () => {
    const v = values[idx % values.length];
    idx += 1;
    return v;
  };
}

test('contains all 32 authentic NFL teams across 2 conferences and 8 divisions', () => {
  assert.equal(NFL_TEAMS.length, 32);
  const afc = NFL_TEAMS.filter((t) => t.conference === 'AFC');
  const nfc = NFL_TEAMS.filter((t) => t.conference === 'NFC');
  assert.equal(afc.length, 16);
  assert.equal(nfc.length, 16);

  const ids = new Set(NFL_TEAMS.map((t) => t.id));
  assert.equal(ids.size, 32);
  assert.ok(ids.has('KC'));
  assert.ok(ids.has('GB'));
  assert.ok(ids.has('SF'));
  assert.ok(ids.has('BAL'));

  for (const team of NFL_TEAMS) {
    assert.ok(team.offenseRating >= 75 && team.offenseRating <= 92, `${team.id} offense OVR out of range`);
    assert.ok(team.defenseRating >= 75 && team.defenseRating <= 92, `${team.id} defense OVR out of range`);
    assert.match(team.primaryColor, /^#[0-9A-Fa-f]{6}$/);
    assert.match(team.secondaryColor, /^#[0-9A-Fa-f]{6}$/);
  }
});

test('first down renewal resets down to 1st & 10 when gaining >= 10 yards', () => {
  const kc = getTeamById('KC');
  const sf = getTeamById('SF');
  // rng < 0.6 gives home possession
  let state = createInitialMatchState(kc, sf, 'friendly', () => 0.1);
  assert.equal(state.possession, 'home');
  assert.equal(state.ballYard, 25);
  assert.equal(state.down, 1);
  assert.equal(state.yardsToGo, 10);

  // Force no penalty (0.9), no fumble (0.9), high run gain (0.95), no big play (0.9), clock roll
  state = executeScrimmagePlay(
    state,
    'OUTSIDE_RUN',
    'MAN_COVERAGE',
    makeSequenceRng([0.9, 0.9, 0.99, 0.9, 0.9, 0.5, 0.5])
  );
  assert.equal(state.possession, 'home');
  assert.equal(state.down, 1);
  assert.equal(state.yardsToGo, 10);
  assert.ok(state.ballYard >= 35);
  assert.equal(state.stats.home.firstDowns, 1);
});

test('4th down failure causes turnover on downs and flips field position', () => {
  const kc = getTeamById('KC');
  const sf = getTeamById('SF');
  let state = createInitialMatchState(kc, sf, 'friendly', () => 0.1);
  state = { ...state, down: 4, yardsToGo: 10, ballYard: 40 };

  // Force no penalty (0.9), no fumble (0.9), low gain (0.05) against RUN_STOP
  state = executeScrimmagePlay(
    state,
    'INSIDE_RUN',
    'RUN_STOP',
    makeSequenceRng([0.9, 0.9, 0.05, 0.9, 0.5, 0.5])
  );
  assert.equal(state.possession, 'away');
  assert.equal(state.down, 1);
  assert.equal(state.yardsToGo, 10);
  assert.ok(state.ballYard >= 55 && state.ballYard <= 66);
});

test('1.5x compressed tempo: inbound 8-10s + huddle 45-52s (53-62s total), no-huddle 22-28s total, incomplete 7-9s stopped', () => {
  const gb = getTeamById('GB');
  const bal = getTeamById('BAL');
  const base = createInitialMatchState(gb, bal, 'friendly', () => 0.1);

  // Normal huddle inside run: deducts 8..10s immediately, sets huddleMaxSeconds in 45..52s (total 53..62s)
  const normalNext = executeScrimmagePlay(
    base,
    'INSIDE_RUN',
    'ZONE_COVERAGE',
    makeSequenceRng([0.9, 0.9, 0.5, 0.9, 0.5, 0.5])
  );
  const normalImmediateElapsed = base.clockSeconds - normalNext.clockSeconds;
  assert.ok(
    normalImmediateElapsed >= 8 && normalImmediateElapsed <= 10,
    `Expected 8..10s immediate play deduction, got ${normalImmediateElapsed}`
  );
  assert.equal(normalNext.clockRunning, true);
  assert.ok(
    normalNext.huddleMaxSeconds >= NORMAL_HUDDLE_MIN_SECONDS &&
      normalNext.huddleMaxSeconds <= NORMAL_HUDDLE_MAX_SECONDS,
    `Expected huddleMaxSeconds 45..52, got ${normalNext.huddleMaxSeconds}`
  );
  assert.equal(normalNext.huddleElapsedSeconds, 0);

  const expectedNormalTotal = normalImmediateElapsed + normalNext.huddleMaxSeconds;
  assert.ok(
    expectedNormalTotal >= 53 && expectedNormalTotal <= 62,
    `Expected total normal play+huddle 53..62s, got ${expectedNormalTotal}`
  );

  // Tick 60 seconds one-by-one -> must cap strictly at huddleMaxSeconds and credit TOP
  let ticking = normalNext;
  const startAfterPlay = ticking.clockSeconds;
  const startTop = ticking.stats.home.possessionSeconds;
  for (let i = 0; i < 60; i++) {
    ticking = tickGameClock(ticking, 1).state;
  }
  assert.equal(startAfterPlay - ticking.clockSeconds, normalNext.huddleMaxSeconds);
  assert.equal(
    ticking.stats.home.possessionSeconds - startTop,
    normalNext.huddleMaxSeconds
  );
  assert.equal(ticking.clockRunning, false);

  // No-huddle inside run: deducts 8..10s immediately, caps live huddle at 14..18s (total 22..28s)
  const noHuddleBase = toggleNoHuddle(base);
  assert.equal(noHuddleBase.noHuddle, true);
  let noHuddleNext = executeScrimmagePlay(
    noHuddleBase,
    'INSIDE_RUN',
    'ZONE_COVERAGE',
    makeSequenceRng([0.9, 0.9, 0.5, 0.9, 0.5, 0.5])
  );
  const nhImmediateElapsed = noHuddleBase.clockSeconds - noHuddleNext.clockSeconds;
  assert.ok(
    nhImmediateElapsed >= 8 && nhImmediateElapsed <= 10,
    `Expected 8..10s immediate play deduction in no-huddle, got ${nhImmediateElapsed}`
  );
  assert.equal(noHuddleNext.clockRunning, true);
  assert.ok(
    noHuddleNext.huddleMaxSeconds >= NO_HUDDLE_MIN_SECONDS &&
      noHuddleNext.huddleMaxSeconds <= NO_HUDDLE_MAX_SECONDS,
    `Expected no-huddle 14..18s, got ${noHuddleNext.huddleMaxSeconds}`
  );
  const expectedNoHuddleTotal = nhImmediateElapsed + noHuddleNext.huddleMaxSeconds;
  assert.ok(
    expectedNoHuddleTotal >= 22 && expectedNoHuddleTotal <= 28,
    `Expected total no-huddle 22..28s, got ${expectedNoHuddleTotal}`
  );

  const nhStartAfterPlay = noHuddleNext.clockSeconds;
  for (let i = 0; i < 25; i++) {
    noHuddleNext = tickGameClock(noHuddleNext, 1).state;
  }
  assert.equal(nhStartAfterPlay - noHuddleNext.clockSeconds, noHuddleNext.huddleMaxSeconds);
  assert.equal(noHuddleNext.clockRunning, false);

  // Incomplete pass: only 7..9s deducted and clock stops immediately (no huddle tick)
  const incNext = executeScrimmagePlay(
    base,
    'DEEP_PASS',
    'ZONE_COVERAGE',
    makeSequenceRng([0.9, 0.35, 0.5])
  );
  const incElapsed = base.clockSeconds - incNext.clockSeconds;
  assert.ok(incElapsed >= 7 && incElapsed <= 9, `Expected 7..9s on incomplete, got ${incElapsed}`);
  assert.equal(incNext.clockRunning, false);
  assert.equal(incNext.huddleMaxSeconds, 0);
});

test('2-Minute Warning triggers automatically at 02:00 during live clock tick or play and stops clock', () => {
  const kc = getTeamById('KC');
  const sf = getTeamById('SF');
  let state = createInitialMatchState(kc, sf, 'friendly', () => 0.1);
  state = { ...state, quarter: 4, clockSeconds: 124 };

  // Play deducts 5..7s crossing 120 -> snaps right to 120 with 2-Minute Warning
  const next = executeScrimmagePlay(
    state,
    'INSIDE_RUN',
    'ZONE_COVERAGE',
    makeSequenceRng([0.9, 0.9, 0.5, 0.9, 0.5, 0.5])
  );
  assert.equal(next.clockSeconds, 120);
  assert.equal(next.clockRunning, false);
  assert.equal(next.twoMinuteWarningUsed[4], true);
  assert.ok(next.logs.some((l) => l.tags.some((t) => t.type === 'WARNING')));

  // Also test triggering 2-Minute Warning during live huddle tickGameClock
  let tickState = createInitialMatchState(kc, sf, 'friendly', () => 0.1);
  tickState = {
    ...tickState,
    quarter: 2,
    clockSeconds: 125,
    clockRunning: true,
    huddleElapsedSeconds: 0,
    huddleMaxSeconds: 35,
    huddleReadySeconds: 18,
  };
  let triggered = false;
  for (let i = 0; i < 10; i++) {
    const res = tickGameClock(tickState, 1);
    tickState = res.state;
    if (res.twoMinuteWarningTriggered) {
      triggered = true;
      break;
    }
  }
  assert.equal(triggered, true);
  assert.equal(tickState.clockSeconds, 120);
  assert.equal(tickState.clockRunning, false);
  assert.equal(tickState.twoMinuteWarningUsed[2], true);
});

test('timeout immediately stops live running clock, clears huddle, and decrements TO', () => {
  const kc = getTeamById('KC');
  const sf = getTeamById('SF');
  let state = createInitialMatchState(kc, sf, 'friendly', () => 0.1);
  state = {
    ...state,
    clockSeconds: 800,
    clockRunning: true,
    huddleElapsedSeconds: 8,
    huddleMaxSeconds: 35,
    huddleReadySeconds: 18,
  };
  const afterTo = callTimeout(state, 'home');
  assert.equal(afterTo.homeTimeouts, 2);
  assert.equal(afterTo.clockRunning, false);
  assert.equal(afterTo.huddleMaxSeconds, 0);
  assert.equal(afterTo.logs[0].tags[0].type, 'TIMEOUT');

  // Subsequent tickGameClock calls must not advance clock once stopped
  const afterTick = tickGameClock(afterTo, 5).state;
  assert.equal(afterTick.clockSeconds, 800);
});

test('safety awards 2 points to defense and switches possession to OWN 35', () => {
  const kc = getTeamById('KC');
  const sf = getTeamById('SF');
  let state = createInitialMatchState(kc, sf, 'friendly', () => 0.1);
  state = { ...state, ballYard: 2 };

  // Force no penalty (0.9), sack (0.01) -> loses 5-10 yards -> rawNewYard <= 0 => Safety!
  const next = executeScrimmagePlay(
    state,
    'DEEP_PASS',
    'ALL_OUT_BLITZ',
    makeSequenceRng([0.9, 0.01, 0.5, 0.5])
  );

  assert.equal(next.awayScore, 2);
  assert.equal(next.possession, 'away');
  assert.equal(next.ballYard, 35);
  assert.ok(next.logs.some((l) => l.tags.some((t) => t.type === 'SAFETY')));
});

test('penalties trigger on ~8% threshold with FLAG badge and yardage/down enforcement', () => {
  const kc = getTeamById('KC');
  const sf = getTeamById('SF');
  const state = createInitialMatchState(kc, sf, 'friendly', () => 0.1);

  // rng < 0.08 triggers penalty; second roll 0.65 => FALSE_START (-5 yds, replay down)
  const afterFalseStart = executeScrimmagePlay(
    state,
    'INSIDE_RUN',
    'RUN_STOP',
    makeSequenceRng([0.02, 0.65, 0.5])
  );
  assert.equal(afterFalseStart.ballYard, 20);
  assert.equal(afterFalseStart.down, 1);
  assert.equal(afterFalseStart.yardsToGo, 15);
  assert.ok(afterFalseStart.logs[0].tags.some((t) => t.type === 'FLAG'));

  // Pass play + penalty roll 0.10 => PASS_INTERFERENCE (+15 yds, automatic 1st down)
  const thirdDownState = { ...state, down: 3, yardsToGo: 10, ballYard: 30 };
  const afterDpi = executeScrimmagePlay(
    thirdDownState,
    'DEEP_PASS',
    'MAN_COVERAGE',
    makeSequenceRng([0.02, 0.1, 0.5])
  );
  assert.equal(afterDpi.ballYard, 45);
  assert.equal(afterDpi.down, 1);
  assert.equal(afterDpi.yardsToGo, 10);
  assert.ok(afterDpi.logs[0].tags.some((t) => t.type === 'FLAG'));
  assert.ok(afterDpi.logs[0].tags.some((t) => t.type === 'FIRST_DOWN'));
});

test('touchdown transitions to PAT phase and resolves XP (1pt) and 2PT (2pt)', () => {
  const kc = getTeamById('KC');
  const sf = getTeamById('SF');
  let state = createInitialMatchState(kc, sf, 'friendly', () => 0.1);
  state = { ...state, ballYard: 96, yardsToGo: 4 };

  // Force TD on inside run
  const afterTd = executeScrimmagePlay(
    state,
    'INSIDE_RUN',
    'ZONE_COVERAGE',
    makeSequenceRng([0.9, 0.9, 0.95, 0.9, 0.5, 0.5])
  );
  assert.equal(afterTd.homeScore, 6);
  assert.equal(afterTd.phase, 'PAT');
  assert.equal(afterTd.patScoringSide, 'home');

  // Extra Point success
  const afterXp = executePat(afterTd, 'EXTRA_POINT', () => 0.1);
  assert.equal(afterXp.homeScore, 7);
  assert.equal(afterXp.phase, 'REGULAR');
  assert.equal(afterXp.possession, 'away');
  assert.equal(afterXp.ballYard, 25);

  // 2-Point Conversion success
  const after2pt = executePat(afterTd, 'TWO_POINT', () => 0.1);
  assert.equal(after2pt.homeScore, 8);
  assert.equal(after2pt.phase, 'REGULAR');
  assert.equal(after2pt.possession, 'away');
});

test('4Q tie triggers Overtime (OT) and opening OT touchdown wins immediately', () => {
  const kc = getTeamById('KC');
  const sf = getTeamById('SF');
  let state = createInitialMatchState(kc, sf, 'friendly', () => 0.1);
  state = {
    ...state,
    quarter: 4,
    clockSeconds: 5,
    homeScore: 21,
    awayScore: 21,
    twoMinuteWarningUsed: { 4: true },
  };

  // Run a play that expires Q4 while tied -> triggers OT
  const otState = executeScrimmagePlay(
    state,
    'INSIDE_RUN',
    'RUN_STOP',
    makeSequenceRng([0.9, 0.9, 0.3, 0.5, 0.5, 0.5, 0.1]) // last 0.1 gives home OT coin toss
  );

  assert.equal(otState.quarter, 5);
  assert.equal(otState.overtime.active, true);
  assert.equal(otState.clockSeconds, 600);
  assert.equal(otState.homeTimeouts, 2);
  assert.equal(otState.awayTimeouts, 2);
  assert.equal(otState.phase, 'REGULAR');

  // Drive to goal line and score opening OT TD -> walk-off win (FINAL immediately!)
  const goalOtState = { ...otState, ballYard: 96, yardsToGo: 4 };
  const walkOff = executeScrimmagePlay(
    goalOtState,
    'INSIDE_RUN',
    'ZONE_COVERAGE',
    makeSequenceRng([0.9, 0.9, 0.95, 0.9, 0.5, 0.5])
  );
  assert.equal(walkOff.phase, 'FINAL');
  assert.equal(walkOff.homeScore, 27);
});

test('field goal distance and formatting helpers compute accurate NFL values', () => {
  const fg25 = calculateFieldGoalInfo(75); // OPP 25 -> 25 + 17 = 42 yd FG
  assert.equal(fg25.distance, 42);
  assert.ok(fg25.successRate >= 75 && fg25.successRate <= 90);

  assert.equal(formatClock(900), '15:00');
  assert.equal(formatClock(65), '01:05');
  assert.equal(formatBallSpot(25), 'OWN 25');
  assert.equal(formatBallSpot(50), '50 YD');
  assert.equal(formatBallSpot(65), 'OPP 35');
  assert.equal(formatDownAndDistance(1, 10, 25), '1st & 10');
  assert.equal(formatDownAndDistance(2, 6, 94), '2nd & Goal');
});

test('Auto-Defense simulates opponent drive to possession change and pauses on 2-Minute Warning or Quarter End', () => {
  const kc = getTeamById('KC');
  const sf = getTeamById('SF');

  // 1. Auto-Defense pauses on 2-Minute Warning during opponent huddle runoff
  let twoMinState = createInitialMatchState(kc, sf, 'friendly', () => 0.9); // away (SF) starts with ball
  assert.equal(twoMinState.possession, 'away');
  twoMinState = {
    ...twoMinState,
    quarter: 2,
    clockSeconds: 132,
    clockRunning: true,
    huddleElapsedSeconds: 0,
    huddleMaxSeconds: 35,
    huddleReadySeconds: 18,
  };
  const twoMinStep = advanceAutoDefenseStep(twoMinState, () => 0.5);
  assert.equal(twoMinStep.stopReason, 'TWO_MINUTE_WARNING');
  assert.equal(twoMinStep.state.clockSeconds, 120);
  assert.equal(twoMinStep.state.clockRunning, false);
  assert.equal(twoMinStep.state.twoMinuteWarningUsed[2], true);

  // 2. Auto-Defense pauses on Quarter End (Q1 -> Q2)
  let qEndState = createInitialMatchState(kc, sf, 'friendly', () => 0.9);
  qEndState = {
    ...qEndState,
    quarter: 1,
    clockSeconds: 10,
    clockRunning: true,
    huddleElapsedSeconds: 0,
    huddleMaxSeconds: 35,
    huddleReadySeconds: 18,
  };
  const qEndStep = advanceAutoDefenseStep(qEndState, () => 0.5);
  assert.equal(qEndStep.stopReason, 'QUARTER_END');
  assert.equal(qEndStep.state.quarter, 2);
  assert.equal(qEndStep.state.clockSeconds, 900);

  // 3. Auto-Defense completes a full opponent drive and hands ball back to user (KC)
  let driveState = createInitialMatchState(kc, sf, 'friendly', () => 0.9);
  let steps = 0;
  let lastReason = 'NONE';
  while (steps < 40 && driveState.possession !== driveState.userSide && driveState.phase !== 'FINAL') {
    const step = advanceAutoDefenseStep(driveState, makeSequenceRng([0.4, 0.6, 0.5, 0.8, 0.3, 0.7]));
    driveState = step.state;
    lastReason = step.stopReason;
    steps += 1;
    if (lastReason === 'TWO_MINUTE_WARNING' || lastReason === 'QUARTER_END') {
      break;
    }
  }
  assert.ok(steps > 0 && steps <= 40, `Expected opponent drive to resolve within 40 steps, took ${steps}`);
  assert.ok(
    lastReason === 'POSSESSION_CHANGE' || lastReason === 'QUARTER_END',
    `Expected drive to finish with possession change or quarter end, got ${lastReason}`
  );
  assert.ok(driveState.logs.length > 1, 'Auto-Defense must append play-by-play commentary logs');
});

test('Instant huddle skip (flushRemainingHuddleClock) deducts remaining huddle atomically and respects 2-Minute Warning', () => {
  const kc = getTeamById('KC');
  const sf = getTeamById('SF');
  let state = createInitialMatchState(kc, sf, 'friendly', () => 0.1);
  // Simulate 10 seconds elapsed out of 48s huddle -> 38s remaining
  state = {
    ...state,
    quarter: 1,
    clockSeconds: 800,
    clockRunning: true,
    huddleElapsedSeconds: 10,
    huddleMaxSeconds: 48,
    huddleReadySeconds: 0,
  };

  const flushed = flushRemainingHuddleClock(state, () => 0.5);
  assert.equal(flushed.skippedSeconds, 38);
  assert.equal(flushed.state.clockSeconds, 762);
  assert.equal(flushed.state.clockRunning, false);
  assert.equal(flushed.state.huddleMaxSeconds, 0);
  assert.equal(flushed.state.stats.home.possessionSeconds, 38);

  // When skipping across 02:00 in Q4, must stop strictly at 02:00 with 2-Minute Warning
  const near2mw = {
    ...state,
    quarter: 4,
    clockSeconds: 135,
    huddleElapsedSeconds: 5,
    huddleMaxSeconds: 48,
  };
  const flushed2mw = flushRemainingHuddleClock(near2mw, () => 0.5);
  assert.equal(flushed2mw.twoMinuteWarningTriggered, true);
  assert.equal(flushed2mw.state.clockSeconds, 120);
  assert.equal(flushed2mw.skippedSeconds, 15);
  assert.equal(flushed2mw.state.clockRunning, false);
});

test('Defensive Gameplan routes all 4 situations accurately and applies +2 DEF bonus in Auto-Defense', () => {
  const kc = getTeamById('KC');
  const sf = getTeamById('SF');
  const base = createInitialMatchState(kc, sf, 'friendly', () => 0.9); // away has ball, user KC on defense

  // Default gameplan checks
  assert.equal(
    chooseDefenseFromGameplan({ ...base, down: 1, yardsToGo: 10 }, DEFAULT_DEFENSIVE_GAMEPLAN).play,
    'RUN_STOP'
  );
  assert.equal(
    chooseDefenseFromGameplan({ ...base, down: 2, yardsToGo: 3 }, DEFAULT_DEFENSIVE_GAMEPLAN).play,
    'RUN_STOP'
  );
  assert.equal(
    chooseDefenseFromGameplan({ ...base, down: 2, yardsToGo: 7 }, DEFAULT_DEFENSIVE_GAMEPLAN).play,
    'ZONE_COVERAGE'
  );
  assert.equal(
    chooseDefenseFromGameplan({ ...base, down: 3, yardsToGo: 6 }, DEFAULT_DEFENSIVE_GAMEPLAN).play,
    'MAN_COVERAGE'
  );

  // Custom coach gameplan applied inside advanceAutoDefenseStep
  const customPlan: DefensiveGameplan = {
    firstDown: 'ALL_OUT_BLITZ',
    secondShort: 'MAN_COVERAGE',
    secondLong: 'ALL_OUT_BLITZ',
    thirdPassing: 'ZONE_COVERAGE',
  };

  const step1 = advanceAutoDefenseStep(
    { ...base, down: 1, yardsToGo: 10 },
    makeSequenceRng([0.5, 0.9, 0.9, 0.5, 0.9, 0.5, 0.5]),
    customPlan
  );
  assert.equal(step1.calledDefensePlay, 'ALL_OUT_BLITZ');
  assert.ok(
    step1.state.logs[0].detail.includes('게임플랜 DEF +2'),
    'Auto-Defense play log should reflect +2 DEF gameplan bonus'
  );

  const step3rd = advanceAutoDefenseStep(
    { ...base, down: 3, yardsToGo: 8 },
    makeSequenceRng([0.5, 0.9, 0.9, 0.5, 0.9, 0.5, 0.5]),
    customPlan
  );
  assert.equal(step3rd.calledDefensePlay, 'ZONE_COVERAGE');
});

test('Defensive probability tuning enforces exact counter (70% stop, 2.5x sack/TO), run stop/big-run caps, and Red Zone penalties', () => {
  // Deterministic PRNG (mulberry32) for stable statistical verification
  const makePrng = (seed: number) => {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  assert.equal(isExactDefensiveCounter('INSIDE_RUN', 'RUN_STOP'), true);
  assert.equal(isExactDefensiveCounter('OUTSIDE_RUN', 'RUN_STOP'), true);
  assert.equal(isExactDefensiveCounter('SHORT_PASS', 'MAN_COVERAGE'), true);
  assert.equal(isExactDefensiveCounter('DEEP_PASS', 'ZONE_COVERAGE'), true);
  assert.equal(isExactDefensiveCounter('PLAY_ACTION', 'ZONE_COVERAGE'), true);
  assert.equal(isExactDefensiveCounter('DEEP_PASS', 'ALL_OUT_BLITZ'), true);
  assert.equal(isExactDefensiveCounter('SHORT_PASS', 'RUN_STOP'), false);

  // Equal OVR teams so OVR diff = 0
  const teamA = { ...getTeamById('KC'), offenseRating: 85, defenseRating: 85 };
  const teamB = { ...getTeamById('SF'), offenseRating: 85, defenseRating: 85 };
  const openField = { ...createInitialMatchState(teamA, teamB, 'friendly', () => 0.1), ballYard: 30, down: 1, yardsToGo: 10 };
  const redZone = { ...openField, ballYard: 85, down: 1, yardsToGo: 10 };

  // 1. Run play baseline (neutral matchup) vs exact counter (RUN_STOP)
  const rng1 = makePrng(101);
  let neutralRunStops = 0, neutralBigRuns = 0, neutralFumbles = 0, neutralRuns = 0;
  let counterRunStops = 0, counterFumbles = 0, counterRuns = 0;
  const N = 3000;

  for (let i = 0; i < N; i++) {
    const resN = executeScrimmagePlay(openField, 'INSIDE_RUN', 'MAN_COVERAGE', rng1);
    if (resN.stats.home.playsRun > 0) {
      neutralRuns++;
      if (resN.stats.home.turnovers > 0) neutralFumbles++;
      else {
        if (resN.stats.home.rushingYards <= 2) neutralRunStops++;
        if (resN.stats.home.rushingYards >= 10) neutralBigRuns++;
      }
    }
    const resC = executeScrimmagePlay(openField, 'INSIDE_RUN', 'RUN_STOP', rng1);
    if (resC.stats.home.playsRun > 0) {
      counterRuns++;
      if (resC.stats.home.turnovers > 0) counterFumbles++;
      else if (resC.stats.home.rushingYards <= 2) counterRunStops++;
    }
  }

  const neutralStopRate = neutralRunStops / Math.max(1, neutralRuns - neutralFumbles);
  const neutralBigRunRate = neutralBigRuns / Math.max(1, neutralRuns - neutralFumbles);
  const counterStopRate = counterRunStops / Math.max(1, counterRuns - counterFumbles);
  assert.ok(neutralStopRate >= 0.28 && neutralStopRate <= 0.42, `Expected ~35% run stop rate, got ${(neutralStopRate * 100).toFixed(1)}%`);
  assert.ok(neutralBigRunRate <= 0.105, `Expected <=10% big run rate, got ${(neutralBigRunRate * 100).toFixed(1)}%`);
  assert.ok(counterStopRate >= 0.65 && counterStopRate <= 0.76, `Expected ~70% counter run stop rate, got ${(counterStopRate * 100).toFixed(1)}%`);
  assert.ok(counterFumbles / counterRuns > (neutralFumbles / neutralRuns) * 1.8, 'Counter run fumble rate should jump ~2.5x');

  // 2. Pass counter (2.5x sack & INT, >=70% incomplete or <=2 yds) + Red Zone (-12% pass comp, -30% run yds)
  const rng2 = makePrng(202);
  let openComp = 0, openPass = 0, rzComp = 0, rzPass = 0;
  let counterPassStops = 0, counterPassTotal = 0, counterSackInt = 0, nonCounterSackInt = 0, nonCounterPassTotal = 0;
  let openRunYds = 0, openRunCnt = 0, rzRunYds = 0, rzRunCnt = 0;

  for (let i = 0; i < N; i++) {
    // Open field vs Red Zone SHORT_PASS vs ZONE_COVERAGE (non-counter)
    const pOpen = executeScrimmagePlay(openField, 'SHORT_PASS', 'ZONE_COVERAGE', rng2);
    if (pOpen.stats.home.playsRun > 0) {
      openPass++; nonCounterPassTotal++;
      if (pOpen.stats.away.sacks > 0 || pOpen.stats.home.turnovers > 0) nonCounterSackInt++;
      else if (!pOpen.logs[0].tags.some((t) => t.type === 'INCOMPLETE')) openComp++;
    }
    const pRz = executeScrimmagePlay(redZone, 'SHORT_PASS', 'ZONE_COVERAGE', rng2);
    if (pRz.stats.home.playsRun > 0) {
      rzPass++;
      if (pRz.stats.away.sacks === 0 && pRz.stats.home.turnovers === 0 && !pRz.logs[0].tags.some((t) => t.type === 'INCOMPLETE')) {
        rzComp++;
      }
    }

    // Countered SHORT_PASS vs MAN_COVERAGE
    const pCnt = executeScrimmagePlay(openField, 'SHORT_PASS', 'MAN_COVERAGE', rng2);
    if (pCnt.stats.home.playsRun > 0) {
      counterPassTotal++;
      const sackOrInt = pCnt.stats.away.sacks > 0 || pCnt.stats.home.turnovers > 0;
      if (sackOrInt) counterSackInt++;
      else if (pCnt.logs[0].tags.some((t) => t.type === 'INCOMPLETE') || pCnt.stats.home.passingYards <= 2) {
        counterPassStops++;
      }
    }

    // Open field vs Red Zone run forward yardage
    const rOpen = executeScrimmagePlay(openField, 'OUTSIDE_RUN', 'ZONE_COVERAGE', rng2);
    if (rOpen.stats.home.playsRun > 0 && rOpen.stats.home.turnovers === 0 && rOpen.stats.home.rushingYards > 0) {
      openRunYds += rOpen.stats.home.rushingYards;
      openRunCnt++;
    }
    const rRz = executeScrimmagePlay(redZone, 'OUTSIDE_RUN', 'ZONE_COVERAGE', rng2);
    if (rRz.stats.home.playsRun > 0 && rRz.stats.home.turnovers === 0 && rRz.stats.home.rushingYards > 0) {
      rzRunYds += rRz.stats.home.rushingYards;
      rzRunCnt++;
    }
  }

  const compDrop = openComp / openPass - rzComp / rzPass;
  assert.ok(compDrop >= 0.08 && compDrop <= 0.16, `Expected ~12% Red Zone pass comp drop, got ${(compDrop * 100).toFixed(1)}%`);

  const counterPassStopRate = counterPassStops / Math.max(1, counterPassTotal - counterSackInt);
  assert.ok(counterPassStopRate >= 0.65 && counterPassStopRate <= 0.76, `Expected ~70% counter pass stop/inc rate, got ${(counterPassStopRate * 100).toFixed(1)}%`);
  assert.ok(counterSackInt / counterPassTotal > (nonCounterSackInt / nonCounterPassTotal) * 2.0, 'Counter pass sack/INT rate should jump ~2.5x');

  const rzRunRatio = (rzRunYds / rzRunCnt) / (openRunYds / openRunCnt);
  assert.ok(rzRunRatio >= 0.62 && rzRunRatio <= 0.78, `Expected ~0.70 (-30%) Red Zone run yardage ratio, got ${rzRunRatio.toFixed(2)}`);
});

test('getBigPlayVisualMeta classifies all defensive big plays and scoring events accurately', () => {
  const baseLog = {
    id: 'test-1',
    quarterLabel: '2Q',
    clockLabel: '08:12',
    possessionSide: 'home' as const,
    possessionAbbr: 'KC',
    title: 'Test',
    detail: 'Detail',
    yardsDelta: -7,
  };

  assert.equal(getBigPlayVisualMeta({ ...baseLog, tags: [{ label: 'SACK', type: 'LOSS' }] })?.badgeLabel, '🔥 SACK');
  assert.equal(getBigPlayVisualMeta({ ...baseLog, tags: [{ label: 'INTERCEPTION', type: 'TURNOVER' }] })?.badgeLabel, '🚨 INTERCEPTION');
  assert.equal(getBigPlayVisualMeta({ ...baseLog, tags: [{ label: 'FUMBLE', type: 'TURNOVER' }] })?.badgeLabel, '🚨 FUMBLE RECOVERY');
  assert.equal(getBigPlayVisualMeta({ ...baseLog, tags: [{ label: 'TURNOVER ON DOWNS', type: 'TURNOVER' }] })?.badgeLabel, '🛡️ 4TH DOWN STOP');
  assert.equal(getBigPlayVisualMeta({ ...baseLog, tags: [{ label: 'TOUCHDOWN +6', type: 'TOUCHDOWN' }] })?.badgeLabel, '🏈 TOUCHDOWN');
  assert.equal(getBigPlayVisualMeta({ ...baseLog, tags: [{ label: 'FIELD GOAL +3', type: 'FIELD_GOAL' }] })?.badgeLabel, '🎯 FIELD GOAL GOOD');
  assert.equal(getBigPlayVisualMeta({ ...baseLog, tags: [{ label: 'SAFETY +2', type: 'SAFETY' }] })?.badgeLabel, '⚠️ SAFETY');
  assert.equal(getBigPlayVisualMeta({ ...baseLog, tags: [{ label: '+5 YDS', type: 'GAIN' }] }), null);
});


