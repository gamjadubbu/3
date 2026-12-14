import { resolveTeamForYear, type SeasonEraMode } from '../data/nflHistory';
import type { Conference, Division } from '../data/nflTeams';
import type { RngFn } from './simulator';

export type CoachRole = 'OC' | 'DC' | 'GM';

export interface CoachTeamStint {
  teamId: string;
  teamName: string;
  abbr: string;
  primaryColor: string;
  secondaryColor: string;
  fromYear: number;
  toYear: number;
  wins: number;
  losses: number;
  ties: number;
  superBowlWins: number;
}

export interface CoachProfile {
  coachName: string;
  startAge: number;
  currentAge: number;
  careerYear: number;
  teamStints: CoachTeamStint[];
}

export interface CoachJobOffer {
  teamId: string;
  teamName: string;
  abbr: string;
  primaryColor: string;
  secondaryColor: string;
  conference: Conference;
  division: Division;
  offenseRating: number;
  defenseRating: number;
  draftSlot: number;
  offerType: 'CONTENDER' | 'PLAYOFF_HOPEFUL' | 'REBUILD';
  badgeLabel: string;
  headline: string;
  pitch: string;
}

export interface WeeklyCoachingBuff {
  week: number;
  choiceLabel: string;
  effectSummary: string;
  offenseBonus: number;
  defenseBonus: number;
  deepPassBonus: number;
  sackReduction: number;
  fgBonus: number;
}

export interface WeeklyRpgChoice {
  id: 'A' | 'B';
  label: string;
  effectText: string;
  reactionLine: string;
  buff: Omit<WeeklyCoachingBuff, 'week'>;
}

export interface WeeklyRpgBriefing {
  id: string;
  kind: 'PROLOGUE' | 'RETIREMENT_COUNSEL' | 'DILEMMA' | 'TIP';
  speaker: CoachRole;
  speakerName: string;
  speakerTitle: string;
  dialogue: string;
  choices?: [WeeklyRpgChoice, WeeklyRpgChoice];
}

export type RetirementEndingGrade =
  | 'HALL_OF_FAME'
  | 'BROADCAST_LEGEND'
  | 'COLLEGE_LEGEND'
  | 'ROMANTIC_ACADEMY';

export interface RetirementEndingResult {
  grade: RetirementEndingGrade;
  badgeText: string;
  title: string;
  subtitle: string;
  epilogueLines: string[];
  tributeSpeaker: CoachRole;
  tributeQuote: string;
  accentColor: string;
}

export const DEFAULT_COACH_NAME = '김감독';
export const DEFAULT_COACH_START_AGE = 26;
export const COACH_START_AGE_OPTIONS = [24, 25, 26, 27, 28];

export function formatCoachDisplayTitle(name: string): string {
  const trimmed = name.trim() || DEFAULT_COACH_NAME;
  return trimmed.endsWith('감독') ? trimmed : `${trimmed} 감독`;
}

export function createInitialCoachProfile(
  coachName: string,
  startAge: number,
  teamId: string,
  seasonYear: number,
  mode: SeasonEraMode
): CoachProfile {
  const safeName = coachName.trim() || DEFAULT_COACH_NAME;
  const safeAge = Math.max(24, Math.min(28, Math.round(startAge)));
  const team = resolveTeamForYear(teamId, seasonYear, mode);
  return {
    coachName: safeName,
    startAge: safeAge,
    currentAge: safeAge,
    careerYear: 1,
    teamStints: [
      {
        teamId: team.id,
        teamName: team.name,
        abbr: team.abbr,
        primaryColor: team.primaryColor,
        secondaryColor: team.secondaryColor,
        fromYear: seasonYear,
        toYear: seasonYear,
        wins: 0,
        losses: 0,
        ties: 0,
        superBowlWins: 0,
      },
    ],
  };
}

