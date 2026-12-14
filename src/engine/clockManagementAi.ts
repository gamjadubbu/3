import {
  DEFAULT_DEFENSIVE_GAMEPLAN,
  GAMEPLAN_DEFENSE_BONUS,
  callTimeout,
  chooseAiOffensePlay,
  chooseAiPat,
  chooseDefenseFromGameplan,
  executePat,
  executeScrimmagePlay,
  tickGameClock,
  type AutoDefenseStepResult,
  type RngFn,
} from './simulator';
import type {
  DefensePlayType,
  DefensiveGameplan,
  MatchState,
  PlayLogEntry,
  TeamSide,
} from './types';

export const TWO_MINUTE_NO_HUDDLE_SECONDS = 10;
export const BUZZER_BEATER_MAX_CLOCK_SECONDS = 9; // 0:01 .. 0:09 (< 10 seconds)
export const BUZZER_BEATER_MIN_BALL_YARD = 60; // Opponent 40-yard line or closer (<= 57-yd FG)

function getSideScore(state: MatchState, side: TeamSide): number {
  return side === 'home' ? state.homeScore : state.awayScore;
}

function getSideTimeouts(state: MatchState, side: TeamSide): number {
  return side === 'home' ? state.homeTimeouts : state.awayTimeouts;
}

/**
 * Returns true if we are in Q2 or Q4 at or under 2:00 (Two-Minute Warning window)
 * and the current offense is trailing or tied.
 */
export function isTwoMinuteHurryUpSituation(state: MatchState): boolean {
  if (state.phase !== 'REGULAR') return false;
  if (state.quarter !== 2 && state.quarter !== 4) return false;
  if (state.clockSeconds <= 0 || state.clockSeconds > 120) return false;

  const offScore = getSideScore(state, state.possession);
  const defScore = getSideScore(
    state,
    state.possession === 'home' ? 'away' : 'home'
  );
  return offScore <= defScore;
}

/**
 * Returns true when the offense should immediately attempt a <10s Buzzer-Beater Field Goal
 * (even on 1st, 2nd, or 3rd down!):
 * - Q2 or Q4 with 0:01 ~ 0:09 remaining
 * - Inside FG range (opponent 40-yd line or closer -> ballYard >= 60, <= 57-yd FG)
 * - Q4: tied or trailing by <= 3 pts
 * - Q2: tied or trailing by any margin (even 4+ pts, take points before halftime)
 */
export function isBuzzerBeaterFgWindow(state: MatchState): boolean {
  if (state.phase !== 'REGULAR') return false;
  if (state.quarter !== 2 && state.quarter !== 4) return false;
  if (state.clockSeconds <= 0 || state.clockSeconds > BUZZER_BEATER_MAX_CLOCK_SECONDS) {
    return false;
  }
  if (state.ballYard < BUZZER_BEATER_MIN_BALL_YARD) return false;

  const offScore = getSideScore(state, state.possession);
  const defScore = getSideScore(
    state,
    state.possession === 'home' ? 'away' : 'home'
  );
  const deficit = defScore - offScore;

  if (state.quarter === 4) {
    return deficit >= 0 && deficit <= 3;
  }
  // Q2: tied, trailing by 1..3, OR trailing by 4+
  return deficit >= 0;
}

function prependTagToLatestLog(
  logs: PlayLogEntry[],
  label: string,
  type: PlayLogEntry['tags'][number]['type'],
  extraDetail?: string
): PlayLogEntry[] {
  if (logs.length === 0) return logs;
  const [first, ...rest] = logs;
  const alreadyHas = first.tags.some((t) => t.label === label);
  const updatedFirst: PlayLogEntry = {
    ...first,
    detail:
      extraDetail && !first.detail.includes(extraDetail)
        ? `${first.detail} ${extraDetail}`
        : first.detail,
    tags: alreadyHas ? first.tags : [{ label, type }, ...first.tags],
  };
  return [updatedFirst, ...rest];
}

