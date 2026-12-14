import {
  chooseAiDefensePlay,
  executeScrimmagePlay,
  formatBallSpot,
  formatClock,
  formatQuarter,
  type RngFn,
} from './simulator';
import type {
  DefensePlayType,
  MatchState,
  OffensePlayType,
  PlayLogEntry,
  TeamSide,
} from './types';

export type GameDifficulty = 'ROOKIE' | 'PRO' | 'ALL_PRO' | 'HALL_OF_FAME';

export interface DifficultyProfile {
  id: GameDifficulty;
  labelKo: string;
  labelEn: string;
  shortDesc: string;
  aiPredictionRate: number; // Probability AI defense reads user's offensive call
  userTurnoverPenaltyRisk: number; // Extra turnover/penalty risk rate on user offense
  opponentOvrBoost: number; // +2..+3 on Hall of Fame
  clutchResistanceBonus: number; // Extra DEF OVR in 4Q clutch / red zone
  badgeClass: string;
}

export const DIFFICULTY_PROFILES: Record<GameDifficulty, DifficultyProfile> = {
  ROOKIE: {
    id: 'ROOKIE',
    labelKo: '루키',
    labelEn: 'Rookie',
    shortDesc: '입문자용 · AI 예측 완화 · 상대 -1 OVR',
    aiPredictionRate: 0.0,
    userTurnoverPenaltyRisk: 0.0,
    opponentOvrBoost: -1,
    clutchResistanceBonus: 0,
    badgeClass: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200',
  },
  PRO: {
    id: 'PRO',
    labelKo: '프로',
    labelEn: 'Pro',
    shortDesc: '표준 NFL 밸런스 · 기본 난이도',
    aiPredictionRate: 0.08,
    userTurnoverPenaltyRisk: 0.0,
    opponentOvrBoost: 0,
    clutchResistanceBonus: 0,
    badgeClass: 'bg-sky-500/20 border-sky-400/50 text-sky-200',
  },
  ALL_PRO: {
    id: 'ALL_PRO',
    labelKo: '올프로',
    labelEn: 'All-Pro',
    shortDesc: 'AI 수비 예측 강화 · 턴오버/페널티 리스크 상승',
    aiPredictionRate: 0.3,
    userTurnoverPenaltyRisk: 0.045,
    opponentOvrBoost: 1,
    clutchResistanceBonus: 1,
    badgeClass: 'bg-amber-500/20 border-amber-400/60 text-amber-200',
  },
  HALL_OF_FAME: {
    id: 'HALL_OF_FAME',
    labelKo: '명예의 전당',
    labelEn: 'Hall of Fame',
    shortDesc: '상대 +3 OVR · 초고정밀 AI 예측 · 클러치 저항력',
    aiPredictionRate: 0.45,
    userTurnoverPenaltyRisk: 0.075,
    opponentOvrBoost: 3,
    clutchResistanceBonus: 3,
    badgeClass: 'bg-rose-500/25 border-rose-400/70 text-rose-200',
  },
};

export const DIFFICULTY_ORDER: GameDifficulty[] = [
  'ROOKIE',
  'PRO',
  'ALL_PRO',
  'HALL_OF_FAME',
];

export const DEFAULT_DIFFICULTY: GameDifficulty = 'PRO';

export const PLAY_RECOGNITION_WINDOW = 5;
export const PLAY_RECOGNITION_THRESHOLD = 3; // >= 3 times in last 5 plays

export interface PlayRecognitionResult {
  recognized: boolean;
  countInWindow: number;
  counterDefense: DefensePlayType;
}

/**
 * Exact defensive counter for each scrimmage play (matches simulator.ts counter matrix).
 */
export function getExactCounterDefense(play: OffensePlayType): DefensePlayType {
  switch (play) {
    case 'INSIDE_RUN':
    case 'OUTSIDE_RUN':
      return 'RUN_STOP';
    case 'SHORT_PASS':
    case 'PLAY_ACTION':
      return 'MAN_COVERAGE';
    case 'DEEP_PASS':
      return 'ZONE_COVERAGE';
    default:
      return 'ZONE_COVERAGE';
  }
}

