import { advanceAutoOffenseStep } from './autoOffense';
import { advanceAutoDefenseWithClockAi } from './clockManagementAi';
import type { GameDifficulty } from './difficultyAndRecognition';
import {
  chooseAiOffensePlay,
  chooseAiPat,
  executePat,
  executeScrimmagePlay,
  flushRemainingHuddleClock,
  formatClock,
  formatQuarter,
  type RngFn,
} from './simulator';
import type {
  CfbOvertimeState,
  DefensePlayType,
  DefensiveGameplan,
  MatchState,
  OffensePlayType,
  PlayLogEntry,
  TeamSide,
} from './types';

function oppositeSide(side: TeamSide): TeamSide {
  return side === 'home' ? 'away' : 'home';
}

function getTeamForSide(state: MatchState, side: TeamSide) {
  return side === 'home' ? state.homeTeam : state.awayTeam;
}

function getScoreForSide(state: MatchState, side: TeamSide): number {
  return side === 'home' ? state.homeScore : state.awayScore;
}

function ensureQuarterScoreLength(
  quarterScores: Record<TeamSide, number[]>,
  quarter: number
): Record<TeamSide, number[]> {
  const targetLen = Math.max(4, quarter);
  const home = [...quarterScores.home];
  const away = [...quarterScores.away];
  while (home.length < targetLen) home.push(0);
  while (away.length < targetLen) away.push(0);
  return { home, away };
}

function adjustQuarterScoreDelta(
  quarterScores: Record<TeamSide, number[]>,
  quarter: number,
  side: TeamSide,
  delta: number
): Record<TeamSide, number[]> {
  const qs = ensureQuarterScoreLength(quarterScores, quarter);
  const idx = Math.max(0, quarter - 1);
  if (side === 'home') {
    qs.home[idx] = Math.max(0, (qs.home[idx] ?? 0) + delta);
  } else {
    qs.away[idx] = Math.max(0, (qs.away[idx] ?? 0) + delta);
  }
  return qs;
}

function formatCfbOtQuarterLabel(otPeriod: number): string {
  return otPeriod <= 1 ? 'OT' : `${otPeriod}OT`;
}

export function getCfbOvertimeBannerLabel(
  cfbOt: CfbOvertimeState | null | undefined
): string | null {
  if (!cfbOt || !cfbOt.active) return null;
  const periodLabel = formatCfbOtQuarterLabel(cfbOt.otPeriod);
  const halfLabel = cfbOt.half === 'TOP' ? '선공' : '후공';
  if (cfbOt.isTwoPointShootout) {
    return `CFB ${periodLabel} · 2PT 단판 승부 (${halfLabel})`;
  }
  if (cfbOt.otPeriod === 2) {
    return `CFB 2OT · OPP 25 (${halfLabel} · TD 시 2PT 필수)`;
  }
  return `CFB OT1 · OPP 25 (${halfLabel})`;
}

const DISABLED_NFL_OT = {
  active: false,
  firstPossessionSide: null,
  firstPossessionResult: 'NONE' as const,
  secondPossessionStarted: false,
  suddenDeath: false,
};