/**
 * Immediately stops the clock (using a timeout if available, otherwise spiking/quick-lining
 * without letting the quarter expire) and executes a Buzzer-Beater FIELD_GOAL attempt on any down!
 */
export function executeBuzzerBeaterFg(
  state: MatchState,
  defensePlay: DefensePlayType,
  rng: RngFn = Math.random
): MatchState {
  let prepared = state;
  const offSide = state.possession;
  const offTimeouts = getSideTimeouts(prepared, offSide);

  if (prepared.clockRunning) {
    if (offTimeouts > 0) {
      prepared = callTimeout(prepared, offSide);
      prepared = {
        ...prepared,
        logs: prependTagToLatestLog(
          prepared.logs,
          'AUTO TIMEOUT',
          'TIMEOUT',
          '[버저비터 FG 준비]'
        ),
      };
    } else {
      // Quick spike / emergency FG unit clock stop without burning the final seconds
      const safeClock = Math.max(1, prepared.clockSeconds - (prepared.clockSeconds > 2 ? 1 : 0));
      prepared = {
        ...prepared,
        clockSeconds: safeClock,
        clockRunning: false,
        huddleElapsedSeconds: 0,
        huddleMaxSeconds: 0,
        huddleReadySeconds: 0,
      };
    }
  }

  const afterFg = executeScrimmagePlay(prepared, 'FIELD_GOAL', defensePlay, rng);
  const fgDist = 117 - state.ballYard;
  return {
    ...afterFg,
    logs: prependTagToLatestLog(
      afterFg.logs,
      'BUZZER-BEATER FG',
      'FIELD_GOAL',
      `[종료 직전 ${fgDist}야드 버저비터 필드골 시도!]`
    ),
  };
}

/**
 * Post-play 2-Minute Drill Clock Management AI (ZERO edits to simulator.ts):
 * Runs right after an offense play finishes in Q2/Q4 <= 2:00 while trailing or tied.
 * 1. Auto Timeout: If clock is running (inbound play) and offense has timeouts left,
 *    consumes 1 timeout immediately to freeze the clock.
 * 2. Auto No-Huddle: Activates no-huddle mode and clamps huddle runoff to the 10-second tier
 *    so the 2-minute drill moves rapidly without manual input.
 */
export function applyPostPlayTwoMinuteClockAi(
  state: MatchState,
  prevPossession: TeamSide
): {
  state: MatchState;
  usedAutoTimeout: boolean;
  activatedAutoNoHuddle: boolean;
} {
  // Only manage clock if same offense kept possession in regular play
  if (
    state.phase !== 'REGULAR' ||
    state.possession !== prevPossession ||
    !isTwoMinuteHurryUpSituation(state)
  ) {
    return { state, usedAutoTimeout: false, activatedAutoNoHuddle: false };
  }

  let next = state;
  let usedAutoTimeout = false;
  let activatedAutoNoHuddle = false;

  // 1. Auto Timeout if clock is running after an inbound play and offense has TOs remaining
  const offSide = next.possession;
  const offTimeouts = getSideTimeouts(next, offSide);
  if (next.clockRunning && offTimeouts > 0) {
    next = callTimeout(next, offSide);
    next = {
      ...next,
      noHuddle: true,
      logs: prependTagToLatestLog(
        next.logs,
        'AUTO TIMEOUT',
        'TIMEOUT',
        '[2분 드릴 자동 타임아웃으로 시계 정지]'
      ),
    };
    usedAutoTimeout = true;
    return { state: next, usedAutoTimeout, activatedAutoNoHuddle: true };
  }

  // 2. Auto No-Huddle when clock is running (no timeouts left) or continuing hurry-up drive
  if (next.clockRunning) {
    const newlyActivated = !next.noHuddle;
    next = {
      ...next,
      noHuddle: true,
      huddleMaxSeconds: Math.min(
        next.huddleMaxSeconds > 0 ? next.huddleMaxSeconds : TWO_MINUTE_NO_HUDDLE_SECONDS,
        TWO_MINUTE_NO_HUDDLE_SECONDS
      ),
      huddleReadySeconds: Math.min(
        next.huddleReadySeconds > 0 ? next.huddleReadySeconds : TWO_MINUTE_NO_HUDDLE_SECONDS,
        TWO_MINUTE_NO_HUDDLE_SECONDS
      ),
      logs: prependTagToLatestLog(
        next.logs,
        'AUTO NO-HUDDLE',
        'INFO',
        newlyActivated ? '[2분 드릴 자동 노허들 가동 · 10초 템포]' : undefined
      ),
    };
    activatedAutoNoHuddle = true;
  } else if (!next.noHuddle) {
    next = {
      ...next,
      noHuddle: true,
    };
    activatedAutoNoHuddle = true;
  }

  return { state: next, usedAutoTimeout, activatedAutoNoHuddle };
}

