import type { NFLTeam } from '../data/nflTeams';
import {
  formatClock,
  formatQuarter,
  type RngFn,
} from './simulator';
import type {
  LogTagType,
  MatchState,
  OffensePlayType,
  PlayLogEntry,
  TeamSide,
} from './types';

// ============================================================================
// 1. Halftime Locker Room Adjustments (Q3 & Q4 Tactical Directives)
// ============================================================================

export type HalftimeAdjustmentId =
  | 'AIR_ATTACK'
  | 'GROUND_CONTROL'
  | 'BLITZ_PRESSURE'
  | 'STAY_BALANCED';

export interface HalftimeAdjustmentMeta {
  id: HalftimeAdjustmentId;
  orderLabel: string;
  titleKo: string;
  titleEn: string;
  buffSummary: string;
  debuffSummary: string;
  shortBadge: string;
  accentTone: 'sky' | 'emerald' | 'rose' | 'slate';
}

export const HALFTIME_ADJUSTMENTS: HalftimeAdjustmentMeta[] = [
  {
    id: 'AIR_ATTACK',
    orderLabel: '①',
    titleKo: '패스 위주 에어 어택',
    titleEn: 'AIR ATTACK',
    buffSummary: '패스 성공률 +8% · 딥 패스 야드 보너스',
    debuffSummary: '색(Sack) 허용 및 인터셉트 위험 +4%',
    shortBadge: '에어 어택',
    accentTone: 'sky',
  },
  {
    id: 'GROUND_CONTROL',
    orderLabel: '②',
    titleKo: '볼 컨트롤 & 그라인드 런',
    titleEn: 'GROUND CONTROL',
    buffSummary: '러싱 전진 야드 +12% · 클락 소모 증가',
    debuffSummary: '딥 패스 성공률 -15%',
    shortBadge: '그라인드 런',
    accentTone: 'emerald',
  },
  {
    id: 'BLITZ_PRESSURE',
    orderLabel: '③',
    titleKo: '수비 압박 & 블리츠 강화',
    titleEn: 'BLITZ PRESSURE',
    buffSummary: '상대 턴오버 및 색(Sack) 확률 +10%',
    debuffSummary: '상대 딥 패스 빅플레이 허용 확률 증가',
    shortBadge: '블리츠 압박',
    accentTone: 'rose',
  },
  {
    id: 'STAY_BALANCED',
    orderLabel: '④',
    titleKo: '기존 게임플랜 유지',
    titleEn: 'STAY BALANCED',
    buffSummary: '페널티 없이 현재 공수 균형 유지',
    debuffSummary: '디버프 없음',
    shortBadge: '균형 유지',
    accentTone: 'slate',
  },
];

