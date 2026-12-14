import type { GameDifficulty } from './difficultyAndRecognition';

export type TierGapLevel = 'NONE' | 'MODERATE' | 'MAJOR' | 'DOMINANT';

export interface PlayTierGapModifiers {
  /** Signed team average OVR difference: offTeamAvgOvr - defTeamAvgOvr */
  signedOvrGap: number;
  absOvrGap: number;
  level: TierGapLevel;
  /** Final multiplier after difficulty scaling & Rivalry Week / Playoff halving */
  effectiveScale: number;
  /** Additive adjustment to offensive play success rate (positive favors offense, negative favors defense) */
  offenseSuccessDelta: number;
  /** Multiplicative adjustment to expected positive yardage (e.g. 1.12 = +12%, 0.91 = -9%) */
  offenseYardsMultiplier: number;
  /** Additive adjustment to offensive turnover probability (positive = more turnovers by inferior offense) */
  offenseTurnoverDelta: number;
  /** Additive adjustment to offensive sack probability (positive = more sacks allowed by inferior offense) */
  offenseSackDelta: number;
}

export interface QuickSimTierGapEdge {
  signedOvrGap: number; // homeAvgOvr - awayAvgOvr
  absOvrGap: number;
  level: TierGapLevel;
  effectiveScale: number;
  /** Score expectation shift added to home team (and subtracted symmetrically or shifted to away) */
  homeScoreShift: number;
  awayScoreShift: number;
  /** Extra OT win-probability edge for home team */
  homeOtWinEdge: number;
}

/**
 * Difficulty scaling for Tier Gap Bonus:
 * - Rookie / Pro: 100%
 * - All-Pro: 75%
 * - Hall of Fame: 50%
 */
export function getTierGapDifficultyScale(
  difficulty: GameDifficulty = 'PRO'
): number {
  switch (difficulty) {
    case 'ROOKIE':
      return 1.0;
    case 'PRO':
      return 1.0;
    case 'ALL_PRO':
      return 0.75;
    case 'HALL_OF_FAME':
      return 0.5;
    default:
      return 1.0;
  }
}

export function getTeamAverageOvr(team: {
  offenseRating: number;
  defenseRating: number;
}): number {
  return (team.offenseRating + team.defenseRating) / 2;
}

function getBaseTierParams(absGap: number): {
  level: TierGapLevel;
  successBonus: number;
  yardsBonus: number;
  turnoverPenalty: number;
  sackPenalty: number;
  simMarginPoints: number;
} {
  if (absGap >= 12) {
    return {
      level: 'DOMINANT',
      successBonus: 0.16, // +16% play success
      yardsBonus: 0.30, // +30% expected yards
      turnoverPenalty: 0.028,
      sackPenalty: 0.048,
      simMarginPoints: 12.5,
    };
  }
  if (absGap >= 8) {
    return {
      level: 'MAJOR',
      successBonus: 0.11, // +11% play success
      yardsBonus: 0.22, // +22% expected yards
      turnoverPenalty: 0.019,
      sackPenalty: 0.034,
      simMarginPoints: 8.6,
    };
  }
  if (absGap >= 5) {
    return {
      level: 'MODERATE',
      successBonus: 0.06, // +6% play success
      yardsBonus: 0.12, // +12% expected yards
      turnoverPenalty: 0.011,
      sackPenalty: 0.020,
      simMarginPoints: 5.0,
    };
  }
  return {
    level: 'NONE',
    successBonus: 0,
    yardsBonus: 0,
    turnoverPenalty: 0,
    sackPenalty: 0,
    simMarginPoints: 0,
  };
}

/**
 * Computes live scrimmage play modifiers when |offTeamOvr - defTeamOvr| >= 5.
 * - Superior team on offense gets +6% / +11% / +16% success rate & +12% / +22% / +30% expected yards.
 * - Inferior team on offense suffers increased turnover & sack probability and reduced success/yards.
 * - Halved (0.5x) in CFB Week 12 Rivalry Week or Playoff games for underdog grit.
 */