export function evaluateRetirementEnding(stats: {
  coachName: string;
  startAge: number;
  currentAge: number;
  superBowlWins: number;
  totalWins: number;
  totalLosses: number;
  totalTies: number;
  playoffAppearances: number;
  scorigamiCount: number;
}): RetirementEndingResult {
  const totalGames = stats.totalWins + stats.totalLosses + stats.totalTies;
  const winPct =
    totalGames > 0 ? (stats.totalWins + stats.totalTies * 0.5) / totalGames : 0;
  const winPctText = `${(winPct * 100).toFixed(1)}%`;

  if (stats.superBowlWins >= 3) {
    return {
      grade: 'HALL_OF_FAME',
      badgeText: 'S RANK · PRO FOOTBALL HALL OF FAME',
      title: '전설의 명예의 전당(Hall of Fame) 헌액 & NFL 최고 명장',
      subtitle: `슈퍼볼 ${stats.superBowlWins}회 우승 · 통산 승률 ${winPctText}`,
      epilogueLines: [
        `${stats.startAge}세의 나이에 최연소 사령탑으로 데뷔한 ${stats.coachName} 감독은 결국 미식축구 역사의 가장 높은 봉우리에 올랐습니다.`,
        `총 ${stats.superBowlWins}개의 빈스 롬바르디 트로피를 들어 올리며 캔턴(Canton) 명예의 전당에 만장일치 첫 턴으로 헌액되었습니다.`,
        `리그는 그의 전술 철학을 기념해 매년 최고의 감독에게 수여하는 트로피에 그의 이름을 새겼습니다.`,
      ],
      tributeSpeaker: 'GM',
      tributeQuote: `감독님과 함께 왕조를 세운 세월은 제 인생 최고의 영광이었습니다. 명예의 전당 골드 재킷을 진심으로 축하드립니다!`,
      accentColor: '#FBBF24',
    };
  }

  if (stats.superBowlWins >= 1) {
    return {
      grade: 'BROADCAST_LEGEND',
      badgeText: 'A RANK · BROADCASTING LEGEND',
      title: '프랜차이즈 영웅 & 전국 방송 메인 해설위원(Broadcasting Legend) 전향',
      subtitle: `슈퍼볼 ${stats.superBowlWins}회 우승 · 플레이오프 ${stats.playoffAppearances}회 진출`,
      epilogueLines: [
        `${stats.startAge}세에 시작한 도전 끝에 빈스 롬바르디 트로피를 품에 안은 ${stats.coachName} 감독은 구단의 영원한 영웅으로 남았습니다.`,
        `은퇴 직후 미국 전역 생중계 프라임타임 메인 해설위원으로 발탁되어 날카로운 작전 해설과 유쾌한 입담으로 제2의 전성기를 열었습니다.`,
        `슈퍼볼 시즌마다 시청자들이 가장 기다리는 목소리가 되어, 그라운드 밖에서도 NFL의 얼굴로 활약하고 있습니다.`,
      ],
      tributeSpeaker: 'OC',
      tributeQuote: `감독님의 작전 해석은 방송 부스에서도 단연 최고입니다! 이제 헤드셋 대신 마이크를 잡고 전국 팬들을 사로잡으실 차례군요.`,
      accentColor: '#38BDF8',
    };
  }

  if (winPct >= 0.5) {
    return {
      grade: 'COLLEGE_LEGEND',
      badgeText: 'B RANK · RESPECTED TACTICIAN',
      title: '리그가 존경하는 베테랑 전술가 & 대학 미식축구 명예 감독',
      subtitle: `통산 ${stats.totalWins}승 ${stats.totalLosses}패 (승률 ${winPctText})`,
      epilogueLines: [
        `비록 마지막 슈퍼볼 반지와는 아쉽게 인연이 닿지 않았지만, ${stats.coachName} 감독의 팀은 언제나 리그에서 가장 상대하기 까다로운 강호였습니다.`,
        `통산 승률 ${winPctText}의 꾸준한 전술 역량을 인정받아 명문 대학 미식축구 프로그램의 명예 감독 겸 총괄 어드바이저로 초빙되었습니다.`,
        `그의 지도를 받은 수많은 제자들이 매년 NFL 1라운드 드래프트 무대에 오르며 그의 전술 계보를 이어가고 있습니다.`,
      ],
      tributeSpeaker: 'DC',
      tributeQuote: `우승 반지 하나로 감독님의 위대함을 다 재단할 순 없습니다. 리그 모든 코치들이 지금도 감독님의 게임플랜을 교과서처럼 공부합니다!`,
      accentColor: '#34D399',
    };
  }

  return {
    grade: 'ROMANTIC_ACADEMY',
    badgeText: 'C RANK · PASSIONATE MENTOR',
    title: '20대부터 열정을 불태운 낭만파 야인 감독 & 유소년 아카데미 설립',
    subtitle: `${stats.startAge}세→${stats.currentAge}세 · 스코리가미 ${stats.scorigamiCount}회 기록`,
    epilogueLines: [
      `험난한 승부의 세계 속에서도 끝까지 자신만의 풋볼을 포기하지 않았던 ${stats.coachName} 감독은 팬들에게 잊지 못할 드라마를 남겼습니다.`,
      `은퇴 후 고향으로 돌아가 '젊은 꿈나무 풋볼 아카데미'를 설립해 20대 시절 자신이 품었던 순수한 열정을 아이들에게 전수하고 있습니다.`,
      `승패를 넘어 미식축구를 사랑하는 법을 가르친 그의 아카데미에는 오늘도 환한 웃음소리가 가득합니다.`,
    ],
    tributeSpeaker: 'OC',
    tributeQuote: `감독님과 함께 밤새 플레이북을 고민하던 날들이 아직도 생생합니다. 언젠가 아카데미 출신 제자가 NFL에 데뷔하면 꼭 초대해 주세요!`,
    accentColor: '#C084FC',
  };
}