export function isTrackableOffensePlay(play: OffensePlayType): boolean {
  return play !== 'PUNT' && play !== 'FIELD_GOAL';
}

/**
 * Evaluates whether the user's current play call triggers AI Defense Play Recognition:
 * Checks the sliding window of the last 5 offensive plays (last 4 + current play).
 * If the same play appears >= 3 times in that 5-play window, AI Defense recognizes the pattern!
 */
export function evaluatePlayRecognition(
  recentUserPlays: OffensePlayType[],
  currentPlay: OffensePlayType
): PlayRecognitionResult {
  if (!isTrackableOffensePlay(currentPlay)) {
    return {
      recognized: false,
      countInWindow: 0,
      counterDefense: 'ZONE_COVERAGE',
    };
  }

  const lastFour = recentUserPlays.slice(-(PLAY_RECOGNITION_WINDOW - 1));
  const windowPlays = [...lastFour, currentPlay];
  const countInWindow = windowPlays.filter((p) => p === currentPlay).length;

  return {
    recognized: countInWindow >= PLAY_RECOGNITION_THRESHOLD,
    countInWindow,
    counterDefense: getExactCounterDefense(currentPlay),
  };
}

/**
 * Appends a play to the recent play history (keeping the latest 5 non-kick plays).
 */
export function pushRecentUserPlay(
  recentUserPlays: OffensePlayType[],
  play: OffensePlayType
): OffensePlayType[] {
  if (!isTrackableOffensePlay(play)) return recentUserPlays;
  return [...recentUserPlays, play].slice(-PLAY_RECOGNITION_WINDOW);
}

/**
 * Checks if a specific play is currently at risk of triggering Play Recognition on the NEXT call
 * (i.e., already called >= 2 times in the last 4 plays).
 */
export function isPlayAtRecognitionRisk(
  recentUserPlays: OffensePlayType[],
  candidatePlay: OffensePlayType
): boolean {
  return evaluatePlayRecognition(recentUserPlays, candidatePlay).recognized;
}

/**
 * Selects AI defense play factoring in both Play Recognition and Difficulty prediction accuracy.
 */
export function selectAiDefenseWithIntelligence(
  state: MatchState,
  userPlay: OffensePlayType,
  recentUserPlays: OffensePlayType[],
  difficulty: GameDifficulty = DEFAULT_DIFFICULTY,
  rng: RngFn = Math.random
): {
  defensePlay: DefensePlayType;
  recognition: PlayRecognitionResult;
  predictedByDifficulty: boolean;
} {
  const recognition = evaluatePlayRecognition(recentUserPlays, userPlay);

  if (!isTrackableOffensePlay(userPlay)) {
    return {
      defensePlay: chooseAiDefensePlay(state, rng),
      recognition,
      predictedByDifficulty: false,
    };
  }

  if (recognition.recognized) {
    return {
      defensePlay: recognition.counterDefense,
      recognition,
      predictedByDifficulty: false,
    };
  }

  const profile = DIFFICULTY_PROFILES[difficulty];
  if (profile.aiPredictionRate > 0 && rng() < profile.aiPredictionRate) {
    return {
      defensePlay: getExactCounterDefense(userPlay),
      recognition,
      predictedByDifficulty: true,
    };
  }

  return {
    defensePlay: chooseAiDefensePlay(state, rng),
    recognition,
    predictedByDifficulty: false,
  };
}

function oppositeSide(side: TeamSide): TeamSide {
  return side === 'home' ? 'away' : 'home';
}

function addLogTagAndNote(
  logs: PlayLogEntry[],
  tagLabel: string,
  tagType: PlayLogEntry['tags'][number]['type'],
  note: string
): PlayLogEntry[] {
  if (logs.length === 0) return logs;
  const [head, ...rest] = logs;
  const hasTag = head.tags.some((t) => t.label === tagLabel);
  return [
    {
      ...head,
      detail: head.detail.includes(note) ? head.detail : `${head.detail} ${note}`,
      tags: hasTag ? head.tags : [{ label: tagLabel, type: tagType }, ...head.tags],
    },
    ...rest,
  ];
}

