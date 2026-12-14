import { advanceAutoOffenseStep } from './autoOffense';
import { advanceAutoDefenseWithClockAi } from './clockManagementAi';
import type { GameDifficulty } from './difficultyAndRecognition';
import {
  applyCrowdNoiseToPlay,
  applyHalftimeAdjustmentToPlay,
  maybeTriggerBigHitInjury,
  type HalftimeAdjustmentId,
  type InjuredStarter,
} from './halftimeAndInjury';
import {
  chooseAiPat,
  executePat,
  flushRemainingHuddleClock,
  formatClock,
  formatQuarter,
  type RngFn,
} from './simulator';
import type {
  DefensiveGameplan,
  MatchState,
  OffensePlayType,
  PlayLogEntry,
} from './types';

// ============================================================================
// 1. Match Playback Speed (x1 / x2 / x4)
// ============================================================================

export type MatchSpeedMultiplier = 1 | 2 | 4;

export const MATCH_SPEED_OPTIONS: MatchSpeedMultiplier[] = [1, 2, 4];
export const MATCH_SPEED_STORAGE_KEY = 'nfl_hc_sim_match_speed_v1';

export interface MatchSpeedTimings {
  speed: MatchSpeedMultiplier;
  clockTickMs: number;
  autoTurnMs: number;
  animationMs: number;
  toastMs: number;
  aiPatMs: number;
}

export function getMatchSpeedTimings(
  speed: MatchSpeedMultiplier
): MatchSpeedTimings {
  if (speed === 4) {
    return {
      speed: 4,
      clockTickMs: 62, // 4x faster than 250ms
      autoTurnMs: 120, // 0.5s -> 0.12s
      animationMs: 265, // ~4x faster 2D field play animation
      toastMs: 360,
      aiPatMs: 165,
    };
  }
  if (speed === 2) {
    return {
      speed: 2,
      clockTickMs: 125, // 2x faster than 250ms
      autoTurnMs: 250, // 0.5s -> 0.25s
      animationMs: 525, // 2x faster 2D field play animation
      toastMs: 650,
      aiPatMs: 325,
    };
  }
  return {
    speed: 1,
    clockTickMs: 250,
    autoTurnMs: 500,
    animationMs: 1050,
    toastMs: 1300,
    aiPatMs: 650,
  };
}

export function loadSavedMatchSpeed(): MatchSpeedMultiplier {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 1;
    const raw = window.localStorage.getItem(MATCH_SPEED_STORAGE_KEY);
    if (raw === '2') return 2;
    if (raw === '4') return 4;
    return 1;
  } catch {
    return 1;
  }
}

export function saveMatchSpeed(speed: MatchSpeedMultiplier): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(MATCH_SPEED_STORAGE_KEY, String(speed));
    }
  } catch {
    // Ignore storage quota errors cleanly
  }
}

// ============================================================================
// 2. Instant Mid-Match Simulation to Final Whistle (Sim to End / 경기 스킵)
// ============================================================================

export interface SimToEndOptions {
  difficulty: GameDifficulty;
  defensiveGameplan?: DefensiveGameplan;
  halftimeAdjustment?: HalftimeAdjustmentId | null;
  userFanSupport?: number;
  isDivisionRivalry?: boolean;
  existingInjuries?: InjuredStarter[];
  keyPlayerNames?: { qb?: string; skill?: string; defense?: string };
  recentUserPlays?: OffensePlayType[];
  rng?: RngFn;
}

export interface SimToEndResult {
  finalState: MatchState;
  newInjuries: InjuredStarter[];
  playsSimulated: number;
  majorHighlightsCount: number;
}

function isMajorHighlightLog(entry: PlayLogEntry): boolean {
  return entry.tags.some(
    (t) =>
      t.type === 'TOUCHDOWN' ||
      t.type === 'FIELD_GOAL' ||
      t.type === 'SAFETY' ||
      t.type === 'TURNOVER' ||
      t.label.includes('INJURY') ||
      t.label.includes('CROWD NOISE') ||
      t.label.includes('FINAL') ||
      t.label.includes('OVERTIME')
  );
}

/**
 * Simulates the remaining plays of an in-progress MatchState cleanly from its exact
 * current score, quarter, clock, down, and field position all the way to phase === 'FINAL'
 * (including Overtime if tied). Preserves major scoring/turnover/injury logs, updates
 * box score stats, and returns any newly incurred injuries for season IR persistence.
 */
