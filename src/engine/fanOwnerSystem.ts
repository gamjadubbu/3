import type { RngFn } from './simulator';

export const INITIAL_FAN_SUPPORT = 65;
export const INITIAL_OWNER_TRUST = 65;
export const FAN_HOME_BONUS_THRESHOLD = 80;
export const FAN_HOME_PENALTY_THRESHOLD = 30;
export const OWNER_FIRING_THRESHOLD = 25;

export type PressEventSpeaker = 'REPORTER' | 'OWNER';

export interface PressChallengeBet {
  week: number;
  label: string;
  winDelta: number; // +7
  lossDelta: number; // -6
}

export interface PressEventChoice {
  id: 'A' | 'B' | 'C';
  label: string;
  effectText: string;
  reactionLine: string;
  fanDelta: number;
  ownerDelta: number;
  activateNextGameBet?: boolean;
}

export interface PressRpgEvent {
  id: string;
  week: number;
  speaker: PressEventSpeaker;
  speakerName: string;
  speakerTitle: string;
  headline: string;
  dialogue: string;
  choices: [PressEventChoice, PressEventChoice, PressEventChoice];
}

export interface FanOwnerUpdateResult {
  fanSupport: number;
  ownerTrust: number;
  fanDelta: number;
  ownerDelta: number;
  reasonSummary: string;
  betResolvedText?: string;
}

export interface FanHomeAdvantageEffect {
  status: 'ROAR_BONUS' | 'NEUTRAL' | 'BOO_PENALTY';
  ratingDelta: number; // +2, 0, or -2 (neutralizes home edge)
  label: string;
}

