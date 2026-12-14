import {
  chooseAiDefensePlay,
  chooseAiOffensePlay,
  chooseAiPat,
  executePat,
  flushRemainingHuddleClock,
  isTwoMinuteClutchActive,
  type RngFn,
} from './simulator';
import {
  applyPostPlayTwoMinuteClockAi,
  executeBuzzerBeaterFg,
  isBuzzerBeaterFgWindow,
  isTwoMinuteHurryUpSituation,
  TWO_MINUTE_NO_HUDDLE_SECONDS,
} from './clockManagementAi';
import {
  DEFAULT_DIFFICULTY,
  executeUserOffenseWithRules,
  type GameDifficulty,
} from './difficultyAndRecognition';
import type { MatchState, OffensePlayType } from './types';

export type AutoOffenseStopReason =
  | 'NONE'
  | 'TWO_MINUTE_WARNING'
  | 'CLUTCH_MOMENT'
  | 'QUARTER_END'
  | 'POSSESSION_CHANGE'
  | 'FINAL';

export interface AutoOffenseStepResult {
  state: MatchState;
  stopReason: AutoOffenseStopReason;
  calledOffensePlay?: OffensePlayType;
  nextRecentUserPlays?: OffensePlayType[];
}

export interface AutoOffenseOptions {
  /** Pause before calling a play when entering 4Q <= 2:00 clutch while trailing or tied */
  pauseOnClutch?: boolean;
  /** True if the user already acknowledged clutch and chose to keep auto-offense running */
  clutchAcknowledged?: boolean;
  /** In full Sim-Cast (Auto-Offense + Auto-Defense), optionally flow continuously without quarter-end stops */
  continuousSimCast?: boolean;
  /** Current franchise difficulty */
  difficulty?: GameDifficulty;
  /** Recent user offensive play calls for AI Play Recognition */
  recentUserPlays?: OffensePlayType[];
}

/**
 * Pure additive OC (Offensive Coordinator) Auto-Offense step executor.
 * Uses untouched simulator functions plus Post-2-Minute-Warning Clock AI:
 * - <10s Buzzer-Beater FG on any down inside OPP 40 (checked BEFORE huddle runoff)
 * - Auto Timeout after inbound plays when trailing/tied <= 2:00 with TOs left
 * - Auto No-Huddle (10s tempo) when trailing/tied <= 2:00
 */