interface LockerRoomDilemmaDef {
  id: string;
  speaker: CoachRole;
  speakerName: string;
  speakerTitle: string;
  dialogue: string;
  choices: [WeeklyRpgChoice, WeeklyRpgChoice];
}

const LOCKER_ROOM_DILEMMAS: LockerRoomDilemmaDef[] = [
  {
    id: 'wr-deep-practice',
    speaker: 'OC',
    speakerName: '알렉스 첸 OC',
    speakerTitle: '공격 코디네이터',
    dialogue:
      '감독님, 주전 리시버진이 이번 주 특별 딥패스 합동 훈련을 자청했습니다. 강도 높은 스케줄인데 승인하시겠습니까?',
    choices: [
      {
        id: 'A',
        label: 'A. 강행한다 (딥패스 +6% · OFF +1)',
        effectText: '이번 주 딥패스 성공률 +6% & 공격력 +1 (고강도 훈련)',
        reactionLine:
          '좋습니다 감독님! 리시버들과 쿼터백의 호흡이 최고조입니다. 이번 주 딥볼로 상대 세컨더리를 흔들어 보죠!',
        buff: {
          choiceLabel: '특별 딥패스 훈련',
          effectSummary: '이번 주 OFF +1 · 딥패스 +6%',
          offenseBonus: 1,
          defenseBonus: 0,
          deepPassBonus: 0.06,
          sackReduction: 0,
          fgBonus: 0,
        },
      },
      {
        id: 'B',
        label: 'B. 휴식을 준다 (안정성 유지 · 색 -15%)',
        effectText: '선수단 피로 관리 · 이번 주 색 허용률 -15%',
        reactionLine:
          '현명한 판단입니다. 충분한 회복 덕분에 오펜시브 라인과 리시버 모두 침착하게 경기를 치를 수 있을 겁니다.',
        buff: {
          choiceLabel: '컨디션 회복 & 안정 운영',
          effectSummary: '이번 주 색 허용률 -15%',
          offenseBonus: 0,
          defenseBonus: 0,
          deepPassBonus: 0,
          sackReduction: 0.15,
          fgBonus: 0,
        },
      },
    ],
  },
  {
    id: 'dc-blitz-install',
    speaker: 'DC',
    speakerName: '빅터 스톤 DC',
    speakerTitle: '수비 코디네이터',
    dialogue:
      '감독님! 상대 쿼터백이 압박에 약점을 보입니다. 이번 주 수비 미팅에서 공격적인 올아웃 블리츠 패키지를 집중 연습할까요?',
    choices: [
      {
        id: 'A',
        label: 'A. 공격적 블리츠 특훈 (이번 주 DEF +2)',
        effectText: '이번 주 수비 오버롤 +2 (강력한 패스러시)',
        reactionLine:
          '하하! 역시 감독님답습니다. 경기 시작부터 상대 포켓을 완전히 붕괴시켜 버리죠!',
        buff: {
          choiceLabel: '블리츠 집중 특훈',
          effectSummary: '이번 주 DEF +2',
          offenseBonus: 0,
          defenseBonus: 2,
          deepPassBonus: 0,
          sackReduction: 0,
          fgBonus: 0,
        },
      },
      {
        id: 'B',
        label: 'B. 기본기 & 존 수비 정비 (DEF +1 · OFF +1)',
        effectText: '공수 밸런스 정비 · 이번 주 OFF +1 / DEF +1',
        reactionLine:
          '알겠습니다 감독님. 무리한 도박 대신 탄탄한 기본기와 턴오버 방지 훈련으로 공수 균형을 맞추겠습니다.',
        buff: {
          choiceLabel: '공수 기본기 정비',
          effectSummary: '이번 주 OFF +1 · DEF +1',
          offenseBonus: 1,
          defenseBonus: 1,
          deepPassBonus: 0,
          sackReduction: 0,
          fgBonus: 0,
        },
      },
    ],
  },
  {
    id: 'ol-protection-camp',
    speaker: 'OC',
    speakerName: '알렉스 첸 OC',
    speakerTitle: '공격 코디네이터',
    dialogue:
      '상대 프론트 세븐이 만만치 않습니다. 이번 주 훈련 비중을 패스 프로텍션과 런 블로킹 중 어디에 집중할까요?',
    choices: [
      {
        id: 'A',
        label: 'A. 철벽 패스 프로텍션 합숙 (색 허용률 -25%)',
        effectText: '이번 주 색 허용률 -25% & 공격력 +1',
        reactionLine:
          '쿼터백에게 여유로운 포켓을 선물하겠습니다. 라인맨들이 블리츠 픽업 패턴을 완벽히 외웠습니다!',
        buff: {
          choiceLabel: '패스 프로텍션 합숙',
          effectSummary: '이번 주 OFF +1 · 색 허용률 -25%',
          offenseBonus: 1,
          defenseBonus: 0,
          deepPassBonus: 0,
          sackReduction: 0.25,
          fgBonus: 0,
        },
      },
      {
        id: 'B',
        label: 'B. 파워 런 블로킹 리허설 (이번 주 OFF +2)',
        effectText: '이번 주 공격 오버롤 +2 (강력한 지상전)',
        reactionLine:
          '트렌치 싸움에서 힘으로 밀어붙이죠! 이번 주 인사이드·아웃사이드 런 모두 불을 뿜을 겁니다.',
        buff: {
          choiceLabel: '파워 런 블로킹 특훈',
          effectSummary: '이번 주 OFF +2',
          offenseBonus: 2,
          defenseBonus: 0,
          deepPassBonus: 0,
          sackReduction: 0,
          fgBonus: 0,
        },
      },
    ],
  },
  {
    id: 'gm-special-teams-kicking',
    speaker: 'GM',
    speakerName: '아서 벤슨 GM',
    speakerTitle: '단장 / 스카우트 총괄',
    dialogue:
      '감독님, 스페셜팀 코치가 이번 주 접전 상황을 대비해 야간 장거리 필드골 집중 훈련을 요청했습니다. 어떻게 할까요?',
    choices: [
      {
        id: 'A',
        label: 'A. 야간 키킹 특훈 승인 (FG 성공률 +8%)',
        effectText: '이번 주 필드골 성공률 +8% & 수비력 +1',
        reactionLine:
          '탁월한 결정입니다. 막판 3점 승부에서 우리 키커의 오른발이 승리를 가져다줄 겁니다.',
        buff: {
          choiceLabel: '야간 필드골 특훈',
          effectSummary: '이번 주 FG +8% · DEF +1',
          offenseBonus: 0,
          defenseBonus: 1,
          deepPassBonus: 0,
          sackReduction: 0,
          fgBonus: 8,
        },
      },
      {
        id: 'B',
        label: 'B. 라커룸 팀 빌딩 미팅 (OFF +1 · DEF +1)',
        effectText: '사기 진작 · 이번 주 OFF +1 / DEF +1',
        reactionLine:
          '라커룸 분위기가 그 어느 때보다 뜨겁습니다! 선수단 전원이 감독님을 위해 뛸 준비가 되어 있습니다.',
        buff: {
          choiceLabel: '라커룸 결속력 강화',
          effectSummary: '이번 주 OFF +1 · DEF +1',
          offenseBonus: 1,
          defenseBonus: 1,
          deepPassBonus: 0,
          sackReduction: 0,
          fgBonus: 0,
        },
      },
    ],
  },
  {
    id: 'dc-film-study',
    speaker: 'DC',
    speakerName: '빅터 스톤 DC',
    speakerTitle: '수비 코디네이터',
    dialogue:
      '감독님, 새벽까지 상대 경기 필름을 분석해 습관을 몇 가지 포착했습니다. 선수들에게 어느 쪽을 집중 브리핑할까요?',
    choices: [
      {
        id: 'A',
        label: 'A. 상대 패스 루트 간파 (DEF +2)',
        effectText: '이번 주 수비 오버롤 +2 (턴오버 유도)',
        reactionLine:
          '세컨더리 선수들이 상대 쿼터백의 시선 패턴을 완전히 익혔습니다. 인터셉트를 기대해 보셔도 좋습니다!',
        buff: {
          choiceLabel: '상대 패싱 필름 분석',
          effectSummary: '이번 주 DEF +2',
          offenseBonus: 0,
          defenseBonus: 2,
          deepPassBonus: 0,
          sackReduction: 0,
          fgBonus: 0,
        },
      },
      {
        id: 'B',
        label: 'B. 상대 수비 약점 공략 (OFF +1 · 딥패스 +5%)',
        effectText: '이번 주 공격력 +1 & 딥패스 성공률 +5%',
        reactionLine:
          '공격 코디네이터에게도 필름을 공유했습니다. 상대 세이프티 뒷공간을 완벽하게 찔러보죠!',
        buff: {
          choiceLabel: '상대 세컨더리 약점 공략',
          effectSummary: '이번 주 OFF +1 · 딥패스 +5%',
          offenseBonus: 1,
          defenseBonus: 0,
          deepPassBonus: 0.05,
          sackReduction: 0,
          fgBonus: 0,
        },
      },
    ],
  },
];