/**
 * Executes a user offensive play through untouched simulator.ts while cleanly layering:
 * 1. In-Game AI Defense Play Recognition (recent 5 plays >= 3 repeats -> exact counter,
 *    -20% success rate, TFL / Turnover surge!)
 * 2. Difficulty scaling (All-Pro / Hall of Fame defense prediction, clutch resistance,
 *    and realistic elevated turnover/penalty risk).
 */
export function executeUserOffenseWithRules(params: {
  state: MatchState;
  offensePlay: OffensePlayType;
  recentUserPlays: OffensePlayType[];
  difficulty: GameDifficulty;
  rng?: RngFn;
}): {
  nextState: MatchState;
  nextRecentUserPlays: OffensePlayType[];
  recognized: boolean;
  predictedByDifficulty: boolean;
} {
  const {
    state,
    offensePlay,
    recentUserPlays,
    difficulty,
    rng = Math.random,
  } = params;

  const profile = DIFFICULTY_PROFILES[difficulty];
  const { defensePlay, recognition, predictedByDifficulty } =
    selectAiDefenseWithIntelligence(
      state,
      offensePlay,
      recentUserPlays,
      difficulty,
      rng
    );

  const nextRecentUserPlays = pushRecentUserPlay(recentUserPlays, offensePlay);

  if (!isTrackableOffensePlay(offensePlay)) {
    const nextState = executeScrimmagePlay(state, offensePlay, defensePlay, rng);
    return {
      nextState,
      nextRecentUserPlays,
      recognized: false,
      predictedByDifficulty: false,
    };
  }

  // Clutch resistance bonus on All-Pro / Hall of Fame (Q4 <= 5:00 or Red Zone)
  const isClutchOrRedZone =
    (state.quarter >= 4 && state.clockSeconds <= 300) || state.ballYard >= 80;
  const clutchDefBonus = isClutchOrRedZone ? profile.clutchResistanceBonus : 0;

  // Recognized play adds strong defensive read bonus (+5 DEF) on top of exact counter
  const recognitionDefBonus = recognition.recognized ? 5 : 0;
  const totalDefBonus = clutchDefBonus + recognitionDefBonus;

  // Explicit Play Recognition penalty check (-20% success + TFL / Turnover surge!)
  // Triggered deterministically via rng BEFORE normal play when pattern is heavily spammed:
  if (recognition.recognized) {
    const ambushRoll = rng();
    const isPass =
      offensePlay === 'SHORT_PASS' ||
      offensePlay === 'PLAY_ACTION' ||
      offensePlay === 'DEEP_PASS';

    // 8% immediate read-turnover (INT / Strip Fumble) + 12% immediate Tackle for Loss (-3..-5 yds) = 20% direct ambush
    if (ambushRoll < 0.08) {
      const offSide = state.possession;
      const defSide = oppositeSide(offSide);
      const offTeam = offSide === 'home' ? state.homeTeam : state.awayTeam;
      const defTeam = defSide === 'home' ? state.homeTeam : state.awayTeam;
      const defStartYard = Math.max(20, Math.min(85, 100 - state.ballYard));
      const nextSeq = state.playSequence + 1;
      const nextClock = Math.max(0, state.clockSeconds - 7);
      const nextStats = {
        home: { ...state.stats.home },
        away: { ...state.stats.away },
      };
      nextStats[offSide].playsRun += 1;
      nextStats[offSide].turnovers += 1;
      nextStats[offSide].possessionSeconds += state.clockSeconds - nextClock;

      const logEntry: PlayLogEntry = {
        id: `recog-to-${nextSeq}`,
        quarterLabel: formatQuarter(state.quarter),
        clockLabel: formatClock(nextClock),
        possessionSide: offSide,
        possessionAbbr: offTeam.abbr,
        title: isPass
          ? `작전 간파 인터셉션! (${defTeam.abbr} 완벽 예측)`
          : `작전 간파 펌블 턴오버! (${defTeam.abbr} 볼 탈취)`,
        detail: `[AI 수비 작전 학습!] 최근 5플레이 중 ${recognition.countInWindow}회 반복된 패턴을 ${defTeam.name} 수비가 완벽히 읽어내며 ${isPass ? '패스 경로를 가로챘습니다' : '백필드에서 펌블을 유발했습니다'}! (${defTeam.abbr} ${formatBallSpot(defStartYard)} 시작)`,
        yardsDelta: 0,
        tags: [
          { label: 'PLAY RECOGNIZED', type: 'WARNING' },
          { label: isPass ? 'INTERCEPTION' : 'FUMBLE LOST', type: 'TURNOVER' },
        ],
      };

      const nextState: MatchState = {
        ...state,
        clockSeconds: nextClock,
        clockRunning: false,
        huddleElapsedSeconds: 0,
        huddleMaxSeconds: 0,
        huddleReadySeconds: 0,
        possession: defSide,
        momentumSide: defSide,
        ballYard: defStartYard,
        down: 1,
        yardsToGo: 10,
        noHuddle: false,
        stats: nextStats,
        playSequence: nextSeq,
        logs: [logEntry, ...state.logs].slice(0, 80),
      };
      return {
        nextState,
        nextRecentUserPlays,
        recognized: true,
        predictedByDifficulty: false,
      };
    } else if (ambushRoll < 0.2) {
      // 12% direct Tackle For Loss (-2..-5 yds)
      const tflLoss = 2 + Math.floor(rng() * 4);
      const newYard = Math.max(1, state.ballYard - tflLoss);
      const actualLoss = state.ballYard - newYard;
      const nextDown = state.down + 1;
      const turnoverOnDowns = nextDown > 4;
      const offSide = state.possession;
      const defSide = oppositeSide(offSide);
      const offTeam = offSide === 'home' ? state.homeTeam : state.awayTeam;
      const defTeam = defSide === 'home' ? state.homeTeam : state.awayTeam;
      const nextSeq = state.playSequence + 1;
      const nextClock = Math.max(0, state.clockSeconds - 8);
      const nextStats = {
        home: { ...state.stats.home },
        away: { ...state.stats.away },
      };
      nextStats[offSide].playsRun += 1;
      nextStats[offSide].totalYards -= actualLoss;
      if (isPass) {
        nextStats[offSide].passingYards -= actualLoss;
        nextStats[defSide].sacks += 1;
      } else {
        nextStats[offSide].rushingYards -= actualLoss;
      }
      nextStats[offSide].possessionSeconds += state.clockSeconds - nextClock;

      const defStartYard = Math.max(1, Math.min(99, 100 - newYard));
      const logEntry: PlayLogEntry = {
        id: `recog-tfl-${nextSeq}`,
        quarterLabel: formatQuarter(state.quarter),
        clockLabel: formatClock(nextClock),
        possessionSide: offSide,
        possessionAbbr: offTeam.abbr,
        title: isPass
          ? `작전 간파 색! (-${actualLoss}야드)`
          : `작전 간파 태클 포 로스! (-${actualLoss}야드)`,
        detail: `[AI 수비 작전 학습!] 최근 5플레이 중 ${recognition.countInWindow}회 반복 호출된 작전을 ${defTeam.name} 수비가 미리 읽고 라인 뒤에서 덮쳤습니다!${turnoverOnDowns ? ' (4th 다운 실패 — 턴오버 온 다운스)' : ''}`,
        yardsDelta: -actualLoss,
        tags: [
          { label: 'PLAY RECOGNIZED', type: 'WARNING' },
          { label: isPass ? 'SACK' : 'TFL', type: 'LOSS' },
          { label: `-${actualLoss} YDS`, type: 'LOSS' },
        ],
      };

      const nextState: MatchState = {
        ...state,
        clockSeconds: nextClock,
        clockRunning: !turnoverOnDowns && nextClock > 0,
        huddleElapsedSeconds: 0,
        huddleMaxSeconds: !turnoverOnDowns && nextClock > 0 ? (state.noHuddle ? 10 : 35) : 0,
        huddleReadySeconds: !turnoverOnDowns && nextClock > 0 ? (state.noHuddle ? 10 : 18) : 0,
        possession: turnoverOnDowns ? defSide : offSide,
        momentumSide: turnoverOnDowns ? defSide : state.momentumSide,
        ballYard: turnoverOnDowns ? defStartYard : newYard,
        down: turnoverOnDowns ? 1 : nextDown,
        yardsToGo: turnoverOnDowns ? 10 : state.yardsToGo + actualLoss,
        noHuddle: turnoverOnDowns ? false : state.noHuddle,
        stats: nextStats,
        playSequence: nextSeq,
        logs: [logEntry, ...state.logs].slice(0, 80),
      };
      return {
        nextState,
        nextRecentUserPlays,
        recognized: true,
        predictedByDifficulty: false,
      };
    }
  }

  // All-Pro / Hall of Fame realistic extra penalty/turnover pressure check
  if (profile.userTurnoverPenaltyRisk > 0 && rng() < profile.userTurnoverPenaltyRisk) {
    const pressureRoll = rng();
    const offSide = state.possession;
    const offTeam = offSide === 'home' ? state.homeTeam : state.awayTeam;
    const nextSeq = state.playSequence + 1;

    if (pressureRoll < 0.65) {
      // Realistic offensive holding / false start penalty under heavy All-Pro/HOF pressure
      const penLoss = Math.min(state.ballYard - 1, 5);
      const nextYard = Math.max(1, state.ballYard - penLoss);
      const nextStats = {
        home: { ...state.stats.home },
        away: { ...state.stats.away },
      };
      nextStats[offSide].penalties += 1;
      nextStats[offSide].penaltyYards += penLoss;

      const logEntry: PlayLogEntry = {
        id: `diff-pen-${nextSeq}`,
        quarterLabel: formatQuarter(state.quarter),
        clockLabel: formatClock(state.clockSeconds),
        possessionSide: offSide,
        possessionAbbr: offTeam.abbr,
        title: `FLAG — 압박 속 폴스 스타트 (-${penLoss}야드)`,
        detail: `[${profile.labelEn} 난이도] 상대 수비의 거센 프리-스냅 압박에 공격 라인이 흔들리며 ${penLoss}야드 페널티를 범했습니다.`,
        yardsDelta: -penLoss,
        tags: [
          { label: 'FLAG', type: 'FLAG' },
          { label: profile.labelEn.toUpperCase(), type: 'WARNING' },
          { label: `-${penLoss} YDS`, type: 'LOSS' },
        ],
      };

      return {
        nextState: {
          ...state,
          ballYard: nextYard,
          yardsToGo: state.yardsToGo + penLoss,
          clockRunning: false,
          huddleElapsedSeconds: 0,
          huddleMaxSeconds: 0,
          huddleReadySeconds: 0,
          stats: nextStats,
          playSequence: nextSeq,
          logs: [logEntry, ...state.logs].slice(0, 80),
        },
        nextRecentUserPlays,
        recognized: recognition.recognized,
        predictedByDifficulty,
      };
    }
  }

  // Normal execution via untouched simulator.ts
  let nextState = executeScrimmagePlay(state, offensePlay, defensePlay, rng, {
    defenseOvrBonus: totalDefBonus,
  });

  if (recognition.recognized) {
    nextState = {
      ...nextState,
      logs: addLogTagAndNote(
        nextState.logs,
        'PLAY RECOGNIZED',
        'WARNING',
        `[AI 수비 작전 간파: 최근 5플레이 중 ${recognition.countInWindow}회 반복]`
      ),
    };
  } else if (predictedByDifficulty && (difficulty === 'ALL_PRO' || difficulty === 'HALL_OF_FAME')) {
    nextState = {
      ...nextState,
      logs: addLogTagAndNote(
        nextState.logs,
        `${profile.labelEn.toUpperCase()} READ`,
        'INFO',
        `[${profile.labelEn} AI 수비 전술 예측 적중]`
      ),
    };
  }

  return {
    nextState,
    nextRecentUserPlays,
    recognized: recognition.recognized,
    predictedByDifficulty,
  };
}
