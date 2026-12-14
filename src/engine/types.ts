import type { NFLTeam } from '../data/nflTeams';

export type TeamSide = 'home' | 'away';

export type WeatherType = 'CLEAR' | 'DOME' | 'WINDY' | 'SNOW' | 'RAIN';

export interface MatchWeather {
  type: WeatherType;
  label: string;
  shortLabel: string;
  icon: string;
  tempF: number;
  windMph: number;
  stadiumName: string;
  isBadWeather: boolean;
}

export interface FranchiseTeamPerks {
  /** Additive bonus to deep pass completion rate (e.g., 0.08 = +8%) */
  deepPassBonus: number;
  /** Multiplicative reduction to offensive sack probability (e.g., 0.35 = -35% sacks allowed) */
  sackReduction: number;
  /** Additive percentage points to FG success rate (e.g., 6 = +6%) */
  fgBonus: number;
  /** Short human-readable tags for UI display */
  labels: string[];
}

export type OffensePlayType =
  | 'INSIDE_RUN'
  | 'OUTSIDE_RUN'
  | 'SHORT_PASS'
  | 'PLAY_ACTION'
  | 'DEEP_PASS'
  | 'PUNT'
  | 'FIELD_GOAL';

export type DefensePlayType =
  | 'RUN_STOP'
  | 'ZONE_COVERAGE'
  | 'MAN_COVERAGE'
  | 'ALL_OUT_BLITZ';

export interface DefensiveGameplan {
  firstDown: DefensePlayType;
  secondShort: DefensePlayType;
  secondLong: DefensePlayType;
  thirdPassing: DefensePlayType;
}

export type PatChoice = 'EXTRA_POINT' | 'TWO_POINT';

export type MatchPhase = 'REGULAR' | 'PAT' | 'FINAL';

export type MatchMode = 'friendly' | 'season';

export type PenaltyType =
  | 'OFFENSIVE_HOLDING'
  | 'FALSE_START'
  | 'PASS_INTERFERENCE'
  | 'DEFENSIVE_OFFSIDE';

export type LogTagType =
  | 'GAIN'
  | 'LOSS'
  | 'INCOMPLETE'
  | 'FIRST_DOWN'
  | 'TOUCHDOWN'
  | 'FIELD_GOAL'
  | 'PAT'
  | 'TURNOVER'
  | 'SAFETY'
  | 'FLAG'
  | 'WARNING'
  | 'PUNT'
  | 'TIMEOUT'
  | 'INFO';

export interface PlayLogEntry {
  id: string;
  quarterLabel: string;
  clockLabel: string;
  possessionSide: TeamSide;
  possessionAbbr: string;
  title: string;
  detail: string;
  yardsDelta?: number;
  tags: { label: string; type: LogTagType }[];
}

export interface TeamMatchStats {
  totalYards: number;
  rushingYards: number;
  passingYards: number;
  firstDowns: number;
  turnovers: number;
  penalties: number;
  penaltyYards: number;
  sacks: number;
  playsRun: number;
  thirdDownAttempts: number;
  thirdDownConversions: number;
  possessionSeconds: number;
}

export interface BoxScoreSnapshot {
  homeTeam: NFLTeam;
  awayTeam: NFLTeam;
  homeScore: number;
  awayScore: number;
  /** Length 4 for regulation [Q1..Q4] or 4+N when N OT periods were played */
  quarterScores: Record<TeamSide, number[]>;
  wentToOvertime: boolean;
  stats: Record<TeamSide, TeamMatchStats>;
  statusLabel: string;
}

export interface Point2D {
  x: number; // 0 to 120 (0-10 left EZ, 10-110 field, 110-120 right EZ)
  y: number; // 0 to 53.3 (normalized 0 to 100 in SVG Y-space)
}

export interface AnimatedActor {
  id: string;
  role: 'offense' | 'defense';
  label: string;
  isBallCarrier?: boolean;
  start: Point2D;
  mid: Point2D;
  end: Point2D;
}

