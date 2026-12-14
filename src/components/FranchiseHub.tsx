import { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Briefcase,
  Calendar,
  Flame,
  GraduationCap,
  HardDrive,
  Home,
  ListOrdered,
  RotateCcw,
  Shield,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import {
  getPlayoffRoundLabel,
  getSuperBowlRoman,
  getUserCurrentPlayoffMatchup,
  getUserPostseasonStatus,
  type PlayoffMatchup,
} from '../engine/playoffs';
import {
  computeStandings,
  formatRecord,
  getConferencePlayoffPicture,
  getDivisionStandings,
  getSeasonEraRules,
  getSeasonTeam,
  getUserWeekGame,
  type FranchiseSeasonState,
  type ScheduledGame,
} from '../engine/season';
import type {
  DraftProspectCard,
  FreeAgentCard,
  TradeDeadlineChoice,
} from '../engine/franchiseMeta';
import {
  DEFAULT_COACH_NAME,
  DEFAULT_COACH_START_AGE,
  buildWeeklyRpgBriefing,
  createInitialCoachProfile,
  formatCoachDisplayTitle,
  type WeeklyRpgChoice,
} from '../engine/coachChronicle';
import type {
  LegacyHallOfFameArchive,
  SaveSlotId,
  SaveSlotsMap,
} from '../engine/careerStorage';
import type { BoxScoreSnapshot } from '../engine/types';
import { SeasonMatchupTab } from './season/SeasonMatchupTab';
import { SeasonScoresTab } from './season/SeasonScoresTab';
import { SeasonStandingsTab } from './season/SeasonStandingsTab';
import { SeasonPlayoffsTab } from './season/SeasonPlayoffsTab';
import { SeasonRosterTab } from './season/SeasonRosterTab';
import { SeasonRecordsTab } from './season/SeasonRecordsTab';
import { TradeDeadlineModal } from './season/TradeDeadlineModal';
import { OffseasonModal } from './season/OffseasonModal';
import { SuperBowlCelebrationModal } from './season/SuperBowlCelebrationModal';
import { HistoricalChronicleModal } from './season/HistoricalChronicleModal';
import { RetroRpgDialogueBox } from './season/RetroRpgDialogueBox';
import { CoachRetirementModal } from './season/CoachRetirementModal';
import { NflToCfbOfferModal } from './season/NflToCfbOfferModal';
import type { NflToCfbJobOffer } from '../engine/cfbToNflBridge';
import {
  INITIAL_FAN_SUPPORT,
  INITIAL_OWNER_TRUST,
  OWNER_FIRING_THRESHOLD,
  getFanHomeAdvantageEffect,
  getWeeklyPressRpgEvent,
  type PressEventChoice,
} from '../engine/fanOwnerSystem';
import {
  DEFAULT_DIFFICULTY,
  DIFFICULTY_ORDER,
  DIFFICULTY_PROFILES,
  type GameDifficulty,
} from '../engine/difficultyAndRecognition';
import { PressEventRpgBox } from './season/PressEventRpgBox';
import { InjuryIrRpgBox } from './season/InjuryIrRpgBox';
import { RivalryMatchupRpgBox } from './season/RivalryMatchupRpgBox';
import { SaveBackupModal } from './season/SaveBackupModal';
import { BoxScoreModal } from './BoxScoreModal';
import {
  getInjuryOvrPenalties,
  type InjuryWeeklyDecision,
} from '../engine/halftimeAndInjury';
import { getOpponentMatchupNarrative } from '../engine/rivalryAndChronicle';
import type { MatchSpeedMultiplier } from '../engine/matchSpeedAndSkip';
import {
  getEffectiveCoachRole,
  getReputationTierLabel,
  getRoleKoreanTitle,
  isCoordinatorRole,
  type CoordinatorGameplanId,
  type CoordinatorStaffChoice,
} from '../engine/coordinatorMode';
import { CoordinatorWeeklyPanel } from './season/CoordinatorWeeklyPanel';

export type FranchiseTab =
  | 'matchup'
  | 'scores'
  | 'standings'
  | 'playoffs'
  | 'roster'
  | 'records';

interface FranchiseHubProps {
  season: FranchiseSeasonState;
  activeTab: FranchiseTab;
  onChangeTab: (tab: FranchiseTab) => void;
  showCelebration: boolean;
  onOpenCelebration: () => void;
  onCloseCelebration: () => void;
  onPlayGame: (game: ScheduledGame) => void;
  onQuickSimWeek: () => void;
  onSimRestOfRegularSeason: () => void;
  onDismissChronicle: () => void;
  onEnterPostseason: () => void;
  onPlayPlayoffGame: (matchup: PlayoffMatchup) => void;
  onSimPlayoffRound: () => void;
  onSimRestOfPostseason: () => void;
  onResolveTradeDeadline: (choice: TradeDeadlineChoice) => void;
  onCompleteOffseason: (
    drafted: DraftProspectCard[],
    signedFa: FreeAgentCard[],
    transferToTeamId?: string,
    promoteToHcTeamId?: string
  ) => void;
  onStartNewSeason: () => void;
  onBackToTeamSelect: () => void;
  onSelectWeeklyChoice: (choice: WeeklyRpgChoice) => void;
  onDismissPrologue: () => void;
  onDismissRetirementAdvice: () => void;
  activeSlot: SaveSlotId;
  saveSlots: SaveSlotsMap;
  legacyArchive: LegacyHallOfFameArchive;
  lastSavedAt: string | null;
  onManualSave: () => void;
  onCopyToSlot: (targetSlotId: SaveSlotId) => void;
  onImportBackup: (
    rawJson: string,
    targetSlotId: SaveSlotId
  ) => { ok: boolean; message: string };
  onResetSave: (includeLegacy: boolean) => void;
  onGoToTitle: () => void;
  onArchiveRetiredCoach: () => void;
  onCompleteRetirementNewCareer: () => void;
  onSelectPressChoice: (choice: PressEventChoice) => void;
  onChangeDifficulty: (difficulty: GameDifficulty) => void;
  onSelectInjuryDecision?: (
    injuryId: string,
    decision: InjuryWeeklyDecision
  ) => void;
  matchSpeed?: MatchSpeedMultiplier;
  onChangeMatchSpeed?: (speed: MatchSpeedMultiplier) => void;
  onJumpToCfb?: (targetSchoolId: string, offer?: NflToCfbJobOffer | null) => void;
  onInstallGameplan?: (planId: CoordinatorGameplanId) => void;
  onResolveStaffMeeting?: (choice: CoordinatorStaffChoice) => void;
}

const TABS: { id: FranchiseTab; label: string; icon: typeof Calendar }[] = [
  { id: 'matchup', label: '이번 주 매치업', icon: Calendar },
  { id: 'scores', label: '리그 전체 결과 (Scores)', icon: BarChart3 },
  {
    id: 'standings',
    label: '디비전 & 컨퍼런스 순위표 (Standings)',
    icon: ListOrdered,
  },
  { id: 'playoffs', label: '플레이오프 픽처 (Playoff Picture)', icon: Trophy },
  { id: 'roster', label: '로스터 · 영입/이적', icon: Users },
  { id: 'records', label: '기록실 & 스코리가미', icon: Award },
];

export function FranchiseHub({
  season,
  activeTab,
  onChangeTab,
  showCelebration,
  onOpenCelebration,
  onCloseCelebration,
  onPlayGame,
  onQuickSimWeek,
  onSimRestOfRegularSeason,
  onDismissChronicle,
  onEnterPostseason,
  onPlayPlayoffGame,
  onSimPlayoffRound,
  onSimRestOfPostseason,
  onResolveTradeDeadline,
  onCompleteOffseason,
  onStartNewSeason,
  onBackToTeamSelect,
  onSelectWeeklyChoice,
  onDismissPrologue,
  onDismissRetirementAdvice,
  activeSlot,
  saveSlots,
  legacyArchive,
  lastSavedAt,
  onManualSave,
  onCopyToSlot,
  onImportBackup,
  onResetSave,
  onGoToTitle,
  onArchiveRetiredCoach,
  onCompleteRetirementNewCareer,
  onSelectPressChoice,
  onChangeDifficulty,
  onSelectInjuryDecision,
  matchSpeed = 1,
  onChangeMatchSpeed,
  onJumpToCfb,
  onInstallGameplan,
  onResolveStaffMeeting,
}: FranchiseHubProps) {
  const [inspectBox, setInspectBox] = useState<{
    boxScore: BoxScoreSnapshot;
    subtitle: string;
  } | null>(null);
  const [reopenChronicle, setReopenChronicle] = useState(false);
  const [showRetirementModal, setShowRetirementModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showCfbOfferModal, setShowCfbOfferModal] = useState(false);

  const openRetirement = () => {
    onArchiveRetiredCoach();
    setShowRetirementModal(true);
  };

  const eraRules = useMemo(() => getSeasonEraRules(season), [season]);
  const sbRoman = getSuperBowlRoman(season.seasonYear);
  const userTeam = getSeasonTeam(season, season.userTeamId);
  const standings = useMemo(() => computeStandings(season), [season]);
  const userStanding = standings[season.userTeamId];

  const divRows = useMemo(
    () =>
      getDivisionStandings(standings, userTeam.conference, userTeam.division),
    [standings, userTeam.conference, userTeam.division]
  );
  const divRank = divRows.findIndex((r) => r.team.id === userTeam.id) + 1;

  const confPlayoffs = useMemo(
    () => getConferencePlayoffPicture(standings, userTeam.conference, eraRules),
    [standings, userTeam.conference, eraRules]
  );
  const userPlayoffEntry = confPlayoffs.find(
    (p) => p.standing.team.id === userTeam.id
  );

  const totalWeeks = season.totalWeeks ?? season.weeks.length;
  const deadlineTriggerWeek = Math.min(8, Math.floor(totalWeeks / 2)) + 1;
  const userPostseasonStatus = useMemo(
    () => getUserPostseasonStatus(season),
    [season]
  );

  // Hide coaching tactical briefing when user is already eliminated, missed playoffs, or postseason is finished
  const showCoachBriefingBox =
    (activeTab === 'matchup' || activeTab === 'playoffs') &&
    (!season.postseason ||
      userPostseasonStatus === 'PLAYING' ||
      userPostseasonStatus === 'BYE');

  const showChronicleModal =
    (season.eraEvents.length > 0 && !season.eraChronicleDismissed) ||
    reopenChronicle;

  const coachProfile = useMemo(
    () =>
      season.career.coachProfile ??
      createInitialCoachProfile(
        DEFAULT_COACH_NAME,
        DEFAULT_COACH_START_AGE,
        season.userTeamId,
        season.seasonYear,
        season.mode
      ),
    [season.career.coachProfile, season.userTeamId, season.seasonYear, season.mode]
  );

  const weeklyBriefing = useMemo(() => {
    const weekGame = getUserWeekGame(season, season.currentWeek);
    let opponentInfo: {
      name: string;
      abbr: string;
      offenseRating: number;
      defenseRating: number;
      isDivisionGame: boolean;
      isHome: boolean;
    } | null = null;

    if (weekGame) {
      const isHome = weekGame.homeTeamId === season.userTeamId;
      const oppId = isHome ? weekGame.awayTeamId : weekGame.homeTeamId;
      const opp = getSeasonTeam(season, oppId);
      opponentInfo = {
        name: opp.name,
        abbr: opp.abbr,
        offenseRating: opp.offenseRating,
        defenseRating: opp.defenseRating,
        isDivisionGame: weekGame.isDivisionGame,
        isHome,
      };
    }

    return buildWeeklyRpgBriefing({
      seasonYear: season.seasonYear,
      currentWeek: season.currentWeek,
      totalWeeks,
      mode: season.mode,
      userTeamName: userTeam.name,
      userTeamOff: userTeam.offenseRating,
      userTeamDef: userTeam.defenseRating,
      opponent: opponentInfo,
      isPostseason: Boolean(season.postseason),
      postseasonRoundKo: season.postseason
        ? getPlayoffRoundLabel(season.postseason.currentRound, season.seasonYear).ko
        : undefined,
      coachProfile,
      prologueDismissed: Boolean(season.prologueDismissed),
      retirementAdviceDismissedYear: season.retirementAdviceDismissedYear ?? null,
      weeklyEventAlreadyResolved: (season.resolvedWeeklyEventWeeks ?? []).includes(
        season.currentWeek
      ),
    });
  }, [season, totalWeeks, userTeam, coachProfile]);

  const activeWeeklyBuff =
    season.weeklyBuff && season.weeklyBuff.week === season.currentWeek
      ? season.weeklyBuff
      : null;

  const fanSupport = season.fanSupport ?? INITIAL_FAN_SUPPORT;
  const ownerTrust = season.ownerTrust ?? INITIAL_OWNER_TRUST;
  const difficulty = season.difficulty ?? DEFAULT_DIFFICULTY;
  const fanHomeEffect = getFanHomeAdvantageEffect(fanSupport);
  const ownerHotSeat = ownerTrust < OWNER_FIRING_THRESHOLD;

  const activePressEvent = useMemo(
    () =>
      getWeeklyPressRpgEvent({
        seasonYear: season.seasonYear,
        currentWeek: season.currentWeek,
        totalWeeks,
        isPostseason: Boolean(season.postseason),
        resolvedPressEventWeeks: season.resolvedPressEventWeeks ?? [],
      }),
    [
      season.seasonYear,
      season.currentWeek,
      totalWeeks,
      season.postseason,
      season.resolvedPressEventWeeks,
    ]
  );

  const injuryPenalties = useMemo(
    () => getInjuryOvrPenalties(season.activeInjuries),
    [season.activeInjuries]
  );

  const currentMatchupNarrative = useMemo(() => {
    if (season.offseason) return null;
    if (season.postseason) {
      const poMatch = getUserCurrentPlayoffMatchup(season);
      if (!poMatch) return null;
      const oppId =
        poMatch.homeTeamId === season.userTeamId
          ? poMatch.awayTeamId
          : poMatch.homeTeamId;
      return getOpponentMatchupNarrative(season, oppId);
    }
    if (season.currentWeek <= totalWeeks) {
      const wkGame = getUserWeekGame(season, season.currentWeek);
      if (!wkGame) return null;
      const oppId =
        wkGame.homeTeamId === season.userTeamId
          ? wkGame.awayTeamId
          : wkGame.homeTeamId;
      return getOpponentMatchupNarrative(season, oppId);
    }
    return null;
  }, [season, totalWeeks]);

  const coachRole = getEffectiveCoachRole(season.coordinator);
  const isCoord = isCoordinatorRole(coachRole);
  const coordReputation = season.coordinator?.reputation ?? 100;
  const coordRepTier = getReputationTierLabel(coordReputation);

  const nextCoordinatorOpponent = useMemo(() => {
    if (!isCoord || season.offseason) return null;
    if (season.postseason) {
      const poMatch = getUserCurrentPlayoffMatchup(season);
      if (!poMatch) return null;
      const oppId =
        poMatch.homeTeamId === season.userTeamId
          ? poMatch.awayTeamId
          : poMatch.homeTeamId;
      const opp = getSeasonTeam(season, oppId);
      return {
        week: season.currentWeek,
        name: opp.name,
        abbr: opp.abbr,
        off: opp.offenseRating,
        def: opp.defenseRating,
      };
    }
    if (season.currentWeek <= totalWeeks) {
      const wkGame = getUserWeekGame(season, season.currentWeek);
      if (!wkGame) return null;
      const oppId =
        wkGame.homeTeamId === season.userTeamId
          ? wkGame.awayTeamId
          : wkGame.homeTeamId;
      const opp = getSeasonTeam(season, oppId);
      return {
        week: wkGame.week,
        name: opp.name,
        abbr: opp.abbr,
        off: opp.offenseRating,
        def: opp.defenseRating,
      };
    }
    return null;
  }, [isCoord, season, totalWeeks]);

  const stageStatusLabel = season.postseason
    ? `POSTSEASON · ${getPlayoffRoundLabel(season.postseason.currentRound, season.seasonYear).en}`
    : season.currentWeek <= totalWeeks
      ? `WEEK ${season.currentWeek} / ${totalWeeks}`
      : 'REGULAR SEASON FINAL';

  return (
    <div className="min-h-screen bg-[#0B1018] text-slate-100 flex flex-col">
      {/* Franchise Top Command Header */}
      <header className="bg-[#0F1623] border-b border-white/[0.08]">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Team Identity & Season Status */}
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
                <span className="font-bold text-amber-400">
                  {season.mode === 'historical'
                    ? `${season.seasonYear} HISTORICAL DYNASTY · SB ${sbRoman}`
                    : `${season.seasonYear} FRANCHISE SEASON · SB ${sbRoman}`}
                </span>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span
                  data-testid="franchise-stage-label"
                  className="text-slate-300"
                >
                  {stageStatusLabel}
                </span>
                {season.mode === 'historical' && (
                  <>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-sky-300 font-semibold">
                      {season.activeTeamIds.length} TEAMS · {eraRules.playoffTeamsPerConf * 2} PO
                    </span>
                  </>
                )}
              </div>
              <h1 className="font-display text-2xl font-extrabold text-white leading-tight tracking-wide flex flex-wrap items-center gap-2.5">
                <span>{userTeam.name}</span>
                <span className="inline-flex items-center gap-2 text-xs font-mono-num font-bold">
                  <span
                    data-testid="franchise-user-off"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-amber-300"
                  >
                    <Zap className="w-3 h-3" />
                    OFF {userTeam.offenseRating}
                    {injuryPenalties.offPenalty > 0 && (
                      <span className="text-rose-300">
                        (-{injuryPenalties.offPenalty} 부상)
                      </span>
                    )}
                  </span>
                  <span
                    data-testid="franchise-user-def"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/35 text-sky-300"
                  >
                    <Shield className="w-3 h-3" />
                    DEF {userTeam.defenseRating}
                    {injuryPenalties.defPenalty > 0 && (
                      <span className="text-rose-300">
                        (-{injuryPenalties.defPenalty} 부상)
                      </span>
                    )}
                  </span>
                </span>
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-1 text-[11px] font-mono-num">
                <span
                  data-testid="coach-profile-badge"
                  className="text-emerald-300 font-bold"
                >
                  {formatCoachDisplayTitle(coachProfile.coachName)} · {coachProfile.currentAge}세 ({coachProfile.careerYear}년차)
                </span>
                {isCoord && (
                  <>
                    <span
                      data-testid="coordinator-role-badge"
                      className={`px-1.5 py-0.5 rounded font-extrabold border ${
                        coachRole === 'OC'
                          ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                          : 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                      }`}
                    >
                      {getRoleKoreanTitle(coachRole)}
                    </span>
                    <div
                      data-testid="coordinator-reputation-gauge"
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
                {season.career.collegeCareerSummary && (
                  <span
                    data-testid="nfl-header-cfb-badge"
                    className="text-amber-300 font-bold"
                  >
                    🎓 전 {season.career.collegeCareerSummary.schoolAbbr} 감독 ({season.career.collegeCareerSummary.totalWins}-{season.career.collegeCareerSummary.totalLosses})
                  </span>
                )}

                {/* Mini Gauge 1: Fan Support */}
                <div
                  data-testid="fan-support-gauge"
                  title={fanHomeEffect.label}
                  className="inline-flex items-center gap-1.5"
                >
                  <Flame
                    className={`w-3.5 h-3.5 shrink-0 ${
                      fanSupport >= 80
                        ? 'text-orange-400'
                        : fanSupport < 30
                          ? 'text-rose-400'
                          : 'text-amber-300'
                    }`}
                  />
                  <span className="text-slate-300 font-semibold">팬 민심</span>
                  <div className="w-14 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        fanSupport >= 80
                          ? 'bg-emerald-400'
                          : fanSupport < 30
                            ? 'bg-rose-500'
                            : 'bg-orange-400'
                      }`}
                      style={{ width: `${fanSupport}%` }}
                    />
                  </div>
                  <span
                    className={`font-bold ${
                      fanSupport >= 80
                        ? 'text-emerald-300'
                        : fanSupport < 30
                          ? 'text-rose-300'
                          : 'text-orange-200'
                    }`}
                  >
                    {fanSupport}%
                  </span>
                  {fanHomeEffect.status === 'ROAR_BONUS' && (
                    <span className="text-[10px] text-emerald-300 font-bold">
                      (홈+2)
                    </span>
                  )}
                  {fanHomeEffect.status === 'BOO_PENALTY' && (
                    <span className="text-[10px] text-rose-300 font-bold">
                      (야유)
                    </span>
                  )}
                </div>

                {/* Mini Gauge 2: Owner Trust */}
                <div
                  data-testid="owner-trust-gauge"
                  title={ownerHotSeat ? '구단주 신뢰도 25% 미만 — 시즌 종료 시 경질 위기!' : '구단주 신뢰도'}
                  className="inline-flex items-center gap-1.5"
                >
                  <Briefcase
                    className={`w-3.5 h-3.5 shrink-0 ${
                      ownerHotSeat ? 'text-rose-400' : 'text-sky-300'
                    }`}
                  />
                  <span className="text-slate-300 font-semibold">구단주</span>
                  <div className="w-14 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        ownerHotSeat
                          ? 'bg-rose-500'
                          : ownerTrust >= 80
                            ? 'bg-sky-400'
                            : 'bg-amber-400'
                      }`}
                      style={{ width: `${ownerTrust}%` }}
                    />
                  </div>
                  <span
                    className={`font-bold ${
                      ownerHotSeat ? 'text-rose-300' : 'text-sky-200'
                    }`}
                  >
                    {ownerTrust}%
                  </span>
                  {ownerHotSeat && (
                    <span className="text-[10px] text-rose-300 font-bold">
                      (경질위기)
                    </span>
                  )}
                </div>

                {/* Compact Difficulty Switcher */}
                <div className="inline-flex items-center gap-1">
                  <span className="text-slate-500">·</span>
                  <label htmlFor="hub-difficulty-select" className="text-slate-400">
                    난이도
                  </label>
                  <select
                    id="hub-difficulty-select"
                    data-testid="hub-difficulty-select"
                    value={difficulty}
                    onChange={(e) =>
                      onChangeDifficulty(e.target.value as GameDifficulty)
                    }
                    className="bg-[#0B1018] border border-white/15 rounded px-1.5 py-0.5 text-[11px] font-bold text-amber-300 focus:outline-none focus:border-amber-400 cursor-pointer"
                  >
                    {DIFFICULTY_ORDER.map((d) => (
                      <option key={d} value={d}>
                        {DIFFICULTY_PROFILES[d].labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                {season.pressChallengeBet && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span
                      data-testid="press-bet-indicator"
                      className="text-cyan-300 font-bold"
                    >
                      공약 진행중 (승+7%/패-6%)
                    </span>
                  </>
                )}

                {season.tradeDeadlineSummary && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span
                      data-testid="trade-deadline-summary-badge"
                      className="text-amber-300/90"
                    >
                      트레이드: {season.tradeDeadlineSummary.headline}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Live Season KPI Summary + Team Switch */}
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <div className="flex items-center divide-x divide-white/10 bg-[#0B1018] border border-white/[0.08] rounded-lg font-mono-num">
              <div className="px-3.5 py-1.5 text-center">
                <div className="text-[10px] text-slate-400">전적</div>
                <div
                  data-testid="franchise-record"
                  className="text-sm font-bold text-white"
                >
                  {formatRecord(userStanding)}
                </div>
              </div>
              <div className="px-3.5 py-1.5 text-center">
                <div className="text-[10px] text-slate-400">지구 순위</div>
                <div className="text-sm font-bold text-sky-300">
                  {eraRules.conferenceLabels[userTeam.conference]}{' '}
                  {eraRules.divisionLabels[userTeam.division]} {divRank}위
                </div>
              </div>
              <div className="px-3.5 py-1.5 text-center">
                <div className="text-[10px] text-slate-400">시드</div>
                <div
                  className={`text-sm font-bold ${
                    userPlayoffEntry &&
                    userPlayoffEntry.seed <= eraRules.playoffTeamsPerConf
                      ? 'text-emerald-400'
                      : 'text-slate-400'
                  }`}
                >
                  #{userPlayoffEntry?.seed ?? '-'}
                </div>
              </div>
              <div className="px-3.5 py-1.5 text-center hidden sm:block">
                <div className="text-[10px] text-slate-400">득실차</div>
                <div
                  className={`text-sm font-bold ${
                    userStanding.pointDiff > 0
                      ? 'text-emerald-400'
                      : userStanding.pointDiff < 0
                        ? 'text-rose-400'
                        : 'text-slate-300'
                  }`}
                >
                  {userStanding.pointDiff > 0
                    ? `+${userStanding.pointDiff}`
                    : userStanding.pointDiff}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {season.mode === 'historical' && season.eraEvents.length > 0 && (
                <button
                  type="button"
                  data-testid="reopen-chronicle-btn"
                  onClick={() => setReopenChronicle(true)}
                  className="px-3 py-2 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-xs font-semibold text-amber-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{season.seasonYear} 역사 브리핑</span>
                </button>
              )}
              <button
                type="button"
                data-testid="open-save-modal-btn"
                onClick={() => setShowSaveModal(true)}
                className="px-3 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-xs font-bold text-emerald-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <HardDrive className="w-3.5 h-3.5" />
                <span>SLOT {activeSlot} · 저장 / 백업</span>
              </button>
              <button
                type="button"
                data-testid="go-title-btn"
                onClick={onGoToTitle}
                className="px-3 py-2 rounded-lg bg-[#182234] hover:bg-[#23314A] border border-white/15 text-xs font-semibold text-slate-200 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Home className="w-3.5 h-3.5 text-amber-400" />
                <span>타이틀로</span>
              </button>
              {onJumpToCfb && (
                <button
                  type="button"
                  data-testid="nfl-open-cfb-offers-btn"
                  onClick={() => setShowCfbOfferModal(true)}
                  className="px-3 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/45 text-xs font-bold text-emerald-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>대학(CFB) 감독 오퍼</span>
                </button>
              )}
              <button
                type="button"
                data-testid="retire-coach-btn"
                onClick={openRetirement}
                className="px-3 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-xs font-bold text-amber-200 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Award className="w-3.5 h-3.5" />
                <span>명예로운 은퇴 선언</span>
              </button>
              <button
                type="button"
                onClick={onBackToTeamSelect}
                className="px-3 py-2 rounded-lg bg-[#182234] hover:bg-[#23314A] border border-white/10 text-xs font-semibold text-slate-300 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>팀 변경</span>
              </button>
            </div>
          </div>
        </div>

        {/* 4 Top Navigation Tabs */}
        <nav
          aria-label="프랜차이즈 시즌 탭"
          className="max-w-[1400px] mx-auto px-4 sm:px-6 border-t border-white/[0.06] overflow-x-auto"
        >
          <div className="flex items-center gap-1" role="tablist">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  data-testid={`franchise-tab-${tab.id}`}
                  aria-selected={active}
                  onClick={() => onChangeTab(tab.id)}
                  className={`px-4 py-3 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-amber-400 text-amber-400'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                  {tab.id === 'records' && season.career.scorigamis.length > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-fuchsia-500/25 border border-fuchsia-400/60 text-[10px] font-mono-num font-bold text-fuchsia-200">
                      {season.career.scorigamis.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Main Active Tab Content */}
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
        {/* Coordinator Weekly Gameplan Install + 16-bit RPG Head Coach Staff Meeting */}
        {isCoord &&
          season.coordinator &&
          (activeTab === 'matchup' || activeTab === 'playoffs') &&
          !season.offseason &&
          nextCoordinatorOpponent &&
          onInstallGameplan &&
          onResolveStaffMeeting && (
            <CoordinatorWeeklyPanel
              coordinator={season.coordinator}
              week={nextCoordinatorOpponent.week}
              seasonYear={season.seasonYear}
              league="NFL"
              opponentName={nextCoordinatorOpponent.name}
              opponentAbbr={nextCoordinatorOpponent.abbr}
              opponentOffense={nextCoordinatorOpponent.off}
              opponentDefense={nextCoordinatorOpponent.def}
              onInstallGameplan={onInstallGameplan}
              onResolveStaffMeeting={onResolveStaffMeeting}
            />
          )}

        {/* Retro RPG Maker Coaching Staff Dialogue & Weekly Events Box */}
        {showCoachBriefingBox && !isCoord && (
          <RetroRpgDialogueBox
            briefing={weeklyBriefing}
            activeBuff={activeWeeklyBuff}
            onSelectChoice={onSelectWeeklyChoice}
            onDismissPrologue={onDismissPrologue}
            onDismissRetirementAdvice={onDismissRetirementAdvice}
            onOpenRetirement={openRetirement}
          />
        )}

        {/* Retro RPG Local Reporter & Owner Press Conference Event (every 3-4 weeks) */}
        {activeTab === 'matchup' && activePressEvent && !season.offseason && (
          <PressEventRpgBox
            event={activePressEvent}
            onSelectChoice={onSelectPressChoice}
          />
        )}

        {/* 16-bit RPG Nemesis / Coaching Tree / Former Team Pre-Game Taunt Event */}
        {(activeTab === 'matchup' || activeTab === 'playoffs') &&
          currentMatchupNarrative &&
          !season.offseason && (
            <RivalryMatchupRpgBox narrative={currentMatchupNarrative} />
          )}

        {/* 16-bit RPG Medical Staff Injury & IR Weekly Decision Box */}
        {(activeTab === 'matchup' || activeTab === 'playoffs') &&
          !season.offseason &&
          onSelectInjuryDecision &&
          ((season.activeInjuries?.length ?? 0) > 0 || season.lastInjurySummary) && (
            <InjuryIrRpgBox
              injuries={season.activeInjuries ?? []}
              lastInjurySummary={season.lastInjurySummary}
              onSelectDecision={onSelectInjuryDecision}
            />
          )}

        {activeTab === 'matchup' && (
          <SeasonMatchupTab
            season={season}
            standings={standings}
            userPlayoffEntry={userPlayoffEntry}
            onPlayGame={onPlayGame}
            onQuickSimWeek={onQuickSimWeek}
            onSimRestOfRegularSeason={onSimRestOfRegularSeason}
            onEnterPostseason={onEnterPostseason}
            onPlayPlayoffGame={onPlayPlayoffGame}
            onSimPlayoffRound={onSimPlayoffRound}
            onGoToPlayoffsTab={() => onChangeTab('playoffs')}
            onOpenCelebration={onOpenCelebration}
            onOpenBoxScore={(boxScore, subtitle) =>
              setInspectBox({ boxScore, subtitle })
            }
            onStartNewSeason={onStartNewSeason}
          />
        )}

        {activeTab === 'scores' && (
          <SeasonScoresTab
            season={season}
            standings={standings}
            onOpenBoxScore={(boxScore, subtitle) =>
              setInspectBox({ boxScore, subtitle })
            }
          />
        )}

        {activeTab === 'standings' && (
          <SeasonStandingsTab
            season={season}
            userTeamId={season.userTeamId}
            standings={standings}
          />
        )}

        {activeTab === 'playoffs' && (
          <SeasonPlayoffsTab
            season={season}
            standings={standings}
            onEnterPostseason={onEnterPostseason}
            onPlayPlayoffGame={onPlayPlayoffGame}
            onSimPlayoffRound={onSimPlayoffRound}
            onSimRestOfPostseason={onSimRestOfPostseason}
            onOpenBoxScore={(boxScore, subtitle) =>
              setInspectBox({ boxScore, subtitle })
            }
            onOpenCelebration={onOpenCelebration}
            onStartNewSeason={onStartNewSeason}
          />
        )}

        {activeTab === 'roster' && (
          <SeasonRosterTab season={season} team={userTeam} />
        )}

        {activeTab === 'records' && (
          <SeasonRecordsTab season={season} userStanding={userStanding} />
        )}
      </main>

      {/* Historical Season-Opening Chronicle Briefing Modal */}
      {showChronicleModal && !season.offseason && (
        <HistoricalChronicleModal
          season={season}
          eraRules={eraRules}
          onDismiss={() => {
            setReopenChronicle(false);
            onDismissChronicle();
          }}
        />
      )}

      {/* Midseason Trade Deadline Interactive Decision Modal (Head Coach only) */}
      {!isCoord &&
        season.currentWeek === deadlineTriggerWeek &&
        !season.tradeDeadlineResolved &&
        !season.postseason &&
        !season.offseason &&
        !showChronicleModal && (
          <TradeDeadlineModal
            seasonYear={season.seasonYear}
            userTeam={userTeam}
            recordLabel={formatRecord(userStanding)}
            deadlineWeek={deadlineTriggerWeek - 1}
            onConfirm={onResolveTradeDeadline}
          />
        )}

      {/* Offseason Modal (HC full GM flow OR Coordinator 1-prospect recommendation & HC Promotion Offers) */}
      {season.offseason && !showRetirementModal && (
        <OffseasonModal
          offseason={season.offseason}
          userTeam={userTeam}
          aiTeamCount={Math.max(1, (season.activeTeamIds?.length ?? 32) - 1)}
          coachProfile={coachProfile}
          coordinator={season.coordinator}
          onRequestRetirement={openRetirement}
          onComplete={onCompleteOffseason}
        />
      )}

      {/* Honorable Retirement & Retro RPG Ending Credits Modal */}
      {showRetirementModal && (
        <CoachRetirementModal
          season={season}
          onStartNewCareer={() => {
            setShowRetirementModal(false);
            onCompleteRetirementNewCareer();
          }}
          onClose={() => setShowRetirementModal(false)}
        />
      )}

      {/* Career Save & JSON Backup Management Modal */}
      {showSaveModal && (
        <SaveBackupModal
          activeSlot={activeSlot}
          saveSlots={saveSlots}
          season={season}
          legacyArchive={legacyArchive}
          lastSavedAt={lastSavedAt}
          matchSpeed={matchSpeed}
          onChangeMatchSpeed={onChangeMatchSpeed}
          onManualSave={onManualSave}
          onCopyToSlot={onCopyToSlot}
          onImportBackup={onImportBackup}
          onResetSave={(includeLegacy) => {
            setShowSaveModal(false);
            onResetSave(includeLegacy);
          }}
          onClose={() => setShowSaveModal(false)}
        />
      )}

      {/* Super Bowl Championship Celebration Modal */}
      {showCelebration &&
        season.postseason &&
        season.postseason.currentRound === 'COMPLETE' &&
        !season.offseason && (
          <SuperBowlCelebrationModal
            season={season}
            postseason={season.postseason}
            standings={standings}
            onOpenSuperBowlBoxScore={(boxScore, subtitle) => {
              onCloseCelebration();
              setInspectBox({ boxScore, subtitle });
            }}
            onClose={onCloseCelebration}
            onStartNewSeason={onStartNewSeason}
          />
        )}

      {/* Readonly Box Score Modal for Completed League & Postseason Games */}
      {inspectBox && (
        <BoxScoreModal
          mode="readonly"
          boxScore={inspectBox.boxScore}
          subtitle={inspectBox.subtitle}
          onClose={() => setInspectBox(null)}
        />
      )}

      {/* Pro-to-College (NFL -> CFB) Head Coach Offer Modal */}
      {showCfbOfferModal && onJumpToCfb && (
        <NflToCfbOfferModal
          season={season}
          onAcceptOffer={(targetSchoolId, offer) => {
            setShowCfbOfferModal(false);
            onJumpToCfb(targetSchoolId, offer);
          }}
          onClose={() => setShowCfbOfferModal(false)}
        />
      )}
    </div>
  );
}
