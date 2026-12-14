import { CFB_CONFERENCE_META, getCfbTeamById } from '../data/cfbTeams';
import type {
  CoachRole,
  WeeklyRpgBriefing,
  WeeklyRpgChoice,
} from './coachChronicle';
import {
  getCfbRivalryMeta,
  isCfbCampusGamedayMatchup,
} from './cfbExtras';
import {
  formatApRank,
  getCfbTeamWithRatings,
  getCfbUserWeekGame,
  getUserActiveCfbPostseasonGame,
  type CfbDynastyState,
} from './cfbSeason';

interface CfbDilemmaDef {
  id: string;
  speaker: CoachRole;
  speakerName: string;
  speakerTitle: string;
  dialogue: string;
  choices: [WeeklyRpgChoice, WeeklyRpgChoice];
}

export const CFB_DILEMMA_WEEKS = new Set([2, 5, 8, 11]);

const CFB_LOCKER_ROOM_DILEMMAS: CfbDilemmaDef[] = [
  {
    id: 'cfb-up-tempo-spread',
    speaker: 'OC',
    speakerName: '알렉스 첸 OC',
    speakerTitle: '공격 코디네이터',
    dialogue:
      '감독님! 이번 주 공격 미팅에서 대학 풋볼 특유의 초고속 노허들 스프레드 패키지를 집중 연습하자는 의견이 나왔습니다. 어떤 방향으로 준비할까요?',
    choices: [
      {
        id: 'A',
        label: 'A. 업템포 딥패스 특훈 (딥패스 +6% · OFF +1)',
        effectText: '이번 주 딥패스 성공률 +6% & 공격력 +1',
        reactionLine:
          '좋습니다 감독님! 상대 수비가 숨 돌릴 틈도 없이 세컨더리 뒷공간을 폭격해 21점 차 대승 스타일 포인트까지 노려보겠습니다!',
        buff: {
          choiceLabel: '업템포 스프레드 특훈',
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
        label: 'B. 프로텍션 & 볼 컨트롤 (색 -20% · OFF +1)',
        effectText: '이번 주 색 허용률 -20% & 공격력 +1',
        reactionLine:
          '안정적인 선택입니다. 오펜시브 라인이 든든히 버텨주면 원정 소음 속에서도 침착하게 드라이브를 이어갈 수 있습니다.',
        buff: {
          choiceLabel: '프로텍션 & 볼 컨트롤',
          effectSummary: '이번 주 OFF +1 · 색 허용률 -20%',
          offenseBonus: 1,
          defenseBonus: 0,
          deepPassBonus: 0,
          sackReduction: 0.2,
          fgBonus: 0,
        },
      },
    ],
  },
  {
    id: 'cfb-campus-blitz-package',
    speaker: 'DC',
    speakerName: '빅터 스톤 DC',
    speakerTitle: '수비 코디네이터',
    dialogue:
      '감독님, 상대 대학 쿼터백이 압박에 흔들리는 영상이 포착됐습니다. 이번 주 수비 게임플랜을 공격적 블리츠로 밀어붙일까요?',
    choices: [
      {
        id: 'A',
        label: 'A. 올아웃 패스러시 특훈 (이번 주 DEF +2)',
        effectText: '이번 주 수비 오버롤 +2 (강력한 압박)',
        reactionLine:
          '하하! 디펜시브 라인과 라인배커들 눈빛이 살아났습니다. 3rd 다운마다 포켓을 완전히 무너뜨려 보죠!',
        buff: {
          choiceLabel: '캠퍼스 블리츠 패키지',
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
        label: 'B. 공수 밸런스 & 턴오버 정비 (OFF +1 · DEF +1)',
        effectText: '공수 균형 정비 · 이번 주 OFF +1 / DEF +1',
        reactionLine:
          '현명하십니다 감독님. 큰 도박 대신 탄탄한 존 수비와 기본기 위주로 완벽한 균형을 맞추겠습니다.',
        buff: {
          choiceLabel: '공수 기본기 밸런스',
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
    id: 'cfb-trench-power-camp',
    speaker: 'OC',
    speakerName: '알렉스 첸 OC',
    speakerTitle: '공격 코디네이터',
    dialogue:
      '컨퍼런스 강호들을 넘으려면 결국 라인 싸움(Trench Warfare)에서 이겨야 합니다. 이번 주 합동 훈련 초점을 어디에 맞출까요?',
    choices: [
      {
        id: 'A',
        label: 'A. 파워 런 블로킹 집중 (이번 주 OFF +2)',
        effectText: '이번 주 공격 오버롤 +2 (강력한 러싱)',
        reactionLine:
          '트렌치 싸움에서 힘으로 밀어붙이죠! 인사이드·아웃사이드 런으로 상대 수비 체력을 완전히 빼놓겠습니다.',
        buff: {
          choiceLabel: '트렌치 파워 런 특훈',
          effectSummary: '이번 주 OFF +2',
          offenseBonus: 2,
          defenseBonus: 0,
          deepPassBonus: 0,
          sackReduction: 0,
          fgBonus: 0,
        },
      },
      {
        id: 'B',
        label: 'B. 철벽 패스 프로텍션 (색 -25% · OFF +1)',
        effectText: '이번 주 색 허용률 -25% & 공격력 +1',
        reactionLine:
          '쿼터백에게 여유로운 포켓을 선물하겠습니다. 블리츠 픽업 루틴을 완벽히 숙지시켰습니다!',
        buff: {
          choiceLabel: '철벽 패스 프로텍션',
          effectSummary: '이번 주 OFF +1 · 색 허용률 -25%',
          offenseBonus: 1,
          defenseBonus: 0,
          deepPassBonus: 0,
          sackReduction: 0.25,
          fgBonus: 0,
        },
      },
    ],
  },
  {
    id: 'cfb-ad-pep-rally',
    speaker: 'GM',
    speakerName: '아서 벤슨 AD',
    speakerTitle: '대학 체육국장 (AD)',
    dialogue:
      '감독님! 이번 주 경기를 앞두고 캠퍼스 학생회가 대규모 펩 랠리와 스페셜팀 집중 야간 키킹 훈련을 제안했습니다. 어떤 쪽을 승인하시겠습니까?',
    choices: [
      {
        id: 'A',
        label: 'A. 야간 클러치 필드골 특훈 (FG +8% · DEF +1)',
        effectText: '이번 주 필드골 성공률 +8% & 수비력 +1',
        reactionLine:
          '대학 풋볼의 접전은 결국 키커 발끝에서 갈리죠. 막판 3점 승부에서 확실한 무기가 될 겁니다!',
        buff: {
          choiceLabel: '클러치 키킹 특훈',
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
        label: 'B. 캠퍼스 펩 랠리 & 팀 결속 (OFF +1 · DEF +1)',
        effectText: '선수단 사기 진작 · 이번 주 OFF +1 / DEF +1',
        reactionLine:
          '학생들과 선수단의 함성이 스타디움을 뒤흔들고 있습니다! 최고의 분위기 속에서 이번 주 경기를 치르겠습니다.',
        buff: {
          choiceLabel: '캠퍼스 펩 랠리 사기 충전',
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
];

export function computeCfbTeamOvr(offenseRating: number, defenseRating: number): number {
  return Math.round((offenseRating + defenseRating) / 2);
}

/**
 * Formats the Athletic Director's weekly CFP Selection Committee cutline summary
 * (AP Rank, Top-12 CFP Cutline status, and 21+ pt Style Points reminder).
 */
export function buildCfpCutlineStatusText(season: CfbDynastyState): string {
  const userApRank = season.apRanks[season.userTeamId] ?? null;
  if (userApRank !== null && userApRank <= 4) {
    return `[CFP 위원회 브리핑 · AP #${userApRank} / 1~4위 1R 부전승권] 현재 12팀 CFP 최상위 시드입니다! 21점 차 이상 대승으로 스타일 포인트를 쌓으면 부전승 시드를 굳힐 수 있습니다.`;
  }
  if (userApRank !== null && userApRank <= 12) {
    return `[CFP 위원회 브리핑 · AP #${userApRank} / 12팀 CFP 커트라인 진입] 현재 플레이오프 진출권입니다(12위 이내). 21점 차 이상 대승 시 위원회 스타일 포인트 가산으로 상위 시드 도약이 가능합니다.`;
  }
  if (userApRank !== null) {
    const gapTo12 = userApRank - 12;
    return `[CFP 위원회 브리핑 · AP #${userApRank} / 12강 커트라인까지 ${gapTo12}계단] 커트라인 문턱입니다! 강호 승리 또는 21점 차 이상 대승(스타일 포인트)으로 12위 이내 진입을 노리세요.`;
  }
  return `[CFP 위원회 브리핑 · AP NR / 12팀 커트라인 밖] 아직 전국 랭킹 밖이지만, 연승과 21점 차 이상 대승(스타일 포인트) 또는 Top 10 업셋으로 단숨에 AP Top 25와 CFP 레이스에 합류할 수 있습니다.`;
}

/**
 * Generates a 16-bit RPG Coaching Staff Briefing for Mode 3: CFB Dynasty.
 * - Athletic Director (AD) delivers weekly AP Ranking & 12-team CFP Cutline + Style Points briefings
 *   alongside opponent OVR scouting, Campus GameDay alerts, and Week 12 Rivalry Week stakes.
 * - Periodic interactive dilemmas (Weeks 2, 5, 8, 11) grant real weekly match buffs.
 */
export function buildCfbWeeklyRpgBriefing(season: CfbDynastyState): WeeklyRpgBriefing {
  const userTeam = getCfbTeamWithRatings(season, season.userTeamId);
  const userOvr = computeCfbTeamOvr(userTeam.offenseRating, userTeam.defenseRating);
  const userApRank = season.apRanks[season.userTeamId] ?? null;
  const coachName = season.career.coachName;
  const confShort = CFB_CONFERENCE_META[userTeam.conference].short;
  const cutlineText = buildCfpCutlineStatusText(season);

  // 1. Year 1 Week 1 Debut Prologue
  if (
    !season.prologueDismissed &&
    season.career.careerYear === 1 &&
    season.currentWeek === 1 &&
    !season.postseason
  ) {
    return {
      id: `cfb-prologue-${season.seasonYear}`,
      kind: 'PROLOGUE',
      speaker: 'GM',
      speakerName: '아서 벤슨 AD',
      speakerTitle: '대학 체육국장 (AD)',
      dialogue: `${coachName} 감독님, ${season.seasonYear} 시즌 ${userTeam.name}(${confShort} · OVR ${userOvr})의 새 사령탑 부임을 환영합니다! ${cutlineText} 12주차 라이벌리 위크 트로피와 12팀 CFP 우승을 향해 출발하시죠!`,
    };
  }

  // 2. Postseason Briefings (Conf Champ, 12-Team CFP, Bowl Games)
  if (season.postseason) {
    const po = season.postseason;
    if (po.currentRound === 'COMPLETE') {
      const champTeam = po.nationalChampionId
        ? getCfbTeamById(po.nationalChampionId)
        : null;
      const weWonTitle = po.nationalChampionId === season.userTeamId;
      const heismanIsOurs = po.heismanWinner?.teamId === season.userTeamId;
      return {
        id: `cfb-po-done-${season.seasonYear}`,
        kind: 'TIP',
        speaker: 'GM',
        speakerName: '아서 벤슨 AD',
        speakerTitle: '대학 체육국장 (AD)',
        dialogue: weWonTitle
          ? `해냈습니다 ${coachName} 감독님! ${userTeam.name}가 ${season.seasonYear} CFP 내셔널 챔피언에 등극했습니다!${
              heismanIsOurs
                ? ` 게다가 ${po.heismanWinner?.playerName} 선수의 하이즈먼 트로피 수상까지 트로피 진열대에 등재되었습니다!`
                : ''
            } 이제 오프시즌 고교 리크루팅과 트랜스퍼 포털로 왕조를 이어가시죠!`
          : `${season.seasonYear} 대학 풋볼 시즌이 ${champTeam?.name ?? '챔피언'}의 우승으로 마무리되었습니다.${
              heismanIsOurs
                ? ` 경사스럽게도 우리 팀 ${po.heismanWinner?.playerName} 선수가 하이즈먼 트로피를 수상했습니다!`
                : ''
            } 이제 오프시즌 리크루팅과 트랜스퍼 포털에서 졸업생 공백을 메울 차례입니다!`,
      };
    }

    const activeGame = getUserActiveCfbPostseasonGame(season);
    if (activeGame) {
      const oppId =
        activeGame.homeTeamId === season.userTeamId
          ? activeGame.awayTeamId
          : activeGame.homeTeamId;
      const opp = getCfbTeamWithRatings(season, oppId);
      const oppOvr = computeCfbTeamOvr(opp.offenseRating, opp.defenseRating);
      const oppRank = season.apRanks[oppId] ?? null;
      const isOffBias = opp.offenseRating >= opp.defenseRating;
      return {
        id: `cfb-po-game-${season.seasonYear}-${activeGame.id}`,
        kind: 'TIP',
        speaker: isOffBias ? 'DC' : 'OC',
        speakerName: isOffBias ? '빅터 스톤 DC' : '알렉스 첸 OC',
        speakerTitle: isOffBias ? '수비 코디네이터' : '공격 코디네이터',
        dialogue: isOffBias
          ? `${coachName} 감독님, ${activeGame.gameName} 단판 승부입니다! 상대 ${formatApRank(oppRank)} ${opp.name}(OVR ${oppOvr} · OFF ${opp.offenseRating}/DEF ${opp.defenseRating})의 화력이 강합니다. 플레이오프에서는 약팀 투지 보정으로 체급 차가 절반으로 줄어드니 턴오버 방지와 대학 연장전까지 철저히 대비하시죠!`
          : `${coachName} 감독님, ${activeGame.gameName} 무대입니다! 상대 ${formatApRank(oppRank)} ${opp.name}(OVR ${oppOvr} · OFF ${opp.offenseRating}/DEF ${opp.defenseRating})는 수비가 탄탄합니다. 숏패스·아웃사이드 런으로 체인을 이어가고, 2·4쿼터 2분 이내 필드골 찬스도 놓치지 마시죠!`,
      };
    }

    return {
      id: `cfb-po-wait-${season.seasonYear}-${po.currentRound}`,
      kind: 'TIP',
      speaker: 'GM',
      speakerName: '아서 벤슨 AD',
      speakerTitle: '대학 체육국장 (AD)',
      dialogue: `${coachName} 감독님, 현재 포스트시즌 라운드가 진행 중입니다. 이번 라운드에 우리 팀은 부전승 또는 대기 상태입니다. 라운드를 진행해 다음 대진과 내셔널 챔피언 향방을 확인하시죠!`,
    };
  }

  // 3. Regular Season Finished (Week 13 — Ready for Conference Championships)
  if (season.currentWeek > season.totalWeeks) {
    return {
      id: `cfb-reg-done-${season.seasonYear}`,
      kind: 'TIP',
      speaker: 'GM',
      speakerName: '아서 벤슨 AD',
      speakerTitle: '대학 체육국장 (AD)',
      dialogue: `${season.seasonYear} 정규시즌 12경기가 모두 종료되었습니다! ${cutlineText} 이제 4대 컨퍼런스 챔피언십을 거쳐 12팀 CFP 플레이오프와 볼 게임 대진을 확정지으시죠!`,
    };
  }

  // 4. Current Regular Season Matchup
  const nextGame = getCfbUserWeekGame(season, season.currentWeek);
  if (!nextGame) {
    return {
      id: `cfb-idle-${season.seasonYear}-w${season.currentWeek}`,
      kind: 'TIP',
      speaker: 'GM',
      speakerName: '아서 벤슨 AD',
      speakerTitle: '대학 체육국장 (AD)',
      dialogue: `${cutlineText} 이번 ${season.currentWeek}주차 일정을 점검하고 다음 경기를 준비하시죠!`,
    };
  }

  const isUserHome = nextGame.homeTeamId === season.userTeamId;
  const oppId = isUserHome ? nextGame.awayTeamId : nextGame.homeTeamId;
  const opp = getCfbTeamWithRatings(season, oppId);
  const oppOvr = computeCfbTeamOvr(opp.offenseRating, opp.defenseRating);
  const oppRank = season.apRanks[oppId] ?? null;
  const rivalryMeta = getCfbRivalryMeta(nextGame.homeTeamId, nextGame.awayTeamId);
  const isCampusGameday = isCfbCampusGamedayMatchup(
    season.apRanks[nextGame.homeTeamId] ?? null,
    season.apRanks[nextGame.awayTeamId] ?? null
  );

  // 5. Periodic Interactive Locker Room Dilemma (Weeks 2, 5, 8, 11)
  if (
    CFB_DILEMMA_WEEKS.has(season.currentWeek) &&
    season.weeklyChoiceResolvedWeek !== season.currentWeek
  ) {
    const idx =
      (season.seasonYear * 5 + season.currentWeek * 3) %
      CFB_LOCKER_ROOM_DILEMMAS.length;
    const dilemma = CFB_LOCKER_ROOM_DILEMMAS[idx];
    const cfpTag =
      userApRank !== null && userApRank <= 12
        ? `AP #${userApRank} · CFP 12강권`
        : `${formatApRank(userApRank)} · CFP 커트라인 밖`;
    return {
      id: `cfb-dilemma-${season.seasonYear}-w${season.currentWeek}`,
      kind: 'DILEMMA',
      speaker: dilemma.speaker,
      speakerName: dilemma.speakerName,
      speakerTitle: dilemma.speakerTitle,
      dialogue: `[${cfpTag} | WK ${season.currentWeek} vs ${formatApRank(oppRank)} ${opp.school} OVR ${oppOvr}] ${dilemma.dialogue}`,
      choices: dilemma.choices,
    };
  }

  // 6. Week 12 Rivalry Week & Named Rivalry Trophy Briefing (AD)
  if (season.currentWeek === 12 || rivalryMeta) {
    const rivalryTitle = rivalryMeta
      ? `${rivalryMeta.nameKo} — ${rivalryMeta.trophyNameKo}`
      : `WK ${season.currentWeek} 라이벌리 위크`;
    return {
      id: `cfb-ad-rivalry-${season.seasonYear}-w${season.currentWeek}`,
      kind: 'TIP',
      speaker: 'GM',
      speakerName: '아서 벤슨 AD',
      speakerTitle: '대학 체육국장 (AD)',
      dialogue: `${cutlineText} 이번 주는 ${rivalryTitle} 대결(${formatApRank(oppRank)} ${opp.name} · OVR ${oppOvr}, OFF ${opp.offenseRating}/DEF ${opp.defenseRating})입니다! 라이벌전은 언더독 투지 보정으로 접전이 벌어지며, 승리 시 트로피 진열대에 전통 트로피가 수집되고 팬 민심이 +12% 급상승합니다!`,
    };
  }

  // 7. 📺 CAMPUS GAMEDAY Top 10 Showdown Briefing (AD)
  if (isCampusGameday) {
    return {
      id: `cfb-ad-gameday-${season.seasonYear}-w${season.currentWeek}`,
      kind: 'TIP',
      speaker: 'GM',
      speakerName: '아서 벤슨 AD',
      speakerTitle: '대학 체육국장 (AD)',
      dialogue: `📺 CAMPUS GAMEDAY 선정! 전국 생중계 Top 10 빅매치(${formatApRank(userApRank)} 우리 팀 OVR ${userOvr} vs ${formatApRank(oppRank)} ${opp.name} OVR ${oppOvr})입니다! ${cutlineText} 오늘 홈 관중 소음 효과가 극대화되니 ${
        isUserHome
          ? '홈 함성을 등에 업고 상대 공격을 압박해 승기를 잡으시죠!'
          : '원정 초고음량 소음 속에서 2·3·4다운 폴스 스타트와 턴오버를 철저히 경계하세요!'
      }`,
    };
  }

  // 8. Field Storming Upset Alert (NR vs Top 10)
  if (userApRank === null && oppRank !== null && oppRank <= 10) {
    return {
      id: `cfb-ad-upset-${season.seasonYear}-w${season.currentWeek}`,
      kind: 'TIP',
      speaker: 'GM',
      speakerName: '아서 벤슨 AD',
      speakerTitle: '대학 체육국장 (AD)',
      dialogue: `${cutlineText} 이번 주 전국 #${oppRank} 강호 ${opp.name}(OVR ${oppOvr} · OFF ${opp.offenseRating}/DEF ${opp.defenseRating})을 꺾으면 🚨 FIELD STORMING 업셋 연출과 함께 AP 랭킹이 수직 상승합니다! 런 위주로 시계를 태우고 3rd 다운 존 수비로 버텨보시죠!`,
    };
  }

  // 9. Standard Weekly AD CFP Cutline + Opponent OVR Tactical Scouting Briefing
  let tacticalHint = '';
  if (opp.defenseRating <= 81) {
    tacticalHint = `상대 수비(DEF ${opp.defenseRating})가 약하니 인사이드 런 후 플레이액션·딥패스로 21점 차 이상 스타일 포인트 대승을 노려보세요!`;
  } else if (opp.offenseRating >= 88) {
    tacticalHint = `상대 공격(OFF ${opp.offenseRating})이 매우 강하니 존 수비·기습 블리츠로 리듬을 끊고 런 게임으로 시계를 관리하세요.`;
  } else if (opp.defenseRating >= 88) {
    tacticalHint = `상대 수비(DEF ${opp.defenseRating})가 탄탄하니 숏패스·아웃사이드 런으로 착실히 전진하고 2·4쿼터 2분 이내 필드골도 적극 활용하세요.`;
  } else {
    tacticalHint =
      userOvr >= oppOvr + 5
        ? `전력(우리 OVR ${userOvr} vs 상대 OVR ${oppOvr})상 우위입니다! 초반부터 격차를 벌려 21점 차 이상 대승 보너스를 노려보시죠.`
        : isUserHome
          ? `${userTeam.stadiumName} 홈 이점을 살려 턴오버 없이 레드존 득점에 집중하세요.`
          : `${opp.stadiumName} 원정 소음을 의식해 안정적인 1st 다운 갱신에 집중하세요.`;
  }

  return {
    id: `cfb-ad-brief-${season.seasonYear}-w${season.currentWeek}`,
    kind: 'TIP',
    speaker: 'GM',
    speakerName: '아서 벤슨 AD',
    speakerTitle: '대학 체육국장 (AD)',
    dialogue: `${cutlineText} WK ${season.currentWeek} 상대는 ${formatApRank(oppRank)} ${opp.name}(OVR ${oppOvr} · OFF ${opp.offenseRating}/DEF ${opp.defenseRating})입니다. ${tacticalHint}`,
  };
}