export interface FieldAnimationData {
  id: number;
  playType: OffensePlayType | PatChoice;
  offenseSide: TeamSide;
  direction: 1 | -1; // 1 = driving right (away -> right EZ), -1 = driving left (home -> left EZ)
  startBallX: number; // field yard 0..100 converted to 10..110
  endBallX: number;
  isPass: boolean;
  isKick: boolean;
  actors: AnimatedActor[];
  ballPath: {
    start: Point2D;
    mid: Point2D;
    end: Point2D;
  };
  headline: string;
  subline: string;
  tone: 'positive' | 'negative' | 'neutral' | 'flag' | 'score';
}

export interface OvertimeState {
  active: boolean;
  firstPossessionSide: TeamSide | null;
  firstPossessionResult: 'NONE' | 'FG' | 'NO_SCORE';
  secondPossessionStarted: boolean;
  suddenDeath: boolean;
}

export interface CfbOvertimeState {
  active: boolean;
  /** 1 = OT1 (OPP 25), 2 = OT2 (OPP 25, 2PT required), 3+ = 2-Point Conversion Shootout (OPP 3) */
  otPeriod: number;
  half: 'TOP' | 'BOTTOM';
  firstOffenseSide: TeamSide;
  topPoints: number;
  bottomPoints: number;
  isTwoPointShootout: boolean;
}

export interface MatchState {
  mode: MatchMode;
  seasonWeek?: number;
  seasonGameId?: string;
  isPlayoff?: boolean;
  isSuperBowl?: boolean;
  superBowlRoman?: string;
  playoffRoundLabel?: string;
  playoffGameId?: string;
  neutralSite?: boolean;
  seasonYear?: number;
  twoPointConversionAllowed?: boolean;
  /** College Football Dynasty mode metadata (undefined for all NFL / 1966 matches) */
  isCfbMatch?: boolean;
  homeApRank?: number | null;
  awayApRank?: number | null;
  cfbGameBadge?: string;
  cfbOvertime?: CfbOvertimeState | null;
  cfbRivalryName?: string;
  cfbRivalryTrophy?: string;
  cfbIsRivalryWeek?: boolean;
  cfbIsCampusGameday?: boolean;
  /** Optional difficulty level for unified Tier Gap Bonus scaling */
  difficulty?: 'ROOKIE' | 'PRO' | 'ALL_PRO' | 'HALL_OF_FAME';
  weather: MatchWeather;
  /** Side that currently holds 1-drive 🔥 MOMENTUM (+3 OFF) after a defensive INT / Fumble / 4th Down Stop */
  momentumSide: TeamSide | null;
  /** Permanent draft/FA perks applied to the user's team */
  userPerks?: FranchiseTeamPerks;
  homeTeam: NFLTeam;
  awayTeam: NFLTeam;
  userSide: TeamSide;
  homeScore: number;
  awayScore: number;
  /** [Q1, Q2, Q3, Q4, OT, 2OT, ...] */
  quarterScores: Record<TeamSide, number[]>;
  quarter: number; // 1..4, 5 = OT, 6 = 2OT, ...
  clockSeconds: number; // 900 down to 0 (600 in OT)
  clockRunning: boolean;
  huddleElapsedSeconds: number; // 0..huddleMaxSeconds while real-time huddle ticks
  huddleMaxSeconds: number; // 35 normal huddle, 10 no-huddle, 0 when clock stopped
  huddleReadySeconds: number; // 18 normal huddle min snap threshold, 10 no-huddle, 0 when stopped
  twoMinuteWarningUsed: Record<number, boolean>;
  possession: TeamSide;
  /**
   * Ball position from the current OFFENSE's own goal line:
   * 0 = offense own goal line (<= 0 is Safety)
   * 25 = OWN 25
   * 50 = 50-yard line
   * 75 = OPP 25
   * 100 = opponent goal line (>= 100 is Touchdown)
   */
  ballYard: number;
  down: number; // 1..4
  yardsToGo: number;
  homeTimeouts: number; // 3 per half (2 in OT)
  awayTimeouts: number;
  noHuddle: boolean;
  phase: MatchPhase;
  patScoringSide: TeamSide | null;
  openingKickoffReceiver: TeamSide;
  overtime: OvertimeState;
  stats: Record<TeamSide, TeamMatchStats>;
  logs: PlayLogEntry[];
  lastAnimation: FieldAnimationData | null;
  playSequence: number;
}