function startCfbOtPeriod(
  state: MatchState,
  otPeriod: number,
  firstOffenseSide: TeamSide,
  headlineLog?: PlayLogEntry
): MatchState {
  const isTwoPointShootout = otPeriod >= 3;
  const quarter = 4 + otPeriod;
  const startBallYard = isTwoPointShootout ? 97 : 75; // OPP 3 for 3OT+, OPP 25 for OT1/OT2
  const yardsToGo = isTwoPointShootout ? 3 : 10;
  const offTeam = getTeamForSide(state, firstOffenseSide);
  const qLabel = formatCfbOtQuarterLabel(otPeriod);

  const periodLog: PlayLogEntry = {
    id: `cfb-ot-start-${otPeriod}-${state.playSequence + 1}`,
    quarterLabel: qLabel,
    clockLabel: 'UNTIMED',
    possessionSide: firstOffenseSide,
    possessionAbbr: offTeam.abbr,
    title: isTwoPointShootout
      ? `🔥 대학 ${otPeriod}차 연장 (${qLabel}) — 2포인트 컨버전 단판 승부!`
      : `🏈 대학 ${otPeriod}차 연장 (${qLabel}) — 상대 25야드 라인(OPP 25) 교대 공격!`,
    detail: isTwoPointShootout
      ? `NCAA 연장 규정 발동! ${offTeam.name}부터 상대 3야드 라인에서 단 1번의 2포인트 컨버전 플레이로 번갈아 승부합니다.`
      : `${offTeam.name}가 상대 25야드 라인(OPP 25)에서 선공을 시작합니다.${otPeriod === 2 ? ' (2차 연장은 터치다운 시 2포인트 컨버전 필수)' : ''}`,
    tags: [
      {
        label: isTwoPointShootout ? `CFB ${qLabel} · 2PT SHOOTOUT` : `CFB ${qLabel} · OPP 25`,
        type: 'WARNING',
      },
    ],
  };

  const extraLogs = headlineLog ? [periodLog, headlineLog] : [periodLog];
  return {
    ...state,
    quarter,
    quarterScores: ensureQuarterScoreLength(state.quarterScores, quarter),
    clockSeconds: 600,
    clockRunning: false,
    huddleElapsedSeconds: 0,
    huddleMaxSeconds: 0,
    huddleReadySeconds: 0,
    possession: firstOffenseSide,
    ballYard: startBallYard,
    down: 1,
    yardsToGo,
    homeTimeouts: 1,
    awayTimeouts: 1,
    noHuddle: false,
    phase: 'REGULAR',
    patScoringSide: null,
    overtime: DISABLED_NFL_OT,
    cfbOvertime: {
      active: true,
      otPeriod,
      half: 'TOP',
      firstOffenseSide,
      topPoints: 0,
      bottomPoints: 0,
      isTwoPointShootout,
    },
    logs: [...extraLogs, ...state.logs].slice(0, 80),
  };
}

function startCfbOtBottomHalf(
  state: MatchState,
  ot: CfbOvertimeState,
  topPoints: number,
  extraLog?: PlayLogEntry
): MatchState {
  const secondOffenseSide = oppositeSide(ot.firstOffenseSide);
  const secondTeam = getTeamForSide(state, secondOffenseSide);
  const startBallYard = ot.isTwoPointShootout ? 97 : 75;
  const yardsToGo = ot.isTwoPointShootout ? 3 : 10;
  const qLabel = formatCfbOtQuarterLabel(ot.otPeriod);

  const halfLog: PlayLogEntry = {
    id: `cfb-ot-bot-${ot.otPeriod}-${state.playSequence + 1}`,
    quarterLabel: qLabel,
    clockLabel: 'UNTIMED',
    possessionSide: secondOffenseSide,
    possessionAbbr: secondTeam.abbr,
    title: ot.isTwoPointShootout
      ? `${qLabel} 후공 — ${secondTeam.abbr} 2포인트 컨버전 차례 (OPP 3)`
      : `${qLabel} 후공 — ${secondTeam.abbr} 상대 25야드 라인 공격 개시`,
    detail:
      topPoints > 0
        ? `선공 팀이 ${topPoints}점을 올렸습니다. ${secondTeam.name}가 동점 이상을 만들지 못하면 경기가 종료됩니다!`
        : `선공 팀을 무실점으로 막아냈습니다! ${secondTeam.name}가 득점하면 그대로 끝내기 승리입니다!`,
    tags: [{ label: `${qLabel} 후공`, type: 'INFO' }],
  };

  const logs = extraLog
    ? [halfLog, extraLog, ...state.logs]
    : [halfLog, ...state.logs];

  return {
    ...state,
    clockSeconds: 600,
    clockRunning: false,
    huddleElapsedSeconds: 0,
    huddleMaxSeconds: 0,
    huddleReadySeconds: 0,
    possession: secondOffenseSide,
    ballYard: startBallYard,
    down: 1,
    yardsToGo,
    noHuddle: false,
    phase: 'REGULAR',
    patScoringSide: null,
    overtime: DISABLED_NFL_OT,
    cfbOvertime: {
      ...ot,
      half: 'BOTTOM',
      topPoints,
    },
    logs: logs.slice(0, 80),
  };
}