export function computePlayTierGapModifiers(params: {
  offTeam: { offenseRating: number; defenseRating: number };
  defTeam: { offenseRating: number; defenseRating: number };
  difficulty?: GameDifficulty;
  isPlayoff?: boolean;
  isCfbRivalryWeek?: boolean;
}): PlayTierGapModifiers {
  const {
    offTeam,
    defTeam,
    difficulty = 'PRO',
    isPlayoff = false,
    isCfbRivalryWeek = false,
  } = params;

  const offAvg = getTeamAverageOvr(offTeam);
  const defAvg = getTeamAverageOvr(defTeam);
  const signedOvrGap = offAvg - defAvg;
  const absOvrGap = Math.abs(signedOvrGap);
  const base = getBaseTierParams(absOvrGap);

  const diffScale = getTierGapDifficultyScale(difficulty);
  const dramaScale = isPlayoff || isCfbRivalryWeek ? 0.5 : 1.0;
  const effectiveScale = diffScale * dramaScale;

  if (base.level === 'NONE') {
    return {
      signedOvrGap,
      absOvrGap,
      level: 'NONE',
      effectiveScale,
      offenseSuccessDelta: 0,
      offenseYardsMultiplier: 1.0,
      offenseTurnoverDelta: 0,
      offenseSackDelta: 0,
    };
  }

  const offIsSuperior = signedOvrGap > 0;
  const scaledSuccess = base.successBonus * effectiveScale;
  const scaledYards = base.yardsBonus * effectiveScale;
  const scaledTo = base.turnoverPenalty * effectiveScale;
  const scaledSack = base.sackPenalty * effectiveScale;

  if (offIsSuperior) {
    return {
      signedOvrGap,
      absOvrGap,
      level: base.level,
      effectiveScale,
      offenseSuccessDelta: scaledSuccess,
      offenseYardsMultiplier: 1 + scaledYards,
      offenseTurnoverDelta: -scaledTo * 0.4,
      offenseSackDelta: -scaledSack * 0.4,
    };
  }

  // Inferior offense facing superior defense:
  // Modest reduction in success/yards + increased turnover & sack risk
  return {
    signedOvrGap,
    absOvrGap,
    level: base.level,
    effectiveScale,
    offenseSuccessDelta: -scaledSuccess * 0.72,
    offenseYardsMultiplier: Math.max(0.72, 1 - scaledYards * 0.55),
    offenseTurnoverDelta: scaledTo,
    offenseSackDelta: scaledSack,
  };
}

/**
 * Computes unified OVR Tier Gap scoring adjustment for quick-sim games
 * (NFL simulateCpuGame and CFB simulateCfbCpuGame) so stronger teams
 * reliably defeat weaker teams (~72-78% at 5-7 gap, >=85% at 8-11 gap,
 * dominant at 12+ gap) while respecting difficulty & Playoff/Rivalry Week halving.
 */
export function computeQuickSimTierGapEdge(params: {
  homeTeam: { offenseRating: number; defenseRating: number };
  awayTeam: { offenseRating: number; defenseRating: number };
  difficulty?: GameDifficulty;
  isPlayoff?: boolean;
  isCfbRivalryWeek?: boolean;
}): QuickSimTierGapEdge {
  const {
    homeTeam,
    awayTeam,
    difficulty = 'PRO',
    isPlayoff = false,
    isCfbRivalryWeek = false,
  } = params;

  const homeAvg = getTeamAverageOvr(homeTeam);
  const awayAvg = getTeamAverageOvr(awayTeam);
  const signedOvrGap = homeAvg - awayAvg;
  const absOvrGap = Math.abs(signedOvrGap);
  const base = getBaseTierParams(absOvrGap);

  const diffScale = getTierGapDifficultyScale(difficulty);
  const dramaScale = isPlayoff || isCfbRivalryWeek ? 0.5 : 1.0;
  const effectiveScale = diffScale * dramaScale;

  if (base.level === 'NONE') {
    return {
      signedOvrGap,
      absOvrGap,
      level: 'NONE',
      effectiveScale,
      homeScoreShift: 0,
      awayScoreShift: 0,
      homeOtWinEdge: 0,
    };
  }

  const totalMarginShift = base.simMarginPoints * effectiveScale;
  const sign = signedOvrGap > 0 ? 1 : -1;
  // Split total expected margin shift: +58% to superior offense, -42% to inferior offense
  const superiorBoost = totalMarginShift * 0.58;
  const inferiorDrag = totalMarginShift * 0.42;

  return {
    signedOvrGap,
    absOvrGap,
    level: base.level,
    effectiveScale,
    homeScoreShift: sign > 0 ? superiorBoost : -inferiorDrag,
    awayScoreShift: sign > 0 ? -inferiorDrag : superiorBoost,
    homeOtWinEdge: sign * base.successBonus * effectiveScale * 0.9,
  };
}