export function getHalftimeAdjustmentMeta(
  id: HalftimeAdjustmentId | null
): HalftimeAdjustmentMeta | null {
  if (!id) return null;
  return HALFTIME_ADJUSTMENTS.find((a) => a.id === id) ?? null;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function updateTopLogWithTag(
  state: MatchState,
  tag: { label: string; type: LogTagType },
  detailSuffix: string,
  titleOverride?: string
): MatchState {
  if (state.logs.length === 0) return state;
  const [head, ...rest] = state.logs;
  const alreadyHasTag = head.tags.some((t) => t.label === tag.label);
  const nextHead: PlayLogEntry = {
    ...head,
    title: titleOverride ?? head.title,
    detail: detailSuffix ? `${head.detail} ${detailSuffix}` : head.detail,
    tags: alreadyHasTag ? head.tags : [tag, ...head.tags],
  };
  return {
    ...state,
    logs: [nextHead, ...rest],
  };
}

/**
 * Applies the coach's selected 2nd-half (Q3-Q4+) Halftime Locker Room Adjustment
 * cleanly on top of untouched simulator.ts play resolution.
 */
export function applyHalftimeAdjustmentToPlay(params: {
  prevState: MatchState;
  nextState: MatchState;
  offensePlay?: OffensePlayType;
  adjustment: HalftimeAdjustmentId | null;
  rng?: RngFn;
}): MatchState {
  const { prevState, nextState, offensePlay, adjustment, rng = Math.random } = params;
  if (!adjustment || adjustment === 'STAY_BALANCED') return nextState;
  if (prevState.quarter < 3 || prevState.phase !== 'REGULAR') return nextState;
  if (nextState.phase === 'FINAL') return nextState;

  const topLog = nextState.logs[0];
  if (!topLog) return nextState;

  const isUserOffensePlay = prevState.possession === prevState.userSide;
  const samePossession =
    nextState.possession === prevState.possession &&
    nextState.phase === 'REGULAR';
  const tags = topLog.tags;
  const isFlag = tags.some((t) => t.type === 'FLAG');
  const isScore = tags.some(
    (t) => t.type === 'TOUCHDOWN' || t.type === 'FIELD_GOAL' || t.type === 'SAFETY'
  );
  const isTurnover = tags.some((t) => t.type === 'TURNOVER');
  const isIncomplete = tags.some((t) => t.type === 'INCOMPLETE');
  const isPassPlay =
    offensePlay === 'SHORT_PASS' ||
    offensePlay === 'PLAY_ACTION' ||
    offensePlay === 'DEEP_PASS' ||
    topLog.title.includes('패스');
  const isDeepPass =
    offensePlay === 'DEEP_PASS' || topLog.title.includes('딥 패스');
  const isRunPlay =
    offensePlay === 'INSIDE_RUN' ||
    offensePlay === 'OUTSIDE_RUN' ||
    topLog.title.includes('런');

  if (isFlag || isScore) return nextState;

  const offSide: TeamSide = prevState.possession;
  const defSide: TeamSide = offSide === 'home' ? 'away' : 'home';

  // ① AIR_ATTACK: Pass completion +8%, Deep Pass yard bonus, BUT Sack & INT risk +4%
  if (adjustment === 'AIR_ATTACK' && isUserOffensePlay && isPassPlay) {
    // 1) Incomplete -> +8% completion conversion
    if (isIncomplete && samePossession && rng() < 0.08) {
      const bonusYds = isDeepPass
        ? 16 + Math.floor(rng() * 11)
        : 6 + Math.floor(rng() * 6);
      const nextBallYard = clamp(prevState.ballYard + bonusYds, 1, 99);
      const actualGain = nextBallYard - prevState.ballYard;
      const gotFirst = actualGain >= prevState.yardsToGo;
      const nextDown = gotFirst ? 1 : prevState.down + 1;
      const nextYtg = gotFirst
        ? Math.min(10, 100 - nextBallYard)
        : Math.max(1, prevState.yardsToGo - actualGain);

      if (nextDown <= 4) {
        const nextStats = {
          ...nextState.stats,
          [offSide]: {
            ...nextState.stats[offSide],
            totalYards: nextState.stats[offSide].totalYards + actualGain,
            passingYards: nextState.stats[offSide].passingYards + actualGain,
            firstDowns:
              nextState.stats[offSide].firstDowns + (gotFirst ? 1 : 0),
          },
        };
        return updateTopLogWithTag(
          {
            ...nextState,
            ballYard: nextBallYard,
            down: nextDown,
            yardsToGo: nextYtg,
            stats: nextStats,
          },
          { label: 'HALFTIME AIR +8%', type: 'GAIN' },
          `[하프타임 에어 어택] 정교한 패스 루트 조정으로 +${actualGain}야드 캐치 성공!`,
          `${isDeepPass ? '딥 패스' : '에어 어택 패스'} 성공 (+${actualGain}Y)`
        );
      }
    }

    // 2) Deep Pass completion -> extra +3~5 yards bonus
    if (
      isDeepPass &&
      !isIncomplete &&
      !isTurnover &&
      samePossession &&
      (topLog.yardsDelta ?? 0) > 0
    ) {
      const extraYds = 3 + Math.floor(rng() * 3);
      const nextBallYard = clamp(nextState.ballYard + extraYds, 1, 99);
      const gained = nextBallYard - nextState.ballYard;
      if (gained > 0) {
        return updateTopLogWithTag(
          {
            ...nextState,
            ballYard: nextBallYard,
            yardsToGo: Math.max(1, nextState.yardsToGo - gained),
            stats: {
              ...nextState.stats,
              [offSide]: {
                ...nextState.stats[offSide],
                totalYards: nextState.stats[offSide].totalYards + gained,
                passingYards: nextState.stats[offSide].passingYards + gained,
              },
            },
          },
          { label: 'AIR BONUS', type: 'GAIN' },
          `[하프타임 에어 어택] 딥 루트 가속으로 추가 +${gained}야드 전진.`
        );
      }
    }

    // 3) +4% Sack or Interception risk
    if (!isTurnover && samePossession && rng() < 0.04) {
      const isInt = rng() < 0.45;
      if (isInt) {
        const flippedBall = clamp(100 - clamp(nextState.ballYard + 6, 15, 95), 5, 90);
        return updateTopLogWithTag(
          {
            ...nextState,
            possession: defSide,
            ballYard: flippedBall,
            down: 1,
            yardsToGo: Math.min(10, 100 - flippedBall),
            clockRunning: false,
            huddleElapsedSeconds: 0,
            huddleMaxSeconds: 0,
            huddleReadySeconds: 0,
            momentumSide: defSide,
            stats: {
              ...nextState.stats,
              [offSide]: {
                ...nextState.stats[offSide],
                turnovers: nextState.stats[offSide].turnovers + 1,
              },
            },
          },
          { label: 'INTERCEPTION', type: 'TURNOVER' },
          '[하프타임 에어 어택 리스크] 무리한 패스 공격이 상대 세컨더리에 읽히며 인터셉트 허용!',
          '패스 인터셉트! 공격권 상실'
        );
      }
      // Sack (-6 yards)
      const sackLoss = 6;
      const nextBallYard = clamp(prevState.ballYard - sackLoss, 2, 99);
      const nextDown = prevState.down + 1;
      if (nextDown <= 4) {
        return updateTopLogWithTag(
          {
            ...nextState,
            ballYard: nextBallYard,
            down: nextDown,
            yardsToGo: prevState.yardsToGo + sackLoss,
            stats: {
              ...nextState.stats,
              [defSide]: {
                ...nextState.stats[defSide],
                sacks: nextState.stats[defSide].sacks + 1,
              },
            },
          },
          { label: 'SACK -6Y', type: 'LOSS' },
          '[하프타임 에어 어택 리스크] 패스 프로텍션 붕괴로 -6야드 색(Sack) 허용!',
          '쿼터백 색(Sack)! (-6Y)'
        );
      }
    }
  }

  // ② GROUND_CONTROL: Rush yards +12%, extra clock burn (+6~9s), BUT Deep Pass -15%
  if (adjustment === 'GROUND_CONTROL' && isUserOffensePlay) {
    if (isRunPlay && samePossession && !isTurnover && (topLog.yardsDelta ?? 0) > 0) {
      const baseGain = topLog.yardsDelta ?? 4;
      const extraRush = Math.max(1, Math.round(baseGain * 0.12));
      const nextBallYard = clamp(nextState.ballYard + extraRush, 1, 99);
      const added = nextBallYard - nextState.ballYard;
      const extraClockBurn = nextState.clockRunning
        ? Math.min(Math.max(0, nextState.clockSeconds - 1), 6 + Math.floor(rng() * 4))
        : 0;
      const nextYtg = Math.max(1, nextState.yardsToGo - added);
      return updateTopLogWithTag(
        {
          ...nextState,
          ballYard: nextBallYard,
          yardsToGo: nextYtg,
          clockSeconds: Math.max(0, nextState.clockSeconds - extraClockBurn),
          stats: {
            ...nextState.stats,
            [offSide]: {
              ...nextState.stats[offSide],
              totalYards: nextState.stats[offSide].totalYards + added,
              rushingYards: nextState.stats[offSide].rushingYards + added,
              possessionSeconds:
                nextState.stats[offSide].possessionSeconds + extraClockBurn,
            },
          },
        },
        { label: `GRIND +${added}Y`, type: 'GAIN' },
        `[하프타임 그라인드 런] 파워 블로킹 +${added}야드 추가 전진${
          extraClockBurn > 0 ? ` · 클락 ${extraClockBurn}초 추가 소모` : ''
        }.`
      );
    }

    if (
      isDeepPass &&
      samePossession &&
      !isIncomplete &&
      !isTurnover &&
      (topLog.yardsDelta ?? 0) > 0 &&
      rng() < 0.15
    ) {
      // Deep pass -15% penalty: turns a completion into an incomplete pass
      const revertedDown = prevState.down + 1;
      if (revertedDown <= 4) {
        const lostGain = topLog.yardsDelta ?? 0;
        return updateTopLogWithTag(
          {
            ...nextState,
            ballYard: prevState.ballYard,
            down: revertedDown,
            yardsToGo: prevState.yardsToGo,
            clockRunning: false,
            stats: {
              ...nextState.stats,
              [offSide]: {
                ...nextState.stats[offSide],
                totalYards: Math.max(0, nextState.stats[offSide].totalYards - lostGain),
                passingYards: Math.max(0, nextState.stats[offSide].passingYards - lostGain),
              },
            },
          },
          { label: 'INCOMPLETE', type: 'INCOMPLETE' },
          '[하프타임 그라인드 런 페널티] 러싱 집중 운용 여파로 딥 패스 타이밍 불발.',
          '딥 패스 불완전 (그라인드 런 페널티)'
        );
      }
    }
  }

  // ③ BLITZ_PRESSURE: On user defense, +10% opponent turnover/sack, BUT higher opp deep big play risk (+8%)
  if (adjustment === 'BLITZ_PRESSURE' && !isUserOffensePlay && samePossession) {
    if (!isTurnover && rng() < 0.1) {
      const forceTurnover = rng() < 0.42;
      if (forceTurnover) {
        const flippedBall = clamp(100 - nextState.ballYard, 10, 90);
        return updateTopLogWithTag(
          {
            ...nextState,
            possession: defSide,
            ballYard: flippedBall,
            down: 1,
            yardsToGo: Math.min(10, 100 - flippedBall),
            clockRunning: false,
            huddleElapsedSeconds: 0,
            huddleMaxSeconds: 0,
            huddleReadySeconds: 0,
            momentumSide: defSide,
            stats: {
              ...nextState.stats,
              [offSide]: {
                ...nextState.stats[offSide],
                turnovers: nextState.stats[offSide].turnovers + 1,
              },
            },
          },
          { label: 'BLITZ TURNOVER!', type: 'TURNOVER' },
          '[하프타임 블리츠 압박] 맹렬한 패스 러시가 상대 QB 실수를 유발해 턴오버 탈취!',
          '블리츠 압박 턴오버 탈취!'
        );
      }
      // Force Sack (-7Y)
      const sackLoss = 7;
      const nextBallYard = clamp(prevState.ballYard - sackLoss, 2, 99);
      const nextDown = prevState.down + 1;
      if (nextDown <= 4) {
        return updateTopLogWithTag(
          {
            ...nextState,
            ballYard: nextBallYard,
            down: nextDown,
            yardsToGo: prevState.yardsToGo + sackLoss,
            stats: {
              ...nextState.stats,
              [defSide]: {
                ...nextState.stats[defSide],
                sacks: nextState.stats[defSide].sacks + 1,
              },
            },
          },
          { label: 'BLITZ SACK -7Y', type: 'LOSS' },
          '[하프타임 블리츠 압박] 헤비 블리츠가 상대 QB를 그대로 덮쳐 -7야드 색(Sack)!',
          '수비 블리츠 색(Sack)! (-7Y)'
        );
      }
    } else if (!isTurnover && isPassPlay && rng() < 0.08) {
      // Exposed secondary surrenders opponent big deep play (+14~22 yards)
      const bigGain = 14 + Math.floor(rng() * 9);
      const nextBallYard = clamp(nextState.ballYard + bigGain, 1, 98);
      const added = nextBallYard - nextState.ballYard;
      if (added > 0) {
        return updateTopLogWithTag(
          {
            ...nextState,
            ballYard: nextBallYard,
            down: 1,
            yardsToGo: Math.min(10, 100 - nextBallYard),
            stats: {
              ...nextState.stats,
              [offSide]: {
                ...nextState.stats[offSide],
                totalYards: nextState.stats[offSide].totalYards + added,
                passingYards: nextState.stats[offSide].passingYards + added,
                firstDowns: nextState.stats[offSide].firstDowns + 1,
              },
            },
          },
          { label: 'BLITZ EXPOSED', type: 'WARNING' },
          `[블리츠 리스크] 뒷공간 커버리지 노출로 상대 딥 패스 빅플레이(+${added}야드) 허용!`
        );
      }
    }
  }

  return nextState;
}

// ============================================================================
// 2. Starter Injury & Injured Reserve (IR) System
// ============================================================================

export type StarterUnit = 'OFF' | 'DEF';
export type InjuryWeeklyDecision = 'REST' | 'FORCE_RETURN';

export interface InjuredStarter {
  id: string;
  playerName: string;
  position: 'QB' | 'RB' | 'WR' | 'OL' | 'EDGE' | 'LB' | 'CB';
  unit: StarterUnit;
  injuryName: string;
  weeksRemaining: number;
  ovrPenalty: 2 | 3;
  incurredWeek: number;
  decisionThisWeek?: InjuryWeeklyDecision;
  reInjuredCount?: number;
}

interface InjuryPositionTemplate {
  position: InjuredStarter['position'];
  unit: StarterUnit;
  roleLabelKo: string;
  ovrPenalty: 2 | 3;
  injuries: string[];
  defaultNames: string[];
}

const INJURY_TEMPLATES: InjuryPositionTemplate[] = [
  {
    position: 'QB',
    unit: 'OFF',
    roleLabelKo: '주전 쿼터백',
    ovrPenalty: 3,
    injuries: ['어깨 타박상', '갈비뼈 경미한 염좌', '발목 염좌'],
    defaultNames: ['주전 QB', '프랜차이즈 QB'],
  },
  {
    position: 'RB',
    unit: 'OFF',
    roleLabelKo: '주전 러닝백',
    ovrPenalty: 2,
    injuries: ['햄스트링 긴장', '무릎 타박상', '발목 염좌'],
    defaultNames: ['주전 RB', '에이스 러닝백'],
  },
  {
    position: 'WR',
    unit: 'OFF',
    roleLabelKo: '주전 와이드 리시버',
    ovrPenalty: 2,
    injuries: ['햄스트링 염좌', '종아리 근육통', '손가락 염좌'],
    defaultNames: ['WR1 에이스', '주전 리시버'],
  },
  {
    position: 'EDGE',
    unit: 'DEF',
    roleLabelKo: '주전 엣지 러셔',
    ovrPenalty: 3,
    injuries: ['어깨 염좌', '사타구니 근육 긴장', '무릎 타박상'],
    defaultNames: ['주전 엣지 러셔', '디펜시브 캡틴'],
  },
  {
    position: 'CB',
    unit: 'DEF',
    roleLabelKo: '주전 코너백',
    ovrPenalty: 2,
    injuries: ['햄스트링 긴장', '발목 염좌', '둔부 타박상'],
    defaultNames: ['셧다운 코너백', '주전 CB1'],
  },
  {
    position: 'LB',
    unit: 'DEF',
    roleLabelKo: '주전 라인배커',
    ovrPenalty: 2,
    injuries: ['갈비뼈 타박상', '무릎 염좌', '어깨 타박상'],
    defaultNames: ['미들 라인배커', '주전 LB'],
  },
];

export const BIG_HIT_INJURY_CHANCE = 0.025; // ~2.5% on big hits (sack, fumble, hard tackle)
export const FORCE_RETURN_REINJURY_CHANCE = 0.38; // 38% setback risk when rushing back early

/**
 * Checks whether the latest play contained a Big Hit (Sack, Fumble, or Hard Tackle / TFL)
 * and rolls ~2.5% probability for a minor starter injury (1~3 weeks out).
 */
export function maybeTriggerBigHitInjury(params: {
  prevState: MatchState;
  nextState: MatchState;
  existingInjuries: InjuredStarter[];
  keyPlayerNames?: { qb?: string; skill?: string; defense?: string };
  rng?: RngFn;
  forceTrigger?: boolean;
}): { state: MatchState; newInjury: InjuredStarter | null } {
  const {
    prevState,
    nextState,
    existingInjuries,
    keyPlayerNames,
    rng = Math.random,
    forceTrigger = false,
  } = params;

  if (nextState.logs.length === 0) return { state: nextState, newInjury: null };
  // Cap active injuries to 2 at once so roster doesn't spiral unrealistically
  if (existingInjuries.length >= 2) return { state: nextState, newInjury: null };

  const topLog = nextState.logs[0];
  const isBigHit =
    forceTrigger ||
    topLog.title.includes('색') ||
    topLog.title.toUpperCase().includes('SACK') ||
    topLog.title.includes('펌블') ||
    topLog.title.toUpperCase().includes('FUMBLE') ||
    topLog.tags.some(
      (t) =>
        t.label.includes('SACK') ||
        t.label.includes('FUMBLE') ||
        t.type === 'LOSS'
    ) ||
    (topLog.yardsDelta !== undefined && topLog.yardsDelta <= -2);

  if (!isBigHit) return { state: nextState, newInjury: null };
  if (!forceTrigger && rng() >= BIG_HIT_INJURY_CHANCE) {
    return { state: nextState, newInjury: null };
  }

  const userWasOffense = prevState.possession === prevState.userSide;
  const preferredUnit: StarterUnit = userWasOffense ? 'OFF' : 'DEF';
  const occupiedPositions = new Set(existingInjuries.map((i) => i.position));
  const candidates = INJURY_TEMPLATES.filter(
    (t) => t.unit === preferredUnit && !occupiedPositions.has(t.position)
  );
  const pool =
    candidates.length > 0
      ? candidates
      : INJURY_TEMPLATES.filter((t) => !occupiedPositions.has(t.position));
  if (pool.length === 0) return { state: nextState, newInjury: null };

  const tpl = pool[Math.floor(rng() * pool.length)];
  const injuryName = tpl.injuries[Math.floor(rng() * tpl.injuries.length)];
  const weeksRemaining = 1 + Math.floor(rng() * 3); // 1~3 weeks

  let playerName = tpl.defaultNames[0];
  if (tpl.position === 'QB' && keyPlayerNames?.qb) {
    playerName = keyPlayerNames.qb;
  } else if ((tpl.position === 'RB' || tpl.position === 'WR') && keyPlayerNames?.skill) {
    playerName = keyPlayerNames.skill;
  } else if (tpl.unit === 'DEF' && keyPlayerNames?.defense) {
    playerName = keyPlayerNames.defense;
  } else {
    const userTeam =
      nextState.userSide === 'home' ? nextState.homeTeam : nextState.awayTeam;
    playerName = `${userTeam.abbr} ${tpl.roleLabelKo}`;
  }

  const newInjury: InjuredStarter = {
    id: `inj-${nextState.seasonWeek ?? 1}-${tpl.position}-${Math.floor(rng() * 10000)}`,
    playerName,
    position: tpl.position,
    unit: tpl.unit,
    injuryName,
    weeksRemaining,
    ovrPenalty: tpl.ovrPenalty,
    incurredWeek: nextState.seasonWeek ?? 1,
    decisionThisWeek: 'REST',
    reInjuredCount: 0,
  };

  // Apply immediate in-game OVR reduction on the user's team for the remainder of the game
  const applyUnitPenalty = (team: NFLTeam): NFLTeam => ({
    ...team,
    offenseRating:
      newInjury.unit === 'OFF'
        ? Math.max(70, team.offenseRating - newInjury.ovrPenalty)
        : team.offenseRating,
    defenseRating:
      newInjury.unit === 'DEF'
        ? Math.max(70, team.defenseRating - newInjury.ovrPenalty)
        : team.defenseRating,
  });

  const nextHomeTeam =
    nextState.userSide === 'home'
      ? applyUnitPenalty(nextState.homeTeam)
      : nextState.homeTeam;
  const nextAwayTeam =
    nextState.userSide === 'away'
      ? applyUnitPenalty(nextState.awayTeam)
      : nextState.awayTeam;

  const updatedState = updateTopLogWithTag(
    {
      ...nextState,
      homeTeam: nextHomeTeam,
      awayTeam: nextAwayTeam,
    },
    { label: '🚑 INJURY ALERT', type: 'WARNING' },
    `[🚑 부상 경보] 빅 히트 여파로 ${newInjury.playerName}(${newInjury.position}) ${newInjury.injuryName} 발생 — 예상 결장 ${newInjury.weeksRemaining}주 (${newInjury.unit} -${newInjury.ovrPenalty}).`
  );

  return { state: updatedState, newInjury };
}

/**
 * Computes active OFF/DEF OVR penalties from the user's IR list.
 * Players cleared via FORCE_RETURN do not incur OVR penalties this week.
 */
export function getInjuryOvrPenalties(
  injuries?: InjuredStarter[]
): { offPenalty: number; defPenalty: number } {
  if (!injuries || injuries.length === 0) {
    return { offPenalty: 0, defPenalty: 0 };
  }
  let offPenalty = 0;
  let defPenalty = 0;
  for (const inj of injuries) {
    if (inj.weeksRemaining <= 0) continue;
    if (inj.decisionThisWeek === 'FORCE_RETURN') continue;
    if (inj.unit === 'OFF') offPenalty += inj.ovrPenalty;
    else defPenalty += inj.ovrPenalty;
  }
  return {
    offPenalty: Math.min(6, offPenalty),
    defPenalty: Math.min(6, defPenalty),
  };
}

/**
 * Resolves IR countdown & re-injury risk after a week or playoff round completes.
 */
export function advanceInjuriesAfterWeek(
  injuries: InjuredStarter[] | undefined,
  rng: RngFn = Math.random
): { nextInjuries: InjuredStarter[]; summary: string | null } {
  if (!injuries || injuries.length === 0) {
    return { nextInjuries: [], summary: null };
  }

  const nextInjuries: InjuredStarter[] = [];
  const notes: string[] = [];

  for (const inj of injuries) {
    if (inj.decisionThisWeek === 'FORCE_RETURN') {
      if (rng() < FORCE_RETURN_REINJURY_CHANCE) {
        const addedWeeks = 2 + Math.floor(rng() * 2); // +2~3 weeks setback
        nextInjuries.push({
          ...inj,
          weeksRemaining: Math.min(5, inj.weeksRemaining + addedWeeks),
          ovrPenalty: 3,
          decisionThisWeek: 'REST',
          reInjuredCount: (inj.reInjuredCount ?? 0) + 1,
        });
        notes.push(
          `⚠️ ${inj.playerName}(${inj.position}) 조기 복귀 강행 중 재부상! 결장 기간 +${addedWeeks}주 연장`
        );
      } else {
        const rem = inj.weeksRemaining - 1;
        if (rem <= 0) {
          notes.push(`✅ ${inj.playerName}(${inj.position}) 투혼 출전 성공 및 부상 완치!`);
        } else {
          nextInjuries.push({
            ...inj,
            weeksRemaining: rem,
            decisionThisWeek: 'REST',
          });
          notes.push(
            `💪 ${inj.playerName}(${inj.position}) 부상 투혼 소화 (잔여 회복 ${rem}주)`
          );
        }
      }
    } else {
      const rem = inj.weeksRemaining - 1;
      if (rem <= 0) {
        notes.push(`✅ ${inj.playerName}(${inj.position}) 완벽 회복 후 주전 복귀!`);
      } else {
        nextInjuries.push({
          ...inj,
          weeksRemaining: rem,
          decisionThisWeek: 'REST',
        });
      }
    }
  }

  return {
    nextInjuries,
    summary: notes.length > 0 ? notes.join(' · ') : null,
  };
}

/**
 * Small realistic injury roll (~5%) during simulated regular-season weeks
 * so IR management still comes into play when simulating weeks.
 */
export function rollSimWeekInjury(params: {
  existingInjuries: InjuredStarter[];
  week: number;
  teamAbbr: string;
  keyPlayerNames?: { qb?: string; skill?: string; defense?: string };
  rng?: RngFn;
}): InjuredStarter | null {
  const { existingInjuries, week, teamAbbr, keyPlayerNames, rng = Math.random } = params;
  if (existingInjuries.length >= 2) return null;
  if (rng() >= 0.055) return null;

  const occupied = new Set(existingInjuries.map((i) => i.position));
  const pool = INJURY_TEMPLATES.filter((t) => !occupied.has(t.position));
  if (pool.length === 0) return null;

  const tpl = pool[Math.floor(rng() * pool.length)];
  const injuryName = tpl.injuries[Math.floor(rng() * tpl.injuries.length)];
  const weeksRemaining = 1 + Math.floor(rng() * 3);

  let playerName = `${teamAbbr} ${tpl.roleLabelKo}`;
  if (tpl.position === 'QB' && keyPlayerNames?.qb) playerName = keyPlayerNames.qb;
  else if ((tpl.position === 'RB' || tpl.position === 'WR') && keyPlayerNames?.skill)
    playerName = keyPlayerNames.skill;
  else if (tpl.unit === 'DEF' && keyPlayerNames?.defense)
    playerName = keyPlayerNames.defense;

  return {
    id: `inj-sim-w${week}-${tpl.position}-${Math.floor(rng() * 10000)}`,
    playerName,
    position: tpl.position,
    unit: tpl.unit,
    injuryName,
    weeksRemaining,
    ovrPenalty: tpl.ovrPenalty,
    incurredWeek: week,
    decisionThisWeek: 'REST',
    reInjuredCount: 0,
  };
}

// ============================================================================
// 3. Division Rivalry Badge & Away Crowd Noise Penalty System
// ============================================================================

export function isDivisionRivalryMatchup(
  homeTeam: NFLTeam,
  awayTeam: NFLTeam
): boolean {
  return (
    homeTeam.conference === awayTeam.conference &&
    homeTeam.division === awayTeam.division
  );
}

export interface CrowdNoiseStatus {
  active: boolean;
  affectedSide: TeamSide | null;
  intensity: 'NONE' | 'HIGH' | 'DEAFENING';
  reasonLabel: string;
  isHighRiskSnap: boolean; // true on 3rd/4th down or No-Huddle
}

/**
 * Determines whether 🔊 CROWD NOISE affects the current offensive snap:
 * - Never active at a neutral site (Super Bowl).
 * - Always applies to the AWAY offense when:
 *   (a) User is AWAY: active in Playoff / Division Rivalry / hostile road games (intensity DEAFENING in Playoff/Rivalry)
 *   (b) User is HOME: active against opponent AI offense whenever User's Fan Support >= 80% (home roar!)
 */
export function evaluateCrowdNoiseStatus(params: {
  state: MatchState;
  userFanSupport?: number;
  isDivisionRivalry?: boolean;
}): CrowdNoiseStatus {
  const { state, userFanSupport = 65, isDivisionRivalry } = params;

  if (state.neutralSite || state.phase !== 'REGULAR') {
    return {
      active: false,
      affectedSide: null,
      intensity: 'NONE',
      reasonLabel: '',
      isHighRiskSnap: false,
    };
  }

  const divRivalry =
    isDivisionRivalry ?? isDivisionRivalryMatchup(state.homeTeam, state.awayTeam);
  const isPlayoff = Boolean(state.isPlayoff);
  const isCampusGameday = Boolean(state.cfbIsCampusGameday);
  // Campus GameDay maximizes home crowd noise — triggers even on 2nd down!
  const isHighRiskSnap = isCampusGameday
    ? state.down >= 2 || state.noHuddle
    : state.down >= 3 || state.noHuddle;

  // Crowd Noise ALWAYS affects the AWAY team's offense when they have the ball
  if (state.possession !== 'away') {
    return {
      active: false,
      affectedSide: null,
      intensity: 'NONE',
      reasonLabel: '',
      isHighRiskSnap,
    };
  }

  // 📺 CAMPUS GAMEDAY (Top 10 vs Top 10): Maximized DEAFENING crowd noise regardless of userSide!
  if (isCampusGameday) {
    return {
      active: true,
      affectedSide: 'away',
      intensity: 'DEAFENING',
      reasonLabel:
        state.userSide === 'home'
          ? '📺 CAMPUS GAMEDAY 홈 초고음량 함성 (상대 공격 극강 교란)'
          : '📺 CAMPUS GAMEDAY 원정 초고음량 관중 소음 (2nd~4th 다운 위험)',
      isHighRiskSnap,
    };
  }

  if (state.userSide === 'away') {
    // User is playing on the road!
    const deafening = isPlayoff || divRivalry || Boolean(state.cfbRivalryName);
    return {
      active: true,
      affectedSide: 'away',
      intensity: deafening ? 'DEAFENING' : 'HIGH',
      reasonLabel: isPlayoff
        ? '플레이오프 원정 극강 관중 소음'
        : state.cfbRivalryName
          ? `${state.cfbRivalryName} 원정 광란의 관중 소음`
          : divRivalry
            ? '디비전 라이벌 원정 관중 소음'
            : `${state.homeTeam.abbr} 원정 관중 소음`,
      isHighRiskSnap,
    };
  }

  // User is HOME -> if Fan Support >= 80%, our roaring home crowd disrupts the opponent AI offense!
  if (userFanSupport >= 80) {
    const deafening = isPlayoff || divRivalry || Boolean(state.cfbRivalryName) || userFanSupport >= 92;
    return {
      active: true,
      affectedSide: 'away',
      intensity: deafening ? 'DEAFENING' : 'HIGH',
      reasonLabel: `홈 팬 민심 ${userFanSupport}% 광란의 함성 (상대 공격 교란)`,
      isHighRiskSnap,
    };
  }

  return {
    active: false,
    affectedSide: null,
    intensity: 'NONE',
    reasonLabel: '',
    isHighRiskSnap,
  };
}

/**
 * Applies Away Crowd Noise disruption (False Start or Pass Miss) on 3rd/4th down
 * or No-Huddle offense without modifying simulator.ts.
 */
export function applyCrowdNoiseToPlay(params: {
  prevState: MatchState;
  nextState: MatchState;
  offensePlay?: OffensePlayType;
  userFanSupport?: number;
  isDivisionRivalry?: boolean;
  rng?: RngFn;
}): { state: MatchState; triggered: 'NONE' | 'FALSE_START' | 'PASS_MISS' } {
  const {
    prevState,
    nextState,
    offensePlay,
    userFanSupport = 65,
    isDivisionRivalry,
    rng = Math.random,
  } = params;

  if (prevState.phase !== 'REGULAR' || nextState.phase === 'FINAL') {
    return { state: nextState, triggered: 'NONE' };
  }

  const noise = evaluateCrowdNoiseStatus({
    state: prevState,
    userFanSupport,
    isDivisionRivalry,
  });

  if (!noise.active || !noise.isHighRiskSnap) {
    return { state: nextState, triggered: 'NONE' };
  }

  // Skip kick plays (punt/FG) or already-flagged plays
  if (offensePlay === 'PUNT' || offensePlay === 'FIELD_GOAL') {
    return { state: nextState, triggered: 'NONE' };
  }

  const topLog = nextState.logs[0];
  if (!topLog) return { state: nextState, triggered: 'NONE' };
  const alreadyFlagged = topLog.tags.some((t) => t.type === 'FLAG');
  if (alreadyFlagged) return { state: nextState, triggered: 'NONE' };

  const offSide: TeamSide = prevState.possession;
  const offTeam = offSide === 'home' ? prevState.homeTeam : prevState.awayTeam;

  // False Start probability: 8% HIGH, 11% DEAFENING, 15% on Campus GameDay!
  const gamedayBoost = prevState.cfbIsCampusGameday ? 0.04 : 0;
  const falseStartChance =
    (noise.intensity === 'DEAFENING' ? 0.11 : 0.08) + gamedayBoost;
  if (rng() < falseStartChance) {
    const penaltyYds = Math.min(5, Math.max(1, prevState.ballYard - 1));
    const nextBallYard = Math.max(1, prevState.ballYard - penaltyYds);
    const nextYtg = prevState.yardsToGo + penaltyYds;
    const falseStartLog: PlayLogEntry = {
      id: `noise-fs-${nextState.playSequence + 1}`,
      quarterLabel: formatQuarter(prevState.quarter),
      clockLabel: formatClock(prevState.clockSeconds),
      possessionSide: offSide,
      possessionAbbr: offTeam.abbr,
      title: `🔊 원정 소음 폴스 스타트! (${offTeam.abbr} -${penaltyYds}Y)`,
      detail: `${noise.reasonLabel} 때문에 스냅 카운트가 엇갈리며 폴스 스타트 반칙! ${prevState.down}다운 & ${nextYtg}로 후퇴합니다.`,
      yardsDelta: -penaltyYds,
      tags: [
        { label: '🔊 CROWD NOISE', type: 'WARNING' },
        { label: `FALSE START -${penaltyYds}Y`, type: 'FLAG' },
      ],
    };

    return {
      triggered: 'FALSE_START',
      state: {
        ...prevState,
        ballYard: nextBallYard,
        yardsToGo: nextYtg,
        clockRunning: false,
        huddleElapsedSeconds: 0,
        huddleMaxSeconds: 0,
        huddleReadySeconds: 0,
        playSequence: nextState.playSequence + 1,
        stats: {
          ...prevState.stats,
          [offSide]: {
            ...prevState.stats[offSide],
            penalties: prevState.stats[offSide].penalties + 1,
            penaltyYards: prevState.stats[offSide].penaltyYards + penaltyYds,
          },
        },
        logs: [falseStartLog, ...prevState.logs].slice(0, 80),
        lastAnimation: {
          ...(nextState.lastAnimation ?? prevState.lastAnimation ?? {
            id: nextState.playSequence + 1,
            playType: offensePlay ?? 'SHORT_PASS',
            offenseSide: offSide,
            direction: offSide === 'away' ? 1 : -1,
            startBallX: 10 + prevState.ballYard,
            endBallX: 10 + nextBallYard,
            isPass: false,
            isKick: false,
            actors: [],
            ballPath: {
              start: { x: 10 + prevState.ballYard, y: 50 },
              mid: { x: 10 + nextBallYard, y: 50 },
              end: { x: 10 + nextBallYard, y: 50 },
            },
            headline: '',
            subline: '',
            tone: 'flag',
          }),
          id: nextState.playSequence + 1,
          headline: `🔊 FALSE START (-${penaltyYds}Y)`,
          subline: `${noise.reasonLabel} · 스냅 미스`,
          tone: 'flag',
        },
      },
    };
  }

  // Pass Miss probability: 7% HIGH, 10% DEAFENING on pass plays that otherwise succeeded without TD/TO
  const isPassPlay =
    offensePlay === 'SHORT_PASS' ||
    offensePlay === 'PLAY_ACTION' ||
    offensePlay === 'DEEP_PASS' ||
    topLog.title.includes('패스');
  const isCompletedPass =
    isPassPlay &&
    nextState.possession === prevState.possession &&
    nextState.phase === 'REGULAR' &&
    !topLog.tags.some(
      (t) =>
        t.type === 'INCOMPLETE' ||
        t.type === 'TURNOVER' ||
        t.type === 'TOUCHDOWN'
    ) &&
    (topLog.yardsDelta ?? 0) > 0;

  const passMissChance = noise.intensity === 'DEAFENING' ? 0.1 : 0.07;
  if (isCompletedPass && rng() < passMissChance) {
    const nextDown = prevState.down + 1;
    if (nextDown <= 4) {
      const lostYds = topLog.yardsDelta ?? 0;
      const updated = updateTopLogWithTag(
        {
          ...nextState,
          ballYard: prevState.ballYard,
          down: nextDown,
          yardsToGo: prevState.yardsToGo,
          clockRunning: false,
          stats: {
            ...nextState.stats,
            [offSide]: {
              ...nextState.stats[offSide],
              totalYards: Math.max(0, nextState.stats[offSide].totalYards - lostYds),
              passingYards: Math.max(0, nextState.stats[offSide].passingYards - lostYds),
            },
          },
        },
        { label: '🔊 CROWD NOISE', type: 'WARNING' },
        `[🔊 원정 관중 소음] ${noise.reasonLabel} 속 오더블 소통 실패로 패스 미스!`,
        '🔊 관중 소음 패스 미스! (불완전)'
      );
      return { state: updated, triggered: 'PASS_MISS' };
    }
  }

  return { state: nextState, triggered: 'NONE' };
}