function finalizeCfbOvertime(
  state: MatchState,
  ot: CfbOvertimeState,
  reason: string,
  extraLog?: PlayLogEntry
): MatchState {
  const winnerSide: TeamSide =
    state.homeScore >= state.awayScore ? 'home' : 'away';
  const winnerTeam = getTeamForSide(state, winnerSide);
  const qLabel = formatCfbOtQuarterLabel(ot.otPeriod);

  const finalLog: PlayLogEntry = {
    id: `cfb-ot-final-${ot.otPeriod}-${state.playSequence + 1}`,
    quarterLabel: qLabel,
    clockLabel: 'FINAL',
    possessionSide: winnerSide,
    possessionAbbr: winnerTeam.abbr,
    title: `🏆 ${qLabel} 연장 혈투 종료 — ${winnerTeam.name} 승리!`,
    detail: `${reason} 최종 스코어 ${state.awayTeam.abbr} ${state.awayScore} : ${state.homeScore} ${state.homeTeam.abbr}.`,
    tags: [{ label: `FINAL (${qLabel})`, type: 'TOUCHDOWN' }],
  };

  const logs = extraLog
    ? [finalLog, extraLog, ...state.logs]
    : [finalLog, ...state.logs];

  return {
    ...state,
    phase: 'FINAL',
    clockRunning: false,
    clockSeconds: 0,
    huddleElapsedSeconds: 0,
    huddleMaxSeconds: 0,
    huddleReadySeconds: 0,
    patScoringSide: null,
    overtime: DISABLED_NFL_OT,
    cfbOvertime: { ...ot, active: false },
    logs: logs.slice(0, 80),
  };
}

/**
 * Pure NCAA CFB Overtime reconciler layered cleanly on top of untouched `simulator.ts`.
 * - For all non-CFB matches (`!prevState.isCfbMatch && !nextState.isCfbMatch`), returns `nextState` immediately (zero overhead/change).
 * - Converts Q4 tie -> OT1 at OPP 25 (untimed alternating possessions).
 * - Converts OT2 tie -> 3OT+ 2-Point Conversion Shootout (single play from OPP 3).
 */
