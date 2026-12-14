import type { NFLTeam } from '../data/nflTeams';
import { buildFieldAnimation } from './playRoutes';
import { computePlayTierGapModifiers } from './tierGapBonus';
import type {
  BoxScoreSnapshot,
  DefensePlayType,
  DefensiveGameplan,
  FranchiseTeamPerks,
  LogTagType,
  MatchMode,
  MatchState,
  MatchWeather,
  OffensePlayType,
  PatChoice,
  PenaltyType,
  PlayLogEntry,
  TeamMatchStats,
  TeamSide,
  WeatherType,
} from './types';

export type RngFn = () => number;

export const QUARTER_SECONDS = 900; // 15:00
export const OT_SECONDS = 600; // 10:00
export const PENALTY_RATE = 0.08; // ~8% chance per scrimmage play

// 1.5x Compressed NFL Match Tempo Constants:
// Inbound play (8~10s) + Normal huddle (45~52s) = 53~62s total
// Inbound play (8~10s) + No-Huddle (14~18s) = 22~28s total
// Stopped-clock play (incomplete/OOB/turnover/score) = 7~9s only
export const NORMAL_HUDDLE_MIN_SECONDS = 45;
export const NORMAL_HUDDLE_MAX_SECONDS = 52;
export const NORMAL_HUDDLE_READY_SECONDS = 0; // Instant huddle skip on play selection
export const NO_HUDDLE_MIN_SECONDS = 14;
export const NO_HUDDLE_MAX_SECONDS = 18;
export const NO_HUDDLE_READY_SECONDS = 0; // Instant huddle skip on play selection
export const CLOCK_TICK_INTERVAL_MS = 250; // 1 game second per 250ms = 4 game seconds/sec
export const AUTO_DEFENSE_INTERVAL_MS = 500; // 0.5s per opponent play in Auto-Defense

export const GAMEPLAN_DEFENSE_BONUS = 2; // +2 DEF OVR coaching bonus in Auto-Defense
export const MOMENTUM_OFFENSE_BONUS = 3; // +3 OFF OVR for 1 drive after INT / Fumble / 4th Down Stop
export const BAD_WEATHER_FG_PENALTY = 15; // -15% FG success rate on 40+ yd kicks in WINDY/SNOW/RAIN
export const BAD_WEATHER_DEEP_PASS_PENALTY = 0.12; // -12% Deep Pass completion in WINDY/SNOW/RAIN
export const NO_HUDDLE_PASS_PENALTY = 0.05; // -5% pass comp in hurried No-Huddle (negated by 2-MIN CLUTCH)

export const DEFAULT_DEFENSIVE_GAMEPLAN: DefensiveGameplan = {
  firstDown: 'RUN_STOP',
  secondShort: 'RUN_STOP',
  secondLong: 'ZONE_COVERAGE',
  thirdPassing: 'MAN_COVERAGE',
};

const STOPPED_HUDDLE = {
  clockRunning: false,
  huddleElapsedSeconds: 0,
  huddleMaxSeconds: 0,
  huddleReadySeconds: 0,
} as const;

function getRunningHuddleState(noHuddle: boolean, rng: RngFn = Math.random) {
  const maxSeconds = noHuddle
    ? Math.floor(rng() * (NO_HUDDLE_MAX_SECONDS - NO_HUDDLE_MIN_SECONDS + 1)) +
      NO_HUDDLE_MIN_SECONDS
    : Math.floor(
        rng() * (NORMAL_HUDDLE_MAX_SECONDS - NORMAL_HUDDLE_MIN_SECONDS + 1)
      ) + NORMAL_HUDDLE_MIN_SECONDS;
  return {
    clockRunning: true,
    huddleElapsedSeconds: 0,
    huddleMaxSeconds: maxSeconds,
    huddleReadySeconds: noHuddle
      ? NO_HUDDLE_READY_SECONDS
      : NORMAL_HUDDLE_READY_SECONDS,
  };
}

export function createEmptyStats(): TeamMatchStats {
  return {
    totalYards: 0,
    rushingYards: 0,
    passingYards: 0,
    firstDowns: 0,
    turnovers: 0,
    penalties: 0,
    penaltyYards: 0,
    sacks: 0,
    playsRun: 0,
    thirdDownAttempts: 0,
    thirdDownConversions: 0,
    possessionSeconds: 0,
  };
}