export const DILEMMA_WEEKS = new Set([3, 6, 10, 13, 16]);

export function buildWeeklyRpgBriefing(params: {
  seasonYear: number;
  currentWeek: number;
  totalWeeks: number;
  mode: SeasonEraMode;
  userTeamName: string;
  userTeamOff: number;
  userTeamDef: number;
  opponent: {
    name: string;
    abbr: string;
    offenseRating: number;
    defenseRating: number;
    isDivisionGame: boolean;
    isHome: boolean;
  } | null;
  isPostseason: boolean;
  postseasonRoundKo?: string;
  coachProfile: CoachProfile;
  prologueDismissed: boolean;
  retirementAdviceDismissedYear: number | null;
  weeklyEventAlreadyResolved: boolean;
}): WeeklyRpgBriefing {
  const {
    seasonYear,
    currentWeek,
    totalWeeks,
    userTeamName,
    opponent,
    isPostseason,
    postseasonRoundKo,
    coachProfile,
    prologueDismissed,
    retirementAdviceDismissedYear,
    weeklyEventAlreadyResolved,
  } = params;

  // 1. Career Opening Prologue (20s Prodigy Head Coach Debut)
  if (!prologueDismissed && coachProfile.careerYear === 1 && currentWeek === 1) {
    return {
      id: `prologue-${seasonYear}`,
      kind: 'PROLOGUE',
      speaker: 'GM',
      speakerName: '아서 벤슨 GM',
      speakerTitle: '단장 / 스카우트 총괄',
      dialogue: `${coachProfile.startAge}세 최연소 코치 출신 신임 감독 ${coachProfile.coachName}님! ${seasonYear} 시즌 ${userTeamName}의 새 사령탑 부임을 진심으로 환영합니다. 언론은 아직 반신반의하지만, 저희 프런트는 감독님의 천재적인 전술 감각을 믿습니다. 첫 시즌부터 왕조의 초석을 다져주시죠!`,
    };
  }

  // 2. Age 65+ Honorable Retirement Counsel (once per season at Week 1)
  if (
    coachProfile.currentAge >= 65 &&
    currentWeek === 1 &&
    retirementAdviceDismissedYear !== seasonYear
  ) {
    return {
      id: `retire-counsel-${seasonYear}`,
      kind: 'RETIREMENT_COUNSEL',
      speaker: 'GM',
      speakerName: '아서 벤슨 GM',
      speakerTitle: '단장 / 스카우트 총괄',
      dialogue: `${coachProfile.coachName} 감독님, 어느덧 ${coachProfile.currentAge}세(커리어 ${coachProfile.careerYear}년차)를 맞이하셨습니다. 구단과 리그 모두가 감독님의 위대한 여정에 경의를 표하고 있습니다. 올 시즌도 현역을 이어가시겠습니까, 아니면 명예로운 은퇴식을 준비해 드릴까요?`,
    };
  }

  // 3. Periodic Locker Room Dilemma (every 3-4 weeks during regular season)
  if (
    !isPostseason &&
    currentWeek <= totalWeeks &&
    opponent &&
    DILEMMA_WEEKS.has(currentWeek) &&
    !weeklyEventAlreadyResolved
  ) {
    const idx = (seasonYear * 7 + currentWeek * 3) % LOCKER_ROOM_DILEMMAS.length;
    const dilemma = LOCKER_ROOM_DILEMMAS[idx];
    return {
      id: `dilemma-${seasonYear}-w${currentWeek}`,
      kind: 'DILEMMA',
      speaker: dilemma.speaker,
      speakerName: dilemma.speakerName,
      speakerTitle: dilemma.speakerTitle,
      dialogue: dilemma.dialogue,
      choices: dilemma.choices,
    };
  }

  // 4. Postseason Special Briefing
  if (isPostseason) {
    return {
      id: `po-tip-${seasonYear}-${postseasonRoundKo ?? 'po'}`,
      kind: 'TIP',
      speaker: 'DC',
      speakerName: '빅터 스톤 DC',
      speakerTitle: '수비 코디네이터',
      dialogue: `${coachProfile.coachName} 감독님, 드디어 ${postseasonRoundKo ?? '포스트시즌'} 무대입니다! 단판 승부에는 무승부가 없습니다. 턴오버 하나가 시즌 전체를 결정짓는 만큼 3rd 다운 수비와 클러치 타임아웃 관리에 모든 집중력을 쏟아부으시죠!`,
    };
  }

  // 5. Regular Season Complete (Ready for Playoffs)
  if (currentWeek > totalWeeks) {
    return {
      id: `reg-done-${seasonYear}`,
      kind: 'TIP',
      speaker: 'GM',
      speakerName: '아서 벤슨 GM',
      speakerTitle: '단장 / 스카우트 총괄',
      dialogue: `${seasonYear} 정규시즌 ${totalWeeks}주 대장정이 모두 끝났습니다, ${coachProfile.coachName} 감독님! 이제 포스트시즌에 진입해 빈스 롬바르디 트로피를 향한 마지막 승부를 확인하실 차례입니다.`,
    };
  }

  // 6. Bye Week
  if (!opponent) {
    return {
      id: `bye-${seasonYear}-w${currentWeek}`,
      kind: 'TIP',
      speaker: 'GM',
      speakerName: '아서 벤슨 GM',
      speakerTitle: '단장 / 스카우트 총괄',
      dialogue: `이번 ${currentWeek}주차는 공식 휴식 주(Bye Week)입니다. 선수단이 재충전하는 동안 타 구장 경기 결과와 플레이오프 시드 경쟁 구도를 점검해 두시죠!`,
    };
  }

  // 7. Matchup-Specific Scouting Tip from OC / DC / GM
  const oppDefWeak = opponent.defenseRating <= 81;
  const oppOffStrong = opponent.offenseRating >= 87;
  const oppDefStrong = opponent.defenseRating >= 87;

  if (opponent.isDivisionGame && currentWeek % 2 === 1) {
    return {
      id: `tip-${seasonYear}-w${currentWeek}`,
      kind: 'TIP',
      speaker: 'DC',
      speakerName: '빅터 스톤 DC',
      speakerTitle: '수비 코디네이터',
      dialogue: `감독님, 이번 ${currentWeek}주차는 디비전 라이벌 ${opponent.name}(OFF ${opponent.offenseRating} / DEF ${opponent.defenseRating})전입니다! 디비전 승률은 플레이오프 타이브레이커의 핵심이니, 초반부터 런 스톱으로 기선 제압을 노려보시죠!`,
    };
  }

  if (oppDefWeak) {
    return {
      id: `tip-${seasonYear}-w${currentWeek}`,
      kind: 'TIP',
      speaker: 'OC',
      speakerName: '알렉스 첸 OC',
      speakerTitle: '공격 코디네이터',
      dialogue: `감독님, 이번 상대 ${opponent.name}은 수비(DEF ${opponent.defenseRating})가 허술합니다! 인사이드 런으로 박스를 끌어들인 뒤 플레이액션과 딥패스를 섞으면 대량 득점이 가능합니다!`,
    };
  }

  if (oppOffStrong) {
    return {
      id: `tip-${seasonYear}-w${currentWeek}`,
      kind: 'TIP',
      speaker: 'DC',
      speakerName: '빅터 스톤 DC',
      speakerTitle: '수비 코디네이터',
      dialogue: `주의하십시오 감독님! ${opponent.name}의 공격진(OFF ${opponent.offenseRating})은 리그 정상급 화력입니다. 3rd 다운 패싱 상황에서 존 커버리지나 기습 블리츠로 리듬을 끊고, 공격에서는 런 위주로 시계를 오래 소모하는 전략이 유효합니다.`,
    };
  }

  if (oppDefStrong) {
    return {
      id: `tip-${seasonYear}-w${currentWeek}`,
      kind: 'TIP',
      speaker: 'OC',
      speakerName: '알렉스 첸 OC',
      speakerTitle: '공격 코디네이터',
      dialogue: `${opponent.name}의 수비 벽(DEF ${opponent.defenseRating})이 상당히 견고합니다. 무리한 딥패스보다는 숏패스와 아웃사이드 런으로 착실히 1st 다운을 이어가며 상대 수비의 체력을 빼는 작전을 추천드립니다!`,
    };
  }

  const venueHint = opponent.isHome
    ? '홈 팬들의 열띤 응원을 등에 업고 초반 주도권을 잡아보시죠!'
    : '원정 경기인 만큼 턴오버를 최소화하고 확실한 레드존 득점에 집중해야 합니다.';

  return {
    id: `tip-${seasonYear}-w${currentWeek}`,
    kind: 'TIP',
    speaker: currentWeek % 3 === 0 ? 'GM' : 'OC',
    speakerName: currentWeek % 3 === 0 ? '아서 벤슨 GM' : '알렉스 첸 OC',
    speakerTitle: currentWeek % 3 === 0 ? '단장 / 스카우트 총괄' : '공격 코디네이터',
    dialogue: `감독님, ${currentWeek}주차 상대는 ${opponent.name}(OFF ${opponent.offenseRating} / DEF ${opponent.defenseRating})입니다. 전력 균형이 팽팽하니 ${venueHint}`,
  };
}

