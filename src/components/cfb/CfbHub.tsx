import { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Briefcase,
  Calendar,
  FastForward,
  Flame,
  GraduationCap,
  Home,
  ListOrdered,
  Play,
  Save,
  Shield,
  Star,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import {
  CFB_CONFERENCE_META,
  CFB_PLAYABLE_CONFERENCES,
  getCfbTeamById,
  type CfbConference,
} from '../../data/cfbTeams';
import {
  computeCfbStandings,
  ensureCfbUserRoster,
  formatApRank,
  getCfbConferenceStandings,
  getCfbTeamWithRatings,
  getCfbUserWeekGame,
  getUserActiveCfbPostseasonGame,
  type CfbDynastyState,
  type CfbPostseasonMatchup,
  type CfbRecruitCard,
  type CfbRosterPlayer,
  type CfbScheduledGame,
} from '../../engine/cfbSeason';
import {
  DIFFICULTY_ORDER,
  DIFFICULTY_PROFILES,
  type GameDifficulty,
} from '../../engine/difficultyAndRecognition';
import {
  MATCH_SPEED_OPTIONS,
  type MatchSpeedMultiplier,
} from '../../engine/matchSpeedAndSkip';
import type { SaveSlotId } from '../../engine/careerStorage';
import {
  formatCoachDisplayTitle,
  type WeeklyRpgChoice,
} from '../../engine/coachChronicle';
import {
  buildCfbWeeklyRpgBriefing,
  computeCfbTeamOvr,
} from '../../engine/cfbCoachBriefing';
import {
  getCfbRivalryMeta,
  isCfbCampusGamedayMatchup,
  type CfbTransferPortalCard,
} from '../../engine/cfbExtras';
import { RetroRpgDialogueBox } from '../season/RetroRpgDialogueBox';
import { FieldStormingOverlay } from './FieldStormingOverlay';
import { CfbRecruitingModal } from './CfbRecruitingModal';
import { CfbChampionCelebrationModal } from './CfbChampionCelebrationModal';
import { CfbToNflOfferModal } from './CfbToNflOfferModal';
import type { CfbToNflJobOffer } from '../../engine/cfbToNflBridge';
import {
  getEffectiveCoachRole,
  getReputationTierLabel,
  getRoleKoreanTitle,
  isCoordinatorRole,
  type CoordinatorGameplanId,
  type CoordinatorStaffChoice,
} from '../../engine/coordinatorMode';
import { CoordinatorWeeklyPanel } from '../season/CoordinatorWeeklyPanel';

export type CfbHubTab = 'matchup' | 'poll' | 'standings' | 'cfp' | 'roster' | 'program';

interface CfbHubProps {
  season: CfbDynastyState;
  activeSlot: SaveSlotId;
  activeTab: CfbHubTab;
  onChangeTab: (tab: CfbHubTab) => void;
  showCelebration?: boolean;
  onOpenCelebration?: () => void;
  onCloseCelebration?: () => void;
  onPlayRegularGame: (game: CfbScheduledGame) => void;
  onQuickSimWeek: () => void;
  onSimRestOfRegularSeason: () => void;
  onEnterConferenceChampionships: () => void;
  onPlayPostseasonGame: (matchup: CfbPostseasonMatchup) => void;
  onSimPostseasonRound: () => void;
  onSimRestOfPostseason: () => void;
  onOpenOffseason: () => void;
  onCompleteOffseason: (
    signedRecruits: CfbRecruitCard[],
    selectedTransfer?: CfbTransferPortalCard | null,
    promoteToHcTeamId?: string
  ) => void;
  onDismissFieldStorming: () => void;
  onChangeDifficulty: (difficulty: GameDifficulty) => void;
  onSelectWeeklyChoice: (choice: WeeklyRpgChoice) => void;
  onDismissPrologue: () => void;
  matchSpeed: MatchSpeedMultiplier;
  onChangeMatchSpeed: (speed: MatchSpeedMultiplier) => void;
  onManualSave: () => void;
  onGoToTitle: () => void;
  onJumpToNfl?: (targetNflTeamId: string, offer?: CfbToNflJobOffer | null) => void;
  onInstallGameplan?: (planId: CoordinatorGameplanId) => void;
  onResolveStaffMeeting?: (choice: CoordinatorStaffChoice) => void;
}

const HUB_TABS: { id: CfbHubTab; label: string; icon: typeof Calendar }[] = [
  { id: 'matchup', label: '이번 주 매치업', icon: Calendar },
  { id: 'poll', label: 'AP Top 25 & 스코어', icon: BarChart3 },
  { id: 'standings', label: '컨퍼런스 순위표', icon: ListOrdered },
  { id: 'cfp', label: 'CFP 12강 & 볼 게임', icon: Trophy },
  { id: 'roster', label: '내 선수단 · 영입', icon: Users },
  { id: 'program', label: '팀 프로필 & 다이너스티', icon: Award },
];

export function CfbHub({
  season,
  activeSlot,
  activeTab,
  onChangeTab,
  showCelebration = false,
  onOpenCelebration,
  onCloseCelebration,
  onPlayRegularGame,
  onQuickSimWeek,
  onSimRestOfRegularSeason,
  onEnterConferenceChampionships,
  onPlayPostseasonGame,
  onSimPostseasonRound,
  onSimRestOfPostseason,
  onOpenOffseason,
  onCompleteOffseason,
  onDismissFieldStorming,
  onChangeDifficulty,
  onSelectWeeklyChoice,
  onDismissPrologue,
  matchSpeed,
  onChangeMatchSpeed,
  onManualSave,
  onGoToTitle,
  onJumpToNfl,
  onInstallGameplan,
  onResolveStaffMeeting,
}: CfbHubProps) {
  const userTeam = getCfbTeamWithRatings(season, season.userTeamId);
  const standings = useMemo(() => computeCfbStandings(season), [season]);
  const userStanding = standings[season.userTeamId];
  const userApRank = season.apRanks[season.userTeamId] ?? null;

  const { active: activeRoster, alumni: graduatedAlumni } = useMemo(
    () => ensureCfbUserRoster(season),
    [season]
  );

  const [selectedScoreWeek, setSelectedScoreWeek] = useState<number>(() =>
    Math.min(season.totalWeeks, Math.max(1, season.currentWeek - 1))
  );
  const [selectedStandingsConf, setSelectedStandingsConf] =
    useState<CfbConference>(userTeam.conference);
  const [rosterFilter, setRosterFilter] = useState<'ALL' | 'RECRUITED' | 'OFF' | 'DEF'>('ALL');
  const [savedToast, setSavedToast] = useState(false);
  const [showNflOfferModal, setShowNflOfferModal] = useState(false);

  const recruitedPlayers = useMemo(
    () => activeRoster.filter((p) => p.origin !== 'INITIAL'),
    [activeRoster]
  );
  const filteredRoster = useMemo(() => {
    if (rosterFilter === 'RECRUITED') return recruitedPlayers;
    if (rosterFilter === 'OFF') return activeRoster.filter((p) => p.side === 'OFF' || p.side === 'BOTH');
    if (rosterFilter === 'DEF') return activeRoster.filter((p) => p.side === 'DEF' || p.side === 'BOTH');
    return activeRoster;
  }, [activeRoster, recruitedPlayers, rosterFilter]);

  const nextUserGame =
    season.currentWeek <= season.totalWeeks
      ? getCfbUserWeekGame(season, season.currentWeek)
      : null;

  const activePostseasonGame = useMemo(
    () => getUserActiveCfbPostseasonGame(season),
    [season]
  );

  const userSchedule = useMemo(() => {
    return season.weeks.map((wk) => {
      const game = wk.games.find(
        (g) =>
          g.homeTeamId === season.userTeamId || g.awayTeamId === season.userTeamId
      )!;
      const isHome = game.homeTeamId === season.userTeamId;
      const oppId = isHome ? game.awayTeamId : game.homeTeamId;
      const opp = getCfbTeamWithRatings(season, oppId);
      const oppOvr = computeCfbTeamOvr(opp.offenseRating, opp.defenseRating);
      const oppRank = game.played
        ? isHome
          ? game.awayRankAtKickoff
          : game.homeRankAtKickoff
        : (season.apRanks[oppId] ?? null);
      return { week: wk.week, game, isHome, opp, oppOvr, oppRank };
    });
  }, [season]);

  const avgScheduleOppOvr = useMemo(() => {
    if (userSchedule.length === 0) return 0;
    const total = userSchedule.reduce((acc, item) => acc + item.oppOvr, 0);
    return (total / userSchedule.length).toFixed(1);
  }, [userSchedule]);

  const weeklyBriefing = useMemo(
    () => buildCfbWeeklyRpgBriefing(season),
    [season]
  );

  const activeWeeklyBuff =
    season.weeklyBuff && season.weeklyBuff.week === season.currentWeek
      ? season.weeklyBuff
      : null;

  const coachRole = getEffectiveCoachRole(season.coordinator);
  const isCoord = isCoordinatorRole(coachRole);
  const coordReputation = season.coordinator?.reputation ?? 100;
  const coordRepTier = getReputationTierLabel(coordReputation);

  const nextCoordinatorOpponent = useMemo(() => {
    if (!isCoord || season.offseason) return null;
    if (activePostseasonGame) {
      const oppId =
        activePostseasonGame.homeTeamId === season.userTeamId
          ? activePostseasonGame.awayTeamId
          : activePostseasonGame.homeTeamId;
      const opp = getCfbTeamWithRatings(season, oppId);
      return {
        week: season.currentWeek,
        name: opp.name,
        abbr: opp.abbr,
        off: opp.offenseRating,
        def: opp.defenseRating,
      };
    }
    if (nextUserGame) {
      const oppId =
        nextUserGame.homeTeamId === season.userTeamId
          ? nextUserGame.awayTeamId
          : nextUserGame.homeTeamId;
      const opp = getCfbTeamWithRatings(season, oppId);
      return {
        week: nextUserGame.week,
        name: opp.name,
        abbr: opp.abbr,
        off: opp.offenseRating,
        def: opp.defenseRating,
      };
    }
    return null;
  }, [isCoord, season, activePostseasonGame, nextUserGame]);

  const stageLabel = season.offseason
    ? 'OFFSEASON · RECRUITING'
    : season.postseason
      ? season.postseason.currentRound === 'CONF_CHAMP'
        ? 'CONFERENCE CHAMPIONSHIP WEEK'
        : season.postseason.currentRound === 'CFP_R1'
          ? 'CFP 1ST ROUND & BOWL SEASON'
          : season.postseason.currentRound === 'CFP_QF'
            ? 'CFP QUARTERFINAL BOWLS'
            : season.postseason.currentRound === 'CFP_SF'
              ? 'CFP SEMIFINALS'
              : season.postseason.currentRound === 'CFP_FINAL'
                ? 'CFP NATIONAL CHAMPIONSHIP'
                : 'SEASON COMPLETE'
      : season.currentWeek <= season.totalWeeks
        ? `WEEK ${season.currentWeek} / ${season.totalWeeks}`
        : 'REGULAR SEASON FINAL';

  const handleSaveClick = () => {
    onManualSave();
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1600);
  };

  const renderMatchupCard = () => {
    // Postseason active banner on Matchup tab
    if (season.postseason) {
      const po = season.postseason;
      const champTeam = po.nationalChampionId
        ? getCfbTeamById(po.nationalChampionId)
        : null;
      return (
        <div className="rounded-xl bg-[#111A2B] border border-amber-400/35 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-mono-num font-bold text-amber-300">
                {season.seasonYear} POSTSEASON · {stageLabel}
              </div>
              <h2 className="font-display text-2xl font-extrabold text-white mt-0.5">
                {po.currentRound === 'COMPLETE'
                  ? `🏆 ${champTeam?.name ?? ''} 내셔널 챔피언 등극!`
                  : activePostseasonGame
                    ? activePostseasonGame.gameName
                    : '포스트시즌 라운드 진행 중'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onChangeTab('cfp')}
              className="px-3.5 py-2 rounded-lg bg-[#1A263D] hover:bg-[#233352] border border-white/15 text-xs font-bold text-amber-300 cursor-pointer whitespace-nowrap"
            >
              CFP 12강 브래킷 전체 보기 →
            </button>
          </div>

          {activePostseasonGame ? (
            <div className="rounded-xl bg-[#0B121F] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              {(() => {
                const home = getCfbTeamWithRatings(season, activePostseasonGame.homeTeamId);
                const away = getCfbTeamWithRatings(season, activePostseasonGame.awayTeamId);
                return (
                  <>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-11 h-11 rounded-lg flex items-center justify-center font-display text-base font-extrabold text-white border"
                          style={{
                            backgroundColor: away.primaryColor,
                            borderColor: away.secondaryColor,
                          }}
                        >
                          {away.abbr}
                        </div>
                        <div>
                          <div className="text-xs font-mono-num text-amber-300 font-bold">
                            {formatApRank(activePostseasonGame.awayRank)}
                            {activePostseasonGame.awaySeed ? ` · #${activePostseasonGame.awaySeed} 시드` : ''}
                          </div>
                          <div className="text-sm font-bold text-white">{away.name}</div>
                          <div className="text-[11px] font-mono-num text-slate-400 tabular-nums">
                            OVR{' '}
                            <span className="text-amber-300 font-bold">
                              {computeCfbTeamOvr(away.offenseRating, away.defenseRating)}
                            </span>{' '}
                            · OFF {away.offenseRating} / DEF {away.defenseRating}
                          </div>
                        </div>
                      </div>
                      <span className="font-display text-lg font-extrabold text-slate-500">VS</span>
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-11 h-11 rounded-lg flex items-center justify-center font-display text-base font-extrabold text-white border"
                          style={{
                            backgroundColor: home.primaryColor,
                            borderColor: home.secondaryColor,
                          }}
                        >
                          {home.abbr}
                        </div>
                        <div>
                          <div className="text-xs font-mono-num text-amber-300 font-bold">
                            {formatApRank(activePostseasonGame.homeRank)}
                            {activePostseasonGame.homeSeed ? ` · #${activePostseasonGame.homeSeed} 시드` : ''}
                          </div>
                          <div className="text-sm font-bold text-white">{home.name}</div>
                          <div className="text-[11px] font-mono-num text-slate-400 tabular-nums">
                            OVR{' '}
                            <span className="text-amber-300 font-bold">
                              {computeCfbTeamOvr(home.offenseRating, home.defenseRating)}
                            </span>{' '}
                            · OFF {home.offenseRating} / DEF {home.defenseRating}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid="cfb-play-postseason-btn"
                        onClick={() => onPlayPostseasonGame(activePostseasonGame)}
                        className="px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>포스트시즌 경기 지휘</span>
                      </button>
                      <button
                        type="button"
                        data-testid="cfb-sim-postseason-round-btn"
                        onClick={onSimPostseasonRound}
                        className="px-4 py-2.5 rounded-lg bg-[#1A263D] hover:bg-[#243454] border border-white/15 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap"
                      >
                        라운드 빠른 시뮬
                      </button>
                    </div>
                  </>
                );
              })()}
            </div>
          ) : po.currentRound === 'COMPLETE' ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-950/35 border border-emerald-400/35 p-4">
              <div className="text-sm text-emerald-100">
                {season.seasonYear} 대학 풋볼 시즌이 종료되었습니다! 이제 4학년 졸업 및 고교 유망주 리크루팅 오프시즌을 시작하세요.
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="cfb-open-recruiting-btn"
                  onClick={onOpenOffseason}
                  className="px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <GraduationCap className="w-4 h-4" />
                  <span>오프시즌 고교 리크루팅 시작</span>
                </button>
                {onJumpToNfl && (
                  <button
                    type="button"
                    data-testid="cfb-open-nfl-offers-complete-btn"
                    onClick={() => setShowNflOfferModal(true)}
                    className="px-4 py-2.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Briefcase className="w-4 h-4" />
                    <span>NFL 감독 진출 오퍼 보기</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0B121F] border border-white/10 p-4">
              <div className="text-xs sm:text-sm text-slate-300">
                이번 라운드에 우리 팀 경기가 없거나(부전승/탈락) 대기 중입니다. 다음 라운드로 진행하세요.
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="cfb-sim-postseason-round-btn"
                  onClick={onSimPostseasonRound}
                  className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
                >
                  이번 라운드 진행
                </button>
                <button
                  type="button"
                  onClick={onSimRestOfPostseason}
                  className="px-4 py-2 rounded-lg bg-[#1A263D] hover:bg-[#243454] border border-white/15 text-xs font-bold text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  결승까지 자동 진행
                </button>
              </div>
            </div>
          )}
        </div>
      );
    }

    // Regular season complete -> Enter Conference Championships!
    if (!nextUserGame) {
      return (
        <div className="rounded-xl bg-[#111A2B] border border-amber-400/45 p-6 space-y-4">
          <div className="text-xs font-mono-num font-bold text-amber-300">
            REGULAR SEASON COMPLETE · 12 GAMES PLAYED
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
            정규시즌 종료! ({userStanding.wins}승 {userStanding.losses}패 · {formatApRank(userApRank)})
          </h2>
          <p className="text-sm text-slate-300">
            12주 정규시즌이 모두 마무리되었습니다. 이제 4대 컨퍼런스 챔피언십을 치른 뒤 12팀 CFP 플레이오프와 볼 게임 대진이 확정됩니다!
          </p>
          <button
            type="button"
            data-testid="cfb-enter-postseason-btn"
            onClick={onEnterConferenceChampionships}
            className="px-6 py-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Trophy className="w-4 h-4" />
            <span>컨퍼런스 챔피언십 &amp; CFP 포스트시즌 돌입 →</span>
          </button>
        </div>
      );
    }

    // Standard Regular Season Weekly Matchup Card
    const home = getCfbTeamWithRatings(season, nextUserGame.homeTeamId);
    const away = getCfbTeamWithRatings(season, nextUserGame.awayTeamId);
    const homeRank = season.apRanks[home.id] ?? null;
    const awayRank = season.apRanks[away.id] ?? null;
    const homeStanding = standings[home.id];
    const awayStanding = standings[away.id];
    const isUserHome = home.id === season.userTeamId;
    const oppRank = isUserHome ? awayRank : homeRank;
    const isFieldStormingOpportunity =
      userApRank === null && oppRank !== null && oppRank <= 10;
    const rivalryMeta = getCfbRivalryMeta(home.id, away.id);
    const isCampusGameday = isCfbCampusGamedayMatchup(homeRank, awayRank);

    return (
      <div className="rounded-xl bg-[#111A2B] border border-white/10 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-amber-300">
              WEEK {nextUserGame.week} / {season.totalWeeks}
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-sky-300 font-semibold">
              {nextUserGame.isConferenceGame
                ? `${CFB_CONFERENCE_META[userTeam.conference].short} 컨퍼런스 경기`
                : '논컨퍼런스 매치업'}
            </span>
            {nextUserGame.isRivalryGame && (
              <>
                <span className="text-slate-600">·</span>
                <span className="text-rose-300 font-bold">
                  🏆 {rivalryMeta ? rivalryMeta.name : '전통 라이벌전'}
                </span>
              </>
            )}
            {isCampusGameday && (
              <>
                <span className="text-slate-600">·</span>
                <span
                  data-testid="cfb-hub-gameday-tag"
                  className="text-cyan-300 font-extrabold"
                >
                  📺 CAMPUS GAMEDAY
                </span>
              </>
            )}
          </div>
          <span className="text-slate-400">{home.stadiumName}</span>
        </div>

        {isCampusGameday && (
          <div
            data-testid="cfb-hub-gameday-banner"
            className="rounded-lg bg-cyan-500/10 border border-cyan-400/50 px-3.5 py-2 text-xs text-cyan-200 font-semibold"
          >
            📺 CAMPUS GAMEDAY 전국 생중계! Top 10 맞대결로 홈 관중 소음 효과가 극대화됩니다(2nd~4th 다운 · 노허들 초고음량 압박).
          </div>
        )}

        {nextUserGame.isRivalryGame && (
          <div
            data-testid="cfb-hub-rivalry-banner"
            className="rounded-lg bg-rose-500/10 border border-rose-400/45 px-3.5 py-2 text-xs text-rose-200 font-semibold"
          >
            🏆 {rivalryMeta ? `${rivalryMeta.name} (${rivalryMeta.trophyName})` : '전통 라이벌리 매치'} — 언더독 접전 보정 발동! 승리 시 라이벌리 트로피 진열대 수집 &amp; 팬 민심 +12% 상승!
          </div>
        )}

        {isFieldStormingOpportunity && (
          <div className="rounded-lg bg-amber-500/10 border border-amber-400/45 px-3.5 py-2 text-xs text-amber-200 font-semibold">
            🚨 업셋 찬스! 언랭크(NR) 상태로 #{oppRank} 강호를 꺾으면 FIELD STORMING 특수 연출과 팬 민심 +20% 대폭 상승!
          </div>
        )}

        {/* Teams Faceoff */}
        <div className="grid grid-cols-1 md:grid-cols-11 gap-4 items-center">
          {/* Away */}
          <div className="md:col-span-5 rounded-xl bg-[#0B121F] border border-white/[0.08] p-4 flex items-center gap-3.5">
            <div
              className="w-14 h-14 rounded-lg flex items-center justify-center font-display text-xl font-extrabold text-white border-2 shrink-0"
              style={{
                backgroundColor: away.primaryColor,
                borderColor: away.secondaryColor,
              }}
            >
              {away.abbr}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-mono-num">
                <span
                  className={
                    awayRank
                      ? 'font-extrabold text-amber-300'
                      : 'font-semibold text-slate-400'
                  }
                >
                  {formatApRank(awayRank)}
                </span>
                <span className="text-slate-500">
                  {away.id === season.userTeamId ? 'MY TEAM (AWAY)' : 'AWAY'}
                </span>
              </div>
              <div className="text-base font-bold text-white truncate">
                {away.name}
              </div>
              <div className="mt-1 text-xs font-mono-num text-slate-400 tabular-nums">
                {awayStanding.wins}-{awayStanding.losses} ·{' '}
                <span className="text-amber-300 font-bold">
                  OVR {computeCfbTeamOvr(away.offenseRating, away.defenseRating)}
                </span>{' '}
                (OFF {away.offenseRating} / DEF {away.defenseRating})
              </div>
            </div>
          </div>

          <div className="md:col-span-1 text-center font-display text-xl font-black text-slate-500">
            @
          </div>

          {/* Home */}
          <div className="md:col-span-5 rounded-xl bg-[#0B121F] border border-white/[0.08] p-4 flex items-center gap-3.5">
            <div
              className="w-14 h-14 rounded-lg flex items-center justify-center font-display text-xl font-extrabold text-white border-2 shrink-0"
              style={{
                backgroundColor: home.primaryColor,
                borderColor: home.secondaryColor,
              }}
            >
              {home.abbr}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-mono-num">
                <span
                  className={
                    homeRank
                      ? 'font-extrabold text-amber-300'
                      : 'font-semibold text-slate-400'
                  }
                >
                  {formatApRank(homeRank)}
                </span>
                <span className="text-slate-500">
                  {home.id === season.userTeamId ? 'MY TEAM (HOME)' : 'HOME'}
                </span>
              </div>
              <div className="text-base font-bold text-white truncate">
                {home.name}
              </div>
              <div className="mt-1 text-xs font-mono-num text-slate-400 tabular-nums">
                {homeStanding.wins}-{homeStanding.losses} ·{' '}
                <span className="text-amber-300 font-bold">
                  OVR {computeCfbTeamOvr(home.offenseRating, home.defenseRating)}
                </span>{' '}
                (OFF {home.offenseRating} / DEF {home.defenseRating})
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-white/[0.08]">
          <button
            type="button"
            data-testid="cfb-play-week-btn"
            onClick={() => onPlayRegularGame(nextUserGame)}
            className="px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Week {nextUserGame.week} 경기 직접 지휘</span>
          </button>
          <button
            type="button"
            data-testid="cfb-sim-week-btn"
            onClick={onQuickSimWeek}
            className="px-4 py-2.5 rounded-lg bg-[#1A263D] hover:bg-[#233352] border border-white/15 text-xs font-bold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FastForward className="w-3.5 h-3.5 text-amber-400" />
            <span>이번 주 빠른 시뮬</span>
          </button>
          <button
            type="button"
            data-testid="cfb-sim-rest-reg-btn"
            onClick={onSimRestOfRegularSeason}
            className="px-4 py-2.5 rounded-lg bg-[#131C2E] hover:bg-[#1C2A44] border border-white/10 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
          >
            정규시즌 잔여 일정 일괄 시뮬 (12주)
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      data-testid="cfb-dynasty-hub"
      className="min-h-screen bg-[#0B1018] text-slate-100 flex flex-col"
    >
      {/* Top Broadcast Command Header */}
      <header className="bg-[#0F1623] border-b border-white/[0.08]">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-3.5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          {/* School Identity & AP Rank */}
          <div className="flex items-center gap-3.5">
            <div
              className="w-12 h-11 rounded-md flex items-center justify-center font-display text-xl font-extrabold text-white border shrink-0"
              style={{
                backgroundColor: userTeam.primaryColor,
                borderColor: userTeam.secondaryColor,
              }}
            >
              {userTeam.abbr}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
                <span className="font-bold text-emerald-300">
                  🎓 {season.seasonYear} CFB DYNASTY ·{' '}
                  {CFB_CONFERENCE_META[userTeam.conference].short}
                </span>
                <span className="text-slate-600">·</span>
                <span data-testid="cfb-stage-label" className="text-slate-300">
                  {stageLabel}
                </span>
                <span className="text-slate-600">·</span>
                <span
                  data-testid="cfb-user-ap-rank"
                  className={
                    userApRank
                      ? 'font-extrabold text-amber-300'
                      : 'text-slate-400 font-semibold'
                  }
                >
                  AP {formatApRank(userApRank)}
                </span>
              </div>

              <h1 className="font-display text-2xl font-extrabold text-white leading-tight tracking-wide flex flex-wrap items-center gap-2.5">
                <span>
                  {userApRank ? `#${userApRank} ` : ''}
                  {userTeam.name}
                </span>
                <span className="inline-flex items-center gap-2 text-xs font-mono-num font-bold">
                  <span className="text-amber-300">
                    OFF {userTeam.offenseRating}
                  </span>
                  <span className="text-slate-600">/</span>
                  <span className="text-sky-300">
                    DEF {userTeam.defenseRating}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="text-white tabular-nums">
                    {userStanding.wins}승 {userStanding.losses}패
                  </span>
                </span>
              </h1>

              {/* Coach + Fan Support + AD Trust */}
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono-num">
                <span className="text-emerald-300 font-bold">
                  {formatCoachDisplayTitle(season.career.coachName)} (
                  {season.career.currentAge}세 · {season.career.careerYear}년차)
                </span>
                {isCoord && (
                  <>
                    <span
                      data-testid="cfb-coordinator-role-badge"
                      className={`px-1.5 py-0.5 rounded font-extrabold border ${
                        coachRole === 'OC'
                          ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                          : 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                      }`}
                    >
                      {getRoleKoreanTitle(coachRole)}
                    </span>
                    <div
                      data-testid="cfb-coordinator-reputation-gauge"
                      title={`${coordRepTier.label} — ${coordRepTier.hint}`}
                      className="inline-flex items-center gap-1.5"
                    >
                      <Award className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span className="text-slate-300 font-semibold">명성</span>
                      <div className="w-16 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-400 transition-all"
                          style={{ width: `${coordReputation}%` }}
                        />
                      </div>
                      <span className="font-bold text-amber-300 tabular-nums">
                        {coordReputation}/100
                      </span>
                    </div>
                  </>
                )}
                {season.coordinator?.promotedYear && coachRole === 'HC' && (
                  <span className="text-amber-300 font-bold">
                    ★ {season.coordinator.promotedFromRole}→HC 승격 ({season.coordinator.promotedYear})
                  </span>
                )}
                {season.career.nflCareerSummary && (
                  <span
                    data-testid="cfb-header-nfl-badge"
                    className="text-amber-300 font-bold"
                  >
                    🏈 전 NFL {season.career.nflCareerSummary.lastTeamAbbr} 감독 ({season.career.nflCareerSummary.totalWins}-{season.career.nflCareerSummary.totalLosses}
                    {season.career.nflCareerSummary.superBowlWins > 0
                      ? ` · SB ${season.career.nflCareerSummary.superBowlWins}회`
                      : ''}
                    )
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Flame className="w-3 h-3" />
                  팬 민심 {season.fanSupport}%
                </span>
                <span className="inline-flex items-center gap-1 text-sky-300">
                  <Briefcase className="w-3 h-3" />
                  이사회 신뢰 {season.ownerTrust}%
                </span>
                <span className="text-slate-400">SLOT {activeSlot}</span>
              </div>
            </div>
          </div>

          {/* Right Utility Strip: Difficulty, Speed, Save, Title */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              aria-label="난이도 설정"
              value={season.difficulty}
              onChange={(e) =>
                onChangeDifficulty(e.target.value as GameDifficulty)
              }
              className="h-9 rounded-md bg-[#0B1018] border border-white/15 px-2.5 text-xs font-bold text-amber-300 focus:outline-none focus:border-amber-400"
            >
              {DIFFICULTY_ORDER.map((d) => (
                <option key={d} value={d}>
                  난이도: {DIFFICULTY_PROFILES[d].labelEn}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center h-9 rounded-md bg-[#0B1018] border border-white/15 p-0.5 font-mono-num text-[11px]">
              {MATCH_SPEED_OPTIONS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => onChangeMatchSpeed(spd)}
                  className={`px-2 h-7 rounded font-bold cursor-pointer ${
                    matchSpeed === spd
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  x{spd}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleSaveClick}
              className="h-9 px-3 rounded-md bg-[#162235] hover:bg-[#1E2E47] border border-white/15 text-xs font-semibold text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savedToast ? '저장됨!' : '저장'}</span>
            </button>

            <button
              type="button"
              data-testid="cfb-go-title-btn"
              onClick={onGoToTitle}
              className="h-9 px-3 rounded-md bg-[#162235] hover:bg-[#1E2E47] border border-white/15 text-xs font-semibold text-slate-200 hover:text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5 text-amber-400" />
              <span>타이틀</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav
          aria-label="대학 풋볼 허브 메뉴"
          className="max-w-[1400px] mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto border-t border-white/[0.06]"
        >
          {HUB_TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`cfb-tab-${t.id}`}
                onClick={() => onChangeTab(t.id)}
                className={`px-4 py-3 text-xs sm:text-sm font-bold border-b-2 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-amber-400 text-amber-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Coordinator Weekly Gameplan Install & 16-bit RPG Head Coach Staff Meeting */}
        {isCoord &&
          season.coordinator &&
          !season.offseason &&
          (activeTab === 'matchup' || activeTab === 'cfp') &&
          nextCoordinatorOpponent &&
          onInstallGameplan &&
          onResolveStaffMeeting && (
            <CoordinatorWeeklyPanel
              coordinator={season.coordinator}
              week={nextCoordinatorOpponent.week}
              seasonYear={season.seasonYear}
              league="CFB"
              opponentName={nextCoordinatorOpponent.name}
              opponentAbbr={nextCoordinatorOpponent.abbr}
              opponentOffense={nextCoordinatorOpponent.off}
              opponentDefense={nextCoordinatorOpponent.def}
              onInstallGameplan={onInstallGameplan}
              onResolveStaffMeeting={onResolveStaffMeeting}
            />
          )}

        {/* 16-bit Retro RPG Coaching Staff Dialogue Box (AD / CFP Committee Briefing & Coaching Comments) */}
        {!season.offseason && (activeTab === 'matchup' || activeTab === 'cfp') && (
          <RetroRpgDialogueBox
            briefing={weeklyBriefing}
            activeBuff={activeWeeklyBuff}
            onSelectChoice={onSelectWeeklyChoice}
            onDismissPrologue={onDismissPrologue}
            onDismissRetirementAdvice={() => {}}
            onOpenRetirement={() => {}}
          />
        )}

        {/* TAB 1: MATCHUP & SCHEDULE */}
        {activeTab === 'matchup' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-6">
              {renderMatchupCard()}

              {/* Full 12-Game Team Schedule (WK 1 - WK 12 with Opponent OVR / OFF / DEF) */}
              <section
                data-testid="cfb-schedule-panel"
                className="rounded-xl bg-[#111A2B] border border-white/[0.08] overflow-hidden"
              >
                <div className="px-5 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">
                    {season.seasonYear} 시즌 WK 1–12 전체 일정 &amp; 상대 OVR
                  </h3>
                  <div className="flex items-center gap-3 text-xs font-mono-num text-slate-400 tabular-nums">
                    <span>
                      평균 상대 OVR{' '}
                      <strong className="text-amber-300">{avgScheduleOppOvr}</strong>
                    </span>
                    <span className="text-slate-600">·</span>
                    <span>
                      {userStanding.wins}승 {userStanding.losses}패 (컨퍼런스{' '}
                      {userStanding.confWins}-{userStanding.confLosses})
                    </span>
                  </div>
                </div>
                <div className="divide-y divide-white/[0.05]">
                  {userSchedule.map(({ week, game, isHome, opp, oppOvr, oppRank }) => {
                    const isCurrent =
                      !season.postseason && week === season.currentWeek;
                    const myScore = isHome ? game.homeScore : game.awayScore;
                    const oppScore = isHome ? game.awayScore : game.homeScore;
                    const won = game.played && myScore > oppScore;
                    const ovrTone =
                      oppOvr >= 90
                        ? 'text-rose-300'
                        : oppOvr >= 85
                          ? 'text-amber-300'
                          : oppOvr >= 80
                            ? 'text-sky-300'
                            : 'text-slate-300';

                    return (
                      <div
                        key={game.id}
                        data-testid={`cfb-schedule-wk-${week}`}
                        className={`px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm ${
                          isCurrent ? 'bg-amber-400/[0.08]' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                          <span className="w-11 font-mono-num font-bold text-slate-400 shrink-0 tabular-nums">
                            WK {week}
                          </span>
                          <span className="w-7 font-mono-num text-[11px] text-slate-400 shrink-0">
                            {isHome ? 'vs' : '@'}
                          </span>
                          <div
                            className="w-7 h-7 rounded flex items-center justify-center font-display text-xs font-extrabold text-white shrink-0 border"
                            style={{
                              backgroundColor: opp.primaryColor,
                              borderColor: opp.secondaryColor,
                            }}
                          >
                            {opp.abbr}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-white truncate">
                              {oppRank ? (
                                <span className="text-amber-300 font-mono-num mr-1">
                                  #{oppRank}
                                </span>
                              ) : null}
                              {opp.name}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {game.isConferenceGame ? '컨퍼런스' : '논컨퍼런스'}
                              {game.isRivalryGame
                                ? ` · 🏆 ${game.rivalryName ?? '라이벌전'}`
                                : ''}
                              {game.played && won && game.isStylePointsWin
                                ? ' · ⚡ 스타일(+21pt)'
                                : ''}
                              {!opp.playable ? ' · 다크호스/상대풀' : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 sm:gap-4 shrink-0 font-mono-num tabular-nums">
                          {/* Always-visible Opponent OVR & OFF/DEF for WK 1-12 */}
                          <div className="text-right">
                            <div className={`text-xs font-extrabold ${ovrTone}`}>
                              OVR {oppOvr}
                            </div>
                            <div className="text-[10px] text-slate-400 hidden sm:block">
                              OFF {opp.offenseRating} · DEF {opp.defenseRating}
                            </div>
                          </div>

                          <div className="w-20 sm:w-24 text-right">
                            {game.played ? (
                              <span
                                className={`font-bold ${
                                  won ? 'text-emerald-300' : 'text-rose-300'
                                }`}
                              >
                                {won ? 'W' : 'L'} {myScore}-{oppScore}
                                {game.isFieldStorming ? ' 🚨' : ''}
                              </span>
                            ) : isCurrent ? (
                              <span className="text-amber-300 font-bold">
                                NEXT GAME
                              </span>
                            ) : (
                              <span className="text-slate-500 text-xs">
                                예정
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Right Sidebar: 2026 School Identity + Star Players + Top 10 Snapshot */}
            <aside className="lg:col-span-4 space-y-5">
              <div className="rounded-xl bg-[#111A2B] border border-white/[0.08] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-amber-300">
                    2026 팀 특징 &amp; 대표 선수
                  </h3>
                  <span className="text-xs font-mono-num text-amber-400">
                    {'★'.repeat(userTeam.prestige)}
                  </span>
                </div>
                <div className="text-xs font-semibold text-white">
                  {userTeam.styleTag}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {userTeam.traitsKo}
                </p>

                {userTeam.starPlayers2026.length > 0 && (
                  <div className="pt-2 border-t border-white/[0.08] space-y-2.5">
                    {userTeam.starPlayers2026.map((p) => (
                      <div
                        key={p.name}
                        className="rounded-lg bg-[#0B121F] border border-white/[0.06] p-2.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-white">
                            #{p.jersey} {p.name}
                          </span>
                          <span className="font-mono-num text-amber-300 font-semibold">
                            {p.position} · {p.classYear}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {p.note}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Quick AP Top 10 Snapshot */}
              <div className="rounded-xl bg-[#111A2B] border border-white/[0.08] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">AP Top 10 속보</h3>
                  <button
                    type="button"
                    onClick={() => onChangeTab('poll')}
                    className="text-xs font-semibold text-amber-300 hover:underline cursor-pointer"
                  >
                    전체 25위 →
                  </button>
                </div>
                <div className="divide-y divide-white/[0.05] text-xs font-mono-num tabular-nums">
                  {season.apPoll.slice(0, 10).map((entry) => {
                    const t = getCfbTeamById(entry.teamId);
                    const isMe = entry.teamId === season.userTeamId;
                    return (
                      <div
                        key={entry.teamId}
                        className={`py-1.5 flex items-center justify-between gap-2 ${
                          isMe ? 'text-amber-300 font-bold' : 'text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-6 text-amber-400 font-extrabold">
                            #{entry.rank}
                          </span>
                          <span className="truncate font-sans font-semibold">
                            {t.school}
                          </span>
                        </div>
                        <span className="text-slate-400 shrink-0">
                          {entry.wins}-{entry.losses}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* TAB 2: AP TOP 25 POLL & WEEKLY SCORES */}
        {activeTab === 'poll' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* AP Top 25 Table */}
            <section className="lg:col-span-6 rounded-xl bg-[#111A2B] border border-white/[0.08] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
                <h2 className="text-base font-bold text-white">
                  {season.seasonYear} 전국 AP Top 25 랭킹
                </h2>
                <span className="text-xs font-mono-num text-slate-400">
                  승패 · 상대 강도(SOS) · Top 10 승리 반영
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm font-mono-num tabular-nums">
                  <thead>
                    <tr className="bg-[#0B121F] text-slate-400 text-[11px] text-left border-b border-white/[0.08]">
                      <th className="py-2.5 px-3">RK</th>
                      <th className="py-2.5 px-2">변동</th>
                      <th className="py-2.5 px-3 font-sans">학교</th>
                      <th className="py-2.5 px-3">전적</th>
                      <th className="py-2.5 px-2 text-right">OVR</th>
                      <th className="py-2.5 px-3 text-right">OFF/DEF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {season.apPoll.map((entry) => {
                      const t = getCfbTeamWithRatings(season, entry.teamId);
                      const tOvr = computeCfbTeamOvr(t.offenseRating, t.defenseRating);
                      const isMe = entry.teamId === season.userTeamId;
                      return (
                        <tr
                          key={entry.teamId}
                          className={
                            isMe
                              ? 'bg-amber-400/15 font-bold'
                              : entry.rank === 10 || entry.rank === 12
                                ? 'border-b-2 border-amber-400/35'
                                : ''
                          }
                        >
                          <td className="py-2 px-3 font-extrabold text-amber-300">
                            #{entry.rank}
                          </td>
                          <td className="py-2 px-2 text-[11px]">
                            {entry.delta === null ? (
                              <span className="text-sky-300">NEW</span>
                            ) : entry.delta > 0 ? (
                              <span className="text-emerald-300">
                                ▲{entry.delta}
                              </span>
                            ) : entry.delta < 0 ? (
                              <span className="text-rose-300">
                                ▼{Math.abs(entry.delta)}
                              </span>
                            ) : (
                              <span className="text-slate-500">-</span>
                            )}
                          </td>
                          <td className="py-2 px-3 font-sans">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-6 h-5 rounded text-[10px] font-display font-extrabold text-white inline-flex items-center justify-center shrink-0"
                                style={{ backgroundColor: t.primaryColor }}
                              >
                                {t.abbr}
                              </span>
                              <span className="font-semibold text-white truncate">
                                {t.school}
                              </span>
                              <span className="text-[11px] text-slate-400">
                                {CFB_CONFERENCE_META[t.conference].short}
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-3 text-slate-200">
                            {entry.wins}-{entry.losses}
                          </td>
                          <td className="py-2 px-2 text-right font-extrabold text-amber-300">
                            {tOvr}
                          </td>
                          <td className="py-2 px-3 text-right text-slate-300">
                            {t.offenseRating}/{t.defenseRating}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Weekly Scores Feed */}
            <section className="lg:col-span-6 rounded-xl bg-[#111A2B] border border-white/[0.08] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-white">
                  주차별 전국 64개 대학 스코어보드
                </h2>
                <select
                  aria-label="스코어 주차 선택"
                  value={selectedScoreWeek}
                  onChange={(e) => setSelectedScoreWeek(Number(e.target.value))}
                  className="bg-[#0B121F] border border-white/15 rounded px-2.5 py-1 text-xs font-mono-num font-bold text-amber-300"
                >
                  {season.weeks.map((wk) => (
                    <option key={wk.week} value={wk.week}>
                      WEEK {wk.week} {wk.week <= 3 ? '(논컨퍼런스)' : '(컨퍼런스)'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[720px] overflow-y-auto">
                {(season.weeks[selectedScoreWeek - 1]?.games ?? []).map((g) => {
                  const away = getCfbTeamById(g.awayTeamId);
                  const home = getCfbTeamById(g.homeTeamId);
                  const isMine =
                    g.homeTeamId === season.userTeamId ||
                    g.awayTeamId === season.userTeamId;
                  return (
                    <div
                      key={g.id}
                      className={`rounded-lg p-3 border text-xs ${
                        g.isFieldStorming
                          ? 'bg-amber-950/35 border-amber-400/70'
                          : isMine
                            ? 'bg-[#17253C] border-amber-400/45'
                            : 'bg-[#0B121F] border-white/[0.06]'
                      }`}
                    >
                      {g.isFieldStorming && (
                        <div className="mb-1.5 text-[10px] font-mono-num font-extrabold text-amber-300">
                          🚨 UPSET! FIELD STORMING!
                        </div>
                      )}
                      <div className="space-y-1 font-mono-num tabular-nums">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-sans font-semibold text-slate-200 truncate">
                            {g.awayRankAtKickoff ? `#${g.awayRankAtKickoff} ` : ''}
                            {away.school}
                          </span>
                          <span
                            className={`font-bold ${
                              g.played && g.awayScore > g.homeScore
                                ? 'text-amber-300'
                                : 'text-slate-300'
                            }`}
                          >
                            {g.played ? g.awayScore : '-'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-sans font-semibold text-slate-200 truncate">
                            {g.homeRankAtKickoff ? `#${g.homeRankAtKickoff} ` : ''}
                            {home.school}
                          </span>
                          <span
                            className={`font-bold ${
                              g.played && g.homeScore > g.awayScore
                                ? 'text-amber-300'
                                : 'text-slate-300'
                            }`}
                          >
                            {g.played ? g.homeScore : '-'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: CONFERENCE STANDINGS */}
        {activeTab === 'standings' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-1.5 bg-[#0F1623] p-1.5 rounded-xl border border-white/[0.08] w-fit">
              {(['SEC', 'BIG_TEN', 'BIG_12', 'ACC_IND', 'G5_FCS'] as CfbConference[]).map(
                (conf) => (
                  <button
                    key={conf}
                    type="button"
                    onClick={() => setSelectedStandingsConf(conf)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      selectedStandingsConf === conf
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {CFB_CONFERENCE_META[conf].short}
                  </button>
                )
              )}
            </div>

            <div className="rounded-xl bg-[#111A2B] border border-white/[0.08] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
                <h2 className="text-base font-bold text-white">
                  {CFB_CONFERENCE_META[selectedStandingsConf].name} 순위표
                </h2>
                <span className="text-xs text-slate-400">
                  {selectedStandingsConf === 'G5_FCS'
                    ? '최상위 1개 G5 팀 → 12팀 CFP 자동 진출'
                    : '상위 2개 팀 → 컨퍼런스 챔피언십 결승 진출 (독립 Notre Dame 제외)'}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm font-mono-num tabular-nums">
                  <thead>
                    <tr className="bg-[#0B121F] text-slate-400 text-[11px] text-left border-b border-white/[0.08]">
                      <th className="py-2.5 px-4">#</th>
                      <th className="py-2.5 px-3 font-sans">학교</th>
                      <th className="py-2.5 px-3">AP</th>
                      <th className="py-2.5 px-3">컨퍼런스</th>
                      <th className="py-2.5 px-3">전체 승패</th>
                      <th className="py-2.5 px-3">득실차</th>
                      <th className="py-2.5 px-3">연속</th>
                      <th className="py-2.5 px-2 text-right">OVR</th>
                      <th className="py-2.5 px-4 text-right">OFF/DEF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {getCfbConferenceStandings(standings, selectedStandingsConf).map(
                      (row, idx) => {
                        const isMe = row.team.id === season.userTeamId;
                        const rowOvr = computeCfbTeamOvr(
                          row.team.offenseRating,
                          row.team.defenseRating
                        );
                        return (
                          <tr
                            key={row.team.id}
                            className={
                              isMe
                                ? 'bg-amber-400/15 font-bold'
                                : idx < 2 && selectedStandingsConf !== 'G5_FCS'
                                  ? 'bg-emerald-500/[0.06]'
                                  : ''
                            }
                          >
                            <td className="py-2.5 px-4 text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-3 font-sans">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className="w-7 h-6 rounded text-[10px] font-display font-extrabold text-white inline-flex items-center justify-center shrink-0"
                                  style={{ backgroundColor: row.team.primaryColor }}
                                >
                                  {row.team.abbr}
                                </span>
                                <span className="font-semibold text-white">
                                  {row.team.name}
                                </span>
                                {row.team.isIndependent && (
                                  <span className="text-[11px] text-amber-300 font-mono-num">
                                    (독립)
                                  </span>
                                )}
                                {!row.team.playable && (
                                  <span className="text-[11px] text-slate-500">
                                    상대풀
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-amber-300 font-bold">
                              {formatApRank(row.apRank)}
                            </td>
                            <td className="py-2.5 px-3 text-white">
                              {row.confWins}-{row.confLosses}
                            </td>
                            <td className="py-2.5 px-3 text-slate-200">
                              {row.wins}-{row.losses}
                            </td>
                            <td
                              className={`py-2.5 px-3 ${
                                row.pointDiff >= 0
                                  ? 'text-emerald-300'
                                  : 'text-rose-300'
                              }`}
                            >
                              {row.pointDiff >= 0
                                ? `+${row.pointDiff}`
                                : row.pointDiff}
                            </td>
                            <td className="py-2.5 px-3 text-slate-300">
                              {row.streak}
                            </td>
                            <td className="py-2.5 px-2 text-right font-extrabold text-amber-300">
                              {rowOvr}
                            </td>
                            <td className="py-2.5 px-4 text-right text-slate-300">
                              {row.team.offenseRating}/{row.team.defenseRating}
                            </td>
                          </tr>
                        );
                      }
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: 12-TEAM CFP BRACKET & BOWL GAMES */}
        {activeTab === 'cfp' && (
          <div className="space-y-6">
            {!season.postseason ? (
              <div className="rounded-xl bg-[#111A2B] border border-white/[0.08] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-extrabold text-white">
                      12팀 CFP 플레이오프 프로젝션 (현재 AP Top 12)
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      12주 정규시즌 종료 후 컨퍼런스 결승 → 1~4번 시드 부전승 &amp; 5~12번 시드 1라운드 → 8강 볼 게임 → 내셔널 챔피언십으로 이어집니다.
                    </p>
                  </div>
                  {season.currentWeek > season.totalWeeks && (
                    <button
                      type="button"
                      data-testid="cfb-enter-postseason-tab-btn"
                      onClick={onEnterConferenceChampionships}
                      className="px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm cursor-pointer"
                    >
                      컨퍼런스 결승 개막 →
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {season.apPoll.slice(0, 12).map((entry) => {
                    const t = getCfbTeamById(entry.teamId);
                    const isBye = entry.rank <= 4;
                    return (
                      <div
                        key={entry.teamId}
                        className={`rounded-lg p-3 border ${
                          isBye
                            ? 'bg-amber-500/10 border-amber-400/45'
                            : 'bg-[#0B121F] border-white/[0.08]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono-num">
                          <span className="font-extrabold text-amber-300">
                            #{entry.rank} SEED
                          </span>
                          <span
                            className={
                              isBye ? 'text-emerald-300 font-bold' : 'text-slate-400'
                            }
                          >
                            {isBye ? '1R 부전승 (BYE)' : '1라운드 출전'}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center gap-2.5">
                          <div
                            className="w-8 h-8 rounded flex items-center justify-center font-display text-xs font-extrabold text-white shrink-0"
                            style={{ backgroundColor: t.primaryColor }}
                          >
                            {t.abbr}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white truncate">
                              {t.name}
                            </div>
                            <div className="text-[11px] font-mono-num text-slate-400">
                              {entry.wins}-{entry.losses} ·{' '}
                              {CFB_CONFERENCE_META[t.conference].short}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <>
                {/* Postseason Command Strip */}
                <div className="rounded-xl bg-[#111A2B] border border-amber-400/35 p-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono-num font-bold text-amber-300">
                      {stageLabel}
                    </div>
                    <h2 className="font-display text-2xl font-extrabold text-white">
                      {season.postseason.nationalChampionId
                        ? `🏆 ${getCfbTeamById(season.postseason.nationalChampionId).name} — ${season.seasonYear} 내셔널 챔피언!`
                        : `${season.seasonYear} 컨퍼런스 결승 · 12팀 CFP & 볼 게임`}
                    </h2>
                    {season.postseason.heismanWinner && (
                      <p className="mt-1 text-xs text-amber-200 font-medium">
                        🏅 하이즈먼 트로피: {season.postseason.heismanWinner.playerName} (
                        {season.postseason.heismanWinner.teamName} ·{' '}
                        {season.postseason.heismanWinner.statLine})
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activePostseasonGame && (
                      <button
                        type="button"
                        onClick={() => onPlayPostseasonGame(activePostseasonGame)}
                        className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>내 경기 직접 지휘</span>
                      </button>
                    )}
                    {season.postseason.currentRound !== 'COMPLETE' ? (
                      <>
                        <button
                          type="button"
                          onClick={onSimPostseasonRound}
                          className="px-4 py-2 rounded-lg bg-[#1A263D] hover:bg-[#243454] border border-white/15 text-xs font-bold text-white cursor-pointer"
                        >
                          이번 라운드 시뮬
                        </button>
                        <button
                          type="button"
                          onClick={onSimRestOfPostseason}
                          className="px-4 py-2 rounded-lg bg-[#131C2E] hover:bg-[#1C2A44] border border-white/10 text-xs font-semibold text-slate-300 cursor-pointer"
                        >
                          결승까지 완료
                        </button>
                      </>
                    ) : (
                      <>
                        {season.postseason.nationalChampionId && onOpenCelebration && (
                          <button
                            type="button"
                            onClick={onOpenCelebration}
                            className="px-4 py-2.5 rounded-lg font-extrabold text-xs text-white inline-flex items-center gap-1.5 cursor-pointer border shadow-md"
                            style={{
                              backgroundColor: getCfbTeamById(
                                season.postseason.nationalChampionId
                              ).primaryColor,
                              borderColor: getCfbTeamById(
                                season.postseason.nationalChampionId
                              ).secondaryColor,
                            }}
                          >
                            <Trophy className="w-4 h-4 text-amber-300" />
                            <span>우승 세리머니 보기</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={onOpenOffseason}
                          className="px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <GraduationCap className="w-4 h-4" />
                          <span>오프시즌 고교 리크루팅 시작</span>
                        </button>
                        {onJumpToNfl && (
                          <button
                            type="button"
                            onClick={() => setShowNflOfferModal(true)}
                            className="px-4 py-2.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Briefcase className="w-4 h-4" />
                            <span>NFL 감독 진출 오퍼</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Conference Championship Games */}
                <section className="space-y-3">
                  <h3 className="text-sm font-bold text-amber-300">
                    1단계 · 4대 컨퍼런스 챔피언십
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                    {season.postseason.confChampGames.map((g) => (
                      <PostseasonGameCard
                        key={g.id}
                        game={g}
                        userTeamId={season.userTeamId}
                      />
                    ))}
                  </div>
                </section>

                {/* 12-Team CFP Bracket */}
                {season.postseason.cfpSeeds.length > 0 && (
                  <section className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-amber-300">
                        2단계 · 12팀 CFP 플레이오프 (1~4번 시드 1라운드 부전승)
                      </h3>
                      <div className="text-xs font-mono-num text-slate-400">
                        BYE:{' '}
                        {season.postseason.cfpSeeds
                          .slice(0, 4)
                          .map((s) => `#${s.seed} ${getCfbTeamById(s.teamId).abbr}`)
                          .join(' · ')}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
                      {(['CFP_R1', 'CFP_QF', 'CFP_SF', 'CFP_FINAL'] as const).map(
                        (rd) => {
                          const games = season.postseason!.cfpMatchups.filter(
                            (m) => m.round === rd
                          );
                          const titleMap = {
                            CFP_R1: '1라운드 (5~12 시드)',
                            CFP_QF: '8강 뉴이어스 볼',
                            CFP_SF: '4강 준결승 볼',
                            CFP_FINAL: '내셔널 챔피언십',
                          };
                          return (
                            <div key={rd} className="space-y-2.5">
                              <div className="text-xs font-bold text-slate-300 px-1">
                                {titleMap[rd]}
                              </div>
                              {games.length === 0 ? (
                                <div className="rounded-lg bg-[#0B121F] border border-dashed border-white/10 p-4 text-xs text-slate-500 text-center">
                                  이전 라운드 완료 후 대진 확정
                                </div>
                              ) : (
                                games.map((g) => (
                                  <PostseasonGameCard
                                    key={g.id}
                                    game={g}
                                    userTeamId={season.userTeamId}
                                  />
                                ))
                              )}
                            </div>
                          );
                        }
                      )}
                    </div>
                  </section>
                )}

                {/* Non-CFP Bowl Games (6+ Win Teams) */}
                {season.postseason.bowlGames.length > 0 && (
                  <section className="space-y-3">
                    <h3 className="text-sm font-bold text-sky-300">
                      일반 볼 게임 (CFP 외 6승 이상 달성 팀 — Gator Bowl, Alamo Bowl 등)
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {season.postseason.bowlGames.map((b) => (
                        <PostseasonGameCard
                          key={b.id}
                          game={b}
                          userTeamId={season.userTeamId}
                        />
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 5: MY RECRUITED & ACTIVE ROSTER */}
        {activeTab === 'roster' && (
          <div className="space-y-6">
            {/* Roster Summary Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                {
                  label: `${season.seasonYear} 현역 주전 로스터`,
                  value: `${activeRoster.length}명`,
                  tone: 'text-white',
                },
                {
                  label: '내가 영입한 선수 (리크루트·포털)',
                  value: `${recruitedPlayers.length}명`,
                  tone: 'text-emerald-300',
                },
                {
                  label: '시즌 후 졸업 예정 (4학년 SR)',
                  value: `${activeRoster.filter((p) => p.classYear === 'SR').length}명`,
                  tone: 'text-amber-300',
                },
                {
                  label: '졸업 · NFL 진출 동문',
                  value: `${graduatedAlumni.length}명`,
                  tone: 'text-slate-300',
                },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-xl bg-[#111A2B] border border-white/[0.08] p-4"
                >
                  <div className="text-xs text-slate-400">{m.label}</div>
                  <div className={`mt-1 font-display text-2xl font-extrabold tabular-nums ${m.tone}`}>
                    {m.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Active Roster & Recruited Players Board */}
            <div className="rounded-xl bg-[#111A2B] border border-white/[0.08] overflow-hidden">
              <div className="px-5 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-extrabold text-white flex items-center gap-2">
                    <Users className="w-5 h-5 text-amber-400" />
                    <span>{userTeam.school} 현역 선수단 &amp; 영입 리스트</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    고교 리크루팅, Commit Flip, 트랜스퍼 포털로 직접 영입한 선수와 현역 주전 명단입니다. 4학년(SR)은 시즌 종료 후 졸업하며 현역 명단에서 제외됩니다.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'ALL', label: `전체 (${activeRoster.length})` },
                      { id: 'RECRUITED', label: `영입 선수만 (${recruitedPlayers.length})` },
                      {
                        id: 'OFF',
                        label: `공격 (${activeRoster.filter((p) => p.side === 'OFF' || p.side === 'BOTH').length})`,
                      },
                      {
                        id: 'DEF',
                        label: `수비 (${activeRoster.filter((p) => p.side === 'DEF' || p.side === 'BOTH').length})`,
                      },
                    ] as const
                  ).map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setRosterFilter(btn.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        rosterFilter === btn.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-[#0B121F] text-slate-300 hover:bg-[#17233A] border border-white/[0.08]'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredRoster.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <div className="text-sm font-bold text-slate-200">
                    {rosterFilter === 'RECRUITED'
                      ? '아직 오프시즌에 영입한 선수가 없습니다.'
                      : '조건에 해당하는 현역 선수가 없습니다.'}
                  </div>
                  <p className="text-xs text-slate-400">
                    시즌을 마치고 오프시즌 고교 리크루팅 &amp; 트랜스퍼 포털에서 선수를 영입하면 이곳에 등록되어 졸업할 때까지 활약합니다.
                  </p>
                </div>
              ) : (
                <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {filteredRoster.map((player) => (
                    <CfbRosterPlayerCard key={player.id} player={player} />
                  ))}
                </div>
              )}
            </div>

            {/* Graduated / Retired / NFL Drafted Alumni Section */}
            <div className="rounded-xl bg-[#111A2B] border border-white/[0.08] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-slate-400" />
                  <span>졸업 · 은퇴 / NFL 진출 명단 (Alumni)</span>
                </h3>
                <span className="font-mono-num text-xs text-slate-400">
                  총 {graduatedAlumni.length}명
                </span>
              </div>

              {graduatedAlumni.length === 0 ? (
                <div className="p-5 text-xs text-slate-400">
                  아직 졸업한 선수가 없습니다. 시즌 종료 후 4학년(SR) 선수들이 졸업하면 현역 로스터에서 제외되어 이곳 동문 명단으로 이동합니다.
                </div>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {graduatedAlumni.map((al) => (
                    <div
                      key={al.id}
                      className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono-num font-bold text-slate-400 w-12 shrink-0">
                          {al.position} #{al.number}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-200 flex items-center gap-2 flex-wrap">
                            <span>{al.name}</span>
                            {al.heismanYear && (
                              <span className="text-[11px] font-bold text-amber-300">
                                🏅 {al.heismanYear} 하이즈먼 수상
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {al.origin === 'FLIP'
                              ? `🔥 Commit Flip 영입 (${al.signedYear})`
                              : al.origin === 'TRANSFER_PORTAL'
                                ? `트랜스퍼 포털 (${al.previousSchool ?? '타 대학'})`
                                : al.origin === 'RECRUIT'
                                  ? `고교 리크루트 (${al.signedYear})`
                                  : '원년 멤버'}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-num text-[11px] text-slate-400 shrink-0">
                        {al.graduatedYear ?? season.seasonYear - 1}년 졸업 · NFL 진출
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 6: PROGRAM & DYNASTY HISTORY */}
        {activeTab === 'program' && (
          <div className="space-y-6">
            {season.career.nflCareerSummary && (
              <section
                data-testid="cfb-nfl-legacy-banner"
                className="rounded-xl border border-amber-400/35 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                style={{
                  background: `linear-gradient(105deg, ${season.career.nflCareerSummary.primaryColor}45 0%, #101928 55%, #0D1522 100%)`,
                }}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className="w-12 h-12 rounded-lg flex items-center justify-center font-display text-lg font-extrabold text-white border-2 shrink-0"
                    style={{
                      backgroundColor: season.career.nflCareerSummary.primaryColor,
                      borderColor: season.career.nflCareerSummary.secondaryColor,
                    }}
                  >
                    {season.career.nflCareerSummary.lastTeamAbbr}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono-num font-bold text-amber-300">
                      🏈 NFL 프로 감독 출신 커리어 레거시
                    </div>
                    <div className="text-base font-extrabold text-white truncate">
                      전 NFL {season.career.nflCareerSummary.lastTeamName} 감독 (
                      {season.career.nflCareerSummary.seasonsCoached}시즌)
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5">
                      NFL 통산 {season.career.nflCareerSummary.totalWins}승{' '}
                      {season.career.nflCareerSummary.totalLosses}패
                      {season.career.nflCareerSummary.totalTies > 0
                        ? ` ${season.career.nflCareerSummary.totalTies}무`
                        : ''}{' '}
                      · 플레이오프 {season.career.nflCareerSummary.playoffAppearances}회 · 슈퍼볼 우승{' '}
                      {season.career.nflCareerSummary.superBowlWins}회
                    </div>
                  </div>
                </div>
              </section>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { label: '통산 승패', value: `${season.career.totalWins}-${season.career.totalLosses}` },
                { label: '내셔널 타이틀', value: `${season.career.nationalChampionships}회` },
                { label: '컨퍼런스 우승', value: `${season.career.confChampionships}회` },
                { label: 'CFP / 볼 승리', value: `${season.career.cfpAppearances} / ${season.career.bowlWins}` },
                { label: '관중 난입 업셋', value: `${season.career.fieldStormings}회` },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl bg-[#111A2B] border border-white/[0.08] p-4"
                >
                  <div className="text-xs text-slate-400">{stat.label}</div>
                  <div className="mt-1 font-display text-2xl font-extrabold text-amber-300 tabular-nums">
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-[#111A2B] border border-white/[0.08] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-extrabold text-white">
                    {userTeam.name} ({userTeam.stadiumName})
                  </h2>
                  <p className="text-xs text-amber-300 font-semibold mt-0.5">
                    {userTeam.styleTag}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {onJumpToNfl && (
                    <button
                      type="button"
                      data-testid="cfb-open-nfl-offers-btn"
                      onClick={() => setShowNflOfferModal(true)}
                      className="px-3.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-xs font-extrabold text-sky-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Briefcase className="w-3.5 h-3.5" />
                      <span>NFL 감독 진출 오퍼 확인</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onChangeTab('roster')}
                    className="px-3 py-1.5 rounded-lg bg-[#1A263D] hover:bg-[#243454] border border-white/10 text-xs font-bold text-amber-300 cursor-pointer"
                  >
                    전체 선수단 · 영입 리스트 ({activeRoster.length}) →
                  </button>
                  <div className="flex items-center gap-1 text-amber-400">
                    {Array.from({ length: userTeam.prestige }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-amber-400" />
                    ))}
                  </div>
                </div>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                {userTeam.traitsKo}
              </p>

              {activeRoster.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                  {activeRoster.slice(0, 6).map((p) => (
                    <CfbRosterPlayerCard key={p.id} player={p} />
                  ))}
                </div>
              )}
            </div>

            {/* 🏆 Trophy Room: Rivalry Trophies & Heisman Trophy Archive */}
            <div
              data-testid="cfb-trophy-room"
              className="grid grid-cols-1 lg:grid-cols-2 gap-5"
            >
              <div className="rounded-xl bg-[#111A2B] border border-rose-400/25 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-rose-200 flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    <span>전통 라이벌리 트로피 진열대</span>
                  </h3>
                  <span className="font-mono-num text-xs text-slate-400">
                    보유 {(season.career.rivalryTrophies ?? []).length}종
                  </span>
                </div>
                {(season.career.rivalryTrophies ?? []).length === 0 ? (
                  <div className="p-5 text-xs text-slate-400 leading-relaxed">
                    아직 수집한 라이벌리 트로피가 없습니다. Week 12 라이벌리 위크(Iron Bowl, The Game, Holy War, Red River Rivalry, Jeweled Shillelagh 등)에서 승리해 전통 트로피를 진열하세요!
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {(season.career.rivalryTrophies ?? []).map((tr) => (
                      <div
                        key={tr.rivalryId}
                        className="px-5 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-amber-300 truncate">
                            🏆 {tr.trophyName}
                          </div>
                          <div className="text-xs text-slate-300 truncate">
                            {tr.rivalryName} · vs {tr.opponentName}
                          </div>
                        </div>
                        <div className="text-right shrink-0 font-mono-num">
                          <div className="text-xs font-extrabold text-emerald-300">
                            {tr.winsCount}회 우승
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {tr.yearsWon.join(', ')}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-[#111A2B] border border-amber-400/30 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-amber-200 flex items-center gap-2">
                    <Award className="w-4 h-4 text-amber-400" />
                    <span>하이즈먼 트로피 수상 아카이브</span>
                  </h3>
                  <span className="font-mono-num text-xs text-slate-400">
                    수상 {(season.career.heismanTrophies ?? []).length}회
                  </span>
                </div>
                {(season.career.heismanTrophies ?? []).length === 0 ? (
                  <div className="p-5 text-xs text-slate-400 leading-relaxed">
                    우리 팀 에이스 선수가 시즌 최우수 대학 풋볼 선수상(Heisman Trophy)을 수상하면 연도와 시즌 기록이 이곳 트로피 룸에 영구 등재됩니다.
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {(season.career.heismanTrophies ?? []).map((ht) => (
                      <div
                        key={`${ht.seasonYear}-${ht.playerName}`}
                        className="px-5 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-amber-300 truncate">
                            🏅 {ht.playerName} ({ht.position})
                          </div>
                          <div className="text-xs text-slate-300 truncate">
                            {ht.statLine}
                          </div>
                        </div>
                        <div className="text-right shrink-0 font-mono-num">
                          <div className="text-xs font-extrabold text-white">
                            {ht.seasonYear}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {ht.teamName}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Season History */}
            <div className="rounded-xl bg-[#111A2B] border border-white/[0.08] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/[0.08]">
                <h3 className="text-sm font-bold text-white">
                  다이너스티 시즌 연대기
                </h3>
              </div>
              {season.career.seasonHistory.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  첫 번째 시즌을 완료하면 연도별 성적, AP 최종 랭킹, 컨퍼런스/내셔널 타이틀 기록이 여기에 누적됩니다.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm font-mono-num tabular-nums">
                    <thead>
                      <tr className="bg-[#0B121F] text-slate-400 text-[11px] text-left border-b border-white/[0.08]">
                        <th className="py-2.5 px-4">연도</th>
                        <th className="py-2.5 px-3 font-sans">학교</th>
                        <th className="py-2.5 px-3">전적</th>
                        <th className="py-2.5 px-3">최종 AP</th>
                        <th className="py-2.5 px-3 font-sans">포스트시즌 결과</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {season.career.seasonHistory.map((h) => (
                        <tr key={`${h.seasonYear}-${h.teamId}`}>
                          <td className="py-2.5 px-4 font-bold text-amber-300">
                            {h.seasonYear}
                          </td>
                          <td className="py-2.5 px-3 font-sans font-semibold text-white">
                            {h.teamName}
                          </td>
                          <td className="py-2.5 px-3 text-slate-200">
                            {h.wins}-{h.losses}
                          </td>
                          <td className="py-2.5 px-3 text-amber-300">
                            {formatApRank(h.finalApRank)}
                          </td>
                          <td className="py-2.5 px-3 font-sans text-slate-200">
                            {h.nationalChampion
                              ? '🏆 CFP 내셔널 챔피언!'
                              : h.cfpSeed
                                ? `CFP #${h.cfpSeed} 시드 진출${h.confChampion ? ' · 컨퍼런스 우승' : ''}`
                                : h.bowlName
                                  ? `${h.bowlName} ${h.bowlWon ? '우승' : '출전'}`
                                  : '포스트시즌 미진출'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* 🚨 UPSET! FIELD STORMING! Celebration Overlay */}
      {season.pendingFieldStorming && (
        <FieldStormingOverlay
          event={season.pendingFieldStorming}
          onDismiss={onDismissFieldStorming}
        />
      )}

      {/* Offseason Senior Graduation & High School Recruiting Modal */}
      {season.offseason && (
        <CfbRecruitingModal
          season={season}
          onCompleteRecruiting={onCompleteOffseason}
        />
      )}

      {/* Team-Colored CFP National Championship Celebration Modal */}
      {showCelebration &&
        season.postseason?.currentRound === 'COMPLETE' &&
        season.postseason.nationalChampionId &&
        onCloseCelebration && (
          <CfbChampionCelebrationModal
            season={season}
            onClose={onCloseCelebration}
            onStartOffseason={onOpenOffseason}
          />
        )}

      {/* College-to-NFL Head Coach Career Jump Offer Modal */}
      {showNflOfferModal && onJumpToNfl && (
        <CfbToNflOfferModal
          season={season}
          onAcceptOffer={(targetTeamId, offer) => {
            setShowNflOfferModal(false);
            onJumpToNfl(targetTeamId, offer);
          }}
          onClose={() => setShowNflOfferModal(false)}
        />
      )}
    </div>
  );
}

function CfbRosterPlayerCard({ player }: { player: CfbRosterPlayer }) {
  const originMeta =
    player.origin === 'FLIP'
      ? {
          label: `🔥 COMMIT FLIP · ${player.signedYear}`,
          borderClass: 'border-rose-400/45',
          labelClass: 'text-rose-300',
        }
      : player.origin === 'TRANSFER_PORTAL'
        ? {
            label: `트랜스퍼 포털 · ${player.previousSchool ?? '전입'}`,
            borderClass: 'border-sky-400/45',
            labelClass: 'text-sky-300',
          }
        : player.origin === 'RECRUIT'
          ? {
              label: `고교 리크루트 · ${player.signedYear}`,
              borderClass: 'border-emerald-400/40',
              labelClass: 'text-emerald-300',
            }
          : {
              label: '원년 주전 멤버',
              borderClass: 'border-white/[0.08]',
              labelClass: 'text-slate-400',
            };

  const classLabel =
    player.classYear === 'SR'
      ? 'SR (4학년 · 시즌 후 졸업)'
      : player.classYear === 'JR'
        ? 'JR (3학년)'
        : player.classYear === 'SO'
          ? 'SO (2학년)'
          : 'FR (1학년)';

  return (
    <div
      className={`rounded-lg bg-[#0B121F] border ${originMeta.borderClass} p-3.5 flex flex-col justify-between gap-2`}
    >
      <div>
        <div className="flex items-center justify-between gap-2 text-xs font-mono-num">
          <span className="text-amber-300 font-bold">
            {player.position} · #{player.number}
          </span>
          <span
            className={
              player.classYear === 'SR'
                ? 'text-amber-300 font-semibold text-[11px]'
                : 'text-slate-400 text-[11px]'
            }
          >
            {classLabel}
          </span>
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-2">
          <div className="text-sm font-extrabold text-white truncate">
            {player.name}
          </div>
          <span className="text-[11px] text-amber-400 tracking-tighter shrink-0">
            {'★'.repeat(player.stars)}
          </span>
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px]">
          <span className={`font-semibold ${originMeta.labelClass}`}>
            {originMeta.label}
          </span>
          {player.hometown && (
            <span className="text-slate-500">{player.hometown}</span>
          )}
        </div>

        <p className="mt-1.5 text-xs text-slate-400 leading-snug">
          {player.note}
        </p>
      </div>

      {(player.heismanYear ||
        (player.offenseDelta ?? 0) > 0 ||
        (player.defenseDelta ?? 0) > 0) && (
        <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
          <div className="flex items-center gap-2">
            {(player.offenseDelta ?? 0) > 0 && (
              <span className="text-emerald-300 font-bold">
                OFF +{player.offenseDelta}
              </span>
            )}
            {(player.defenseDelta ?? 0) > 0 && (
              <span className="text-sky-300 font-bold">
                DEF +{player.defenseDelta}
              </span>
            )}
          </div>
          {player.heismanYear && (
            <span className="text-amber-300 font-bold">
              🏅 {player.heismanYear} 하이즈먼
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function PostseasonGameCard({
  game,
  userTeamId,
}: {
  game: CfbPostseasonMatchup;
  userTeamId: string;
}) {
  const away = getCfbTeamById(game.awayTeamId);
  const home = getCfbTeamById(game.homeTeamId);
  const isMine = game.homeTeamId === userTeamId || game.awayTeamId === userTeamId;

  return (
    <div
      className={`rounded-lg p-3 border text-xs space-y-2 ${
        isMine
          ? 'bg-[#17253C] border-amber-400/75'
          : 'bg-[#0B121F] border-white/[0.08]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-amber-300 truncate">{game.gameName}</span>
        {game.played && (
          <span className="font-mono-num text-[10px] text-emerald-300 shrink-0">
            FINAL
          </span>
        )}
      </div>
      <div className="space-y-1.5 font-mono-num tabular-nums">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 font-sans">
            <span
              className="w-5 h-5 rounded text-[9px] font-display font-extrabold text-white inline-flex items-center justify-center shrink-0"
              style={{ backgroundColor: away.primaryColor }}
            >
              {away.abbr}
            </span>
            <span
              className={`truncate ${
                game.winnerTeamId === away.id
                  ? 'font-bold text-white'
                  : 'text-slate-300'
              }`}
            >
              {game.awaySeed ? `#${game.awaySeed} ` : game.awayRank ? `#${game.awayRank} ` : ''}
              {away.school}
            </span>
          </div>
          <span
            className={`font-bold ${
              game.winnerTeamId === away.id ? 'text-amber-300' : 'text-slate-400'
            }`}
          >
            {game.played ? game.awayScore : '-'}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 font-sans">
            <span
              className="w-5 h-5 rounded text-[9px] font-display font-extrabold text-white inline-flex items-center justify-center shrink-0"
              style={{ backgroundColor: home.primaryColor }}
            >
              {home.abbr}
            </span>
            <span
              className={`truncate ${
                game.winnerTeamId === home.id
                  ? 'font-bold text-white'
                  : 'text-slate-300'
              }`}
            >
              {game.homeSeed ? `#${game.homeSeed} ` : game.homeRank ? `#${game.homeRank} ` : ''}
              {home.school}
            </span>
          </div>
          <span
            className={`font-bold ${
              game.winnerTeamId === home.id ? 'text-amber-300' : 'text-slate-400'
            }`}
          >
            {game.played ? game.homeScore : '-'}
          </span>
        </div>
      </div>
      <div className="text-[10px] text-slate-500 truncate">{game.siteLabel}</div>
    </div>
  );
}
