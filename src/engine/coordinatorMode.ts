import { ALL_CFB_TEAMS, getCfbTeamById } from '../data/cfbTeams';
import { NFL_TEAMS, getTeamById } from '../data/nflTeams';
import { executeScrimmagePlay, type RngFn } from './simulator';
import type {
  DefensePlayType,
  MatchState,
  OffensePlayType,
  PlayLogEntry,
} from './types';

export type CoachCareerRole = 'HC' | 'OC' | 'DC';

export type OcGameplanId =
  | 'RED_ZONE_FOCUS'
  | 'TWO_MIN_PASS_TEMPO'
  | 'POWER_RUN_BLOCKING';

export type DcGameplanId =
  | 'TURNOVER_HUNT'
  | 'RUN_DEF_TFL'
  | 'THIRD_DOWN_RUSH';

export type CoordinatorGameplanId = OcGameplanId | DcGameplanId;

export type SignatureCallType = 'FLEA_FLICKER' | 'DISGUISED_BLITZ';

export interface CoordinatorGameplanOption {
  id: CoordinatorGameplanId;
  role: 'OC' | 'DC';
  shortLabel: string;
  title: string;
  effectBadge: string;
  description: string;
}

export interface CoordinatorStaffChoice {
  id: string;
  label: string;
  sublabel: string;
  focusLabel: string;
  signatureCall: SignatureCallType;
  coachReply: string;
}

export interface CoordinatorStaffMeeting {
  week: number;
  seasonYear: number;
  role: 'OC' | 'DC';
  opponentName: string;
  opponentAbbr: string;
  opponentOvr: number;
  hcName: string;
  headline: string;
  dialogue: string;
  choices: [CoordinatorStaffChoice, CoordinatorStaffChoice];
}

export interface CoordinatorWeeklyGameplanRecord {
  week: number;
  seasonYear: number;
  planId: CoordinatorGameplanId;
}

export interface CoordinatorWeeklyStaffRecord {
  week: number;
  seasonYear: number;
  choiceId: string;
  focusLabel: string;
  signatureCall: SignatureCallType;
  coachReply: string;
}

export interface HcPromotionOffer {
  teamId: string;
  teamName: string;
  teamAbbr: string;
  primaryColor: string;
  secondaryColor: string;
  league: 'NFL' | 'CFB';
  conferenceLabel: string;
  offenseRating: number;
  defenseRating: number;
  isInternalPromotion: boolean;
  offerTier: 'INTERNAL' | 'REBUILD' | 'CONTENDER' | 'ELITE';
  pitch: string;
}

export interface CoordinatorSeasonEval {
  seasonYear: number;
  role: 'OC' | 'DC';
  unitStatLabel: string;
  unitStatValue: string;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  previousReputation: number;
  reputationDelta: number;
  newReputation: number;
  summary: string;
  hcOffers: HcPromotionOffer[];
}

export interface CoordinatorCareerState {
  role: CoachCareerRole;
  reputation: number; // 0..100
  seasonsAsCoordinator: number;
  promotedYear?: number | null;
  promotedFromRole?: 'OC' | 'DC' | null;
  weeklyGameplan?: CoordinatorWeeklyGameplanRecord | null;
  weeklyStaffMeeting?: CoordinatorWeeklyStaffRecord | null;
  lastSeasonEval?: CoordinatorSeasonEval | null;
}

export interface HcClutchConsultPrompt {
  triggerKey: string;
  situationType: 'FOURTH_DOWN' | 'TWO_MIN_CLUTCH';
  role: 'OC' | 'DC';
  badge: string;
  hcMessage: string;
  aggressiveLabel: string;
  aggressiveHint: string;
  conservativeLabel: string;
  conservativeHint: string;
  recommendedConservativePlay?: OffensePlayType;
}

export const INITIAL_COORDINATOR_REPUTATION = 38;

export const OC_GAMEPLAN_OPTIONS: CoordinatorGameplanOption[] = [
  {
    id: 'RED_ZONE_FOCUS',
    role: 'OC',
    shortLabel: '레드존 집중',
    title: '레드존 집중 훈련 (+10%)',
    effectBadge: 'RZ 성공률 +10%',
    description:
      '상대 20야드 이내 레드존 공격 시 성공률과 터치다운 전환 보너스(+10%)를 부여합니다.',
  },
  {
    id: 'TWO_MIN_PASS_TEMPO',
    role: 'OC',
    shortLabel: '2분 패스 템포',
    title: '2분 드릴 · 패스 템포 강화',
    effectBadge: '패스 +2~5YD · 2분 버프',
    description:
      '패스 성공률과 획득 야드를 끌어올리고, 전/후반 2분 클러치 타임에 추가 보정을 적용합니다.',
  },
  {
    id: 'POWER_RUN_BLOCKING',
    role: 'OC',
    shortLabel: '파워 런 블로킹',
    title: '파워 런 블로킹 강화',
    effectBadge: '러싱 +2~4YD · 숏야드↑',
    description:
      '오펜시브 라인 푸시를 강화해 러싱 야드(+2~4yd)와 숏야드 퍼스트다운 전환율을 높입니다.',
  },
];

export const DC_GAMEPLAN_OPTIONS: CoordinatorGameplanOption[] = [
  {
    id: 'TURNOVER_HUNT',
    role: 'DC',
    shortLabel: '턴오버 유도',
    title: '턴오버 · 인터셉트 유도 (+6%)',
    effectBadge: 'INT/펌블 +6%',
    description:
      '상대 패스/볼 핸들링을 집요하게 공략해 인터셉트 및 턴오버 유발 확률(+6%)을 높입니다.',
  },
  {
    id: 'RUN_DEF_TFL',
    role: 'DC',
    shortLabel: '런 디펜스 TFL',
    title: '런 디펜스 · TFL 강화',
    effectBadge: '러싱 -2~3YD · TFL↑',
    description:
      '프론트 세븐의 갭 컨트롤을 강화해 상대 러싱을 억제하고 로스 태클(TFL)을 유발합니다.',
  },
  {
    id: 'THIRD_DOWN_RUSH',
    role: 'DC',
    shortLabel: '3rd 다운 러시',
    title: '3rd 다운 패스 러시 강화',
    effectBadge: '3rd 다운 색·압박↑',
    description:
      '3rd 다운 머니 다운에서 패스 러시 압박을 극대화해 색(Sack)과 펀트 유도를 강화합니다.',
  },
];