export function clampGauge(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Evaluates Home-Field Advantage effect from Fan Support:
 * - >= 80%: Crowd Roar home advantage bonus (+2 OFF/DEF at home)
 * - < 30%: Home crowd booing strips home advantage (-2 OFF/DEF at home)
 */
export function getFanHomeAdvantageEffect(
  fanSupport: number
): FanHomeAdvantageEffect {
  if (fanSupport >= FAN_HOME_BONUS_THRESHOLD) {
    return {
      status: 'ROAR_BONUS',
      ratingDelta: 2,
      label: '홈 관중 열기 (+2 보너스)',
    };
  }
  if (fanSupport < FAN_HOME_PENALTY_THRESHOLD) {
    return {
      status: 'BOO_PENALTY',
      ratingDelta: -2,
      label: '홈 관중 야유 (홈 어드밴티지 상실)',
    };
  }
  return {
    status: 'NEUTRAL',
    ratingDelta: 0,
    label: '보통 홈 분위기',
  };
}

/**
 * Computes Fan Support & Owner Trust changes after a completed user game.
 */
export function applyGameResultToFanOwner(params: {
  fanSupport: number;
  ownerTrust: number;
  outcome: 'WIN' | 'LOSS' | 'TIE';
  isDivisionRival?: boolean;
  isPlayoff?: boolean;
  isSuperBowl?: boolean;
  losingStreakAfterGame?: number; // e.g. 3 means currently on a 3-game losing streak
  activeBet?: PressChallengeBet | null;
  rng?: RngFn;
}): FanOwnerUpdateResult {
  const {
    fanSupport,
    ownerTrust,
    outcome,
    isDivisionRival = false,
    isPlayoff = false,
    isSuperBowl = false,
    losingStreakAfterGame = 0,
    activeBet = null,
    rng = Math.random,
  } = params;

  let fanDelta = 0;
  let ownerDelta = 0;
  const notes: string[] = [];
  let betResolvedText: string | undefined;

  if (outcome === 'WIN') {
    const baseFan = 4 + Math.floor(rng() * 3); // +4..+6
    fanDelta += baseFan;
    ownerDelta += 3;
    notes.push('승리');

    if (isDivisionRival) {
      fanDelta += 2;
      ownerDelta += 2;
      notes.push('디비전 라이벌전 보너스');
    }
    if (isSuperBowl) {
      fanDelta += 10;
      ownerDelta += 10;
      notes.push('슈퍼볼 우승!');
    } else if (isPlayoff) {
      fanDelta += 4;
      ownerDelta += 4;
      notes.push('플레이오프 승리 보너스');
    }

    if (activeBet) {
      fanDelta += activeBet.winDelta;
      ownerDelta += activeBet.winDelta;
      betResolvedText = `기자회견 공약 달성! 승리로 증명 (민심/신뢰 +${activeBet.winDelta}%)`;
    }
  } else if (outcome === 'LOSS') {
    const baseFanDrop = 4 + Math.floor(rng() * 3); // 4..6
    fanDelta -= baseFanDrop;
    ownerDelta -= 3;
    notes.push('패배');

    if (losingStreakAfterGame >= 3) {
      fanDelta -= 3;
      ownerDelta -= 3;
      notes.push(`${losingStreakAfterGame}연패 충격`);
    }

    if (activeBet) {
      fanDelta += activeBet.lossDelta; // negative (-6)
      ownerDelta += activeBet.lossDelta;
      betResolvedText = `기자회견 공약 실패… 패배 여파 (민심/신뢰 ${activeBet.lossDelta}%)`;
    }
  } else {
    // TIE
    fanDelta += 0;
    ownerDelta += 0;
    notes.push('무승부');
  }

  return {
    fanSupport: clampGauge(fanSupport + fanDelta),
    ownerTrust: clampGauge(ownerTrust + ownerDelta),
    fanDelta,
    ownerDelta,
    reasonSummary: notes.join(' · '),
    betResolvedText,
  };
}

/**
 * Bonus when clinching a postseason berth.
 */
export function applyPlayoffBerthBonus(
  fanSupport: number,
  ownerTrust: number
): { fanSupport: number; ownerTrust: number; fanDelta: number; ownerDelta: number } {
  const fanDelta = 5;
  const ownerDelta = 6;
  return {
    fanSupport: clampGauge(fanSupport + fanDelta),
    ownerTrust: clampGauge(ownerTrust + ownerDelta),
    fanDelta,
    ownerDelta,
  };
}

interface PressTemplate {
  id: string;
  speaker: PressEventSpeaker;
  speakerName: string;
  speakerTitle: string;
  headline: string;
  dialogue: string;
  choices: [PressEventChoice, PressEventChoice, PressEventChoice];
}

const PRESS_EVENT_TEMPLATES: PressTemplate[] = [
  {
    id: 'press-pass-ratio',
    speaker: 'REPORTER',
    speakerName: '에밀리 파커 기자',
    speakerTitle: '로컬 스포츠 기자회견',
    headline: '공격 전술 비중 논란 기자회견',
    dialogue:
      '기자: 감독님, 최근 패스 공격 비중이 지나치게 높다는 팬들의 불만과 화끈해서 좋다는 여론이 엇갈리고 있습니다. 다음 경기 전술 방향은 어떻게 잡으시겠습니까?',
    choices: [
      {
        id: 'A',
        label: 'A. 팬들을 위해 화끈한 공격 풋볼을 고수한다',
        effectText: '팬 민심 +6% · 구단주 신뢰도 -2%',
        reactionLine:
          '기자: 대담한 선언입니다! 지역 팬들이 감독님의 화끈한 공격 선언에 열광하고 있습니다!',
        fanDelta: 6,
        ownerDelta: -2,
      },
      {
        id: 'B',
        label: 'B. 구단주와 프런트가 원하는 안정적인 밸런스 운영을 한다',
        effectText: '구단주 신뢰도 +5% · 팬 민심 -2%',
        reactionLine:
          '기자: 구단 수뇌부가 반길 만한 신중한 답변이군요. 프런트의 신뢰가 한층 두터워졌습니다.',
        fanDelta: -2,
        ownerDelta: 5,
      },
      {
        id: 'C',
        label: 'C. 결과로 증명하겠다고 짧게 답한다',
        effectText: '다음 경기 승리 시 둘 다 +7% / 패배 시 둘 다 -6%',
        reactionLine:
          '기자: 단호한 한마디군요! 이번 주 경기 결과에 온 도시의 시선이 쏠리게 됐습니다.',
        fanDelta: 0,
        ownerDelta: 0,
        activateNextGameBet: true,
      },
    ],
  },
  {
    id: 'owner-playoff-pressure',
    speaker: 'OWNER',
    speakerName: '아서 웰링턴 구단주',
    speakerTitle: '구단주 긴급 면담',
    headline: '구단주 시즌 성적 압박 면담',
    dialogue:
      '구단주: 감독, 경기장 티켓 판매량과 중계 시청률을 매일 보고받고 있네. 구단 철학을 어디에 두고 시즌을 치를 생각인가?',
    choices: [
      {
        id: 'A',
        label: 'A. 팬들이 열광할 공격적인 4th 다운 도박과 쇼맨십을 약속한다',
        effectText: '팬 민심 +6% · 구단주 신뢰도 -2%',
        reactionLine:
          '구단주: 흥, 위험 부담이 크군… 그래도 팬들의 함성이 커진다면 일단 지켜보겠네.',
        fanDelta: 6,
        ownerDelta: -2,
      },
      {
        id: 'B',
        label: 'B. 철저한 리스크 관리와 구단 장기 수익 모델을 최우선하겠다',
        effectText: '구단주 신뢰도 +5% · 팬 민심 -2%',
        reactionLine:
          '구단주: 바로 내가 원하던 프로다운 태도일세! 이사회에도 자네를 적극 지지하겠네.',
        fanDelta: -2,
        ownerDelta: 5,
      },
      {
        id: 'C',
        label: 'C. 말보다 이번 주 승리로 모든 의문을 끝내겠다고 답한다',
        effectText: '다음 경기 승리 시 둘 다 +7% / 패배 시 둘 다 -6%',
        reactionLine:
          '구단주: 패기가 넘치는군. 좋다, 이번 주 경기장 귀빈석에서 직접 결과를 확인하겠네!',
        fanDelta: 0,
        ownerDelta: 0,
        activateNextGameBet: true,
      },
    ],
  },
  {
    id: 'press-qb-criticism',
    speaker: 'REPORTER',
    speakerName: '데이비드 모건 기자',
    speakerTitle: '프레스룸 인터뷰',
    headline: '지역 라디오 주전 기용 논쟁',
    dialogue:
      '기자: 감독님, 지역 스포츠 라디오에서 최근 로스터 기용과 플레이콜 보수성을 두고 갑론을박이 거셉니다. 팬들에게 한 말씀 부탁드립니다.',
    choices: [
      {
        id: 'A',
        label: 'A. 팬들의 목소리를 경청해 더 과감한 빅플레이를 펼치겠다',
        effectText: '팬 민심 +6% · 구단주 신뢰도 -2%',
        reactionLine:
          '기자: 팬 친화적인 메시지네요! SNS와 지역 라디오 게시판이 금세 우호적으로 돌아섰습니다.',
        fanDelta: 6,
        ownerDelta: -2,
      },
      {
        id: 'B',
        label: 'B. 단장·구단주와 합의한 장기 플랜대로 흔들림 없이 간다',
        effectText: '구단주 신뢰도 +5% · 팬 민심 -2%',
        reactionLine:
          '기자: 프런트와의 완벽한 결속을 강조하셨군요. 구단 수뇌부가 크게 만족하고 있습니다.',
        fanDelta: -2,
        ownerDelta: 5,
      },
      {
        id: 'C',
        label: 'C. 경기장 스코어보드로 대답하겠다고 짧게 잘라 말한다',
        effectText: '다음 경기 승리 시 둘 다 +7% / 패배 시 둘 다 -6%',
        reactionLine:
          '기자: 서늘한 카리스마네요! 다음 경기 승패에 엄청난 후폭풍이 예고됩니다.',
        fanDelta: 0,
        ownerDelta: 0,
        activateNextGameBet: true,
      },
    ],
  },
  {
    id: 'owner-home-atmosphere',
    speaker: 'OWNER',
    speakerName: '아서 웰링턴 구단주',
    speakerTitle: '구단주 스카이박스 호출',
    headline: '후반기 도약 전략 브리핑',
    dialogue:
      '구단주: 시즌이 후반부로 접어들고 있네. 지금 이 시점에서 지역 언론과 스폰서들에게 어떤 메시지를 던질 텐가?',
    choices: [
      {
        id: 'A',
        label: 'A. 홈 팬들과 하나 되어 끝까지 공격적으로 몰아붙이겠다고 선언한다',
        effectText: '팬 민심 +6% · 구단주 신뢰도 -2%',
        reactionLine:
          '구단주: 스폰서들은 약간 긴장하겠지만, 홈 팬들의 열기는 확실히 살아나겠군!',
        fanDelta: 6,
        ownerDelta: -2,
      },
      {
        id: 'B',
        label: 'B. 구단 재정과 조직 안정을 우선하는 정석 운영을 약속한다',
        effectText: '구단주 신뢰도 +5% · 팬 민심 -2%',
        reactionLine:
          '구단주: 훌륭한 판단일세. 자네 같은 안정적인 사령탑과 오래 함께하고 싶네.',
        fanDelta: -2,
        ownerDelta: 5,
      },
      {
        id: 'C',
        label: 'C. 변명 없이 다음 경기를 무조건 잡아내겠다고 못 박는다',
        effectText: '다음 경기 승리 시 둘 다 +7% / 패배 시 둘 다 -6%',
        reactionLine:
          '구단주: 배수진을 치겠다는 건가! 이긴다면 영웅이 되겠지만 지면 책임이 클 걸세.',
        fanDelta: 0,
        ownerDelta: 0,
        activateNextGameBet: true,
      },
    ],
  },
];

// Trigger every ~4 weeks: Weeks 3, 7, 11, 15 (cleanly spaced away from Week 1 Prologue & Week 9 Trade Deadline)
export const PRESS_EVENT_WEEKS = [3, 7, 11, 15];

export function getWeeklyPressRpgEvent(params: {
  seasonYear: number;
  currentWeek: number;
  totalWeeks: number;
  isPostseason: boolean;
  resolvedPressEventWeeks: number[];
}): PressRpgEvent | null {
  const {
    seasonYear,
    currentWeek,
    totalWeeks,
    isPostseason,
    resolvedPressEventWeeks,
  } = params;

  if (isPostseason || currentWeek > totalWeeks) return null;
  if (!PRESS_EVENT_WEEKS.includes(currentWeek)) return null;
  if (resolvedPressEventWeeks.includes(currentWeek)) return null;

  const idx =
    (PRESS_EVENT_WEEKS.indexOf(currentWeek) + seasonYear) %
    PRESS_EVENT_TEMPLATES.length;
  const tpl = PRESS_EVENT_TEMPLATES[idx];
  return {
    ...tpl,
    id: `${tpl.id}-${seasonYear}-w${currentWeek}`,
    week: currentWeek,
  };
}

/**
 * Generates a one-line season-end verdict comment based on final Fan Support & Owner Trust.
 */
export function buildSeasonEndFanOwnerVerdict(params: {
  fanSupport: number;
  ownerTrust: number;
  wonSuperBowl: boolean;
  madePlayoffs: boolean;
}): {
  headline: string;
  comment: string;
  tone: 'LEGEND' | 'POSITIVE' | 'MIXED' | 'DANGER';
  isFired: boolean;
} {
  const { fanSupport, ownerTrust, wonSuperBowl, madePlayoffs } = params;
  const isFired = ownerTrust < OWNER_FIRING_THRESHOLD;

  if (isFired) {
    return {
      headline: '구단주 신뢰도 25% 미만 — 전격 경질 통보!',
      comment:
        '구단주와 이사회가 인내심을 잃고 계약 해지를 통보했습니다. 타 구단 오퍼를 받아 재기하거나 명예롭게 야인으로 물러나야 합니다.',
      tone: 'DANGER',
      isFired: true,
    };
  }

  if (wonSuperBowl || (fanSupport >= 85 && ownerTrust >= 85)) {
    return {
      headline: '도시의 절대적 영웅 & 구단주 전폭 신임',
      comment: '도시 전체가 감독님의 동상을 세우자고 외치고 있습니다!',
      tone: 'LEGEND',
      isFired: false,
    };
  }

  if (fanSupport >= 80 && ownerTrust >= 60) {
    return {
      headline: '폭발적인 팬덤 & 탄탄한 프런트 지지',
      comment:
        '홈 경기장 매진 행렬이 이어지고 있으며, 구단주 역시 장기 연장 계약을 준비 중입니다!',
      tone: 'POSITIVE',
      isFired: false,
    };
  }

  if (fanSupport >= 75 && ownerTrust < 50) {
    return {
      headline: '팬들의 열렬한 지지 vs 냉랭한 프런트',
      comment:
        '팬들은 감독님의 화끈한 풋볼에 열광하지만, 구단주는 조금 더 확실한 성적표를 요구하고 있습니다.',
      tone: 'MIXED',
      isFired: false,
    };
  }

  if (ownerTrust >= 75 && fanSupport < 45) {
    return {
      headline: '구단주의 두터운 신임 vs 식어버린 홈 열기',
      comment:
        '프런트는 안정적인 운영을 높이 평가하지만, 홈 관중을 다시 열광시킬 화끈한 승리가 필요합니다.',
      tone: 'MIXED',
      isFired: false,
    };
  }

  if (madePlayoffs || (fanSupport >= 55 && ownerTrust >= 55)) {
    return {
      headline: '안정적인 민심 & 신뢰 유지',
      comment:
        '팬들과 구단주 모두 다음 시즌 더 높은 곳을 향한 도약을 기대하며 감독님을 응원하고 있습니다.',
      tone: 'POSITIVE',
      isFired: false,
    };
  }

  return {
    headline: '불안한 민심 · 차기 시즌 반등 필수',
    comment:
      '지역 언론의 비판 수위가 높아지고 있습니다. 오프시즌 전력 보강과 초반 연승으로 여론을 되돌려야 합니다.',
    tone: 'MIXED',
    isFired: false,
  };
}