export function reconcileCfbOvertimeTransition(
  prevState: MatchState,
  nextState: MatchState
): MatchState {
  if (!prevState.isCfbMatch && !nextState.isCfbMatch) {
    return nextState;
  }

  // 1. Intercept Regulation Q4 -> OT transition (simulator.ts enters quarter 5 when Q4 ends tied)
  if (
    !prevState.cfbOvertime?.active &&
    prevState.quarter <= 4 &&
    (nextState.quarter >= 5 || nextState.overtime.active) &&
    nextState.phase !== 'FINAL'
  ) {
    return startCfbOtPeriod(nextState, 1, 'away');
  }

  // 2. If not currently in CFB Overtime, nothing to reconcile
  const prevOt = prevState.cfbOvertime;
  if (!prevOt || !prevOt.active) {
    return nextState;
  }

  // Defensive safety: ensure untimed OT never drifts into NFL OT state
  let cur: MatchState = {
    ...nextState,
    quarter: 4 + prevOt.otPeriod,
    clockSeconds: 600,
    clockRunning: false,
    huddleElapsedSeconds: 0,
    huddleMaxSeconds: 0,
    huddleReadySeconds: 0,
    overtime: DISABLED_NFL_OT,
    cfbOvertime: prevOt,
  };

  // =========================================================================
  // CASE A: 3OT+ 2-Point Conversion Single-Play Shootout (OPP 3 -> 1 play)
  // =========================================================================
  if (prevOt.isTwoPointShootout) {
    // Only act if a play actually executed
    if (cur.playSequence === prevState.playSequence) {
      return cur;
    }

    const offSide = prevState.possession;
    const defSide = oppositeSide(offSide);
    const offTeam = getTeamForSide(prevState, offSide);
    const prevOffScore = getScoreForSide(prevState, offSide);
    const prevDefScore = getScoreForSide(prevState, defSide);
    const rawOffGain = getScoreForSide(cur, offSide) - prevOffScore;
    const rawDefGain = getScoreForSide(cur, defSide) - prevDefScore;

    // Offense converts the 2-pt try if simulator produced a TD (phase === 'PAT' or +6 pts for offense)
    const converted =
      (cur.phase === 'PAT' && cur.patScoringSide === offSide) ||
      rawOffGain >= 6;

    // Roll back raw TD/safety points from simulator and apply exact NCAA 2-point shootout points (+2 or 0)
    const desiredOffDelta = converted ? 2 : 0;
    // Defensive pick-6 / fumble return in 2-pt shootout scores 0 (NCAA defense 2pt is rare; keep clean 0 for stop)
    const offAdjust = desiredOffDelta - rawOffGain;
    const defAdjust = -rawDefGain;

    let correctedHomeScore =
      cur.homeScore + (offSide === 'home' ? offAdjust : defAdjust);
    let correctedAwayScore =
      cur.awayScore + (offSide === 'away' ? offAdjust : defAdjust);

    let correctedQs = cur.quarterScores;
    if (offAdjust !== 0) {
      correctedQs = adjustQuarterScoreDelta(
        correctedQs,
        cur.quarter,
        offSide,
        offAdjust
      );
    }
    if (defAdjust !== 0) {
      correctedQs = adjustQuarterScoreDelta(
        correctedQs,
        cur.quarter,
        defSide,
        defAdjust
      );
    }

    const qLabel = formatCfbOtQuarterLabel(prevOt.otPeriod);
    const tryLog: PlayLogEntry = {
      id: `cfb-2pt-try-${prevOt.otPeriod}-${prevOt.half}-${cur.playSequence}`,
      quarterLabel: qLabel,
      clockLabel: '2PT TRY',
      possessionSide: offSide,
      possessionAbbr: offTeam.abbr,
      title: converted
        ? `✅ ${offTeam.abbr} ${qLabel} 2포인트 컨버전 성공! (+2점)`
        : `❌ ${offTeam.abbr} ${qLabel} 2포인트 컨버전 실패! (수비 저지)`,
      detail: converted
        ? `${offTeam.name}가 엔드존 돌파에 성공하며 귀중한 2점을 추가합니다!`
        : `수비진이 골라인을 완벽히 틀어막으며 2포인트 시도를 무산시켰습니다!`,
      tags: [
        {
          label: converted ? '2PT GOOD (+2)' : '2PT FAILED',
          type: converted ? 'PAT' : 'TURNOVER',
        },
      ],
    };

    cur = {
      ...cur,
      homeScore: correctedHomeScore,
      awayScore: correctedAwayScore,
      quarterScores: correctedQs,
      phase: 'REGULAR',
      patScoringSide: null,
      lastAnimation: cur.lastAnimation
        ? {
            ...cur.lastAnimation,
            headline: converted ? '2PT GOOD! (+2)' : '2PT STOPPED!',
            subline: `${qLabel} 2포인트 컨버전 단판 승부`,
            tone: converted ? 'score' : 'negative',
          }
        : cur.lastAnimation,
    };

    if (prevOt.half === 'TOP') {
      return startCfbOtBottomHalf(cur, prevOt, desiredOffDelta, tryLog);
    }

    // BOTTOM half of 3OT+ shootout finished -> decide winner or advance to next OT!
    if (cur.homeScore !== cur.awayScore) {
      return finalizeCfbOvertime(
        cur,
        { ...prevOt, bottomPoints: desiredOffDelta },
        `${prevOt.otPeriod}차 연장 2포인트 컨버전 단판 승부에서 승부가 갈렸습니다!`,
        tryLog
      );
    }

    return startCfbOtPeriod(
      cur,
      prevOt.otPeriod + 1,
      oppositeSide(prevOt.firstOffenseSide),
      tryLog
    );
  }

  // =========================================================================
  // CASE B: OT1 & OT2 Standard Possessions from OPP 25
  // =========================================================================

  // B1. Did defense score a Pick-6 or Fumble Return TD? Instant CFB OT walk-off!
  if (
    prevState.phase === 'REGULAR' &&
    cur.phase === 'PAT' &&
    cur.patScoringSide &&
    cur.patScoringSide !== prevState.possession
  ) {
    return finalizeCfbOvertime(
      cur,
      prevOt,
      `연장전 수비 턴오버 리턴 터치다운(Pick-6/Fumble TD)으로 끝내기 승리를 거뒀습니다!`
    );
  }

  // B2. Offense just scored a TD and entered PAT phase -> stay in PAT until user/AI kicks XP or runs 2PT
  if (prevState.phase === 'REGULAR' && cur.phase === 'PAT') {
    // In 2OT, NCAA mandates 2-Point Conversion attempts (still allow UI to enforce/highlight)
    return {
      ...cur,
      twoPointConversionAllowed: true,
    };
  }

  // B3. Offense just finished PAT -> half is complete!
  if (prevState.phase === 'PAT' && cur.phase === 'REGULAR') {
    const offSide = prevState.patScoringSide ?? prevState.possession;
    const ptsThisHalf =
      (prevOt.half === 'TOP' ? prevOt.topPoints : prevOt.bottomPoints) +
      6 +
      (getScoreForSide(cur, offSide) - getScoreForSide(prevState, offSide));

    if (prevOt.half === 'TOP') {
      return startCfbOtBottomHalf(cur, prevOt, ptsThisHalf);
    }
    // BOTTOM finished after TD+PAT
    if (cur.homeScore !== cur.awayScore) {
      return finalizeCfbOvertime(
        cur,
        { ...prevOt, bottomPoints: ptsThisHalf },
        `연장전 후공 터치다운 드라이브로 승부를 결정지었습니다!`
      );
    }
    return startCfbOtPeriod(
      cur,
      prevOt.otPeriod + 1,
      oppositeSide(prevOt.firstOffenseSide)
    );
  }

  // B4. Possession flipped during REGULAR play (FG made, FG missed, turnover, downs, punt) -> half complete!
  if (
    prevState.phase === 'REGULAR' &&
    cur.phase === 'REGULAR' &&
    cur.possession !== prevState.possession
  ) {
    const offSide = prevState.possession;
    const ptsGained =
      getScoreForSide(cur, offSide) - getScoreForSide(prevState, offSide);

    if (prevOt.half === 'TOP') {
      return startCfbOtBottomHalf(cur, prevOt, Math.max(0, ptsGained));
    }

    // BOTTOM half ended (FG made / missed / turnover / downs)
    if (cur.homeScore !== cur.awayScore) {
      return finalizeCfbOvertime(
        cur,
        { ...prevOt, bottomPoints: Math.max(0, ptsGained) },
        ptsGained > 0
          ? `연장전 끝내기 필드골이 갈라지며 승부가 확정되었습니다!`
          : `수비진이 연장전 후공을 막아내며 리드를 지켜냈습니다!`
      );
    }

    // Still tied after both teams had a possession -> next OT period!
    return startCfbOtPeriod(
      cur,
      prevOt.otPeriod + 1,
      oppositeSide(prevOt.firstOffenseSide)
    );
  }

  // B5. Normal snap within the same OT possession (e.g., 1st & 10 -> 2nd & 5)
  return cur;
}