export function clampReputation(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function createInitialCoordinatorState(
  role: CoachCareerRole = 'HC'
): CoordinatorCareerState {
  return {
    role,
    reputation: role === 'HC' ? 100 : INITIAL_COORDINATOR_REPUTATION,
    seasonsAsCoordinator: 0,
    promotedYear: null,
    promotedFromRole: null,
    weeklyGameplan: null,
    weeklyStaffMeeting: null,
    lastSeasonEval: null,
  };
}

export function getEffectiveCoachRole(
  coordinator?: CoordinatorCareerState | null
): CoachCareerRole {
  return coordinator?.role ?? 'HC';
}

export function isCoordinatorRole(
  role: CoachCareerRole
): role is 'OC' | 'DC' {
  return role === 'OC' || role === 'DC';
}

export function getRoleShortLabel(role: CoachCareerRole): string {
  if (role === 'OC') return 'OC';
  if (role === 'DC') return 'DC';
  return 'HC';
}

export function getRoleKoreanTitle(role: CoachCareerRole): string {
  if (role === 'OC') return '공격 코디네이터 (OC)';
  if (role === 'DC') return '수비 코디네이터 (DC)';
  return '헤드코치 (HC)';
}

export function getGameplanOptionsForRole(
  role: 'OC' | 'DC'
): CoordinatorGameplanOption[] {
  return role === 'OC' ? OC_GAMEPLAN_OPTIONS : DC_GAMEPLAN_OPTIONS;
}

export function getGameplanOptionById(
  id: CoordinatorGameplanId | null | undefined
): CoordinatorGameplanOption | null {
  if (!id) return null;
  return (
    [...OC_GAMEPLAN_OPTIONS, ...DC_GAMEPLAN_OPTIONS].find((o) => o.id === id) ??
    null
  );
}

export function getSignatureCallMeta(type: SignatureCallType): {
  type: SignatureCallType;
  label: string;
  shortLabel: string;
  description: string;
  role: 'OC' | 'DC';
} {
  if (type === 'FLEA_FLICKER') {
    return {
      type: 'FLEA_FLICKER',
      role: 'OC',
      label: '플리 플리커 트릭 플레이',
      shortLabel: '플리 플리커 (1회)',
      description:
        '런 페이크 후 러닝백이 QB에게 다시 토스해 수비 뒷공간을 완전히 찢는 1회 한정 시그니처 빅플레이!',
    };
  }
  return {
    type: 'DISGUISED_BLITZ',
    role: 'DC',
    label: '위장 블리츠',
    shortLabel: '위장 블리츠 (1회)',
    description:
      '커버리지를 위장했다가 스냅 직후 블라인드사이드에서 기습 압박해 색·턴오버를 노리는 1회 한정 시그니처 콜!',
  };
}

export function getReputationTierLabel(reputation: number): {
  label: string;
  hint: string;
} {
  if (reputation >= 80) {
    return {
      label: '초특급 HC 1순위 후보',
      hint: '명문·강호 구단들의 정식 감독 오퍼 유력',
    };
  }
  if (reputation >= 60) {
    return {
      label: '검증된 차기 감독감',
      hint: '내부 승진 및 플레이오프권 구단 HC 오퍼 가능',
    };
  }
  if (reputation >= 45) {
    return {
      label: '주목받는 젊은 전략가',
      hint: '리빌딩 구단 HC 오퍼 진입권',
    };
  }
  return {
    label: '신예 코디네이터',
    hint: '담당 진영 성적으로 명성을 쌓아야 함',
  };
}

export function buildCoordinatorStaffMeeting(params: {
  role: 'OC' | 'DC';
  week: number;
  seasonYear: number;
  opponentName: string;
  opponentAbbr: string;
  opponentOffense: number;
  opponentDefense: number;
  league: 'NFL' | 'CFB';
}): CoordinatorStaffMeeting {
  const {
    role,
    week,
    seasonYear,
    opponentName,
    opponentAbbr,
    opponentOffense,
    opponentDefense,
    league,
  } = params;
  const opponentOvr = Math.round((opponentOffense + opponentDefense) / 2);
  const hcName =
    league === 'CFB' ? '수석 헤드코치 (HC)' : '프랜차이즈 헤드코치 (HC)';

  if (role === 'OC') {
    const defNote =
      opponentDefense >= 86
        ? `상대 ${opponentName} 수비(DEF ${opponentDefense})가 상당히 견고하군.`
        : opponentDefense <= 78
          ? `상대 ${opponentName} 수비(DEF ${opponentDefense})에 빈틈이 많아 보여.`
          : `상대 ${opponentName} 수비(DEF ${opponentDefense})는 균형 잡힌 편이야.`;

    return {
      week,
      seasonYear,
      role: 'OC',
      opponentName,
      opponentAbbr,
      opponentOvr,
      hcName,
      headline: `Week ${week} 코칭 스태프 전술 회의 · 공격 파트`,
      dialogue: `"이번 주 ${opponentName}(OVR ${opponentOvr})전이다. ${defNote} 공격 코디네이터, 이번 경기 공격 플랜은 어느 쪽에 무게를 둘 건가? 자네 판단대로 밀어붙일 수 있게 경기 중 '플리 플리커 트릭 플레이' 1회 사용 권한을 승인해 두지."`,
      choices: [
        {
          id: `oc_agg_${seasonYear}_${week}`,
          label: '수비 뒷공간 공략 · 공격적 빅플레이 지향',
          sublabel: '🔥 플리 플리커 1회권 확보 · 빅플레이 집중',
          focusLabel: '공격적 뒷공간 공략',
          signatureCall: 'FLEA_FLICKER',
          coachReply:
            '"좋아! 수비가 박스를 채우는 순간 플리 플리커를 꺼내서 경기 흐름을 완전히 가져와 보게."',
        },
        {
          id: `oc_bal_${seasonYear}_${week}`,
          label: '런-패스 밸런스 & 치밀한 체인 이동',
          sublabel: '🔥 플리 플리커 1회권 확보 · 템포 조절',
          focusLabel: '밸런스 체인 운영',
          signatureCall: 'FLEA_FLICKER',
          coachReply:
            '"현명한 접근이야. 차곡차곡 전진하다가 결정적인 순간에 플리 플리커로 쐐기를 박아 주게."',
        },
      ],
    };
  }

  const offNote =
    opponentOffense >= 86
      ? `상대 ${opponentName} 공격(OFF ${opponentOffense}) 화력이 리그 정상급이야.`
      : opponentOffense <= 78
        ? `상대 ${opponentName} 공격(OFF ${opponentOffense})은 압박만 넣으면 흔들릴 걸세.`
        : `상대 ${opponentName} 공격(OFF ${opponentOffense})은 런·패스 밸런스가 까다로워.`;

  return {
    week,
    seasonYear,
    role: 'DC',
    opponentName,
    opponentAbbr,
    opponentOvr,
    hcName,
    headline: `Week ${week} 코칭 스태프 전술 회의 · 수비 파트`,
    dialogue: `"이번 주 ${opponentName}(OVR ${opponentOvr})전 준비는 됐나? ${offNote} 수비 코디네이터, 이번 주 수비 아이덴티티를 어떻게 가져갈 건가? 승부처에서 꺼낼 '위장 블리츠' 1회 사용 권한을 열어두겠네."`,
    choices: [
      {
        id: `dc_prs_${seasonYear}_${week}`,
        label: '공격적 프론트 압박 · QB 포켓 붕괴',
        sublabel: '⚡ 위장 블리츠 1회권 확보 · 압박 강화',
        focusLabel: '공격적 포켓 압박',
        signatureCall: 'DISGUISED_BLITZ',
        coachReply:
          '"그 기세야! 상대 QB가 편하게 숨 쉴 틈을 주지 말고, 중요한 다운에 위장 블리츠를 터뜨려 버리게."',
      },
      {
        id: `dc_dis_${seasonYear}_${week}`,
        label: '세컨더리 커버리지 위장 · 턴오버 함정',
        sublabel: '⚡ 위장 블리츠 1회권 확보 · 커버리지 함정',
        focusLabel: '위장 커버리지 함정',
        signatureCall: 'DISGUISED_BLITZ',
        coachReply:
          '"좋군. 셸을 숨기다가 결정적인 순간에 위장 블리츠로 인터셉트나 색을 끌어내 보게."',
      },
    ],
  };
}

function addPointsToState(
  state: MatchState,
  side: 'home' | 'away',
  pts: number
): MatchState {
  const qIdx = Math.max(0, state.quarter - 1);
  const nextQuarterScores = {
    home: [...state.quarterScores.home],
    away: [...state.quarterScores.away],
  };
  while (nextQuarterScores[side].length <= qIdx) {
    nextQuarterScores[side].push(0);
  }
  nextQuarterScores[side][qIdx] += pts;
  return {
    ...state,
    homeScore: side === 'home' ? state.homeScore + pts : state.homeScore,
    awayScore: side === 'away' ? state.awayScore + pts : state.awayScore,
    quarterScores: nextQuarterScores,
  };
}

function patchTopLog(
  logs: PlayLogEntry[],
  patch: Partial<PlayLogEntry>
): PlayLogEntry[] {
  if (logs.length === 0) return logs;
  return [{ ...logs[0], ...patch }, ...logs.slice(1)];
}

/**
 * Applies the active weekly OC/DC Gameplan Install bonus to a resolved live play
 * cleanly in post-processing without modifying core simulator.ts.
 */
export function applyCoordinatorGameplanToPlay(params: {
  prevState: MatchState;
  nextState: MatchState;
  offensePlay?: OffensePlayType;
  role: CoachCareerRole;
  planId: CoordinatorGameplanId | null | undefined;
  rng?: RngFn;
}): MatchState {
  const { prevState, nextState, offensePlay, role, planId, rng = Math.random } =
    params;

  if (!planId || role === 'HC' || prevState.phase !== 'REGULAR') {
    return nextState;
  }
  if (offensePlay === 'PUNT' || offensePlay === 'FIELD_GOAL') {
    return nextState;
  }

  const topLog = nextState.logs[0];
  if (!topLog) return nextState;

  const hasScoreOrTurnover =
    nextState.phase !== 'REGULAR' ||
    nextState.possession !== prevState.possession ||
    topLog.tags.some(
      (t) =>
        t.type === 'TOUCHDOWN' ||
        t.type === 'TURNOVER' ||
        t.type === 'SAFETY' ||
        t.type === 'FLAG'
    );

  const userWasOnOffense = prevState.possession === prevState.userSide;
  const offSide = prevState.possession;
  const defSide = offSide === 'home' ? 'away' : 'home';
  const rawDelta = topLog.yardsDelta ?? nextState.ballYard - prevState.ballYard;
  const isIncomplete = topLog.tags.some((t) => t.type === 'INCOMPLETE');

  // --- OC WEEKLY GAMEPLAN EFFECTS (only on user offense) ---
  if (role === 'OC' && userWasOnOffense && !hasScoreOrTurnover) {
    const isRedZone = prevState.ballYard >= 80;
    const isTwoMin =
      (prevState.quarter === 2 || prevState.quarter === 4) &&
      prevState.clockSeconds <= 120;
    const isRunPlay =
      offensePlay === 'INSIDE_RUN' || offensePlay === 'OUTSIDE_RUN';
    const isPassPlay =
      offensePlay === 'SHORT_PASS' ||
      offensePlay === 'DEEP_PASS' ||
      offensePlay === 'PLAY_ACTION';

    let bonusYards = 0;
    let tagText: string | null = null;

    if (planId === 'RED_ZONE_FOCUS' && isRedZone) {
      if (isIncomplete && rng() < 0.24) {
        bonusYards = 5 + Math.floor(rng() * 5);
        tagText = '📋 [OC 레드존 집중 +10%]';
      } else if (rawDelta > 0) {
        bonusYards = Math.max(2, Math.round(rawDelta * 0.25));
        tagText = '📋 [OC 레드존 집중 +10%]';
      }
    } else if (planId === 'TWO_MIN_PASS_TEMPO' && isPassPlay) {
      if (isIncomplete && isTwoMin && rng() < 0.24) {
        bonusYards = 7 + Math.floor(rng() * 5);
        tagText = '📋 [OC 2분 패스 템포]';
      } else if (rawDelta > 0) {
        bonusYards = isTwoMin ? 4 : 2;
        tagText = isTwoMin ? '📋 [OC 2분 패스 템포]' : '📋 [OC 패스 템포]';
      }
    } else if (planId === 'POWER_RUN_BLOCKING' && isRunPlay) {
      if (rawDelta >= -1) {
        bonusYards = prevState.yardsToGo <= 3 ? 3 : 2;
        tagText = '📋 [OC 파워 런 블로킹]';
      }
    }

    if (bonusYards > 0 && tagText) {
      const effectiveGain = (isIncomplete ? 0 : rawDelta) + bonusYards;
      const newYard = Math.min(100, prevState.ballYard + effectiveGain);

      if (newYard >= 100) {
        const tdYards = 100 - prevState.ballYard;
        const scored = addPointsToState(nextState, offSide, 6);
        const updatedLogs = patchTopLog(scored.logs, {
          title: `터치다운! ${tagText}`,
          detail: `${tagText} 주간 훈련으로 완성한 공격 전술이 엔드존을 뚫었습니다! (${tdYards}yd TD)`,
          yardsDelta: tdYards,
          tags: [
            { label: 'TOUCHDOWN', type: 'TOUCHDOWN' },
            { label: 'OC 게임플랜', type: 'GAIN' },
          ],
        });
        return {
          ...scored,
          ballYard: 98,
          down: 1,
          yardsToGo: 2,
          phase: 'PAT',
          patScoringSide: offSide,
          clockRunning: false,
          stats: {
            ...scored.stats,
            [offSide]: {
              ...scored.stats[offSide],
              totalYards: scored.stats[offSide].totalYards + bonusYards,
              rushingYards:
                scored.stats[offSide].rushingYards + (isRunPlay ? bonusYards : 0),
              passingYards:
                scored.stats[offSide].passingYards + (isPassPlay ? bonusYards : 0),
            },
          },
          logs: updatedLogs,
        };
      }

      const gainedFirst = effectiveGain >= prevState.yardsToGo;
      const nextDown = gainedFirst ? 1 : nextState.down;
      const nextToGo = gainedFirst
        ? Math.min(10, 100 - newYard)
        : Math.max(1, prevState.yardsToGo - effectiveGain);

      return {
        ...nextState,
        ballYard: newYard,
        down: nextDown,
        yardsToGo: nextToGo,
        stats: {
          ...nextState.stats,
          [offSide]: {
            ...nextState.stats[offSide],
            totalYards: nextState.stats[offSide].totalYards + bonusYards,
            rushingYards:
              nextState.stats[offSide].rushingYards + (isRunPlay ? bonusYards : 0),
            passingYards:
              nextState.stats[offSide].passingYards + (isPassPlay ? bonusYards : 0),
            firstDowns:
              nextState.stats[offSide].firstDowns +
              (gainedFirst && nextState.down !== 1 ? 1 : 0),
          },
        },
        logs: patchTopLog(nextState.logs, {
          title: `${topLog.title} (+${bonusYards}yd)`,
          detail: `${tagText} ${topLog.detail} (게임플랜 보정 +${bonusYards}yd!)`,
          yardsDelta: effectiveGain,
          tags: [
            ...topLog.tags.filter((t) => t.type !== 'INCOMPLETE'),
            { label: `OC +${bonusYards}YD`, type: 'GAIN' },
          ],
        }),
      };
    }
  }

  // --- DC WEEKLY GAMEPLAN EFFECTS (only on user defense) ---
  if (role === 'DC' && !userWasOnOffense && !hasScoreOrTurnover) {
    const isRunPlay =
      offensePlay === 'INSIDE_RUN' || offensePlay === 'OUTSIDE_RUN';
    const isPassPlay =
      offensePlay === 'SHORT_PASS' ||
      offensePlay === 'DEEP_PASS' ||
      offensePlay === 'PLAY_ACTION';

    // 1. TURNOVER_HUNT: +6% INT/Turnover chance on opponent pass completions
    if (
      planId === 'TURNOVER_HUNT' &&
      isPassPlay &&
      !isIncomplete &&
      rng() < 0.06
    ) {
      const intSpot = Math.max(5, Math.min(95, 100 - nextState.ballYard));
      return {
        ...nextState,
        possession: defSide,
        ballYard: intSpot,
        down: 1,
        yardsToGo: Math.min(10, 100 - intSpot),
        momentumSide: defSide,
        clockRunning: false,
        stats: {
          ...nextState.stats,
          [offSide]: {
            ...nextState.stats[offSide],
            turnovers: nextState.stats[offSide].turnovers + 1,
          },
        },
        logs: patchTopLog(nextState.logs, {
          title: '인터셉트! 📋 [DC 턴오버 유도 +6%]',
          detail:
            '📋 [DC 턴오버·인터셉트 유도] 주간 필름 스터디대로 패스 레인을 가로막고 공을 탈취했습니다! 공격권 교체!',
          yardsDelta: 0,
          tags: [{ label: 'INTERCEPTION', type: 'TURNOVER' }],
        }),
      };
    }

    // 2. RUN_DEF_TFL: shave 2..3 yards off opponent run plays
    if (planId === 'RUN_DEF_TFL' && isRunPlay && rawDelta > -2) {
      const cut = 2 + (rng() < 0.45 ? 1 : 0);
      const newGain = rawDelta - cut;
      const newYard = Math.max(1, prevState.ballYard + newGain);
      const stillFirst = newGain >= prevState.yardsToGo;
      if (stillFirst || prevState.down < 4) {
        const nextDown = stillFirst ? 1 : prevState.down + 1;
        return {
          ...nextState,
          ballYard: newYard,
          down: nextDown,
          yardsToGo: stillFirst
            ? Math.min(10, 100 - newYard)
            : Math.max(1, prevState.yardsToGo - newGain),
          stats: {
            ...nextState.stats,
            [offSide]: {
              ...nextState.stats[offSide],
              totalYards: Math.max(0, nextState.stats[offSide].totalYards - cut),
              rushingYards: Math.max(
                -20,
                nextState.stats[offSide].rushingYards - cut
              ),
            },
          },
          logs: patchTopLog(nextState.logs, {
            title:
              newGain < 0
                ? `로스 태클(TFL)! (${newGain}yd)`
                : `${topLog.title} (DC -${cut}yd 억제)`,
            detail: `📋 [DC 런 디펜스·TFL] ${topLog.detail} (수비 프론트 세븐이 ${cut}야드를 깎아냈습니다!)`,
            yardsDelta: newGain,
            tags: [
              ...topLog.tags.filter((t) => t.type !== 'FIRST_DOWN'),
              { label: newGain < 0 ? 'TFL' : `DC -${cut}YD`, type: 'LOSS' },
            ],
          }),
        };
      }
    }

    // 3. THIRD_DOWN_RUSH: on 3rd down pass play, boost sack & force 4th down
    if (
      planId === 'THIRD_DOWN_RUSH' &&
      prevState.down === 3 &&
      isPassPlay &&
      !isIncomplete &&
      rng() < 0.24
    ) {
      const sackLoss = 5 + Math.floor(rng() * 4);
      const newYard = Math.max(2, prevState.ballYard - sackLoss);
      return {
        ...nextState,
        ballYard: newYard,
        down: 4,
        yardsToGo: Math.min(100 - newYard, prevState.yardsToGo + sackLoss),
        stats: {
          ...nextState.stats,
          [defSide]: {
            ...nextState.stats[defSide],
            sacks: nextState.stats[defSide].sacks + 1,
          },
        },
        logs: patchTopLog(nextState.logs, {
          title: `3rd 다운 색(SACK)! -${sackLoss}yd`,
          detail: `📋 [DC 3rd 다운 패스 러시] 주간 훈련된 패스 러시가 완벽히 적중해 QB를 -${sackLoss}야드 뒤에서 쓰러뜨렸습니다! 4th 다운 강제!`,
          yardsDelta: -sackLoss,
          tags: [{ label: `SACK -${sackLoss}YD`, type: 'LOSS' }],
        }),
      };
    }
  }

  return nextState;
}

/**
 * Executes the 1× per-game Coordinator Signature Call on top of executeScrimmagePlay
 * so all clock, stats, field animations, and scoring stay 100% consistent.
 */
export function executeCoordinatorSignaturePlay(
  state: MatchState,
  signatureType: SignatureCallType,
  cpuDefensePlay: DefensePlayType,
  cpuOffensePlay: OffensePlayType,
  rng: RngFn = Math.random
): MatchState {
  if (state.phase !== 'REGULAR') return state;

  const offSide = state.possession;
  const defSide = offSide === 'home' ? 'away' : 'home';

  if (signatureType === 'FLEA_FLICKER') {
    const baseNext = executeScrimmagePlay(
      state,
      'PLAY_ACTION',
      cpuDefensePlay,
      rng
    );
    const topLog = baseNext.logs[0];
    if (!topLog) return baseNext;

    const alreadyBigOutcome =
      baseNext.phase !== 'REGULAR' ||
      baseNext.possession !== offSide ||
      topLog.tags.some(
        (t) =>
          t.type === 'TOUCHDOWN' ||
          t.type === 'TURNOVER' ||
          t.type === 'FLAG'
      );

    if (alreadyBigOutcome) {
      return {
        ...baseNext,
        logs: patchTopLog(baseNext.logs, {
          title: `🔥 [플리 플리커!] ${topLog.title}`,
          detail: `🔥 [시그니처 콜: 플리 플리커 트릭 플레이] 러닝백 백토스! ${topLog.detail}`,
        }),
      };
    }

    const baseGain = topLog.yardsDelta ?? baseNext.ballYard - state.ballYard;
    const trickWorked = baseGain >= 8 || rng() < 0.84;

    if (!trickWorked) {
      return {
        ...baseNext,
        logs: patchTopLog(baseNext.logs, {
          title: '🔥 [플리 플리커!] 수비가 트릭 간파',
          detail: `🔥 [시그니처 콜: 플리 플리커] 트릭 플레이를 시도했으나 상대 세컨더리가 침착하게 대응했습니다. ${topLog.detail}`,
        }),
      };
    }

    const totalGain = Math.max(baseGain + 14, 22 + Math.floor(rng() * 16));
    const targetYard = Math.min(100, state.ballYard + totalGain);
    const actualGain = targetYard - state.ballYard;
    const extraYards = Math.max(0, actualGain - Math.max(0, baseGain));

    if (targetYard >= 100) {
      const scored = addPointsToState(baseNext, offSide, 6);
      return {
        ...scored,
        possession: offSide,
        ballYard: 98,
        down: 1,
        yardsToGo: 2,
        phase: 'PAT',
        patScoringSide: offSide,
        clockRunning: false,
        stats: {
          ...scored.stats,
          [offSide]: {
            ...scored.stats[offSide],
            passingYards: scored.stats[offSide].passingYards + extraYards,
            totalYards: scored.stats[offSide].totalYards + extraYards,
            firstDowns: scored.stats[offSide].firstDowns + 1,
          },
        },
        logs: patchTopLog(scored.logs, {
          title: `🔥 [플리 플리커 터치다운!] ${actualGain}yd 빅플레이!`,
          detail: `🔥 [시그니처 콜: 플리 플리커!] 러닝백의 리버스 토스에 수비가 완벽히 속았습니다! 오픈 리시버에게 ${actualGain}야드 폭탄 터치다운!`,
          yardsDelta: actualGain,
          tags: [
            { label: 'SIGNATURE TD', type: 'TOUCHDOWN' },
            { label: `+${actualGain}YD`, type: 'GAIN' },
          ],
        }),
      };
    }

    return {
      ...baseNext,
      possession: offSide,
      ballYard: targetYard,
      down: 1,
      yardsToGo: Math.min(10, 100 - targetYard),
      stats: {
        ...baseNext.stats,
        [offSide]: {
          ...baseNext.stats[offSide],
          passingYards: baseNext.stats[offSide].passingYards + extraYards,
          totalYards: baseNext.stats[offSide].totalYards + extraYards,
          firstDowns: baseNext.stats[offSide].firstDowns + (baseNext.down === 1 ? 0 : 1),
        },
      },
      logs: patchTopLog(baseNext.logs, {
        title: `🔥 [플리 플리커 대성공!] +${actualGain}yd 빅플레이!`,
        detail: `🔥 [시그니처 콜: 플리 플리커!] 런 페이크 뒤 백토스 트릭이 적중했습니다! 수비 뒷공간으로 +${actualGain}야드 대형 패스 성공!`,
        yardsDelta: actualGain,
        tags: [
          { label: 'SIGNATURE PLAY', type: 'FIRST_DOWN' },
          { label: `+${actualGain}YD`, type: 'GAIN' },
        ],
      }),
    };
  }

  // --- DISGUISED_BLITZ (DC Signature Call) ---
  const baseNext = executeScrimmagePlay(
    state,
    cpuOffensePlay,
    'ALL_OUT_BLITZ',
    rng
  );
  const topLog = baseNext.logs[0];
  if (!topLog) return baseNext;

  const alreadyDisrupted =
    baseNext.possession !== offSide ||
    topLog.tags.some((t) => t.type === 'TURNOVER' || t.type === 'FLAG');

  if (alreadyDisrupted) {
    return {
      ...baseNext,
      logs: patchTopLog(baseNext.logs, {
        title: `⚡ [위장 블리츠 적중!] ${topLog.title}`,
        detail: `⚡ [시그니처 콜: 위장 블리츠!] 커버리지 위장에 상대 라인이 완벽히 속았습니다! ${topLog.detail}`,
      }),
    };
  }

  const roll = rng();
  if (roll < 0.25 && baseNext.phase === 'REGULAR') {
    const toSpot = Math.max(5, Math.min(95, 100 - state.ballYard));
    return {
      ...baseNext,
      possession: defSide,
      ballYard: toSpot,
      down: 1,
      yardsToGo: Math.min(10, 100 - toSpot),
      momentumSide: defSide,
      clockRunning: false,
      stats: {
        ...baseNext.stats,
        [offSide]: {
          ...baseNext.stats[offSide],
          turnovers: baseNext.stats[offSide].turnovers + 1,
        },
      },
      logs: patchTopLog(baseNext.logs, {
        title: '⚡ [위장 블리츠 턴오버!] 공격권 강탈!',
        detail:
          '⚡ [시그니처 콜: 위장 블리츠!] 블라인드사이드 기습 압박에 당황한 상대 QB의 패스가 수비수 정면으로 향했습니다! 결정적 인터셉트!',
        yardsDelta: 0,
        tags: [{ label: 'SIGNATURE INT', type: 'TURNOVER' }],
      }),
    };
  }

  if (roll < 0.85 && baseNext.phase === 'REGULAR') {
    const loss = 6 + Math.floor(rng() * 5);
    const newYard = Math.max(2, state.ballYard - loss);
    const isTurnoverOnDowns = state.down >= 4;
    if (isTurnoverOnDowns) {
      const flipSpot = Math.max(5, Math.min(95, 100 - newYard));
      return {
        ...baseNext,
        possession: defSide,
        ballYard: flipSpot,
        down: 1,
        yardsToGo: Math.min(10, 100 - flipSpot),
        momentumSide: defSide,
        clockRunning: false,
        stats: {
          ...baseNext.stats,
          [defSide]: {
            ...baseNext.stats[defSide],
            sacks: baseNext.stats[defSide].sacks + 1,
          },
        },
        logs: patchTopLog(baseNext.logs, {
          title: `⚡ [위장 블리츠 4th 다운 색!] -${loss}yd 공격권 탈환!`,
          detail: `⚡ [시그니처 콜: 위장 블리츠!] 4th 다운 승부처에서 프리 러셔가 -${loss}야드 색을 꽂으며 공격권을 가져왔습니다!`,
          yardsDelta: -loss,
          tags: [{ label: '4TH DOWN STOP', type: 'TURNOVER' }],
        }),
      };
    }

    return {
      ...baseNext,
      ballYard: newYard,
      down: state.down + 1,
      yardsToGo: Math.min(100 - newYard, state.yardsToGo + loss),
      stats: {
        ...baseNext.stats,
        [defSide]: {
          ...baseNext.stats[defSide],
          sacks: baseNext.stats[defSide].sacks + 1,
        },
      },
      logs: patchTopLog(baseNext.logs, {
        title: `⚡ [위장 블리츠 색(SACK)!] -${loss}yd`,
        detail: `⚡ [시그니처 콜: 위장 블리츠!] 블로킹 미스를 유발한 프리 러셔가 백필드로 쇄도해 -${loss}야드 대형 색을 꽂았습니다!`,
        yardsDelta: -loss,
        tags: [{ label: `SIGNATURE SACK -${loss}YD`, type: 'LOSS' }],
      }),
    };
  }

  return {
    ...baseNext,
    logs: patchTopLog(baseNext.logs, {
      title: `⚡ [위장 블리츠] ${topLog.title}`,
      detail: `⚡ [시그니처 콜: 위장 블리츠] 기습 압박을 시도했으나 상대가 빠르게 대응했습니다. ${topLog.detail}`,
    }),
  };
}

/**
 * Detects 4th down or 2-minute clutch situations during live games so the Head Coach (HC)
 * consults the user's OC or DC via a compact 16-bit RPG dialog.
 */
export function buildHcClutchConsultPrompt(
  state: MatchState,
  role: CoachCareerRole
): HcClutchConsultPrompt | null {
  if (role === 'HC' || state.phase !== 'REGULAR') {
    return null;
  }

  const userHasBall = state.possession === state.userSide;
  const isTwoMin =
    (state.quarter === 2 || state.quarter === 4) &&
    state.clockSeconds <= 120 &&
    state.clockSeconds > 0;

  if (role === 'OC' && userHasBall) {
    if (state.down === 4) {
      const inFgRange = state.ballYard >= 62;
      const fgDistance = 100 - state.ballYard + 17;
      const conservativePlay: OffensePlayType = inFgRange
        ? 'FIELD_GOAL'
        : 'PUNT';
      return {
        triggerKey: `OC-4TH-Q${state.quarter}-B${state.ballYard}-Y${state.yardsToGo}-S${state.playSequence}`,
        situationType: 'FOURTH_DOWN',
        role: 'OC',
        badge: '4TH DOWN · HC 작전 협의',
        hcMessage: inFgRange
          ? `"공격 코디네이터! 4th & ${state.yardsToGo}, ${fgDistance}야드 필드골 거리다. 여기서 공격을 강행할까, 아니면 안전하게 필드골 3점을 챙길까? 자네 의견을 따르겠네."`
          : `"공격 코디네이터! 4th & ${state.yardsToGo} 상황이야. 밀어붙여서 퍼스트다운을 노릴까, 아니면 펀트로 필드 포지션을 지킬까? 결정해 주게."`,
        aggressiveLabel: '강행 (Go For It · 직접 플레이 콜)',
        aggressiveHint: '공격 플레이북으로 4th 다운 정면 돌파',
        conservativeLabel: inFgRange
          ? `필드골 시도 (${fgDistance}yd FG)`
          : '안전하게 펀트 (Punt)',
        conservativeHint: inFgRange
          ? '즉시 필드골 스페셜팀 투입'
          : '즉시 펀트 스페셜팀 투입',
        recommendedConservativePlay: conservativePlay,
      };
    }

    if (isTwoMin && state.down === 1) {
      return {
        triggerKey: `OC-2MIN-Q${state.quarter}-D${Math.floor(state.ballYard / 15)}`,
        situationType: 'TWO_MIN_CLUTCH',
        role: 'OC',
        badge: `Q${state.quarter} 2분 클러치 · HC 협의`,
        hcMessage: `"2분 워닝 클러치 타임이다! 공격 코디네이터, 템포를 올려서 사이드라인과 엔드존을 공격적으로 두드릴까, 아니면 안전하게 시계를 관리하며 전진할까?"`,
        aggressiveLabel: '공격적 노허들 템포 (강행)',
        aggressiveHint: '노허들 활성화 + 패스 템포 집중 지휘',
        conservativeLabel: '안정적 시계 관리 드라이브',
        conservativeHint: '표준 허들로 리스크 최소화',
      };
    }
  }

  if (role === 'DC' && !userHasBall) {
    if (state.down === 4) {
      return {
        triggerKey: `DC-4TH-Q${state.quarter}-B${state.ballYard}-Y${state.yardsToGo}-S${state.playSequence}`,
        situationType: 'FOURTH_DOWN',
        role: 'DC',
        badge: '4TH DOWN 수비 · HC 작전 협의',
        hcMessage: `"수비 코디네이터! 상대가 4th & ${state.yardsToGo} 승부수를 띄울 수도 있는 상황이야. 올아웃 블리츠로 정면 압박할까, 아니면 라인 뒤를 지키는 세이프 수비로 갈까?"`,
        aggressiveLabel: '올아웃 압박 · 공격적 스톱',
        aggressiveHint: '즉시 올아웃 블리츠로 4th 다운 저지',
        conservativeLabel: '빅플레이 차단 · 세이프 커버',
        conservativeHint: '즉시 존 커버리지로 1st 다운 차단',
      };
    }

    if (isTwoMin && state.down === 1) {
      return {
        triggerKey: `DC-2MIN-Q${state.quarter}-D${Math.floor(state.ballYard / 15)}`,
        situationType: 'TWO_MIN_CLUTCH',
        role: 'DC',
        badge: `Q${state.quarter} 2분 클러치 · HC 협의`,
        hcMessage: `"종료 2분 전 클러치 수비다! 수비 코디네이터, 강한 압박으로 턴오버를 노려볼까, 아니면 딥 패스를 봉쇄하는 세이프 커버리지로 잠글까?"`,
        aggressiveLabel: '공격적 블리츠 · 턴오버 사냥',
        aggressiveHint: '강한 압박으로 드라이브 조기 종료 노림',
        conservativeLabel: '세이프 프리벤트 · 딥 패스 봉쇄',
        conservativeHint: '빅플레이 실점을 원천 차단',
      };
    }
  }

  return null;
}

/**
 * Evaluates a coordinator's completed season performance, updates Reputation (0..100),
 * and generates Head Coach (HC) promotion offers (internal + external).
 */
export function evaluateCoordinatorSeasonPerformance(params: {
  league: 'NFL' | 'CFB';
  seasonYear: number;
  role: 'OC' | 'DC';
  currentReputation: number;
  userTeamId: string;
  wins: number;
  losses: number;
  gamesPlayed: number;
  pointsFor: number;
  pointsAgainst: number;
  madePostseason: boolean;
  wonChampionship: boolean;
  activeTeamIds?: string[];
  rng?: RngFn;
}): CoordinatorSeasonEval {
  const {
    league,
    seasonYear,
    role,
    currentReputation,
    userTeamId,
    wins,
    losses,
    gamesPlayed,
    pointsFor,
    pointsAgainst,
    madePostseason,
    wonChampionship,
    activeTeamIds,
    rng = Math.random,
  } = params;

  const gp = Math.max(1, gamesPlayed);
  const ppg = pointsFor / gp;
  const oppPpg = pointsAgainst / gp;

  // Unit performance score
  let delta = 0;
  let grade: CoordinatorSeasonEval['grade'] = 'B';
  let unitStatLabel = '';
  let unitStatValue = '';

  if (role === 'OC') {
    unitStatLabel = '팀 경기당 평균 득점 (PPG)';
    unitStatValue = `${ppg.toFixed(1)} PTS/G`;
    const eliteBar = league === 'CFB' ? 32 : 27;
    const goodBar = league === 'CFB' ? 26 : 23;
    const avgBar = league === 'CFB' ? 21 : 19;

    if (ppg >= eliteBar) {
      delta += 18;
      grade = 'S';
    } else if (ppg >= goodBar) {
      delta += 12;
      grade = 'A';
    } else if (ppg >= avgBar) {
      delta += 6;
      grade = 'B';
    } else if (ppg >= avgBar - 4) {
      delta += 1;
      grade = 'C';
    } else {
      delta -= 5;
      grade = 'D';
    }
  } else {
    unitStatLabel = '팀 경기당 평균 실점 (Opp PPG)';
    unitStatValue = `${oppPpg.toFixed(1)} PTS/G`;
    const eliteBar = league === 'CFB' ? 18 : 17.5;
    const goodBar = league === 'CFB' ? 23 : 21;
    const avgBar = league === 'CFB' ? 27 : 24.5;

    if (oppPpg <= eliteBar) {
      delta += 18;
      grade = 'S';
    } else if (oppPpg <= goodBar) {
      delta += 12;
      grade = 'A';
    } else if (oppPpg <= avgBar) {
      delta += 6;
      grade = 'B';
    } else if (oppPpg <= avgBar + 4) {
      delta += 1;
      grade = 'C';
    } else {
      delta -= 5;
      grade = 'D';
    }
  }

  // Team success bonus
  const winRate = wins / Math.max(1, wins + losses);
  if (winRate >= 0.7) delta += 6;
  else if (winRate >= 0.55) delta += 3;
  else if (winRate < 0.35) delta -= 3;

  if (madePostseason) delta += 5;
  if (wonChampionship) delta += 10;

  const newReputation = clampReputation(currentReputation + delta);
  const actualDelta = newReputation - currentReputation;

  // Build HC Promotion Offers
  const hcOffers: HcPromotionOffer[] = [];

  // 1. Internal Promotion offer if strong season or high reputation
  const eligibleInternal =
    newReputation >= 52 || madePostseason || grade === 'S' || grade === 'A';

  if (league === 'NFL') {
    const curTeam = getTeamById(userTeamId);
    if (eligibleInternal && curTeam) {
      hcOffers.push({
        teamId: curTeam.id,
        teamName: `${curTeam.city} ${curTeam.name}`,
        teamAbbr: curTeam.abbr,
        primaryColor: curTeam.primaryColor,
        secondaryColor: curTeam.secondaryColor,
        league: 'NFL',
        conferenceLabel: `${curTeam.conference} ${curTeam.division}`,
        offenseRating: curTeam.offenseRating,
        defenseRating: curTeam.defenseRating,
        isInternalPromotion: true,
        offerTier: 'INTERNAL',
        pitch: `현재 구단 구단주가 ${role === 'OC' ? '공격' : '수비'} 진영의 성과(${unitStatValue})를 높이 평가해 정식 헤드코치(HC) 내부 승진을 제안했습니다!`,
      });
    }

    const pool = NFL_TEAMS.filter(
      (t) =>
        t.id !== userTeamId &&
        (!activeTeamIds || activeTeamIds.includes(t.id))
    ).map((t) => ({
      team: t,
      ovr: Math.round((t.offenseRating + t.defenseRating) / 2),
    }));

    const desiredCount =
      newReputation >= 70 ? 3 : newReputation >= 48 ? 2 : 1;
    const minOvr = newReputation >= 72 ? 82 : newReputation >= 55 ? 77 : 70;
    const maxOvr = newReputation >= 75 ? 95 : newReputation >= 58 ? 85 : 81;

    const candidates = pool.filter((p) => p.ovr >= minOvr && p.ovr <= maxOvr);
    const source = candidates.length >= desiredCount ? candidates : pool;
    const shuffled = [...source].sort(() => rng() - 0.5);

    for (const item of shuffled.slice(0, desiredCount)) {
      const t = item.team;
      const tier: HcPromotionOffer['offerTier'] =
        item.ovr >= 86 ? 'ELITE' : item.ovr >= 81 ? 'CONTENDER' : 'REBUILD';
      hcOffers.push({
        teamId: t.id,
        teamName: `${t.city} ${t.name}`,
        teamAbbr: t.abbr,
        primaryColor: t.primaryColor,
        secondaryColor: t.secondaryColor,
        league: 'NFL',
        conferenceLabel: `${t.conference} ${t.division}`,
        offenseRating: t.offenseRating,
        defenseRating: t.defenseRating,
        isInternalPromotion: false,
        offerTier: tier,
        pitch:
          tier === 'ELITE'
            ? `우승권 전력을 갖춘 ${t.city} ${t.name}가 새 헤드코치(HC)로 자네를 최우선 영입 대상으로 지목했습니다.`
            : tier === 'CONTENDER'
              ? `플레이오프 도약을 노리는 ${t.city} ${t.name}가 정식 헤드코치 전권을 맡기겠다고 제안했습니다.`
              : `리빌딩을 선언한 ${t.city} ${t.name}가 젊은 코디네이터에게 헤드코치 지휘봉을 제안했습니다.`,
      });
    }
  } else {
    // CFB Offers
    const curSchool = getCfbTeamById(userTeamId);
    if (eligibleInternal && curSchool) {
      hcOffers.push({
        teamId: curSchool.id,
        teamName: `${curSchool.school} ${curSchool.mascot}`,
        teamAbbr: curSchool.abbr,
        primaryColor: curSchool.primaryColor,
        secondaryColor: curSchool.secondaryColor,
        league: 'CFB',
        conferenceLabel: curSchool.conference,
        offenseRating: curSchool.offenseRating,
        defenseRating: curSchool.defenseRating,
        isInternalPromotion: true,
        offerTier: 'INTERNAL',
        pitch: `${curSchool.school} 단장(AD)이 ${role === 'OC' ? '공격' : '수비'} 진영의 활약(${unitStatValue})에 감명받아 정식 헤드코치 내부 승진을 오퍼했습니다!`,
      });
    }

    const pool = ALL_CFB_TEAMS.filter((t) => t.id !== userTeamId).map((t) => ({
      team: t,
      ovr: Math.round((t.offenseRating + t.defenseRating) / 2),
    }));

    const desiredCount =
      newReputation >= 70 ? 3 : newReputation >= 48 ? 2 : 1;
    const minOvr = newReputation >= 74 ? 83 : newReputation >= 56 ? 76 : 68;
    const maxOvr = newReputation >= 76 ? 94 : newReputation >= 58 ? 85 : 80;

    const candidates = pool.filter((p) => p.ovr >= minOvr && p.ovr <= maxOvr);
    const source = candidates.length >= desiredCount ? candidates : pool;
    const shuffled = [...source].sort(() => rng() - 0.5);

    for (const item of shuffled.slice(0, desiredCount)) {
      const t = item.team;
      const tier: HcPromotionOffer['offerTier'] =
        item.ovr >= 86 ? 'ELITE' : item.ovr >= 80 ? 'CONTENDER' : 'REBUILD';
      hcOffers.push({
        teamId: t.id,
        teamName: `${t.school} ${t.mascot}`,
        teamAbbr: t.abbr,
        primaryColor: t.primaryColor,
        secondaryColor: t.secondaryColor,
        league: 'CFB',
        conferenceLabel: t.conference,
        offenseRating: t.offenseRating,
        defenseRating: t.defenseRating,
        isInternalPromotion: false,
        offerTier: tier,
        pitch:
          tier === 'ELITE'
            ? `전국 우승을 노리는 명문 ${t.school}이 정식 헤드코치(HC) 지휘봉과 풀 리크루팅 권한을 제안했습니다.`
            : tier === 'CONTENDER'
              ? `${t.conference} 다크호스 ${t.school}이 CFP 진출을 이끌 정식 헤드코치로 자네를 영입하려 합니다.`
              : `프로그램 재건을 선언한 ${t.school}이 차세대 지도자로 헤드코치 자리를 제안했습니다.`,
      });
    }
  }

  const summary =
    actualDelta >= 15
      ? `${role === 'OC' ? '공격' : '수비'} 진영이 리그를 압도하며 감독 시장 최대어로 떠올랐습니다! (명성 ${actualDelta >= 0 ? `+${actualDelta}` : actualDelta})`
      : actualDelta >= 5
        ? `안정적인 ${role === 'OC' ? '공격' : '수비'} 지휘로 스카우트와 구단주들의 호평을 받았습니다. (명성 +${actualDelta})`
        : actualDelta >= 0
          ? `무난한 시즌을 보냈습니다. 다음 시즌 더 높은 임팩트를 보여주면 빅클럽 오퍼가 열립니다.`
          : `담당 진영 성적이 아쉬워 명성이 소폭 하락했습니다. 다음 시즌 반등이 필요합니다.`;

  return {
    seasonYear,
    role,
    unitStatLabel,
    unitStatValue,
    grade,
    previousReputation: currentReputation,
    reputationDelta: actualDelta,
    newReputation,
    summary,
    hcOffers,
  };
}