export function formatPossessionTime(seconds: number): string {
  const clamped = Math.max(0, Math.round(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function toBoxScoreSnapshot(state: MatchState): BoxScoreSnapshot {
  const wentToOvertime = state.quarter >= 5 || state.overtime.active;
  const len = wentToOvertime ? Math.max(5, state.quarter) : 4;
  const padScores = (arr: number[]) => {
    const out = arr.slice(0, len);
    while (out.length < len) out.push(0);
    return out;
  };
  const otSuffix =
    state.quarter > 5 ? `FINAL / ${state.quarter - 4}OT` : 'FINAL / OT';
  return {
    homeTeam: state.homeTeam,
    awayTeam: state.awayTeam,
    homeScore: state.homeScore,
    awayScore: state.awayScore,
    quarterScores: {
      home: padScores(state.quarterScores.home),
      away: padScores(state.quarterScores.away),
    },
    wentToOvertime,
    stats: {
      home: { ...state.stats.home },
      away: { ...state.stats.away },
    },
    statusLabel:
      state.phase === 'FINAL'
        ? wentToOvertime
          ? otSuffix
          : 'FINAL'
        : `${formatQuarter(state.quarter)} · ${formatClock(state.clockSeconds)}`,
  };
}

export function oppositeSide(side: TeamSide): TeamSide {
  return side === 'home' ? 'away' : 'home';
}

export function getTeamForSide(state: MatchState, side: TeamSide): NFLTeam {
  return side === 'home' ? state.homeTeam : state.awayTeam;
}

export function formatQuarter(quarter: number): string {
  if (quarter <= 4) return `${quarter}Q`;
  return quarter === 5 ? 'OT' : `${quarter - 4}OT`;
}

export function formatClock(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDownAndDistance(
  down: number,
  yardsToGo: number,
  ballYard: number
): string {
  const ordinal =
    down === 1 ? '1st' : down === 2 ? '2nd' : down === 3 ? '3rd' : '4th';
  if (ballYard + yardsToGo >= 100) {
    return `${ordinal} & Goal`;
  }
  return `${ordinal} & ${yardsToGo}`;
}

export function formatBallSpot(ballYard: number): string {
  const rounded = Math.round(Math.max(1, Math.min(99, ballYard)));
  if (rounded === 50) return '50 YD';
  if (rounded < 50) return `OWN ${rounded}`;
  return `OPP ${100 - rounded}`;
}

export function createWeatherPreset(
  type: WeatherType,
  stadiumName: string,
  tempF: number,
  windMph: number
): MatchWeather {
  switch (type) {
    case 'DOME':
      return {
        type: 'DOME',
        label: '돔 구장 (쾌적)',
        shortLabel: '돔 구장',
        icon: '🏟️',
        tempF: 72,
        windMph: 0,
        stadiumName,
        isBadWeather: false,
      };
    case 'SNOW':
      return {
        type: 'SNOW',
        label: '폭설 / 눈보라',
        shortLabel: '폭설',
        icon: '❄️',
        tempF,
        windMph,
        stadiumName,
        isBadWeather: true,
      };
    case 'WINDY':
      return {
        type: 'WINDY',
        label: '강풍 경보',
        shortLabel: '강풍',
        icon: '💨',
        tempF,
        windMph,
        stadiumName,
        isBadWeather: true,
      };
    case 'RAIN':
      return {
        type: 'RAIN',
        label: '폭우',
        shortLabel: '폭우',
        icon: '🌧️',
        tempF,
        windMph,
        stadiumName,
        isBadWeather: true,
      };
    case 'CLEAR':
    default:
      return {
        type: 'CLEAR',
        label: '쾌청',
        shortLabel: '쾌청',
        icon: '☀️',
        tempF,
        windMph,
        stadiumName,
        isBadWeather: false,
      };
  }
}

export function generateMatchWeather(
  homeTeam: NFLTeam,
  options?: {
    seasonWeek?: number;
    isPlayoff?: boolean;
    isSuperBowl?: boolean;
    neutralSite?: boolean;
    weather?: MatchWeather;
  },
  rng: RngFn = Math.random
): MatchWeather {
  if (options?.weather) return options.weather;

  if (options?.isSuperBowl || options?.neutralSite) {
    return createWeatherPreset('DOME', 'Super Bowl Dome', 72, 0);
  }

  const stadiumName = homeTeam.stadiumName || `${homeTeam.city} Stadium`;
  if (homeTeam.stadiumType === 'DOME' || homeTeam.climate === 'DOME') {
    return createWeatherPreset('DOME', stadiumName, 72, 0);
  }

  const week = options?.seasonWeek ?? 1;
  const isWinter = week >= 13 || Boolean(options?.isPlayoff);
  const roll = rng();

  if (homeTeam.climate === 'COLD') {
    if (isWinter) {
      if (roll < 0.38) {
        return createWeatherPreset('SNOW', stadiumName, randomInt(16, 30, rng), randomInt(14, 24, rng));
      }
      if (roll < 0.62) {
        return createWeatherPreset('WINDY', stadiumName, randomInt(24, 38, rng), randomInt(19, 29, rng));
      }
      if (roll < 0.74) {
        return createWeatherPreset('RAIN', stadiumName, randomInt(34, 43, rng), randomInt(12, 20, rng));
      }
      return createWeatherPreset('CLEAR', stadiumName, randomInt(25, 40, rng), randomInt(5, 11, rng));
    }
    if (roll < 0.66) {
      return createWeatherPreset('CLEAR', stadiumName, randomInt(54, 72, rng), randomInt(4, 10, rng));
    }
    if (roll < 0.84) {
      return createWeatherPreset('WINDY', stadiumName, randomInt(46, 60, rng), randomInt(17, 25, rng));
    }
    return createWeatherPreset('RAIN', stadiumName, randomInt(48, 62, rng), randomInt(10, 18, rng));
  }

  if (homeTeam.climate === 'TEMPERATE') {
    if (isWinter) {
      if (roll < 0.08) {
        return createWeatherPreset('SNOW', stadiumName, randomInt(28, 33, rng), randomInt(12, 18, rng));
      }
      if (roll < 0.26) {
        return createWeatherPreset('WINDY', stadiumName, randomInt(42, 56, rng), randomInt(17, 25, rng));
      }
      if (roll < 0.48) {
        return createWeatherPreset('RAIN', stadiumName, randomInt(44, 58, rng), randomInt(10, 18, rng));
      }
      return createWeatherPreset('CLEAR', stadiumName, randomInt(48, 64, rng), randomInt(4, 10, rng));
    }
    if (roll < 0.72) {
      return createWeatherPreset('CLEAR', stadiumName, randomInt(64, 78, rng), randomInt(4, 10, rng));
    }
    if (roll < 0.84) {
      return createWeatherPreset('WINDY', stadiumName, randomInt(60, 74, rng), randomInt(16, 23, rng));
    }
    return createWeatherPreset('RAIN', stadiumName, randomInt(58, 72, rng), randomInt(10, 17, rng));
  }

  // WARM outdoor stadiums (MIA, JAX, TB)
  if (roll < 0.7) {
    return createWeatherPreset('CLEAR', stadiumName, randomInt(74, 86, rng), randomInt(4, 10, rng));
  }
  if (roll < 0.82) {
    return createWeatherPreset('WINDY', stadiumName, randomInt(70, 82, rng), randomInt(17, 24, rng));
  }
  return createWeatherPreset('RAIN', stadiumName, randomInt(72, 84, rng), randomInt(12, 20, rng));
}

/**
 * Returns true when 4Q 2-Minute Clutch is active:
 * 4th quarter with <= 2:00 remaining (or after 4Q 2-Minute Warning) AND the offense is trailing.
 */
export function isTwoMinuteClutchActive(state: MatchState): boolean {
  if (state.phase !== 'REGULAR' || state.quarter !== 4) return false;
  const inTwoMinWindow =
    state.clockSeconds <= 120 || Boolean(state.twoMinuteWarningUsed[4]);
  if (!inTwoMinWindow) return false;
  const offScore = state.possession === 'home' ? state.homeScore : state.awayScore;
  const defScore = state.possession === 'home' ? state.awayScore : state.homeScore;
  return offScore < defScore;
}

export function calculateFieldGoalInfo(
  ballYard: number,
  weather?: MatchWeather,
  fgBonus: number = 0
): {
  distance: number;
  successRate: number; // integer 5..97
  weatherPenaltyApplied: boolean;
} {
  const distance = Math.max(18, Math.round(100 - ballYard + 17));
  let rate: number;
  if (distance <= 29) rate = 96;
  else if (distance <= 39) rate = 94 - (distance - 29) * 0.7;
  else if (distance <= 49) rate = 87 - (distance - 39) * 1.4;
  else if (distance <= 55) rate = 73 - (distance - 49) * 2.8;
  else if (distance <= 62) rate = 56 - (distance - 55) * 4.5;
  else rate = Math.max(5, 24 - (distance - 62) * 3);

  const weatherPenaltyApplied = Boolean(weather?.isBadWeather && distance >= 40);
  if (weatherPenaltyApplied) {
    rate -= BAD_WEATHER_FG_PENALTY;
  }
  if (fgBonus !== 0) {
    rate += fgBonus;
  }

  return {
    distance,
    successRate: Math.round(Math.max(5, Math.min(97, rate))),
    weatherPenaltyApplied,
  };
}

export function createInitialMatchState(
  homeTeam: NFLTeam,
  awayTeam: NFLTeam,
  mode: MatchMode = 'friendly',
  rng: RngFn = Math.random,
  options?: {
    userSide?: TeamSide;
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
    weather?: MatchWeather;
    userPerks?: FranchiseTeamPerks;
  }
): MatchState {
  const userSide: TeamSide = options?.userSide ?? 'home';
  const openingReceiver: TeamSide = rng() < 0.6 ? userSide : oppositeSide(userSide);
  const receivingTeam = openingReceiver === 'home' ? homeTeam : awayTeam;
  const isSuperBowl =
    options?.isSuperBowl ??
    Boolean(options?.playoffRoundLabel?.toUpperCase().includes('SB'));
  const superBowlRoman = isSuperBowl
    ? (options?.superBowlRoman ?? 'LXI')
    : undefined;
  const weather = generateMatchWeather(
    homeTeam,
    {
      seasonWeek: options?.seasonWeek,
      isPlayoff: options?.isPlayoff,
      isSuperBowl,
      neutralSite: options?.neutralSite,
      weather: options?.weather,
    },
    rng
  );

  const weatherSummary = weather.isBadWeather
    ? ` [${weather.icon} ${weather.label} · ${weather.tempF}°F · 풍속 ${weather.windMph}mph — 40+YD FG -15%, 딥패스 -12%, 러싱 보너스]`
    : ` [${weather.icon} ${weather.label} · ${weather.stadiumName}]`;

  const kickLog: PlayLogEntry = {
    id: 'init-0',
    quarterLabel: '1Q',
    clockLabel: '15:00',
    possessionSide: openingReceiver,
    possessionAbbr: receivingTeam.abbr,
    title: isSuperBowl
      ? `SUPER BOWL ${superBowlRoman} 개시 — 오프닝 킥오프`
      : options?.isPlayoff
        ? `${options.playoffRoundLabel ?? '플레이오프'} 개시 — 오프닝 킥오프`
        : '경기 개시 — 오프닝 킥오프',
    detail: `${receivingTeam.name} 리시브 선택. 터치백으로 OWN 25에서 첫 공격을 시작합니다.${weatherSummary}${options?.isPlayoff ? ' (플레이오프 무승부 없음 — 승부 결정 시까지 연장 진행)' : ''}`,
    tags: [
      {
        label: isSuperBowl ? 'SUPER BOWL' : options?.isPlayoff ? 'PLAYOFFS' : 'KICKOFF',
        type: 'INFO',
      },
    ],
  };

  return {
    mode,
    seasonWeek: options?.seasonWeek,
    seasonGameId: options?.seasonGameId,
    isPlayoff: options?.isPlayoff,
    isSuperBowl,
    superBowlRoman,
    playoffRoundLabel: options?.playoffRoundLabel,
    playoffGameId: options?.playoffGameId,
    neutralSite: options?.neutralSite,
    seasonYear: options?.seasonYear,
    twoPointConversionAllowed: options?.twoPointConversionAllowed ?? true,
    weather,
    momentumSide: null,
    userPerks: options?.userPerks,
    homeTeam,
    awayTeam,
    userSide,
    homeScore: 0,
    awayScore: 0,
    quarterScores: {
      home: [0, 0, 0, 0, 0],
      away: [0, 0, 0, 0, 0],
    },
    quarter: 1,
    clockSeconds: QUARTER_SECONDS,
    ...STOPPED_HUDDLE,
    twoMinuteWarningUsed: {},
    possession: openingReceiver,
    ballYard: 25,
    down: 1,
    yardsToGo: 10,
    homeTimeouts: 3,
    awayTimeouts: 3,
    noHuddle: false,
    phase: 'REGULAR',
    patScoringSide: null,
    openingKickoffReceiver: openingReceiver,
    overtime: {
      active: false,
      firstPossessionSide: null,
      firstPossessionResult: 'NONE',
      secondPossessionStarted: false,
      suddenDeath: false,
    },
    stats: {
      home: createEmptyStats(),
      away: createEmptyStats(),
    },
    logs: [kickLog],
    lastAnimation: null,
    playSequence: 0,
  };
}

export function toggleNoHuddle(state: MatchState): MatchState {
  const nextNoHuddle = !state.noHuddle;
  if (!state.clockRunning) {
    return {
      ...state,
      noHuddle: nextNoHuddle,
    };
  }

  if (nextNoHuddle) {
    const targetMax = Math.round(
      (NO_HUDDLE_MIN_SECONDS + NO_HUDDLE_MAX_SECONDS) / 2
    );
    const reachedMax = state.huddleElapsedSeconds >= targetMax;
    return {
      ...state,
      noHuddle: true,
      clockRunning: !reachedMax,
      huddleElapsedSeconds: Math.min(state.huddleElapsedSeconds, targetMax),
      huddleMaxSeconds: targetMax,
      huddleReadySeconds: NO_HUDDLE_READY_SECONDS,
    };
  }

  const targetNormalMax = Math.round(
    (NORMAL_HUDDLE_MIN_SECONDS + NORMAL_HUDDLE_MAX_SECONDS) / 2
  );
  return {
    ...state,
    noHuddle: false,
    huddleMaxSeconds: Math.max(state.huddleMaxSeconds, targetNormalMax),
    huddleReadySeconds: NORMAL_HUDDLE_READY_SECONDS,
  };
}

export function callTimeout(
  state: MatchState,
  callingSide: TeamSide = state.userSide
): MatchState {
  if (state.phase !== 'REGULAR') return state;
  const remaining =
    callingSide === 'home' ? state.homeTimeouts : state.awayTimeouts;
  if (remaining <= 0) return state;

  const team = getTeamForSide(state, callingSide);
  const nextSeq = state.playSequence + 1;
  const logEntry: PlayLogEntry = {
    id: `to-${nextSeq}`,
    quarterLabel: formatQuarter(state.quarter),
    clockLabel: formatClock(state.clockSeconds),
    possessionSide: callingSide,
    possessionAbbr: team.abbr,
    title: `${team.abbr} 타임아웃 요청`,
    detail: `${team.name} 벤치가 타임아웃을 사용하여 경기 시계를 즉시 정지시켰습니다. (잔여 타임아웃 ${remaining - 1}개)`,
    tags: [{ label: 'TIMEOUT', type: 'TIMEOUT' }],
  };

  return {
    ...state,
    homeTimeouts:
      callingSide === 'home' ? state.homeTimeouts - 1 : state.homeTimeouts,
    awayTimeouts:
      callingSide === 'away' ? state.awayTimeouts - 1 : state.awayTimeouts,
    ...STOPPED_HUDDLE,
    playSequence: nextSeq,
    logs: [logEntry, ...state.logs].slice(0, 80),
  };
}

export function chooseAiOffensePlay(
  state: MatchState,
  rng: RngFn = Math.random
): OffensePlayType {
  const { down, yardsToGo, ballYard, quarter, clockSeconds } = state;
  const offScore = state.possession === 'home' ? state.homeScore : state.awayScore;
  const defScore = state.possession === 'home' ? state.awayScore : state.homeScore;
  const trailing = offScore < defScore;
  const lateGame = quarter >= 4 && clockSeconds <= 180;

  if (down === 4) {
    const fg = calculateFieldGoalInfo(ballYard, state.weather);
    // Trailing late by > 3 -> must go for it
    if (lateGame && trailing && defScore - offScore > 3) {
      return yardsToGo <= 3 ? 'INSIDE_RUN' : yardsToGo <= 8 ? 'SHORT_PASS' : 'DEEP_PASS';
    }
    // In FG range
    if (fg.distance <= 55 && fg.successRate >= 55) {
      return 'FIELD_GOAL';
    }
    // Short yardage in opponent territory
    if (ballYard >= 55 && yardsToGo <= 2 && rng() < 0.65) {
      return rng() < 0.6 ? 'INSIDE_RUN' : 'SHORT_PASS';
    }
    return 'PUNT';
  }

  const r = rng();
  if (lateGame && trailing) {
    if (r < 0.45) return 'SHORT_PASS';
    if (r < 0.8) return 'DEEP_PASS';
    return 'PLAY_ACTION';
  }
  if (yardsToGo >= 10) {
    if (r < 0.35) return 'SHORT_PASS';
    if (r < 0.62) return 'PLAY_ACTION';
    if (r < 0.85) return 'DEEP_PASS';
    return 'OUTSIDE_RUN';
  }
  if (yardsToGo <= 3) {
    if (r < 0.48) return 'INSIDE_RUN';
    if (r < 0.72) return 'OUTSIDE_RUN';
    if (r < 0.88) return 'PLAY_ACTION';
    return 'SHORT_PASS';
  }
  if (r < 0.25) return 'INSIDE_RUN';
  if (r < 0.46) return 'OUTSIDE_RUN';
  if (r < 0.72) return 'SHORT_PASS';
  if (r < 0.88) return 'PLAY_ACTION';
  return 'DEEP_PASS';
}

export function chooseAiDefensePlay(
  state: MatchState,
  rng: RngFn = Math.random
): DefensePlayType {
  const { down, yardsToGo } = state;
  const r = rng();
  if (yardsToGo <= 3) {
    if (r < 0.48) return 'RUN_STOP';
    if (r < 0.72) return 'ALL_OUT_BLITZ';
    if (r < 0.88) return 'MAN_COVERAGE';
    return 'ZONE_COVERAGE';
  }
  if (down >= 3 && yardsToGo >= 8) {
    if (r < 0.45) return 'ZONE_COVERAGE';
    if (r < 0.75) return 'MAN_COVERAGE';
    if (r < 0.92) return 'ALL_OUT_BLITZ';
    return 'RUN_STOP';
  }
  if (r < 0.28) return 'RUN_STOP';
  if (r < 0.56) return 'ZONE_COVERAGE';
  if (r < 0.8) return 'MAN_COVERAGE';
  return 'ALL_OUT_BLITZ';
}

/**
 * Selects the user's situational defensive play during Auto-Defense based on
 * the coach's Defensive Gameplan settings:
 * 1) 1st down -> firstDown
 * 2) 2nd & short (1~4 yds) -> secondShort
 * 3) 2nd & long (5+ yds) -> secondLong
 * 4) 3rd/4th down passing (4+ yds) -> thirdPassing
 * Fallback (3rd/4th & 1~3 short yardage) -> secondShort
 */
export function chooseDefenseFromGameplan(
  state: MatchState,
  gameplan: DefensiveGameplan = DEFAULT_DEFENSIVE_GAMEPLAN
): { play: DefensePlayType; situationLabel: string } {
  if (state.down === 1) {
    return { play: gameplan.firstDown, situationLabel: '1st 다운 기본 수비' };
  }
  if (state.down === 2) {
    if (state.yardsToGo <= 4) {
      return { play: gameplan.secondShort, situationLabel: '2nd & 숏(1~4야드)' };
    }
    return { play: gameplan.secondLong, situationLabel: '2nd & 롱(5야드+)' };
  }
  if (state.yardsToGo >= 4) {
    return {
      play: gameplan.thirdPassing,
      situationLabel: '3rd 다운 패싱(4야드+)',
    };
  }
  return { play: gameplan.secondShort, situationLabel: '단거리 수비(1~3야드)' };
}

export function chooseAiPat(state: MatchState): PatChoice {
  if (state.twoPointConversionAllowed === false) {
    return 'EXTRA_POINT';
  }
  const scoringSide = state.patScoringSide ?? state.possession;
  const myScore = scoringSide === 'home' ? state.homeScore : state.awayScore;
  const oppScore = scoringSide === 'home' ? state.awayScore : state.homeScore;
  const diff = myScore - oppScore;
  // Classic NFL 2-pt chart: down by 2, down by 5, up by 1 late in 4Q
  if (state.quarter >= 4 && (diff === -2 || diff === -5 || diff === 1)) {
    return 'TWO_POINT';
  }
  return 'EXTRA_POINT';
}

const OFFENSE_LABELS: Record<OffensePlayType, string> = {
  INSIDE_RUN: '인사이드 런',
  OUTSIDE_RUN: '아웃사이드 런',
  SHORT_PASS: '숏 패스',
  PLAY_ACTION: '플레이액션 패스',
  DEEP_PASS: '딥 패스',
  PUNT: '펀트',
  FIELD_GOAL: '필드골 시도',
};

const DEFENSE_LABELS: Record<DefensePlayType, string> = {
  RUN_STOP: '런 스톱',
  ZONE_COVERAGE: '존 커버리지',
  MAN_COVERAGE: '맨투맨 커버',
  ALL_OUT_BLITZ: '올아웃 블리츠',
};

function randomInt(min: number, max: number, rng: RngFn): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

/**
 * Checks whether the called defense directly counters the offense's play:
 * - RUN_STOP vs INSIDE_RUN / OUTSIDE_RUN (런 스톱 vs 런)
 * - MAN_COVERAGE vs SHORT_PASS, ZONE_COVERAGE vs PLAY_ACTION / DEEP_PASS (커버리지 vs 패스)
 * - ALL_OUT_BLITZ vs DEEP_PASS (블리츠 vs 딥 패스)
 */
export function isExactDefensiveCounter(
  off: OffensePlayType,
  def: DefensePlayType
): boolean {
  if (def === 'RUN_STOP') {
    return off === 'INSIDE_RUN' || off === 'OUTSIDE_RUN';
  }
  if (def === 'MAN_COVERAGE') {
    return off === 'SHORT_PASS';
  }
  if (def === 'ZONE_COVERAGE') {
    return off === 'PLAY_ACTION' || off === 'DEEP_PASS';
  }
  if (def === 'ALL_OUT_BLITZ') {
    return off === 'DEEP_PASS';
  }
  return false;
}

/**
 * Computes tactical matchup modifiers for non-counter / flavor adjustments
 */
function getTacticalBonus(
  off: OffensePlayType,
  def: DefensePlayType
): { yardMod: number; bigPlayMod: number; turnoverMod: number; sackMod: number; compMod: number; stopMod: number } {
  if (off === 'INSIDE_RUN') {
    if (def === 'RUN_STOP') return { yardMod: -2.5, bigPlayMod: -0.05, turnoverMod: 0, sackMod: 0, compMod: 0, stopMod: 0.35 };
    if (def === 'ALL_OUT_BLITZ') return { yardMod: -0.5, bigPlayMod: 0.01, turnoverMod: 0.004, sackMod: 0, compMod: 0, stopMod: 0.03 };
    if (def === 'ZONE_COVERAGE') return { yardMod: 1.5, bigPlayMod: 0.015, turnoverMod: 0, sackMod: 0, compMod: 0, stopMod: -0.04 };
    return { yardMod: 1.0, bigPlayMod: 0.01, turnoverMod: 0, sackMod: 0, compMod: 0, stopMod: -0.02 };
  }
  if (off === 'OUTSIDE_RUN') {
    if (def === 'RUN_STOP') return { yardMod: -2.0, bigPlayMod: -0.05, turnoverMod: 0, sackMod: 0, compMod: 0, stopMod: 0.35 };
    if (def === 'ALL_OUT_BLITZ') return { yardMod: 2.0, bigPlayMod: 0.018, turnoverMod: 0.003, sackMod: 0, compMod: 0, stopMod: -0.06 };
    if (def === 'MAN_COVERAGE') return { yardMod: 1.4, bigPlayMod: 0.012, turnoverMod: 0, sackMod: 0, compMod: 0, stopMod: -0.04 };
    return { yardMod: 0.6, bigPlayMod: 0.008, turnoverMod: 0, sackMod: 0, compMod: 0, stopMod: -0.01 };
  }
  if (off === 'SHORT_PASS') {
    if (def === 'ALL_OUT_BLITZ') return { yardMod: 2.8, bigPlayMod: 0.04, turnoverMod: -0.003, sackMod: 0.022, compMod: 0.05, stopMod: 0 };
    if (def === 'RUN_STOP') return { yardMod: 2.6, bigPlayMod: 0.035, turnoverMod: -0.004, sackMod: -0.012, compMod: 0.06, stopMod: 0 };
    if (def === 'MAN_COVERAGE') return { yardMod: -1.4, bigPlayMod: -0.03, turnoverMod: 0, sackMod: 0.005, compMod: -0.04, stopMod: 0 };
    return { yardMod: 0.2, bigPlayMod: 0.0, turnoverMod: 0, sackMod: 0, compMod: -0.01, stopMod: 0 };
  }
  if (off === 'PLAY_ACTION') {
    if (def === 'RUN_STOP') return { yardMod: 4.2, bigPlayMod: 0.07, turnoverMod: -0.005, sackMod: -0.015, compMod: 0.07, stopMod: 0 };
    if (def === 'ALL_OUT_BLITZ') return { yardMod: -0.4, bigPlayMod: 0.03, turnoverMod: 0.006, sackMod: 0.045, compMod: -0.03, stopMod: 0 };
    if (def === 'ZONE_COVERAGE') return { yardMod: -1.5, bigPlayMod: -0.04, turnoverMod: 0, sackMod: 0.005, compMod: -0.03, stopMod: 0 };
    return { yardMod: 1.2, bigPlayMod: 0.025, turnoverMod: 0, sackMod: 0.005, compMod: 0.02, stopMod: 0 };
  }
  // DEEP_PASS
  if (def === 'ZONE_COVERAGE') return { yardMod: -3.5, bigPlayMod: -0.06, turnoverMod: 0, sackMod: 0.008, compMod: -0.05, stopMod: 0 };
  if (def === 'ALL_OUT_BLITZ') return { yardMod: -1.0, bigPlayMod: -0.03, turnoverMod: 0, sackMod: 0.025, compMod: -0.04, stopMod: 0 };
  if (def === 'RUN_STOP') return { yardMod: 5.0, bigPlayMod: 0.08, turnoverMod: -0.005, sackMod: -0.015, compMod: 0.08, stopMod: 0 };
  return { yardMod: 1.4, bigPlayMod: 0.035, turnoverMod: 0.004, sackMod: 0.005, compMod: 0.02, stopMod: 0 };
}

function advanceClock(
  state: MatchState,
  playTime: number,
  stopsClock: boolean
): {
  nextClock: number;
  elapsedSeconds: number;
  nextRunning: boolean;
  twoMinTriggered: boolean;
  quarterEnded: boolean;
  extraLogs: PlayLogEntry[];
} {
  const extraLogs: PlayLogEntry[] = [];
  const prevClock = state.clockSeconds;
  // Deduct ONLY the live play execution time (5~7s); huddle time ticks live via setInterval
  let candidateClock = prevClock - playTime;
  let twoMinTriggered = false;
  let nextRunning = !stopsClock;

  // Check 2-Minute Warning (Q2, Q4, or OT)
  const isTwoMinQuarter =
    state.quarter === 2 || state.quarter === 4 || state.quarter === 5;
  if (
    isTwoMinQuarter &&
    !state.twoMinuteWarningUsed[state.quarter] &&
    prevClock > 120 &&
    candidateClock <= 120
  ) {
    candidateClock = 120;
    twoMinTriggered = true;
    nextRunning = false;
    extraLogs.push({
      id: `2mw-${state.quarter}-${state.playSequence}`,
      quarterLabel: formatQuarter(state.quarter),
      clockLabel: '02:00',
      possessionSide: state.possession,
      possessionAbbr: getTeamForSide(state, state.possession).abbr,
      title: '2-MINUTE WARNING',
      detail: `${formatQuarter(state.quarter)} 종료 2분 전 공식 작전 타임! 경기 시계가 자동으로 정지됩니다.`,
      tags: [{ label: '2-MINUTE WARNING', type: 'WARNING' }],
    });
  }

  let quarterEnded = false;
  if (candidateClock <= 0) {
    candidateClock = 0;
    nextRunning = false;
    quarterEnded = true;
  }

  return {
    nextClock: candidateClock,
    elapsedSeconds: Math.max(0, prevClock - candidateClock),
    nextRunning,
    twoMinTriggered,
    quarterEnded,
    extraLogs,
  };
}

function handleQuarterTransition(
  state: MatchState,
  rng: RngFn
): MatchState {
  // Never end quarter mid-PAT
  if (state.phase === 'PAT' || state.phase === 'FINAL') return state;
  if (state.clockSeconds > 0) return state;

  const q = state.quarter;
  const logs = [...state.logs];

  if (q === 1 || q === 3) {
    const nextQ = q + 1;
    logs.unshift({
      id: `qend-${q}-${state.playSequence}`,
      quarterLabel: formatQuarter(nextQ),
      clockLabel: '15:00',
      possessionSide: state.possession,
      possessionAbbr: getTeamForSide(state, state.possession).abbr,
      title: `${q}쿼터 종료 → ${nextQ}쿼터 시작`,
      detail: `공격권과 볼 위치(${formatBallSpot(state.ballYard)})가 유지된 채 ${nextQ}쿼터로 넘어갑니다.`,
      tags: [{ label: `${nextQ}Q START`, type: 'INFO' }],
    });
    return {
      ...state,
      quarter: nextQ,
      clockSeconds: QUARTER_SECONDS,
      ...STOPPED_HUDDLE,
      logs: logs.slice(0, 80),
    };
  }

  if (q === 2) {
    // Halftime: opposite team receives 2nd half kickoff, timeouts reset to 3 each
    const secondHalfReceiver = oppositeSide(state.openingKickoffReceiver);
    const recvTeam = getTeamForSide(state, secondHalfReceiver);
    logs.unshift({
      id: `half-${state.playSequence}`,
      quarterLabel: '3Q',
      clockLabel: '15:00',
      possessionSide: secondHalfReceiver,
      possessionAbbr: recvTeam.abbr,
      title: '하프타임 종료 — 3쿼터 킥오프',
      detail: `전반 종료 (${state.awayTeam.abbr} ${state.awayScore} - ${state.homeScore} ${state.homeTeam.abbr}). 양 팀 타임아웃 3개로 초기화. ${recvTeam.name} OWN 25에서 후반 첫 공격 시작.`,
      tags: [{ label: 'HALFTIME', type: 'INFO' }],
    });
    return {
      ...state,
      quarter: 3,
      clockSeconds: QUARTER_SECONDS,
      ...STOPPED_HUDDLE,
      possession: secondHalfReceiver,
      momentumSide: null,
      ballYard: 25,
      down: 1,
      yardsToGo: 10,
      homeTimeouts: 3,
      awayTimeouts: 3,
      noHuddle: false,
      logs: logs.slice(0, 80),
    };
  }

  if (q === 4) {
    if (state.homeScore !== state.awayScore) {
      const winner =
        state.homeScore > state.awayScore ? state.homeTeam : state.awayTeam;
      logs.unshift({
        id: `final-4q-${state.playSequence}`,
        quarterLabel: '4Q',
        clockLabel: '00:00',
        possessionSide: state.possession,
        possessionAbbr: winner.abbr,
        title: `경기 종료 — ${winner.name} 승리!`,
        detail: `최종 스코어 ${state.awayTeam.abbr} ${state.awayScore} : ${state.homeScore} ${state.homeTeam.abbr}.`,
        tags: [{ label: 'FINAL', type: 'TOUCHDOWN' }],
      });
      return {
        ...state,
        phase: 'FINAL',
        ...STOPPED_HUDDLE,
        logs: logs.slice(0, 80),
      };
    }

    // Tied after 4Q -> Enter Overtime (OT)!
    const otReceiver: TeamSide = rng() < 0.5 ? 'home' : 'away';
    const otTeam = getTeamForSide(state, otReceiver);
    logs.unshift({
      id: `ot-start-${state.playSequence}`,
      quarterLabel: 'OT',
      clockLabel: '10:00',
      possessionSide: otReceiver,
      possessionAbbr: otTeam.abbr,
      title: '4쿼터 동점 — 연장전(OT) 돌입!',
      detail: `동점(${state.awayScore}-${state.homeScore})으로 연장전(10:00) 시작! 코인 토스 결과 ${otTeam.name} 선공. 첫 드라이브 TD 시 즉시 승리, FG 시 상대에게 1회 공격권 부여.`,
      tags: [{ label: 'OVERTIME', type: 'WARNING' }],
    });

    return {
      ...state,
      quarter: 5,
      clockSeconds: OT_SECONDS,
      ...STOPPED_HUDDLE,
      possession: otReceiver,
      momentumSide: null,
      ballYard: 25,
      down: 1,
      yardsToGo: 10,
      homeTimeouts: 2,
      awayTimeouts: 2,
      noHuddle: false,
      overtime: {
        active: true,
        firstPossessionSide: otReceiver,
        firstPossessionResult: 'NONE',
        secondPossessionStarted: false,
        suddenDeath: false,
      },
      logs: logs.slice(0, 80),
    };
  }

  // End of OT clock
  if (state.isPlayoff && state.homeScore === state.awayScore) {
    const nextQ = q + 1;
    const nextLabel = formatQuarter(nextQ);
    const nextHomeQ = [...state.quarterScores.home];
    const nextAwayQ = [...state.quarterScores.away];
    while (nextHomeQ.length < nextQ) nextHomeQ.push(0);
    while (nextAwayQ.length < nextQ) nextAwayQ.push(0);

    logs.unshift({
      id: `ot-continue-${nextQ}-${state.playSequence}`,
      quarterLabel: nextLabel,
      clockLabel: '10:00',
      possessionSide: state.possession,
      possessionAbbr: getTeamForSide(state, state.possession).abbr,
      title: `${formatQuarter(q)} 동점 — ${nextLabel} 돌입! (무승부 없음)`,
      detail: `플레이오프 규정에 따라 승부가 갈릴 때까지 연장전이 계속됩니다 (${state.awayTeam.abbr} ${state.awayScore} - ${state.homeScore} ${state.homeTeam.abbr}).`,
      tags: [{ label: nextLabel, type: 'WARNING' }],
    });

    return {
      ...state,
      quarter: nextQ,
      clockSeconds: OT_SECONDS,
      ...STOPPED_HUDDLE,
      homeTimeouts: 2,
      awayTimeouts: 2,
      quarterScores: {
        home: nextHomeQ,
        away: nextAwayQ,
      },
      overtime: {
        ...state.overtime,
        active: true,
        suddenDeath:
          state.overtime.suddenDeath || state.overtime.secondPossessionStarted,
      },
      logs: logs.slice(0, 80),
    };
  }

  const otLabel = formatQuarter(q);
  const otHeadline =
    state.homeScore === state.awayScore
      ? '연장전 종료 — 무승부'
      : `연장전 종료 — ${(state.homeScore > state.awayScore ? state.homeTeam : state.awayTeam).name} 승리!`;
  logs.unshift({
    id: `final-ot-${q}-${state.playSequence}`,
    quarterLabel: otLabel,
    clockLabel: '00:00',
    possessionSide: state.possession,
    possessionAbbr:
      state.homeScore >= state.awayScore ? state.homeTeam.abbr : state.awayTeam.abbr,
    title: otHeadline,
    detail: `최종 스코어 ${state.awayTeam.abbr} ${state.awayScore} : ${state.homeScore} ${state.homeTeam.abbr}.`,
    tags: [{ label: `FINAL ${otLabel}`, type: 'TOUCHDOWN' }],
  });
  return {
    ...state,
    phase: 'FINAL',
    ...STOPPED_HUDDLE,
    logs: logs.slice(0, 80),
  };
}

function checkOtResolutionOnPossessionEnd(
  state: MatchState,
  event: 'TD' | 'FG' | 'SAFETY' | 'TURNOVER_OR_STOP',
  scoringSide?: TeamSide
): MatchState {
  if (!state.overtime.active) return state;

  const ot = { ...state.overtime };
  const logs = [...state.logs];

  const finishOt = (winnerSide: TeamSide, reason: string): MatchState => {
    const winner = getTeamForSide(state, winnerSide);
    const otLabel = formatQuarter(state.quarter);
    logs.unshift({
      id: `ot-win-${state.playSequence}`,
      quarterLabel: otLabel,
      clockLabel: formatClock(state.clockSeconds),
      possessionSide: winnerSide,
      possessionAbbr: winner.abbr,
      title: `연장전 끝내기 승리 — ${winner.name}!`,
      detail: `${reason} 최종 스코어 ${state.awayTeam.abbr} ${state.awayScore} : ${state.homeScore} ${state.homeTeam.abbr}.`,
      tags: [{ label: `${otLabel} WALK-OFF`, type: 'TOUCHDOWN' }],
    });
    return {
      ...state,
      phase: 'FINAL',
      ...STOPPED_HUDDLE,
      overtime: ot,
      logs: logs.slice(0, 80),
    };
  };

  if (event === 'SAFETY' && scoringSide) {
    return finishOt(scoringSide, '연장전 세이프티 득점으로 경기가 즉시 종료됩니다!');
  }

  if (ot.suddenDeath) {
    if ((event === 'TD' || event === 'FG') && scoringSide) {
      return finishOt(scoringSide, '서든데스 연장전 득점으로 경기가 즉시 종료됩니다!');
    }
    return state;
  }

  // First possession of OT
  if (!ot.secondPossessionStarted) {
    if (event === 'TD' && scoringSide) {
      return finishOt(scoringSide, '연장전 첫 드라이브 터치다운! 끝내기 승리를 거둡니다!');
    }
    if (event === 'FG') {
      ot.firstPossessionResult = 'FG';
      ot.secondPossessionStarted = true;
      return { ...state, overtime: ot };
    }
    // Turnover or punt/downs on first possession -> opponent gets ball in sudden death
    ot.firstPossessionResult = 'NO_SCORE';
    ot.secondPossessionStarted = true;
    ot.suddenDeath = true;
    return { ...state, overtime: ot };
  }

  // Second possession of OT (opponent answering opening FG)
  if (ot.firstPossessionResult === 'FG') {
    if (event === 'TD' && scoringSide) {
      return finishOt(scoringSide, '상대 FG에 맞선 끝내기 터치다운으로 역전 승리!');
    }
    if (event === 'FG') {
      // Tied again -> sudden death!
      ot.suddenDeath = true;
      return { ...state, overtime: ot };
    }
    // Failed to score on answering possession -> first team wins!
    if (ot.firstPossessionSide) {
      return finishOt(
        ot.firstPossessionSide,
        '상대 공격을 막아내며 선공 필드골 리드를 지켜냈습니다!'
      );
    }
  }

  return { ...state, overtime: ot };
}

function addScore(state: MatchState, side: TeamSide, points: number): MatchState {
  const qIdx = Math.max(0, state.quarter - 1);
  const nextHomeQ = [...state.quarterScores.home];
  const nextAwayQ = [...state.quarterScores.away];
  while (nextHomeQ.length <= qIdx) nextHomeQ.push(0);
  while (nextAwayQ.length <= qIdx) nextAwayQ.push(0);
  if (side === 'home') {
    nextHomeQ[qIdx] += points;
  } else {
    nextAwayQ[qIdx] += points;
  }
  return {
    ...state,
    homeScore: side === 'home' ? state.homeScore + points : state.homeScore,
    awayScore: side === 'away' ? state.awayScore + points : state.awayScore,
    quarterScores: {
      home: nextHomeQ,
      away: nextAwayQ,
    },
  };
}

function cloneStats(
  stats: Record<TeamSide, TeamMatchStats>
): Record<TeamSide, TeamMatchStats> {
  return {
    home: { ...stats.home },
    away: { ...stats.away },
  };
}

function executePenalty(
  state: MatchState,
  offensePlay: OffensePlayType,
  defensePlay: DefensePlayType,
  rng: RngFn
): MatchState {
  const offSide = state.possession;
  const defSide = oppositeSide(offSide);
  const offTeam = getTeamForSide(state, offSide);
  const defTeam = getTeamForSide(state, defSide);
  const isPassPlay =
    offensePlay === 'SHORT_PASS' ||
    offensePlay === 'PLAY_ACTION' ||
    offensePlay === 'DEEP_PASS';

  // Pick penalty type
  const roll = rng();
  let penaltyType: PenaltyType;
  if (isPassPlay && roll < 0.28) {
    penaltyType = 'PASS_INTERFERENCE';
  } else if (roll < 0.56) {
    penaltyType = 'OFFENSIVE_HOLDING';
  } else if (roll < 0.8) {
    penaltyType = 'FALSE_START';
  } else {
    penaltyType = 'DEFENSIVE_OFFSIDE';
  }

  const nextSeq = state.playSequence + 1;
  const stats = cloneStats(state.stats);
  let nextYard = state.ballYard;
  let nextDown = state.down;
  let nextYardsToGo = state.yardsToGo;
  let title = '';
  let detail = '';
  let yardsText = '';
  let autoFirstDown = false;

  if (penaltyType === 'OFFENSIVE_HOLDING') {
    const rawLoss = 10;
    const actualLoss =
      state.ballYard <= 20
        ? Math.max(1, Math.floor(state.ballYard / 2))
        : rawLoss;
    nextYard = Math.max(1, state.ballYard - actualLoss);
    nextYardsToGo = state.yardsToGo + (state.ballYard - nextYard);
    stats[offSide].penalties += 1;
    stats[offSide].penaltyYards += actualLoss;
    title = `FLAG — 오펜시브 홀딩 (${offTeam.abbr})`;
    detail = `${offTeam.name} 공격 라인 홀딩 반칙! ${actualLoss}야드 후퇴, ${formatDownAndDistance(nextDown, nextYardsToGo, nextYard)} 재진행.`;
    yardsText = `-${actualLoss} YDS`;
  } else if (penaltyType === 'FALSE_START') {
    const rawLoss = 5;
    const actualLoss =
      state.ballYard <= 10
        ? Math.max(1, Math.floor(state.ballYard / 2))
        : rawLoss;
    nextYard = Math.max(1, state.ballYard - actualLoss);
    nextYardsToGo = state.yardsToGo + (state.ballYard - nextYard);
    stats[offSide].penalties += 1;
    stats[offSide].penaltyYards += actualLoss;
    title = `FLAG — 폴스 스타트 (${offTeam.abbr})`;
    detail = `스냅 전 움직임 적발! 데드볼 페널티로 ${actualLoss}야드 후퇴, ${formatDownAndDistance(nextDown, nextYardsToGo, nextYard)} 재진행.`;
    yardsText = `-${actualLoss} YDS`;
  } else if (penaltyType === 'PASS_INTERFERENCE') {
    const gain = Math.min(15, Math.max(1, 99 - state.ballYard));
    nextYard = Math.min(99, state.ballYard + gain);
    nextDown = 1;
    nextYardsToGo = Math.min(10, 100 - nextYard);
    autoFirstDown = true;
    stats[defSide].penalties += 1;
    stats[defSide].penaltyYards += gain;
    stats[offSide].firstDowns += 1;
    title = `FLAG — 디펜시브 패스 인터피어런스 (${defTeam.abbr})`;
    detail = `${defTeam.name} 수비수의 패스 방해 반칙! +${gain}야드 전진 및 자동 퍼스트 다운 (${formatBallSpot(nextYard)}).`;
    yardsText = `+${gain} YDS`;
  } else {
    // DEFENSIVE_OFFSIDE
    const rawGain = 5;
    const gain =
      state.ballYard >= 90
        ? Math.max(1, Math.floor((100 - state.ballYard) / 2))
        : rawGain;
    nextYard = Math.min(99, state.ballYard + gain);
    stats[defSide].penalties += 1;
    stats[defSide].penaltyYards += gain;
    if (gain >= state.yardsToGo) {
      nextDown = 1;
      nextYardsToGo = Math.min(10, 100 - nextYard);
      autoFirstDown = true;
      stats[offSide].firstDowns += 1;
      title = `FLAG — 디펜시브 오프사이드 (${defTeam.abbr})`;
      detail = `${defTeam.name} 수비 라인 오프사이드! +${gain}야드 전진으로 퍼스트 다운 갱신 (${formatBallSpot(nextYard)}).`;
    } else {
      nextYardsToGo = state.yardsToGo - gain;
      title = `FLAG — 디펜시브 오프사이드 (${defTeam.abbr})`;
      detail = `${defTeam.name} 수비 라인 오프사이드! +${gain}야드 전진, ${formatDownAndDistance(nextDown, nextYardsToGo, nextYard)} 재진행.`;
    }
    yardsText = `+${gain} YDS`;
  }

  // Penalties stop the clock; false start/offside take 0s, live-ball fouls take 4s
  const playTime =
    penaltyType === 'FALSE_START' || penaltyType === 'DEFENSIVE_OFFSIDE' ? 0 : 4;
  const clockUpdate = advanceClock(state, playTime, true);
  stats[offSide].possessionSeconds += clockUpdate.elapsedSeconds;

  const tags: { label: string; type: LogTagType }[] = [
    { label: 'FLAG', type: 'FLAG' },
    { label: yardsText, type: penaltyType === 'OFFENSIVE_HOLDING' || penaltyType === 'FALSE_START' ? 'LOSS' : 'GAIN' },
  ];
  if (autoFirstDown) {
    tags.push({ label: '1ST DOWN', type: 'FIRST_DOWN' });
  }

  const logEntry: PlayLogEntry = {
    id: `pen-${nextSeq}`,
    quarterLabel: formatQuarter(state.quarter),
    clockLabel: formatClock(clockUpdate.nextClock),
    possessionSide: offSide,
    possessionAbbr: offTeam.abbr,
    title,
    detail,
    yardsDelta: nextYard - state.ballYard,
    tags,
  };

  const animation = buildFieldAnimation({
    id: nextSeq,
    playType: offensePlay,
    defensePlay,
    offenseSide: offSide,
    startYard: state.ballYard,
    endYard: nextYard,
    headline: `FLAG · ${yardsText}`,
    subline: title.replace('FLAG — ', ''),
    tone: 'flag',
  });

  const nextState: MatchState = {
    ...state,
    ballYard: nextYard,
    down: nextDown,
    yardsToGo: nextYardsToGo,
    clockSeconds: clockUpdate.nextClock,
    ...STOPPED_HUDDLE,
    twoMinuteWarningUsed: clockUpdate.twoMinTriggered
      ? { ...state.twoMinuteWarningUsed, [state.quarter]: true }
      : state.twoMinuteWarningUsed,
    stats,
    playSequence: nextSeq,
    lastAnimation: animation,
    logs: [...clockUpdate.extraLogs, logEntry, ...state.logs].slice(0, 80),
  };

  return clockUpdate.quarterEnded
    ? handleQuarterTransition(nextState, rng)
    : nextState;
}

export interface ScrimmagePlayOptions {
  defenseOvrBonus?: number;
  gameplanLabel?: string;
}

/**
 * Main play execution function.
 * Takes offensePlay and defensePlay (either selected by user or AI), executes rules & clock, returns next MatchState.
 */
export function executeScrimmagePlay(
  state: MatchState,
  offensePlay: OffensePlayType,
  defensePlay: DefensePlayType,
  rng: RngFn = Math.random,
  options?: ScrimmagePlayOptions
): MatchState {
  if (state.phase !== 'REGULAR') return state;

  const offSide = state.possession;
  const defSide = oppositeSide(offSide);
  const offTeam = getTeamForSide(state, offSide);
  const defTeam = getTeamForSide(state, defSide);
  const stats = cloneStats(state.stats);
  const nextSeq = state.playSequence + 1;
  const defenseOvrBonus = options?.defenseOvrBonus ?? 0;
  const gameplanSuffix =
    defenseOvrBonus > 0 ? ` [게임플랜 DEF +${defenseOvrBonus}]` : '';

  // 1. Check for Penalty (~8% on non-kick plays, small 3% on kicks)
  const isSpecialKick = offensePlay === 'PUNT' || offensePlay === 'FIELD_GOAL';
  if (!isSpecialKick && rng() < PENALTY_RATE) {
    return executePenalty(state, offensePlay, defensePlay, rng);
  }

  // 2. Handle FIELD GOAL
  if (offensePlay === 'FIELD_GOAL') {
    const fgBonus = offSide === state.userSide ? (state.userPerks?.fgBonus ?? 0) : 0;
    const fg = calculateFieldGoalInfo(state.ballYard, state.weather, fgBonus);
    const isGood = rng() * 100 < fg.successRate;
    const clockUpdate = advanceClock(state, randomInt(7, 9, rng), true);
    stats[offSide].possessionSeconds += clockUpdate.elapsedSeconds;

    if (isGood) {
      let nextState = addScore(state, offSide, 3);
      const kickReturnYard = 25;
      const weatherTagNote = fg.weatherPenaltyApplied
        ? ` (${state.weather.shortLabel} -15% 반영)`
        : '';
      const logEntry: PlayLogEntry = {
        id: `fg-good-${nextSeq}`,
        quarterLabel: formatQuarter(state.quarter),
        clockLabel: formatClock(clockUpdate.nextClock),
        possessionSide: offSide,
        possessionAbbr: offTeam.abbr,
        title: `필드골 성공! (${fg.distance}야드, +3점)`,
        detail: `${offTeam.name} 키커가 ${fg.distance}야드 필드골을 정확히 꽂아 넣었습니다! (성공률 ${fg.successRate}%${weatherTagNote})`,
        tags: [
          { label: 'FIELD GOAL +3', type: 'FIELD_GOAL' },
          { label: `${fg.distance} YD`, type: 'INFO' },
        ],
      };

      const animation = buildFieldAnimation({
        id: nextSeq,
        playType: 'FIELD_GOAL',
        defensePlay,
        offenseSide: offSide,
        startYard: state.ballYard,
        endYard: 100,
        isKickGood: true,
        headline: `FIELD GOAL GOOD (+3)`,
        subline: `${fg.distance}야드 필드골 성공`,
        tone: 'score',
      });

      nextState = {
        ...nextState,
        clockSeconds: clockUpdate.nextClock,
        ...STOPPED_HUDDLE,
        twoMinuteWarningUsed: clockUpdate.twoMinTriggered
          ? { ...state.twoMinuteWarningUsed, [state.quarter]: true }
          : state.twoMinuteWarningUsed,
        possession: defSide,
        momentumSide: null,
        ballYard: kickReturnYard,
        down: 1,
        yardsToGo: 10,
        noHuddle: false,
        stats,
        playSequence: nextSeq,
        lastAnimation: animation,
        logs: [...clockUpdate.extraLogs, logEntry, ...state.logs].slice(0, 80),
      };

      nextState = checkOtResolutionOnPossessionEnd(nextState, 'FG', offSide);
      return clockUpdate.quarterEnded && nextState.phase === 'REGULAR'
        ? handleQuarterTransition(nextState, rng)
        : nextState;
    } else {
      // Missed FG: opponent takes over at spot of kick (ballYard - 7, min 20 from opponent's perspective -> max 80 offense yard)
      const spotFromDefGoal = Math.max(20, 100 - Math.max(1, state.ballYard - 7));
      const logEntry: PlayLogEntry = {
        id: `fg-miss-${nextSeq}`,
        quarterLabel: formatQuarter(state.quarter),
        clockLabel: formatClock(clockUpdate.nextClock),
        possessionSide: offSide,
        possessionAbbr: offTeam.abbr,
        title: `필드골 실패! (${fg.distance}야드)`,
        detail: `${offTeam.name}의 ${fg.distance}야드 킥이 골포스트를 벗어났습니다${fg.weatherPenaltyApplied ? ` (${state.weather.shortLabel} 악천후 영향)` : ''}. ${defTeam.abbr}가 ${formatBallSpot(spotFromDefGoal)}에서 공격권을 이어받습니다.`,
        tags: [
          { label: 'NO GOOD', type: 'LOSS' },
          { label: 'TURNOVER', type: 'TURNOVER' },
        ],
      };

      const animation = buildFieldAnimation({
        id: nextSeq,
        playType: 'FIELD_GOAL',
        defensePlay,
        offenseSide: offSide,
        startYard: state.ballYard,
        endYard: 100,
        isKickGood: false,
        headline: `NO GOOD · ${fg.distance}YD`,
        subline: '필드골 실패 — 공수 교대',
        tone: 'negative',
      });

      let nextState: MatchState = {
        ...state,
        clockSeconds: clockUpdate.nextClock,
        ...STOPPED_HUDDLE,
        twoMinuteWarningUsed: clockUpdate.twoMinTriggered
          ? { ...state.twoMinuteWarningUsed, [state.quarter]: true }
          : state.twoMinuteWarningUsed,
        possession: defSide,
        momentumSide: null,
        ballYard: spotFromDefGoal,
        down: 1,
        yardsToGo: 10,
        noHuddle: false,
        stats,
        playSequence: nextSeq,
        lastAnimation: animation,
        logs: [...clockUpdate.extraLogs, logEntry, ...state.logs].slice(0, 80),
      };

      nextState = checkOtResolutionOnPossessionEnd(nextState, 'TURNOVER_OR_STOP');
      return clockUpdate.quarterEnded && nextState.phase === 'REGULAR'
        ? handleQuarterTransition(nextState, rng)
        : nextState;
    }
  }

  // 3. Handle PUNT
  if (offensePlay === 'PUNT') {
    const puntDist = randomInt(38, 54, rng);
    const landYard = state.ballYard + puntDist;
    const isTouchback = landYard >= 100;
    const returnYards = isTouchback ? 0 : randomInt(0, 12, rng);
    const oppStartYard = isTouchback
      ? 20
      : Math.max(2, Math.min(95, 100 - landYard + returnYards));
    const clockUpdate = advanceClock(state, randomInt(7, 9, rng), true);
    stats[offSide].possessionSeconds += clockUpdate.elapsedSeconds;

    const logEntry: PlayLogEntry = {
      id: `punt-${nextSeq}`,
      quarterLabel: formatQuarter(state.quarter),
      clockLabel: formatClock(clockUpdate.nextClock),
      possessionSide: offSide,
      possessionAbbr: offTeam.abbr,
      title: isTouchback
        ? `${puntDist}야드 펀트 — 터치백`
        : `${puntDist}야드 펀트 (리턴 ${returnYards}야드)`,
      detail: `${offTeam.name} 펀트 처리. ${defTeam.name}가 ${formatBallSpot(oppStartYard)}에서 새로운 드라이브를 시작합니다.`,
      tags: [
        { label: 'PUNT', type: 'PUNT' },
        { label: `${puntDist} YDS`, type: 'INFO' },
      ],
    };

    const animation = buildFieldAnimation({
      id: nextSeq,
      playType: 'PUNT',
      defensePlay,
      offenseSide: offSide,
      startYard: state.ballYard,
      endYard: Math.min(100, landYard),
      headline: `PUNT · ${puntDist} YDS`,
      subline: isTouchback ? '터치백 — OWN 20 시작' : `공수 교대 (${defTeam.abbr} ${formatBallSpot(oppStartYard)})`,
      tone: 'neutral',
    });

    let nextState: MatchState = {
      ...state,
      clockSeconds: clockUpdate.nextClock,
      ...STOPPED_HUDDLE,
      twoMinuteWarningUsed: clockUpdate.twoMinTriggered
        ? { ...state.twoMinuteWarningUsed, [state.quarter]: true }
        : state.twoMinuteWarningUsed,
      possession: defSide,
      momentumSide: null,
      ballYard: oppStartYard,
      down: 1,
      yardsToGo: 10,
      noHuddle: false,
      stats,
      playSequence: nextSeq,
      lastAnimation: animation,
      logs: [...clockUpdate.extraLogs, logEntry, ...state.logs].slice(0, 80),
    };

    nextState = checkOtResolutionOnPossessionEnd(nextState, 'TURNOVER_OR_STOP');
    return clockUpdate.quarterEnded && nextState.phase === 'REGULAR'
      ? handleQuarterTransition(nextState, rng)
      : nextState;
  }

  // 4. Regular Offense Play (Run or Pass)
  const isRun = offensePlay === 'INSIDE_RUN' || offensePlay === 'OUTSIDE_RUN';
  const hasMomentum = state.momentumSide === offSide;
  const isClutch = isTwoMinuteClutchActive(state);
  const badWeather = Boolean(state.weather?.isBadWeather);
  const noHuddlePassPenalty = state.noHuddle && !isClutch ? NO_HUDDLE_PASS_PENALTY : 0;
  const noHuddleRushPenalty = state.noHuddle && !isClutch ? -0.5 : 0;
  const deepPassWeatherPenalty =
    badWeather && offensePlay === 'DEEP_PASS' ? BAD_WEATHER_DEEP_PASS_PENALTY : 0;
  const userOnOffense = offSide === state.userSide;
  const perkDeepPassBonus =
    userOnOffense && offensePlay === 'DEEP_PASS'
      ? (state.userPerks?.deepPassBonus ?? 0)
      : 0;
  const perkSackMultiplier = userOnOffense
    ? Math.max(0.4, 1 - (state.userPerks?.sackReduction ?? 0))
    : 1;

  const effectiveOffRating =
    offTeam.offenseRating + (hasMomentum ? MOMENTUM_OFFENSE_BONUS : 0);
  const effectiveDefRating = defTeam.defenseRating + defenseOvrBonus;
  const ovrDiff = (effectiveOffRating - effectiveDefRating) * 0.2; // roughly -3.4 to +4.0
  const tierGap = computePlayTierGapModifiers({
    offTeam,
    defTeam,
    difficulty: state.difficulty ?? 'PRO',
    isPlayoff: Boolean(state.isPlayoff),
    isCfbRivalryWeek: Boolean(state.cfbIsRivalryWeek),
  });
  const tactical = getTacticalBonus(offensePlay, defensePlay);
  const isCounter = isExactDefensiveCounter(offensePlay, defensePlay);
  const inRedZone = state.ballYard >= 80;
  stats[offSide].playsRun += 1;
  if (state.down === 3) {
    stats[offSide].thirdDownAttempts += 1;
  }

  // Determine outcome: Sack, Interception/Fumble, Incomplete, or Yardage Gain/Loss
  let isSack = false;
  let isInterception = false;
  let isFumble = false;
  let isIncomplete = false;
  let isOutOfBounds = false;
  let yards = 0;

  if (!isRun) {
    // Pass play resolution:
    // - Base completion rate targets ~60% (remaining ~40% = Incomplete / Sack / INT)
    // - Exact defensive counter: 2.5x Sack & INT rate + 70% chance of <=2 yd stop or Incomplete
    // - Red Zone (ballYard >= 80): -12% completion rate penalty across all pass plays
    // - Bad weather (WINDY/SNOW/RAIN): -12% Deep Pass completion rate
    // - No-Huddle penalty (-5%) is eliminated while ⚡ 2-MIN CLUTCH is active
    // - Tier Gap Bonus (OVR diff >= 5): scales success rate, expected yards, and inferior sack/INT risk
    const baseSack =
      (offensePlay === 'DEEP_PASS'
        ? 0.056
        : offensePlay === 'PLAY_ACTION'
          ? 0.048
          : 0.036) +
      tactical.sackMod -
      ovrDiff * 0.005 +
      tierGap.offenseSackDelta;
    const sackProb = Math.max(
      0.01,
      Math.min(0.28, (isCounter ? baseSack * 2.5 : baseSack) * perkSackMultiplier)
    );

    const baseInt =
      (offensePlay === 'DEEP_PASS'
        ? 0.024
        : offensePlay === 'PLAY_ACTION'
          ? 0.018
          : 0.013) +
      tactical.turnoverMod -
      ovrDiff * 0.0025 +
      tierGap.offenseTurnoverDelta;
    const intProb = Math.max(
      0.006,
      Math.min(0.16, isCounter ? baseInt * 2.5 : baseInt)
    );

    const outcomeRoll = rng();
    if (outcomeRoll < sackProb) {
      isSack = true;
      yards = -randomInt(5, 10, rng);
      stats[defSide].sacks += 1;
    } else if (outcomeRoll < sackProb + intProb) {
      isInterception = true;
      yards =
        offensePlay === 'DEEP_PASS'
          ? randomInt(14, 28, rng)
          : randomInt(5, 14, rng);
    } else if (isCounter) {
      // Exact counter (Coverage vs Pass, or Blitz vs Deep Pass):
      // 70% chance of <=2 yd checkdown stop or Incomplete (+12% incomplete in Red Zone)
      const remainingMass = Math.max(0.05, 1 - sackProb - intProb);
      const normRoll = (outcomeRoll - sackProb - intProb) / remainingMass;
      const baseStopOrInc = Math.max(
        0.5,
        Math.min(0.84, 0.7 - ovrDiff * 0.012 - tierGap.offenseSuccessDelta * 0.65)
      );
      const rzPassPenalty = inRedZone ? 0.12 : 0;
      const extraPassPenalty =
        rzPassPenalty + deepPassWeatherPenalty + noHuddlePassPenalty - perkDeepPassBonus;
      const incShareOfStop =
        offensePlay === 'DEEP_PASS'
          ? 0.85
          : offensePlay === 'PLAY_ACTION'
            ? 0.72
            : 0.62;
      const incThreshold = Math.max(
        0.2,
        Math.min(0.92, baseStopOrInc * incShareOfStop + extraPassPenalty)
      );
      const checkdownThreshold = Math.max(
        incThreshold,
        Math.min(0.94, baseStopOrInc + extraPassPenalty * 0.5)
      );

      if (normRoll < incThreshold) {
        isIncomplete = true;
        yards = 0;
      } else if (normRoll < checkdownThreshold) {
        // Tight coverage forces a <=2 yard checkdown stop
        yards = randomInt(0, 2, rng);
        isOutOfBounds = yards > 0 && rng() < 0.15;
      } else {
        // Completed despite counter (30% slice, reduced in Red Zone)
        const baseMin =
          offensePlay === 'SHORT_PASS' ? 4 : offensePlay === 'PLAY_ACTION' ? 7 : 13;
        const baseMax =
          offensePlay === 'SHORT_PASS' ? 9 : offensePlay === 'PLAY_ACTION' ? 14 : 23;
        let gained =
          randomInt(baseMin, baseMax, rng) + Math.round(ovrDiff * 0.7 + tactical.yardMod * 0.35);
        if (rng() < Math.max(0.02, 0.04 + tactical.bigPlayMod * 0.5)) {
          gained += randomInt(6, 14, rng);
        }
        yards = Math.max(3, Math.round(gained * tierGap.offenseYardsMultiplier));
        isOutOfBounds = rng() < 0.2;
      }
    } else {
      // Non-counter pass play
      const baseTotalComp =
        offensePlay === 'SHORT_PASS'
          ? 0.71
          : offensePlay === 'PLAY_ACTION'
            ? 0.65
            : 0.54;
      const rzPassPenalty = inRedZone ? 0.12 : 0;
      const targetCompProb = Math.max(
        0.15,
        Math.min(
          0.91,
          baseTotalComp +
            ovrDiff * 0.015 +
            tierGap.offenseSuccessDelta +
            tactical.compMod -
            rzPassPenalty -
            deepPassWeatherPenalty -
            noHuddlePassPenalty +
            perkDeepPassBonus
        )
      );
      const nonCompThreshold = Math.max(sackProb + intProb, 1 - targetCompProb);

      if (outcomeRoll < nonCompThreshold) {
        isIncomplete = true;
        yards = 0;
      } else {
        const baseMin =
          offensePlay === 'SHORT_PASS' ? 5 : offensePlay === 'PLAY_ACTION' ? 10 : 18;
        const baseMax =
          offensePlay === 'SHORT_PASS' ? 12 : offensePlay === 'PLAY_ACTION' ? 21 : 33;
        let gained =
          randomInt(baseMin, baseMax, rng) + Math.round(ovrDiff * 0.8 + tactical.yardMod * 0.6);
        if (rng() < Math.max(0.03, 0.075 + tactical.bigPlayMod)) {
          gained += randomInt(9, 20, rng);
        }
        yards = Math.max(1, Math.round(gained * tierGap.offenseYardsMultiplier));
        isOutOfBounds = rng() < 0.22;
      }
    }
  } else {
    // Run play resolution:
    // - Baseline: ~35% chance of 0~2 yd stop or TFL (-1~-3 yds); 10+ yd big runs <= 10%
    // - Exact defensive counter (RUN_STOP vs Run): 2.5x fumble rate + 70% <=2 yd stop/TFL
    // - Red Zone (ballYard >= 80): -30% rushing forward yardage penalty
    // - Bad weather (WINDY/SNOW/RAIN): rushing forward yardage bonus (+1~+2 yds)
    const baseFumble = Math.max(
      0.006,
      0.012 + tactical.turnoverMod - ovrDiff * 0.001 + tierGap.offenseTurnoverDelta * 0.6
    );
    const fumbleProb = Math.min(0.065, isCounter ? baseFumble * 2.5 : baseFumble);

    if (rng() < fumbleProb) {
      isFumble = true;
      yards = randomInt(-2, 3, rng);
    } else {
      const runRoll = rng();
      if (isCounter) {
        // Exact counter: 70% chance of <=2 yd stop or TFL (-3..+2 yds)
        const stopProb = Math.max(
          0.54,
          Math.min(0.82, 0.7 - ovrDiff * 0.014 - tierGap.offenseSuccessDelta * 0.65)
        );
        const bigRunProb = 0.025;
        if (runRoll < stopProb) {
          // 40% TFL (-3..-1), 60% short stop (0..2)
          yards = rng() < 0.4 ? randomInt(-3, -1, rng) : randomInt(0, 2, rng);
        } else if (runRoll >= 1 - bigRunProb) {
          yards = Math.round(randomInt(10, 15, rng) * tierGap.offenseYardsMultiplier);
        } else {
          const baseRun = Math.max(
            3,
            Math.min(8, randomInt(3, 6, rng) + Math.round(ovrDiff * 0.4))
          );
          yards = Math.max(2, Math.round(baseRun * tierGap.offenseYardsMultiplier));
        }
      } else {
        // Non-counter run: ~35% stop/TFL (-3..+2 yds), <=10% big run (10+ yds)
        const stopProb = Math.max(
          0.16,
          Math.min(0.54, 0.35 + tactical.stopMod - ovrDiff * 0.015 - tierGap.offenseSuccessDelta)
        );
        const bigRunProb = Math.max(
          0.035,
          Math.min(
            0.13,
            0.085 + tactical.bigPlayMod + ovrDiff * 0.005 + tierGap.offenseSuccessDelta * 0.25
          )
        );

        if (runRoll < stopProb) {
          // ~34% TFL (-3..-1), ~66% short stop (0..2)
          yards = rng() < 0.34 ? randomInt(-3, -1, rng) : randomInt(0, 2, rng);
        } else if (runRoll >= 1 - bigRunProb) {
          const bigMax = offensePlay === 'OUTSIDE_RUN' ? 23 : 19;
          yards = Math.round(randomInt(10, bigMax, rng) * tierGap.offenseYardsMultiplier);
        } else {
          const baseMin = 4;
          const baseMax = offensePlay === 'INSIDE_RUN' ? 8 : 9;
          const rawGain =
            randomInt(baseMin, baseMax, rng) +
            Math.round(ovrDiff * 0.5 + tactical.yardMod * 0.45 + noHuddleRushPenalty);
          yards = Math.max(
            2,
            Math.min(13, Math.round(Math.max(3, Math.min(9, rawGain)) * tierGap.offenseYardsMultiplier))
          );
        }
      }

      // Bad weather rushing boost (defensive footing & ground game edge)
      if (badWeather && yards >= 0) {
        yards += yards >= 4 ? 2 : 1;
      }

      // Red Zone defense compression: -30% rushing forward yards inside opponent 20
      if (inRedZone && yards > 0) {
        yards = Math.max(0, Math.round(yards * 0.7));
      }

      isOutOfBounds = offensePlay === 'OUTSIDE_RUN' && yards > 2 && rng() < 0.25;
    }
  }

  // Handle Interception
  if (isInterception) {
    const intSpotOffenseYard = Math.min(99, state.ballYard + yards);
    const returnYards = randomInt(0, 14, rng);
    const defStartYard = Math.max(
      2,
      Math.min(98, 100 - intSpotOffenseYard + returnYards)
    );
    stats[offSide].turnovers += 1;
    const clockUpdate = advanceClock(state, randomInt(7, 9, rng), true);
    stats[offSide].possessionSeconds += clockUpdate.elapsedSeconds;

    const logEntry: PlayLogEntry = {
      id: `int-${nextSeq}`,
      quarterLabel: formatQuarter(state.quarter),
      clockLabel: formatClock(clockUpdate.nextClock),
      possessionSide: offSide,
      possessionAbbr: offTeam.abbr,
      title: `인터셉션! (${defTeam.abbr} 턴오버 탈취)`,
      detail: `${offTeam.name}의 ${OFFENSE_LABELS[offensePlay]}를 ${defTeam.name} 수비(${DEFENSE_LABELS[defensePlay]}${gameplanSuffix})가 가로챘습니다! ${defTeam.abbr} ${formatBallSpot(defStartYard)}에서 공격 시작 · 🔥 MOMENTUM (+3 OFF) 발동!`,
      tags: [
        { label: 'INTERCEPTION', type: 'TURNOVER' },
        { label: 'TURNOVER', type: 'TURNOVER' },
      ],
    };

    const animation = buildFieldAnimation({
      id: nextSeq,
      playType: offensePlay,
      defensePlay,
      offenseSide: offSide,
      startYard: state.ballYard,
      endYard: intSpotOffenseYard,
      isInterception: true,
      headline: `INTERCEPTED BY ${defTeam.abbr}!`,
      subline: '턴오버 — 🔥 MOMENTUM (+3 OFF) 획득',
      tone: 'negative',
    });

    let nextState: MatchState = {
      ...state,
      clockSeconds: clockUpdate.nextClock,
      ...STOPPED_HUDDLE,
      twoMinuteWarningUsed: clockUpdate.twoMinTriggered
        ? { ...state.twoMinuteWarningUsed, [state.quarter]: true }
        : state.twoMinuteWarningUsed,
      possession: defSide,
      momentumSide: defSide,
      ballYard: defStartYard,
      down: 1,
      yardsToGo: 10,
      noHuddle: false,
      stats,
      playSequence: nextSeq,
      lastAnimation: animation,
      logs: [...clockUpdate.extraLogs, logEntry, ...state.logs].slice(0, 80),
    };

    nextState = checkOtResolutionOnPossessionEnd(nextState, 'TURNOVER_OR_STOP');
    return clockUpdate.quarterEnded && nextState.phase === 'REGULAR'
      ? handleQuarterTransition(nextState, rng)
      : nextState;
  }

  // Handle Fumble
  if (isFumble) {
    const fumbleSpot = Math.max(1, Math.min(99, state.ballYard + yards));
    const defStartYard = Math.max(1, Math.min(99, 100 - fumbleSpot));
    stats[offSide].turnovers += 1;
    const clockUpdate = advanceClock(state, randomInt(7, 9, rng), true);
    stats[offSide].possessionSeconds += clockUpdate.elapsedSeconds;

    const logEntry: PlayLogEntry = {
      id: `fum-${nextSeq}`,
      quarterLabel: formatQuarter(state.quarter),
      clockLabel: formatClock(clockUpdate.nextClock),
      possessionSide: offSide,
      possessionAbbr: offTeam.abbr,
      title: `펌블 로스트! (${defTeam.abbr} 볼 확보)`,
      detail: `${offTeam.name}의 ${OFFENSE_LABELS[offensePlay]} 도중 ${DEFENSE_LABELS[defensePlay]}${gameplanSuffix} 강한 태클에 공을 놓쳤습니다! ${defTeam.abbr}가 ${formatBallSpot(defStartYard)}에서 공격권을 가져옵니다 · 🔥 MOMENTUM (+3 OFF) 발동!`,
      tags: [
        { label: 'FUMBLE', type: 'TURNOVER' },
        { label: 'TURNOVER', type: 'TURNOVER' },
      ],
    };

    const animation = buildFieldAnimation({
      id: nextSeq,
      playType: offensePlay,
      defensePlay,
      offenseSide: offSide,
      startYard: state.ballYard,
      endYard: fumbleSpot,
      headline: `FUMBLE RECOVERED!`,
      subline: `${defTeam.abbr} 턴오버 확보 · 🔥 MOMENTUM (+3 OFF)`,
      tone: 'negative',
    });

    let nextState: MatchState = {
      ...state,
      clockSeconds: clockUpdate.nextClock,
      ...STOPPED_HUDDLE,
      twoMinuteWarningUsed: clockUpdate.twoMinTriggered
        ? { ...state.twoMinuteWarningUsed, [state.quarter]: true }
        : state.twoMinuteWarningUsed,
      possession: defSide,
      momentumSide: defSide,
      ballYard: defStartYard,
      down: 1,
      yardsToGo: 10,
      noHuddle: false,
      stats,
      playSequence: nextSeq,
      lastAnimation: animation,
      logs: [...clockUpdate.extraLogs, logEntry, ...state.logs].slice(0, 80),
    };

    nextState = checkOtResolutionOnPossessionEnd(nextState, 'TURNOVER_OR_STOP');
    return clockUpdate.quarterEnded && nextState.phase === 'REGULAR'
      ? handleQuarterTransition(nextState, rng)
      : nextState;
  }

  // Handle Incomplete Pass
  if (isIncomplete) {
    const clockUpdate = advanceClock(state, randomInt(7, 9, rng), true);
    stats[offSide].possessionSeconds += clockUpdate.elapsedSeconds;
    const nextDown = state.down + 1;
    const turnoverOnDowns = nextDown > 4;

    const tags: { label: string; type: LogTagType }[] = [
      { label: 'INCOMPLETE', type: 'INCOMPLETE' },
      { label: 'CLOCK STOP', type: 'INFO' },
    ];
    if (turnoverOnDowns) {
      tags.push({ label: 'TURNOVER ON DOWNS', type: 'TURNOVER' });
    }

    const defStartYard = Math.max(1, Math.min(99, 100 - state.ballYard));
    const logEntry: PlayLogEntry = {
      id: `inc-${nextSeq}`,
      quarterLabel: formatQuarter(state.quarter),
      clockLabel: formatClock(clockUpdate.nextClock),
      possessionSide: offSide,
      possessionAbbr: offTeam.abbr,
      title: turnoverOnDowns
        ? `${OFFENSE_LABELS[offensePlay]} 실패 — 턴오버 온 다운스`
        : `${OFFENSE_LABELS[offensePlay]} 인컴플릿 (0야드)`,
      detail: turnoverOnDowns
        ? `4th 다운 패스가 빗나가며 공격권이 ${defTeam.abbr}(${formatBallSpot(defStartYard)})에게 넘어갑니다 · 🔥 MOMENTUM (+3 OFF) 발동!`
        : `${defTeam.name}의 ${DEFENSE_LABELS[defensePlay]}${gameplanSuffix}에 막혀 패스 실패. 시계가 정지됩니다.`,
      yardsDelta: 0,
      tags,
    };

    const animation = buildFieldAnimation({
      id: nextSeq,
      playType: offensePlay,
      defensePlay,
      offenseSide: offSide,
      startYard: state.ballYard,
      endYard: state.ballYard,
      isComplete: false,
      headline: turnoverOnDowns ? 'TURNOVER ON DOWNS' : 'INCOMPLETE PASS',
      subline: turnoverOnDowns ? '4th 다운 스톱 · 🔥 MOMENTUM (+3 OFF)' : '시계 정지 (0 YDS)',
      tone: turnoverOnDowns ? 'negative' : 'neutral',
    });

    let nextState: MatchState = {
      ...state,
      clockSeconds: clockUpdate.nextClock,
      ...STOPPED_HUDDLE,
      twoMinuteWarningUsed: clockUpdate.twoMinTriggered
        ? { ...state.twoMinuteWarningUsed, [state.quarter]: true }
        : state.twoMinuteWarningUsed,
      possession: turnoverOnDowns ? defSide : offSide,
      momentumSide: turnoverOnDowns ? defSide : state.momentumSide,
      ballYard: turnoverOnDowns ? defStartYard : state.ballYard,
      down: turnoverOnDowns ? 1 : nextDown,
      yardsToGo: turnoverOnDowns ? 10 : state.yardsToGo,
      noHuddle: turnoverOnDowns ? false : state.noHuddle,
      stats,
      playSequence: nextSeq,
      lastAnimation: animation,
      logs: [...clockUpdate.extraLogs, logEntry, ...state.logs].slice(0, 80),
    };

    if (turnoverOnDowns) {
      nextState = checkOtResolutionOnPossessionEnd(nextState, 'TURNOVER_OR_STOP');
    }
    return clockUpdate.quarterEnded && nextState.phase === 'REGULAR'
      ? handleQuarterTransition(nextState, rng)
      : nextState;
  }

  // Live yardage play (Run, Pass Completion, or Sack)
  const rawNewYard = state.ballYard + yards;

  // 5. Check SAFETY (tackled/sacked in own endzone <= 0)
  if (rawNewYard <= 0) {
    const clockUpdate = advanceClock(state, randomInt(7, 9, rng), true);
    stats[offSide].possessionSeconds += clockUpdate.elapsedSeconds;
    let nextState = addScore(state, defSide, 2);

    const logEntry: PlayLogEntry = {
      id: `saf-${nextSeq}`,
      quarterLabel: formatQuarter(state.quarter),
      clockLabel: formatClock(clockUpdate.nextClock),
      possessionSide: offSide,
      possessionAbbr: offTeam.abbr,
      title: `세이프티! (${defTeam.abbr} +2점)`,
      detail: `${offTeam.name}가 자기 엔드존 안에서 ${isSack ? '쿼터백 색' : '태클'}을 당했습니다! ${defTeam.name} 수비 2점 득점 및 OWN 35 공격권 획득.`,
      yardsDelta: yards,
      tags: [
        { label: 'SAFETY +2', type: 'SAFETY' },
        { label: `${yards} YDS`, type: 'LOSS' },
      ],
    };

    const animation = buildFieldAnimation({
      id: nextSeq,
      playType: offensePlay,
      defensePlay,
      offenseSide: offSide,
      startYard: state.ballYard,
      endYard: 0,
      isSack,
      headline: `SAFETY! (${defTeam.abbr} +2)`,
      subline: isSack ? '엔드존 내부 색 허용' : '엔드존 내부 태클 허용',
      tone: 'negative',
    });

    nextState = {
      ...nextState,
      clockSeconds: clockUpdate.nextClock,
      ...STOPPED_HUDDLE,
      twoMinuteWarningUsed: clockUpdate.twoMinTriggered
        ? { ...state.twoMinuteWarningUsed, [state.quarter]: true }
        : state.twoMinuteWarningUsed,
      possession: defSide,
      momentumSide: null,
      ballYard: 35,
      down: 1,
      yardsToGo: 10,
      noHuddle: false,
      stats,
      playSequence: nextSeq,
      lastAnimation: animation,
      logs: [...clockUpdate.extraLogs, logEntry, ...state.logs].slice(0, 80),
    };

    nextState = checkOtResolutionOnPossessionEnd(nextState, 'SAFETY', defSide);
    return clockUpdate.quarterEnded && nextState.phase === 'REGULAR'
      ? handleQuarterTransition(nextState, rng)
      : nextState;
  }

  // 6. Check TOUCHDOWN (>= 100)
  if (rawNewYard >= 100) {
    const tdYards = 100 - state.ballYard;
    stats[offSide].totalYards += tdYards;
    if (isRun) stats[offSide].rushingYards += tdYards;
    else stats[offSide].passingYards += tdYards;
    if (state.down === 3) {
      stats[offSide].thirdDownConversions += 1;
    }

    const clockUpdate = advanceClock(state, randomInt(7, 9, rng), true);
    stats[offSide].possessionSeconds += clockUpdate.elapsedSeconds;
    let nextState = addScore(state, offSide, 6);

    const logEntry: PlayLogEntry = {
      id: `td-${nextSeq}`,
      quarterLabel: formatQuarter(state.quarter),
      clockLabel: formatClock(clockUpdate.nextClock),
      possessionSide: offSide,
      possessionAbbr: offTeam.abbr,
      title: `터치다운! ${offTeam.name} (+6점, ${tdYards}야드)`,
      detail: `${OFFENSE_LABELS[offensePlay]} 작전 대성공! ${tdYards}야드를 돌파하며 엔드존에 꽂아 넣었습니다!`,
      yardsDelta: tdYards,
      tags: [
        { label: 'TOUCHDOWN +6', type: 'TOUCHDOWN' },
        { label: `+${tdYards} YDS`, type: 'GAIN' },
      ],
    };

    const animation = buildFieldAnimation({
      id: nextSeq,
      playType: offensePlay,
      defensePlay,
      offenseSide: offSide,
      startYard: state.ballYard,
      endYard: 100,
      isComplete: true,
      headline: `TOUCHDOWN ${offTeam.abbr}! (+6)`,
      subline: `${tdYards}야드 ${OFFENSE_LABELS[offensePlay]}`,
      tone: 'score',
    });

    nextState = {
      ...nextState,
      ballYard: 98, // Visual setup for PAT
      clockSeconds: clockUpdate.nextClock,
      ...STOPPED_HUDDLE,
      twoMinuteWarningUsed: clockUpdate.twoMinTriggered
        ? { ...state.twoMinuteWarningUsed, [state.quarter]: true }
        : state.twoMinuteWarningUsed,
      phase: 'PAT',
      patScoringSide: offSide,
      momentumSide: null,
      noHuddle: false,
      stats,
      playSequence: nextSeq,
      lastAnimation: animation,
      logs: [...clockUpdate.extraLogs, logEntry, ...state.logs].slice(0, 80),
    };

    // In OT, a walk-off TD ends the game immediately without needing PAT!
    if (nextState.overtime.active) {
      nextState = checkOtResolutionOnPossessionEnd(nextState, 'TD', offSide);
    }

    return nextState;
  }

  // 7. Standard yardage update (1..99)
  stats[offSide].totalYards += yards;
  if (isRun) stats[offSide].rushingYards += yards;
  else stats[offSide].passingYards += yards;

  const newBallYard = rawNewYard;
  const madeFirstDown = yards >= state.yardsToGo;
  const nextDown = madeFirstDown ? 1 : state.down + 1;
  const turnoverOnDowns = !madeFirstDown && nextDown > 4;
  const nextYardsToGo = madeFirstDown
    ? Math.min(10, 100 - newBallYard)
    : state.yardsToGo - yards;

  if (madeFirstDown) {
    stats[offSide].firstDowns += 1;
    if (state.down === 3) {
      stats[offSide].thirdDownConversions += 1;
    }
  }

  const stopsClock = isOutOfBounds || turnoverOnDowns;
  // 1.5x tempo: inbound play takes 8~10s (plus 45~52s huddle or 14~18s no-huddle); stopped-clock play takes 7~9s
  const playTime = stopsClock ? randomInt(7, 9, rng) : randomInt(8, 10, rng);
  const clockUpdate = advanceClock(state, playTime, stopsClock);
  stats[offSide].possessionSeconds += clockUpdate.elapsedSeconds;

  const tags: { label: string; type: LogTagType }[] = [];
  if (isSack) {
    tags.push({ label: 'SACK', type: 'LOSS' });
  }
  tags.push({
    label: yards >= 0 ? `+${yards} YDS` : `${yards} YDS`,
    type: yards > 0 ? 'GAIN' : yards < 0 ? 'LOSS' : 'INFO',
  });
  if (madeFirstDown) {
    tags.push({ label: '1ST DOWN', type: 'FIRST_DOWN' });
  }
  if (isOutOfBounds) {
    tags.push({ label: 'OUT OF BOUNDS', type: 'INFO' });
  }
  if (turnoverOnDowns) {
    tags.push({ label: 'TURNOVER ON DOWNS', type: 'TURNOVER' });
  }

  const defStartYard = Math.max(1, Math.min(99, 100 - newBallYard));
  const title = isSack
    ? `쿼터백 색! (${yards}야드)`
    : turnoverOnDowns
      ? `${OFFENSE_LABELS[offensePlay]} 저지 — 턴오버 온 다운스`
      : madeFirstDown
        ? `${OFFENSE_LABELS[offensePlay]} +${yards}야드 — 퍼스트 다운!`
        : `${OFFENSE_LABELS[offensePlay]} ${yards >= 0 ? `+${yards}` : yards}야드`;

  const detail = isSack
    ? `${defTeam.name}의 ${DEFENSE_LABELS[defensePlay]}${gameplanSuffix}가 포켓을 뚫고 QB를 쓰러뜨렸습니다! (${formatBallSpot(newBallYard)})`
    : turnoverOnDowns
      ? `4th 다운 돌파 실패! ${defTeam.name}가 ${formatBallSpot(defStartYard)}에서 공격권을 이어받습니다 · 🔥 MOMENTUM (+3 OFF) 발동!`
      : `${DEFENSE_LABELS[defensePlay]}${gameplanSuffix} 수비 상대로 ${yards >= 0 ? `${yards}야드 전진` : `${Math.abs(yards)}야드 손실`}${isOutOfBounds ? ' (아웃오브바운즈, 시계 정지)' : ''}. 현재 위치 ${formatBallSpot(newBallYard)}.`;

  const logEntry: PlayLogEntry = {
    id: `play-${nextSeq}`,
    quarterLabel: formatQuarter(state.quarter),
    clockLabel: formatClock(clockUpdate.nextClock),
    possessionSide: offSide,
    possessionAbbr: offTeam.abbr,
    title,
    detail,
    yardsDelta: yards,
    tags,
  };

  const animation = buildFieldAnimation({
    id: nextSeq,
    playType: offensePlay,
    defensePlay,
    offenseSide: offSide,
    startYard: state.ballYard,
    endYard: newBallYard,
    isComplete: !isRun && !isSack,
    isSack,
    headline: isSack
      ? `SACK! ${yards} YDS`
      : madeFirstDown
        ? `1ST DOWN · +${yards} YDS`
        : turnoverOnDowns
          ? 'TURNOVER ON DOWNS'
          : `${yards >= 0 ? '+' : ''}${yards} YDS`,
    subline: turnoverOnDowns
      ? '4th 다운 스톱 · 🔥 MOMENTUM (+3 OFF)'
      : `${OFFENSE_LABELS[offensePlay]} vs ${DEFENSE_LABELS[defensePlay]}`,
    tone: isSack || turnoverOnDowns ? 'negative' : madeFirstDown ? 'positive' : 'neutral',
  });

  const nextNoHuddle = turnoverOnDowns ? false : state.noHuddle;
  const huddleState = clockUpdate.nextRunning
    ? getRunningHuddleState(nextNoHuddle, rng)
    : STOPPED_HUDDLE;

  let nextState: MatchState = {
    ...state,
    clockSeconds: clockUpdate.nextClock,
    ...huddleState,
    twoMinuteWarningUsed: clockUpdate.twoMinTriggered
      ? { ...state.twoMinuteWarningUsed, [state.quarter]: true }
      : state.twoMinuteWarningUsed,
    possession: turnoverOnDowns ? defSide : offSide,
    momentumSide: turnoverOnDowns ? defSide : state.momentumSide,
    ballYard: turnoverOnDowns ? defStartYard : newBallYard,
    down: turnoverOnDowns ? 1 : nextDown,
    yardsToGo: turnoverOnDowns ? 10 : nextYardsToGo,
    noHuddle: nextNoHuddle,
    stats,
    playSequence: nextSeq,
    lastAnimation: animation,
    logs: [...clockUpdate.extraLogs, logEntry, ...state.logs].slice(0, 80),
  };

  if (turnoverOnDowns) {
    nextState = checkOtResolutionOnPossessionEnd(nextState, 'TURNOVER_OR_STOP');
  }

  return clockUpdate.quarterEnded && nextState.phase === 'REGULAR'
    ? handleQuarterTransition(nextState, rng)
    : nextState;
}

/**
 * Executes Extra Point (1pt) or 2-Point Conversion (2pt) after a Touchdown.
 */
export function executePat(
  state: MatchState,
  choice: PatChoice,
  rng: RngFn = Math.random
): MatchState {
  if (state.phase !== 'PAT') return state;

  const scoringSide = state.patScoringSide ?? state.possession;
  const oppSide = oppositeSide(scoringSide);
  const scoringTeam = getTeamForSide(state, scoringSide);
  const oppTeam = getTeamForSide(state, oppSide);
  const nextSeq = state.playSequence + 1;

  const ovrDiff = (scoringTeam.offenseRating - oppTeam.defenseRating) * 0.01;
  const successProb =
    choice === 'EXTRA_POINT'
      ? 0.94
      : Math.max(0.32, Math.min(0.65, 0.48 + ovrDiff));

  const isSuccess = rng() < successProb;
  const points = isSuccess ? (choice === 'EXTRA_POINT' ? 1 : 2) : 0;

  let nextState = addScore(state, scoringSide, points);

  const label =
    choice === 'EXTRA_POINT' ? '엑스트라 포인트(1점)' : '2포인트 컨버전(2점)';
  const logEntry: PlayLogEntry = {
    id: `pat-${nextSeq}`,
    quarterLabel: formatQuarter(state.quarter),
    clockLabel: formatClock(state.clockSeconds),
    possessionSide: scoringSide,
    possessionAbbr: scoringTeam.abbr,
    title: isSuccess ? `${label} 성공! (+${points}점)` : `${label} 실패!`,
    detail: isSuccess
      ? `${scoringTeam.name} 추가 득점 성공! 킥오프 후 ${oppTeam.abbr}가 OWN 25에서 공격을 시작합니다.`
      : `${scoringTeam.name}의 추가 득점 시도가 무산되었습니다. 킥오프 후 ${oppTeam.abbr} OWN 25 시작.`,
    tags: [
      {
        label: isSuccess ? `PAT +${points}` : 'PAT FAILED',
        type: isSuccess ? 'PAT' : 'LOSS',
      },
    ],
  };

  const animation = buildFieldAnimation({
    id: nextSeq,
    playType: choice,
    defensePlay: 'MAN_COVERAGE',
    offenseSide: scoringSide,
    startYard: choice === 'EXTRA_POINT' ? 85 : 98,
    endYard: isSuccess ? 100 : 99,
    isKickGood: isSuccess,
    isComplete: isSuccess,
    headline: isSuccess
      ? choice === 'EXTRA_POINT'
        ? 'EXTRA POINT GOOD (+1)'
        : '2-PT CONVERSION GOOD (+2)'
      : 'CONVERSION FAILED',
    subline: `${scoringTeam.abbr} 추가 득점 ${isSuccess ? '성공' : '실패'}`,
    tone: isSuccess ? 'score' : 'negative',
  });

  nextState = {
    ...nextState,
    phase: 'REGULAR',
    patScoringSide: null,
    possession: oppSide,
    momentumSide: null,
    ballYard: 25,
    down: 1,
    yardsToGo: 10,
    noHuddle: false,
    ...STOPPED_HUDDLE,
    playSequence: nextSeq,
    lastAnimation: animation,
    logs: [logEntry, ...state.logs].slice(0, 80),
  };

  // If TD happened at 0:00 of a quarter, resolve quarter transition right after PAT
  return nextState.clockSeconds === 0
    ? handleQuarterTransition(nextState, rng)
    : nextState;
}

export interface ClockTickResult {
  state: MatchState;
  twoMinuteWarningTriggered: boolean;
  quarterEnded: boolean;
  huddleCompleted: boolean;
}

/**
 * Advances the live running game clock during the huddle between plays.
 * Credits TOP to the current possession team, enforces the huddle cap (35s normal / 10s no-huddle),
 * and stops automatically on 2-Minute Warning or Quarter End.
 */
export function tickGameClock(
  state: MatchState,
  seconds: number = 1,
  rng: RngFn = Math.random
): ClockTickResult {
  if (state.phase !== 'REGULAR' || !state.clockRunning || seconds <= 0) {
    return {
      state,
      twoMinuteWarningTriggered: false,
      quarterEnded: false,
      huddleCompleted: false,
    };
  }

  const remainingBudget =
    state.huddleMaxSeconds > 0
      ? Math.max(0, state.huddleMaxSeconds - state.huddleElapsedSeconds)
      : seconds;

  const actualStep =
    state.huddleMaxSeconds > 0 ? Math.min(seconds, remainingBudget) : seconds;

  if (actualStep <= 0) {
    return {
      state: {
        ...state,
        clockRunning: false,
      },
      twoMinuteWarningTriggered: false,
      quarterEnded: false,
      huddleCompleted: true,
    };
  }

  const prevClock = state.clockSeconds;
  const candidateClock = prevClock - actualStep;
  const stats = cloneStats(state.stats);
  const offSide = state.possession;

  // Check 2-Minute Warning (Q2, Q4, OT)
  const isTwoMinQuarter =
    state.quarter === 2 || state.quarter === 4 || state.quarter === 5;
  if (
    isTwoMinQuarter &&
    !state.twoMinuteWarningUsed[state.quarter] &&
    prevClock > 120 &&
    candidateClock <= 120
  ) {
    const elapsed = Math.max(0, prevClock - 120);
    stats[offSide].possessionSeconds += elapsed;
    const nextSeq = state.playSequence + 1;
    const warnLog: PlayLogEntry = {
      id: `2mw-tick-${state.quarter}-${nextSeq}`,
      quarterLabel: formatQuarter(state.quarter),
      clockLabel: '02:00',
      possessionSide: offSide,
      possessionAbbr: getTeamForSide(state, offSide).abbr,
      title: '2-MINUTE WARNING',
      detail: `${formatQuarter(state.quarter)} 종료 2분 전 공식 작전 타임! 경기 시계가 자동으로 정지됩니다.`,
      tags: [{ label: '2-MINUTE WARNING', type: 'WARNING' }],
    };

    return {
      state: {
        ...state,
        clockSeconds: 120,
        ...STOPPED_HUDDLE,
        twoMinuteWarningUsed: {
          ...state.twoMinuteWarningUsed,
          [state.quarter]: true,
        },
        stats,
        playSequence: nextSeq,
        logs: [warnLog, ...state.logs].slice(0, 80),
      },
      twoMinuteWarningTriggered: true,
      quarterEnded: false,
      huddleCompleted: true,
    };
  }

  // Check Quarter End (00:00)
  if (candidateClock <= 0) {
    stats[offSide].possessionSeconds += prevClock;
    const atZero: MatchState = {
      ...state,
      clockSeconds: 0,
      ...STOPPED_HUDDLE,
      stats,
    };
    const transitioned = handleQuarterTransition(atZero, rng);
    return {
      state: transitioned,
      twoMinuteWarningTriggered: false,
      quarterEnded: true,
      huddleCompleted: true,
    };
  }

  // Normal live tick
  stats[offSide].possessionSeconds += actualStep;
  const nextHuddleElapsed = state.huddleElapsedSeconds + actualStep;
  const reachedMax =
    state.huddleMaxSeconds > 0 && nextHuddleElapsed >= state.huddleMaxSeconds;

  return {
    state: {
      ...state,
      clockSeconds: candidateClock,
      clockRunning: !reachedMax,
      huddleElapsedSeconds: reachedMax
        ? state.huddleMaxSeconds
        : nextHuddleElapsed,
      stats,
    },
    twoMinuteWarningTriggered: false,
    quarterEnded: false,
    huddleCompleted: reachedMax,
  };
}

export interface HuddleFlushResult extends ClockTickResult {
  skippedSeconds: number;
}

/**
 * Immediately skips the remaining huddle wait when the user calls their next play:
 * deducts all remaining huddle seconds from the game clock in one atomic jump,
 * credits TOP, zeroes out the remaining huddle wait, and respects 2-Minute Warning / Quarter End.
 */
export function flushRemainingHuddleClock(
  state: MatchState,
  rng: RngFn = Math.random
): HuddleFlushResult {
  if (state.phase !== 'REGULAR' || !state.clockRunning) {
    return {
      state,
      skippedSeconds: 0,
      twoMinuteWarningTriggered: false,
      quarterEnded: false,
      huddleCompleted: false,
    };
  }

  const remaining = Math.max(
    0,
    state.huddleMaxSeconds - state.huddleElapsedSeconds
  );
  if (remaining <= 0) {
    return {
      state: {
        ...state,
        ...STOPPED_HUDDLE,
      },
      skippedSeconds: 0,
      twoMinuteWarningTriggered: false,
      quarterEnded: false,
      huddleCompleted: true,
    };
  }

  const prevClock = state.clockSeconds;
  const tickRes = tickGameClock(state, remaining, rng);
  const actualDeducted = tickRes.quarterEnded
    ? prevClock
    : Math.max(0, prevClock - tickRes.state.clockSeconds);

  return {
    ...tickRes,
    state: {
      ...tickRes.state,
      ...STOPPED_HUDDLE,
    },
    skippedSeconds: actualDeducted,
    huddleCompleted: true,
  };
}

export type AutoDefenseStopReason =
  | 'NONE'
  | 'TWO_MINUTE_WARNING'
  | 'QUARTER_END'
  | 'POSSESSION_CHANGE'
  | 'FINAL';

export interface AutoDefenseStepResult {
  state: MatchState;
  stopReason: AutoDefenseStopReason;
  calledDefensePlay?: DefensePlayType;
}

/**
 * Executes a single 0.5s step of opponent offensive drive during Auto-Defense mode.
 * Follows the coach's DefensiveGameplan with +2 DEF OVR bonus, accounts for 1.5x compressed
 * pre-snap huddle runoff, logs play-by-play, and explicitly stops on 2-Minute Warning,
 * Quarter End, Possession Change, or Game Final.
 */
export function advanceAutoDefenseStep(
  state: MatchState,
  rng: RngFn = Math.random,
  gameplan: DefensiveGameplan = DEFAULT_DEFENSIVE_GAMEPLAN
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

  // Guard: only simulate when opponent has the ball
  if (state.phase !== 'REGULAR' || state.possession === state.userSide) {
    return { state, stopReason: 'POSSESSION_CHANGE' };
  }

  let workingState = state;

  // 1. Pre-snap huddle runoff if the previous opponent play kept the clock running
  if (workingState.clockRunning) {
    const offScore =
      workingState.possession === 'home'
        ? workingState.homeScore
        : workingState.awayScore;
    const defScore =
      workingState.possession === 'home'
        ? workingState.awayScore
        : workingState.homeScore;
    const aiHurryUp =
      (workingState.quarter === 2 || workingState.quarter >= 4) &&
      workingState.clockSeconds <= 180 &&
      offScore <= defScore;

    const aiHuddleSeconds = aiHurryUp
      ? randomInt(NO_HUDDLE_MIN_SECONDS, NO_HUDDLE_MAX_SECONDS, rng)
      : randomInt(NORMAL_HUDDLE_MIN_SECONDS, NORMAL_HUDDLE_MAX_SECONDS, rng);

    const tick = tickGameClock(workingState, aiHuddleSeconds, rng);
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

  // 2. Execute one AI offense vs Coach's Defensive Gameplan (+2 DEF OVR bonus!)
  const prevQuarter = workingState.quarter;
  const prevTwoMin = Boolean(workingState.twoMinuteWarningUsed[prevQuarter]);
  const aiOff = chooseAiOffensePlay(workingState, rng);
  const { play: gameplanDef, situationLabel } = chooseDefenseFromGameplan(
    workingState,
    gameplan
  );
  const next = executeScrimmagePlay(workingState, aiOff, gameplanDef, rng, {
    defenseOvrBonus: GAMEPLAN_DEFENSE_BONUS,
    gameplanLabel: situationLabel,
  });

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