/**
 * Generates 2-3 realistic NFL head coaching job offers during the Coaching Carousel
 * based on the coach's career win percentage and championship reputation.
 */
export function generateCoachingCarouselOffers(params: {
  nextSeasonYear: number;
  mode: SeasonEraMode;
  currentUserTeamId: string;
  activeTeamIds: string[];
  teamRatings: Record<string, { offenseRating: number; defenseRating: number }>;
  worstToBestTeamIds: string[];
  careerWinPct: number;
  superBowlWins: number;
  rng?: RngFn;
}): CoachJobOffer[] {
  const {
    nextSeasonYear,
    mode,
    currentUserTeamId,
    activeTeamIds,
    teamRatings,
    worstToBestTeamIds,
    careerWinPct,
    superBowlWins,
    rng = Math.random,
  } = params;

  const otherIds = activeTeamIds.filter((id) => id !== currentUserTeamId);
  if (otherIds.length === 0) return [];

  const scored = otherIds.map((id) => {
    const team = resolveTeamForYear(id, nextSeasonYear, mode);
    const r = teamRatings[id] ?? {
      offenseRating: team.offenseRating,
      defenseRating: team.defenseRating,
    };
    const ovr = Math.round((r.offenseRating + r.defenseRating) / 2);
    const slotIdx = worstToBestTeamIds.indexOf(id);
    const draftSlot = slotIdx >= 0 ? slotIdx + 1 : Math.ceil(activeTeamIds.length / 2);
    return { team, off: r.offenseRating, def: r.defenseRating, ovr, draftSlot };
  });

  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const contenders = shuffle(scored.filter((s) => s.ovr >= 85));
  const midTier = shuffle(scored.filter((s) => s.ovr >= 80 && s.ovr < 85));
  const rebuilders = shuffle(scored.filter((s) => s.ovr < 82));

  const picked: Array<{
    item: (typeof scored)[number];
    offerType: CoachJobOffer['offerType'];
  }> = [];
  const usedIds = new Set<string>();

  const takeOne = (
    list: typeof scored,
    offerType: CoachJobOffer['offerType']
  ) => {
    const candidate = list.find((s) => !usedIds.has(s.team.id));
    if (candidate) {
      usedIds.add(candidate.team.id);
      picked.push({ item: candidate, offerType });
    }
  };

  const highReputation = superBowlWins >= 1 || careerWinPct >= 0.55;

  if (highReputation) {
    // High-reputation coaches get Contender + Playoff Hopeful + Rebuild offers
    takeOne(contenders.length > 0 ? contenders : midTier, 'CONTENDER');
    takeOne(midTier.length > 0 ? midTier : contenders, 'PLAYOFF_HOPEFUL');
    takeOne(rebuilders.length > 0 ? rebuilders : midTier, 'REBUILD');
  } else {
    // Developing coaches get Rebuild + Playoff Hopeful offers (plus occasional dark-horse)
    takeOne(rebuilders.length > 0 ? rebuilders : midTier, 'REBUILD');
    takeOne(midTier.length > 0 ? midTier : rebuilders, 'PLAYOFF_HOPEFUL');
    if (rng() < 0.6) {
      takeOne(rebuilders.length > 0 ? rebuilders : scored, 'REBUILD');
    }
  }

  return picked.map(({ item, offerType }) => {
    const badgeLabel =
      offerType === 'CONTENDER'
        ? '우승 후보 오퍼'
        : offerType === 'PLAYOFF_HOPEFUL'
          ? '도약 기대주 오퍼'
          : '리빌딩 전권 오퍼';

    const headline =
      offerType === 'CONTENDER'
        ? `${item.team.name}, 즉시 슈퍼볼 제패를 위해 감독님을 영입 희망!`
        : offerType === 'PLAYOFF_HOPEFUL'
          ? `${item.team.name}, 플레이오프 돌풍을 이끌 새 사령탑 제안`
          : `${item.team.name}, 전체 #${item.draftSlot}순위 픽과 함께 리빌딩 전권 위임`;

    const pitch =
      offerType === 'CONTENDER'
        ? `탄탄한 로스터(OFF ${item.off} / DEF ${item.def})가 준비되어 있습니다. 우승 반지를 추가할 절호의 기회입니다.`
        : offerType === 'PLAYOFF_HOPEFUL'
          ? `잠재력 있는 전력(OFF ${item.off} / DEF ${item.def})에 감독님의 전술이 더해지면 단숨에 디비전 우승을 노릴 수 있습니다.`
          : `상위 드래프트(#${item.draftSlot}순위)와 FA 예산을 바탕으로 바닥부터 나만의 왕조를 설계할 수 있습니다.`;

    return {
      teamId: item.team.id,
      teamName: item.team.name,
      abbr: item.team.abbr,
      primaryColor: item.team.primaryColor,
      secondaryColor: item.team.secondaryColor,
      conference: item.team.conference,
      division: item.team.division,
      offenseRating: item.off,
      defenseRating: item.def,
      draftSlot: item.draftSlot,
      offerType,
      badgeLabel,
      headline,
      pitch,
    };
  });
}