export function simulateMatchToEnd(
  initialState: MatchState,
  options: SimToEndOptions
): SimToEndResult {
  const {
    difficulty,
    defensiveGameplan,
    halftimeAdjustment = null,
    userFanSupport = 65,
    isDivisionRivalry = false,
    existingInjuries = [],
    keyPlayerNames,
    recentUserPlays: initialRecent = [],
    rng = Math.random,
  } = options;

  let cur = initialState;
  let recentPlays = [...initialRecent];
  const accumulatedInjuries: InjuredStarter[] = [...existingInjuries];
  const newInjuries: InjuredStarter[] = [];
  const startLogIds = new Set(initialState.logs.map((l) => l.id));
  let playsSimulated = 0;

  // Hard safety guard (normal NFL game has ~120-160 plays; 600 covers even multi-OT)
  const MAX_STEPS = 600;
  let stepCount = 0;

  while (cur.phase !== 'FINAL' && stepCount < MAX_STEPS) {
    stepCount += 1;
    const prev = cur;

    if (cur.phase === 'PAT') {
      const patChoice = chooseAiPat(cur);
      cur = executePat(cur, patChoice, rng);
      playsSimulated += 1;
      continue;
    }

    const isUserOffense = cur.possession === cur.userSide;
    if (isUserOffense) {
      const step = advanceAutoOffenseStep(cur, rng, {
        pauseOnClutch: false,
        clutchAcknowledged: true,
        continuousSimCast: true,
        difficulty,
        recentUserPlays: recentPlays,
      });
      if (step.nextRecentUserPlays) {
        recentPlays = step.nextRecentUserPlays;
      }
      cur = step.state;
      playsSimulated += 1;
    } else {
      const step = advanceAutoDefenseWithClockAi(cur, rng, defensiveGameplan);
      cur = step.state;
      playsSimulated += 1;
    }

    // Apply Halftime Adjustments (Q3+) & Crowd Noise & Big-Hit Injuries
    cur = applyHalftimeAdjustmentToPlay({
      prevState: prev,
      nextState: cur,
      adjustment: halftimeAdjustment,
      rng,
    });

    const noiseRes = applyCrowdNoiseToPlay({
      prevState: prev,
      nextState: cur,
      userFanSupport,
      isDivisionRivalry,
      rng,
    });
    cur = noiseRes.state;

    const injRes = maybeTriggerBigHitInjury({
      prevState: prev,
      nextState: cur,
      existingInjuries: accumulatedInjuries,
      keyPlayerNames,
      rng,
    });
    cur = injRes.state;
    if (injRes.newInjury) {
      accumulatedInjuries.push(injRes.newInjury);
      newInjuries.push(injRes.newInjury);
    }

    // Prevent zero-progress clock stall edge cases
    if (
      cur.phase === 'REGULAR' &&
      cur.clockRunning &&
      cur.playSequence === prev.playSequence &&
      cur.clockSeconds === prev.clockSeconds
    ) {
      const flushed = flushRemainingHuddleClock(cur);
      cur = flushed.state;
    }
  }

  // Fallback force-FINAL if safety guard ever hit (never happens in normal games)
  if (cur.phase !== 'FINAL') {
    const tieBreakHome =
      cur.isPlayoff && cur.homeScore === cur.awayScore
        ? cur.homeScore + 3
        : cur.homeScore;
    cur = {
      ...cur,
      homeScore: tieBreakHome,
      phase: 'FINAL',
      clockRunning: false,
      clockSeconds: 0,
    };
  }

  // Count newly generated major highlights & prepend a clean Sim-to-End summary log entry
  const newLogs = cur.logs.filter((l) => !startLogIds.has(l.id));
  const majorHighlightsCount = newLogs.filter(isMajorHighlightLog).length;

  const summaryLog: PlayLogEntry = {
    id: `sim-to-end-${cur.playSequence + 1}`,
    quarterLabel: formatQuarter(cur.quarter),
    clockLabel: formatClock(cur.clockSeconds),
    possessionSide: cur.possession,
    possessionAbbr:
      cur.possession === 'home' ? cur.homeTeam.abbr : cur.awayTeam.abbr,
    title: `⏩ 경기 스킵 완료 — 최종 스코어 ${cur.awayTeam.abbr} ${cur.awayScore} : ${cur.homeScore} ${cur.homeTeam.abbr}`,
    detail: `남은 ${playsSimulated}개 플레이를 백그라운드에서 즉시 시뮬레이션했습니다 (주요 하이라이트 ${majorHighlightsCount}건${
      newInjuries.length > 0 ? ` · 🚑 부상 ${newInjuries.length}건` : ''
    }).`,
    tags: [{ label: '⏩ SIM TO END', type: 'INFO' }],
  };

  const finalState: MatchState = {
    ...cur,
    logs: [summaryLog, ...cur.logs].slice(0, 80),
  };

  return {
    finalState,
    newInjuries,
    playsSimulated,
    majorHighlightsCount,
  };
}