/**
 * Picks an intelligent offensive play for AI during CFB 3OT+ 2-point shootout (never punt/FG).
 */
export function chooseCfbTwoPointShootoutPlay(rng: RngFn = Math.random): OffensePlayType {
  const r = rng();
  if (r < 0.28) return 'INSIDE_RUN';
  if (r < 0.50) return 'OUTSIDE_RUN';
  if (r < 0.78) return 'SHORT_PASS';
  return 'PLAY_ACTION';
}

/**
 * Simulates an in-progress CFB MatchState all the way to FINAL while strictly enforcing
 * NCAA College Football Overtime rules (OPP 25 alternating -> 3OT+ 2-point shootout).
 */
export function simulateCfbMatchToEnd(
  initialState: MatchState,
  options: {
    difficulty: GameDifficulty;
    defensiveGameplan?: DefensiveGameplan;
    recentUserPlays?: OffensePlayType[];
    rng?: RngFn;
  }
): {
  finalState: MatchState;
  playsSimulated: number;
} {
  const {
    difficulty,
    defensiveGameplan,
    recentUserPlays: initialRecent = [],
    rng = Math.random,
  } = options;

  let cur: MatchState = { ...initialState, isCfbMatch: true };
  let recentPlays = [...initialRecent];
  let playsSimulated = 0;
  const MAX_STEPS = 700;
  let steps = 0;

  while (cur.phase !== 'FINAL' && steps < MAX_STEPS) {
    steps += 1;
    const prev = cur;

    if (cur.phase === 'PAT') {
      // In CFB 2OT, NCAA mandates 2-point conversion attempt
      const patChoice =
        cur.cfbOvertime?.active && cur.cfbOvertime.otPeriod >= 2
          ? 'TWO_POINT'
          : chooseAiPat(cur);
      const afterPat = executePat(cur, patChoice, rng);
      cur = reconcileCfbOvertimeTransition(prev, afterPat);
      playsSimulated += 1;
      continue;
    }

    // In 3OT+ 2-point shootout, run a single non-kick play directly through simulator
    if (cur.cfbOvertime?.active && cur.cfbOvertime.isTwoPointShootout) {
      const offPlay = chooseCfbTwoPointShootoutPlay(rng);
      const defChoices: DefensePlayType[] = [
        'RUN_STOP',
        'MAN_COVERAGE',
        'ZONE_COVERAGE',
        'ALL_OUT_BLITZ',
      ];
      const defPlay = defChoices[Math.floor(rng() * defChoices.length)];
      const rawNext = executeScrimmagePlay(cur, offPlay, defPlay, rng);
      cur = reconcileCfbOvertimeTransition(prev, rawNext);
      playsSimulated += 1;
      continue;
    }

    // Standard Regulation or CFB OT1/OT2 possession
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
      cur = reconcileCfbOvertimeTransition(prev, step.state);
      playsSimulated += 1;
    } else {
      if (cur.cfbOvertime?.active) {
        const aiOff = chooseAiOffensePlay(cur, rng);
        const safeOff = aiOff === 'PUNT' ? 'FIELD_GOAL' : aiOff;
        const defPlay: DefensePlayType =
          defensiveGameplan?.firstDown ?? 'ZONE_COVERAGE';
        const rawNext = executeScrimmagePlay(cur, safeOff, defPlay, rng);
        cur = reconcileCfbOvertimeTransition(prev, rawNext);
      } else {
        const step = advanceAutoDefenseWithClockAi(cur, rng, defensiveGameplan);
        cur = reconcileCfbOvertimeTransition(prev, step.state);
      }
      playsSimulated += 1;
    }

    if (
      cur.phase === 'REGULAR' &&
      cur.clockRunning &&
      cur.playSequence === prev.playSequence &&
      cur.clockSeconds === prev.clockSeconds
    ) {
      const flushed = flushRemainingHuddleClock(cur);
      cur = reconcileCfbOvertimeTransition(prev, flushed.state);
    }
  }

  // Fallback guard (never reached in normal simulation)
  if (cur.phase !== 'FINAL') {
    const tieHome =
      cur.homeScore === cur.awayScore ? cur.homeScore + 2 : cur.homeScore;
    cur = {
      ...cur,
      homeScore: tieHome,
      phase: 'FINAL',
      clockRunning: false,
      clockSeconds: 0,
    };
  }

  const summaryLog: PlayLogEntry = {
    id: `cfb-sim-end-${cur.playSequence + 1}`,
    quarterLabel: formatQuarter(cur.quarter),
    clockLabel: formatClock(cur.clockSeconds),
    possessionSide: cur.possession,
    possessionAbbr:
      cur.possession === 'home' ? cur.homeTeam.abbr : cur.awayTeam.abbr,
    title: `⏩ 경기 스킵 완료 — 최종 스코어 ${cur.awayTeam.abbr} ${cur.awayScore} : ${cur.homeScore} ${cur.homeTeam.abbr}`,
    detail: `남은 ${playsSimulated}개 플레이를 대학 풋볼 규정으로 즉시 시뮬레이션했습니다.`,
    tags: [{ label: '⏩ SIM TO END', type: 'INFO' }],
  };

  return {
    finalState: {
      ...cur,
      logs: [summaryLog, ...cur.logs].slice(0, 80),
    },
    playsSimulated,
  };
}