export function advanceAutoOffenseStep(
  state: MatchState,
  rng: RngFn = Math.random,
  options: AutoOffenseOptions = {}
): AutoOffenseStepResult {
  const {
    pauseOnClutch = true,
    clutchAcknowledged = false,
    continuousSimCast = false,
    difficulty = DEFAULT_DIFFICULTY,
    recentUserPlays = [],
  } = options;

  if (state.phase === 'FINAL') {
    return { state, stopReason: 'FINAL', nextRecentUserPlays: recentUserPlays };
  }

  // Resolve user's PAT automatically after a user Touchdown
  if (state.phase === 'PAT' && state.patScoringSide === state.userSide) {
    const prevQuarter = state.quarter;
    const patChoice = chooseAiPat(state);
    const next = executePat(state, patChoice, rng);

    if (next.phase === 'FINAL') {
      return { state: next, stopReason: 'FINAL', nextRecentUserPlays: recentUserPlays };
    }
    if (!continuousSimCast && next.quarter !== prevQuarter) {
      return { state: next, stopReason: 'QUARTER_END', nextRecentUserPlays: recentUserPlays };
    }
    if (next.possession !== next.userSide) {
      return { state: next, stopReason: 'POSSESSION_CHANGE', nextRecentUserPlays: recentUserPlays };
    }
    return { state: next, stopReason: 'NONE', nextRecentUserPlays: recentUserPlays };
  }

  // Guard: only run when user has offensive possession in REGULAR phase
  if (state.phase !== 'REGULAR' || state.possession !== state.userSide) {
    return { state, stopReason: 'POSSESSION_CHANGE', nextRecentUserPlays: recentUserPlays };
  }

  // Optional pause on 4Q 2-minute clutch moment so head coach can take over if desired
  if (
    pauseOnClutch &&
    !clutchAcknowledged &&
    isTwoMinuteClutchActive(state)
  ) {
    return { state, stopReason: 'CLUTCH_MOMENT', nextRecentUserPlays: recentUserPlays };
  }

  let workingState = state;
  const offSide = workingState.possession;

  // 0. Check <10s Buzzer-Beater FG BEFORE flushing huddle clock!
  if (isBuzzerBeaterFgWindow(workingState)) {
    const prevQuarter = workingState.quarter;
    const aiDef = chooseAiDefensePlay(workingState, rng);
    const next = executeBuzzerBeaterFg(workingState, aiDef, rng);
    if (next.phase === 'FINAL') {
      return { state: next, stopReason: 'FINAL', calledOffensePlay: 'FIELD_GOAL', nextRecentUserPlays: recentUserPlays };
    }
    if (next.quarter !== prevQuarter && !continuousSimCast) {
      return { state: next, stopReason: 'QUARTER_END', calledOffensePlay: 'FIELD_GOAL', nextRecentUserPlays: recentUserPlays };
    }
    if (next.phase === 'REGULAR' && next.possession !== next.userSide) {
      return { state: next, stopReason: 'POSSESSION_CHANGE', calledOffensePlay: 'FIELD_GOAL', nextRecentUserPlays: recentUserPlays };
    }
    return { state: next, stopReason: 'NONE', calledOffensePlay: 'FIELD_GOAL', nextRecentUserPlays: recentUserPlays };
  }

  // Ensure Auto No-Huddle huddle cap is respected before flushing when in Q2/Q4 <= 2:00 hurry-up
  if (workingState.clockRunning && isTwoMinuteHurryUpSituation(workingState)) {
    workingState = {
      ...workingState,
      noHuddle: true,
      huddleMaxSeconds: Math.min(
        workingState.huddleMaxSeconds > 0 ? workingState.huddleMaxSeconds : TWO_MINUTE_NO_HUDDLE_SECONDS,
        TWO_MINUTE_NO_HUDDLE_SECONDS
      ),
      huddleReadySeconds: Math.min(
        workingState.huddleReadySeconds > 0 ? workingState.huddleReadySeconds : TWO_MINUTE_NO_HUDDLE_SECONDS,
        TWO_MINUTE_NO_HUDDLE_SECONDS
      ),
    };
  }

  // Flush any remaining pre-snap huddle clock before snapping
  if (workingState.clockRunning) {
    const flushed = flushRemainingHuddleClock(workingState, rng);
    workingState = flushed.state;

    if (workingState.phase === 'FINAL') {
      return { state: workingState, stopReason: 'FINAL', nextRecentUserPlays: recentUserPlays };
    }
    if (flushed.twoMinuteWarningTriggered) {
      if (pauseOnClutch && !clutchAcknowledged) {
        return { state: workingState, stopReason: 'TWO_MINUTE_WARNING', nextRecentUserPlays: recentUserPlays };
      }
    }
    if (flushed.quarterEnded && !continuousSimCast) {
      return { state: workingState, stopReason: 'QUARTER_END', nextRecentUserPlays: recentUserPlays };
    }
  }

  // Re-check <10s Buzzer-Beater FG right after huddle runoff
  if (isBuzzerBeaterFgWindow(workingState)) {
    const prevQuarter = workingState.quarter;
    const aiDef = chooseAiDefensePlay(workingState, rng);
    const next = executeBuzzerBeaterFg(workingState, aiDef, rng);
    if (next.phase === 'FINAL') {
      return { state: next, stopReason: 'FINAL', calledOffensePlay: 'FIELD_GOAL', nextRecentUserPlays: recentUserPlays };
    }
    if (next.quarter !== prevQuarter && !continuousSimCast) {
      return { state: next, stopReason: 'QUARTER_END', calledOffensePlay: 'FIELD_GOAL', nextRecentUserPlays: recentUserPlays };
    }
    if (next.phase === 'REGULAR' && next.possession !== next.userSide) {
      return { state: next, stopReason: 'POSSESSION_CHANGE', calledOffensePlay: 'FIELD_GOAL', nextRecentUserPlays: recentUserPlays };
    }
    return { state: next, stopReason: 'NONE', calledOffensePlay: 'FIELD_GOAL', nextRecentUserPlays: recentUserPlays };
  }

  // OC selects optimal play for down/distance/field position (includes 4th down Punt / FG / Go-for-it)
  const prevQuarter = workingState.quarter;
  const ocPlay = chooseAiOffensePlay(workingState, rng);
  const execResult = executeUserOffenseWithRules({
    state: workingState,
    offensePlay: ocPlay,
    recentUserPlays,
    difficulty,
    rng,
  });

  // Apply Post-Play 2-Minute Clock AI (Auto Timeout / Auto No-Huddle)
  const postClock = applyPostPlayTwoMinuteClockAi(execResult.nextState, offSide);
  const next = postClock.state;

  if (next.phase === 'FINAL') {
    return {
      state: next,
      stopReason: 'FINAL',
      calledOffensePlay: ocPlay,
      nextRecentUserPlays: execResult.nextRecentUserPlays,
    };
  }

  const latestTags = next.logs[0]?.tags ?? [];
  const hitTwoMin = latestTags.some((t) => t.label === '2-MINUTE WARNING');

  if (hitTwoMin && pauseOnClutch && !clutchAcknowledged) {
    return {
      state: next,
      stopReason: 'TWO_MINUTE_WARNING',
      calledOffensePlay: ocPlay,
      nextRecentUserPlays: execResult.nextRecentUserPlays,
    };
  }

  if (next.quarter !== prevQuarter && !continuousSimCast) {
    return {
      state: next,
      stopReason: 'QUARTER_END',
      calledOffensePlay: ocPlay,
      nextRecentUserPlays: execResult.nextRecentUserPlays,
    };
  }

  if (next.phase === 'REGULAR' && next.possession !== next.userSide) {
    return {
      state: next,
      stopReason: 'POSSESSION_CHANGE',
      calledOffensePlay: ocPlay,
      nextRecentUserPlays: execResult.nextRecentUserPlays,
    };
  }

  return {
    state: next,
    stopReason: 'NONE',
    calledOffensePlay: ocPlay,
    nextRecentUserPlays: execResult.nextRecentUserPlays,
  };
}