/**
 * Enhanced Auto-Defense step wrapper that preserves untouched simulator.ts while adding
 * full Post-2-Minute-Warning Clock AI for AI offense:
 * - <10s Buzzer-Beater FG check BEFORE huddle runoff (any down inside OPP 40)
 * - 10s-tier hurry-up huddle runoff in Q2/Q4 <= 2:00 when trailing/tied
 * - Post-play Auto Timeout (stops clock with remaining TO) & Auto No-Huddle
 */
export function advanceAutoDefenseWithClockAi(
  state: MatchState,
  rng: RngFn = Math.random,
  gameplan: DefensiveGameplan = DEFAULT_DEFENSIVE_GAMEPLAN,
  extraDefenseBonus: number = 0
): AutoDefenseStepResult {
  if (state.phase === 'FINAL') {
    return { state, stopReason: 'FINAL' };
  }

  // Resolve AI PAT after opponent Touchdown
  if (state.phase === 'PAT' && state.patScoringSide !== state.userSide) {
    const prevQuarter = state.quarter;
    const aiPat = chooseAiPat(state);
    const next = executePat(state, aiPat, rng);
    if (next.phase === 'FINAL') {
      return { state: next, stopReason: 'FINAL' };
    }
    if (next.quarter !== prevQuarter) {
      return { state: next, stopReason: 'QUARTER_END' };
    }
    if (next.possession === next.userSide) {
      return { state: next, stopReason: 'POSSESSION_CHANGE' };
    }
    return { state: next, stopReason: 'NONE' };
  }

  if (state.phase !== 'REGULAR' || state.possession === state.userSide) {
    return { state, stopReason: 'POSSESSION_CHANGE' };
  }

  let workingState = state;
  const offSide = workingState.possession;

  // 0. Check <10s Buzzer-Beater FG BEFORE burning huddle clock!
  if (isBuzzerBeaterFgWindow(workingState)) {
    const prevQuarter = workingState.quarter;
    const { play: gameplanDef } = chooseDefenseFromGameplan(
      workingState,
      gameplan
    );
    const next = executeBuzzerBeaterFg(workingState, gameplanDef, rng);
    if (next.phase === 'FINAL') {
      return { state: next, stopReason: 'FINAL', calledDefensePlay: gameplanDef };
    }
    if (next.quarter !== prevQuarter) {
      return {
        state: next,
        stopReason: 'QUARTER_END',
        calledDefensePlay: gameplanDef,
      };
    }
    if (next.phase === 'REGULAR' && next.possession === next.userSide) {
      return {
        state: next,
        stopReason: 'POSSESSION_CHANGE',
        calledDefensePlay: gameplanDef,
      };
    }
    return { state: next, stopReason: 'NONE', calledDefensePlay: gameplanDef };
  }

  // 1. Pre-snap huddle runoff (10s tier when in 2-minute hurry-up!)
  if (workingState.clockRunning) {
    const inTwoMinHurry = isTwoMinuteHurryUpSituation(workingState);
    const aiHuddleSeconds = inTwoMinHurry
      ? 10 + Math.floor(rng() * 3) // 10..12s rapid no-huddle tempo
      : workingState.huddleMaxSeconds > 0
        ? Math.max(10, workingState.huddleMaxSeconds - workingState.huddleElapsedSeconds)
        : 28 + Math.floor(rng() * 8);

    // Prevent hurry-up huddle from expiring a buzzer-beater FG window if already inside FG range
    const safeHuddleSeconds =
      inTwoMinHurry &&
      workingState.ballYard >= BUZZER_BEATER_MIN_BALL_YARD &&
      workingState.clockSeconds > BUZZER_BEATER_MAX_CLOCK_SECONDS &&
      workingState.clockSeconds - aiHuddleSeconds <= 3
        ? Math.max(1, workingState.clockSeconds - 6)
        : aiHuddleSeconds;

    const tick = tickGameClock(workingState, safeHuddleSeconds, rng);
    workingState = tick.state;

    if (tick.twoMinuteWarningTriggered) {
      return { state: workingState, stopReason: 'TWO_MINUTE_WARNING' };
    }
    if (tick.quarterEnded) {
      return {
        state: workingState,
        stopReason: workingState.phase === 'FINAL' ? 'FINAL' : 'QUARTER_END',
      };
    }
  }

  // Re-check <10s Buzzer-Beater FG right after huddle runoff
  if (isBuzzerBeaterFgWindow(workingState)) {
    const prevQuarter = workingState.quarter;
    const { play: gameplanDef } = chooseDefenseFromGameplan(
      workingState,
      gameplan
    );
    const next = executeBuzzerBeaterFg(workingState, gameplanDef, rng);
    if (next.phase === 'FINAL') {
      return { state: next, stopReason: 'FINAL', calledDefensePlay: gameplanDef };
    }
    if (next.quarter !== prevQuarter) {
      return {
        state: next,
        stopReason: 'QUARTER_END',
        calledDefensePlay: gameplanDef,
      };
    }
    if (next.phase === 'REGULAR' && next.possession === next.userSide) {
      return {
        state: next,
        stopReason: 'POSSESSION_CHANGE',
        calledDefensePlay: gameplanDef,
      };
    }
    return { state: next, stopReason: 'NONE', calledDefensePlay: gameplanDef };
  }

  // 2. Execute normal AI offensive play vs Coach's Defensive Gameplan (+2 DEF OVR bonus)
  const prevQuarter = workingState.quarter;
  const prevTwoMin = Boolean(workingState.twoMinuteWarningUsed[prevQuarter]);
  const aiOff = chooseAiOffensePlay(workingState, rng);
  const { play: gameplanDef, situationLabel } = chooseDefenseFromGameplan(
    workingState,
    gameplan
  );

  let next = executeScrimmagePlay(workingState, aiOff, gameplanDef, rng, {
    defenseOvrBonus: GAMEPLAN_DEFENSE_BONUS + extraDefenseBonus,
    gameplanLabel: situationLabel,
  });

  // 3. Apply Post-Play 2-Minute Clock AI (Auto Timeout / Auto No-Huddle)
  const postClock = applyPostPlayTwoMinuteClockAi(next, offSide);
  next = postClock.state;

  if (next.phase === 'FINAL') {
    return { state: next, stopReason: 'FINAL', calledDefensePlay: gameplanDef };
  }
  if (!prevTwoMin && Boolean(next.twoMinuteWarningUsed[prevQuarter])) {
    return {
      state: next,
      stopReason: 'TWO_MINUTE_WARNING',
      calledDefensePlay: gameplanDef,
    };
  }
  if (next.quarter !== prevQuarter) {
    return {
      state: next,
      stopReason: 'QUARTER_END',
      calledDefensePlay: gameplanDef,
    };
  }
  if (next.phase === 'REGULAR' && next.possession === next.userSide) {
    return {
      state: next,
      stopReason: 'POSSESSION_CHANGE',
      calledDefensePlay: gameplanDef,
    };
  }

  return { state: next, stopReason: 'NONE', calledDefensePlay: gameplanDef };
}
