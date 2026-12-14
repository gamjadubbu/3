import { useCallback, useEffect, useRef, useState } from 'react';
import { getTeamById, type NFLTeam } from './data/nflTeams';
import type { SeasonEraMode } from './data/nflHistory';
import {
  DEFAULT_DEFENSIVE_GAMEPLAN,
  callTimeout,
  chooseAiOffensePlay,
  chooseAiPat,
  createInitialMatchState,
  createWeatherPreset,
  executePat,
  executeScrimmagePlay,
  flushRemainingHuddleClock,
  tickGameClock,
  toBoxScoreSnapshot,
  toggleNoHuddle,
} from './engine/simulator';
import {
  applyInjuryWeeklyDecision,
  applyPressEventChoice,
  applyTradeDeadline,
  applyWeeklyRpgChoice,
  completeOffseasonAndStartNextSeason,
  createFranchiseSeason,
  dismissPrologue,
  dismissRetirementAdvice,
  ensureSeasonKeyPlayers,
  getSeasonEraRules,
  getSeasonTeam,
  installNflCoordinatorGameplan,
  mergeLiveMatchInjuries,
  openOffseason,
  resolveNflCoordinatorStaffMeeting,
  resolveSeasonWeek,
  setSeasonDifficulty,
  simulateRemainingRegularSeason,
  type FranchiseSeasonState,
  type ScheduledGame,
} from './engine/season';
import {
  mergePerks,
  type DraftProspectCard,
  type FreeAgentCard,
  type TradeDeadlineChoice,
} from './engine/franchiseMeta';
import { advanceAutoOffenseStep } from './engine/autoOffense';
import {
  advanceAutoDefenseWithClockAi,
  applyPostPlayTwoMinuteClockAi,
  executeBuzzerBeaterFg,
  isBuzzerBeaterFgWindow,
} from './engine/clockManagementAi';
import {
  DEFAULT_DIFFICULTY,
  DIFFICULTY_PROFILES,
  executeUserOffenseWithRules,
  type GameDifficulty,
} from './engine/difficultyAndRecognition';
import {
  INITIAL_FAN_SUPPORT,
  getFanHomeAdvantageEffect,
  type PressEventChoice,
} from './engine/fanOwnerSystem';
import type { WeeklyRpgChoice } from './engine/coachChronicle';
import {
  enterPostseason,
  getPlayoffRoundLabel,
  getSuperBowlRoman,
  resolvePlayoffRound,
  type PlayoffMatchup,
} from './engine/playoffs';
import type {
  DefensePlayType,
  DefensiveGameplan,
  FieldAnimationData,
  MatchMode,
  MatchState,
  OffensePlayType,
  PatChoice,
} from './engine/types';
import {
  archiveRetiredCoach,
  copyCareerToSlot,
  deleteSaveSlot,
  loadActiveSlotId,
  loadAllSaveSlots,
  loadLegacyArchive,
  loadSaveSlot,
  parseAndValidateBackupJson,
  resetSaveStorage,
  restoreBackupToStorage,
  saveActiveSlotId,
  saveCareerToSlot,
  type LegacyHallOfFameArchive,
  type SaveSlotId,
  type SaveSlotsMap,
} from './engine/careerStorage';
import { TitleScreen } from './components/TitleScreen';
import {
  TeamSelectScreen,
  type CoachStartConfig,
} from './components/TeamSelectScreen';
import { FranchiseHub, type FranchiseTab } from './components/FranchiseHub';
import { Scoreboard } from './components/Scoreboard';
import { FieldMap2D } from './components/FieldMap2D';
import {
  PlaybookControls,
  type AutoDefensePauseReason,
  type AutoOffensePauseReason,
} from './components/PlaybookControls';
import { CommentaryLog } from './components/CommentaryLog';
import { BoxScoreModal } from './components/BoxScoreModal';
import { HalftimeAdjustmentModal } from './components/HalftimeAdjustmentModal';
import { SkipMatchConfirmModal } from './components/SkipMatchConfirmModal';
import { BroadcastOpeningOverlay } from './components/BroadcastOpeningOverlay';
import {
  createCfbBowlWeather,
  createSuperBowlWeather,
  resolveBroadcastIntroConfig,
  type BroadcastIntroConfig,
} from './data/broadcastStadiums';
import {
  applyCrowdNoiseToPlay,
  applyHalftimeAdjustmentToPlay,
  getInjuryOvrPenalties,
  isDivisionRivalryMatchup,
  maybeTriggerBigHitInjury,
  type HalftimeAdjustmentId,
  type InjuredStarter,
  type InjuryWeeklyDecision,
} from './engine/halftimeAndInjury';
import {
  getMatchSpeedTimings,
  loadSavedMatchSpeed,
  saveMatchSpeed,
  simulateMatchToEnd,
  type MatchSpeedMultiplier,
} from './engine/matchSpeedAndSkip';
import {
  cfbTeamToMatchTeam,
  getCfbTeamById,
  type CfbTeam,
} from './data/cfbTeams';
import {
  applyCfbWeeklyRpgChoice,
  completeCfbOffseasonAndStartNextSeason,
  createCfbDynastySeason,
  dismissCfbFieldStorming,
  dismissCfbPrologue,
  enterCfbConferenceChampionships,
  getCfbTeamWithRatings,
  installCfbCoordinatorGameplan,
  openCfbOffseason,
  resolveCfbCoordinatorStaffMeeting,
  resolveCfbPostseasonRound,
  resolveCfbSeasonWeek,
  setCfbDifficulty,
  simulateRemainingCfbRegularSeason,
  type CfbDynastyState,
  type CfbPostseasonMatchup,
  type CfbRecruitCard,
  type CfbScheduledGame,
} from './engine/cfbSeason';
import {
  deleteCfbSaveSlot,
  loadAllCfbSaveSlots,
  loadCfbSaveSlot,
  saveCfbCareerToSlot,
  type CfbSaveSlotsMap,
} from './engine/cfbStorage';
import {
  chooseCfbTwoPointShootoutPlay,
  reconcileCfbOvertimeTransition,
  simulateCfbMatchToEnd,
} from './engine/cfbOvertime';
import {
  getCfbRivalryMeta,
  isCfbCampusGamedayMatchup,
  type CfbTransferPortalCard,
} from './engine/cfbExtras';
import {
  transitionCfbCoachToNfl,
  transitionNflCoachToCfb,
  type CfbToNflJobOffer,
  type NflToCfbJobOffer,
} from './engine/cfbToNflBridge';
import { CfbHub, type CfbHubTab } from './components/cfb/CfbHub';
import {
  applyCoordinatorGameplanToPlay,
  buildHcClutchConsultPrompt,
  executeCoordinatorSignaturePlay,
  getEffectiveCoachRole,
  type CoachCareerRole,
  type CoordinatorGameplanId,
  type CoordinatorStaffChoice,
  type SignatureCallType,
} from './engine/coordinatorMode';
import { sfx } from './utils/sound';

type ScreenState =
  | 'main_title'
  | 'title'
  | 'franchise'
  | 'cfb_hub'
  | 'playing'
  | 'paused'
  | 'gameover';

export default function App() {
  const [screen, setScreen] = useState<ScreenState>('main_title');
  const [activeSlot, setActiveSlot] = useState<SaveSlotId>(() =>
    loadActiveSlotId()
  );
  const [saveSlots, setSaveSlots] = useState<SaveSlotsMap>(() =>
    loadAllSaveSlots()
  );
  const [cfbSlots, setCfbSlots] = useState<CfbSaveSlotsMap>(() =>
    loadAllCfbSaveSlots()
  );
  const [legacyArchive, setLegacyArchive] = useState<LegacyHallOfFameArchive>(() =>
    loadLegacyArchive()
  );
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(() => {
    const slotId = loadActiveSlotId();
    return loadSaveSlot(slotId)?.savedAt ?? loadCfbSaveSlot(slotId)?.savedAt ?? null;
  });
  const [seasonState, setSeasonState] = useState<FranchiseSeasonState | null>(null);
  const [franchiseTab, setFranchiseTab] = useState<FranchiseTab>('matchup');
  const [cfbSeasonState, setCfbSeasonState] = useState<CfbDynastyState | null>(null);
  const [cfbTab, setCfbTab] = useState<CfbHubTab>('matchup');
  const [showCelebration, setShowCelebration] = useState<boolean>(false);
  const [showCfbCelebration, setShowCfbCelebration] = useState<boolean>(false);
  const [matchState, setMatchState] = useState<MatchState | null>(null);
  const [activeAnimation, setActiveAnimation] =
    useState<FieldAnimationData | null>(null);
  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [autoOffense, setAutoOffense] = useState<boolean>(false);
  const [autoOffensePausedReason, setAutoOffensePausedReason] =
    useState<AutoOffensePauseReason>('NONE');
  const [pauseOnClutch, setPauseOnClutch] = useState<boolean>(true);
  const [clutchAcknowledged, setClutchAcknowledged] = useState<boolean>(false);
  const [autoDefense, setAutoDefense] = useState<boolean>(true);
  const [defensiveGameplan, setDefensiveGameplan] = useState<DefensiveGameplan>(
    DEFAULT_DEFENSIVE_GAMEPLAN
  );
  const [autoDefensePausedReason, setAutoDefensePausedReason] =
    useState<AutoDefensePauseReason>('NONE');
  const [lastClockSkip, setLastClockSkip] = useState<{
    seconds: number;
    key: number;
  } | null>(null);
  const [recentUserPlays, setRecentUserPlays] = useState<OffensePlayType[]>([]);
  const [exhibitionDifficulty, setExhibitionDifficulty] =
    useState<GameDifficulty>(DEFAULT_DIFFICULTY);
  const [matchSpeed, setMatchSpeed] = useState<MatchSpeedMultiplier>(() =>
    loadSavedMatchSpeed()
  );
  const [halftimeAdjustment, setHalftimeAdjustment] =
    useState<HalftimeAdjustmentId | null>(null);
  const [halftimeModalOpen, setHalftimeModalOpen] = useState<boolean>(false);
  const [skipConfirmOpen, setSkipConfirmOpen] = useState<boolean>(false);
  const [broadcastIntro, setBroadcastIntro] =
    useState<BroadcastIntroConfig | null>(null);
  const [signatureCallUsed, setSignatureCallUsed] = useState<boolean>(false);
  const [dismissedConsultKey, setDismissedConsultKey] = useState<string | null>(
    null
  );

  const matchStateRef = useRef<MatchState | null>(null);
  matchStateRef.current = matchState;

  const seasonStateRef = useRef<FranchiseSeasonState | null>(null);
  seasonStateRef.current = seasonState;

  const cfbSeasonStateRef = useRef<CfbDynastyState | null>(null);
  cfbSeasonStateRef.current = cfbSeasonState;

  const activeSlotRef = useRef<SaveSlotId>(activeSlot);
  activeSlotRef.current = activeSlot;

  const gameplanRef = useRef<DefensiveGameplan>(defensiveGameplan);
  gameplanRef.current = defensiveGameplan;

  const recentUserPlaysRef = useRef<OffensePlayType[]>(recentUserPlays);
  recentUserPlaysRef.current = recentUserPlays;

  const halftimeAdjustmentRef = useRef<HalftimeAdjustmentId | null>(
    halftimeAdjustment
  );
  halftimeAdjustmentRef.current = halftimeAdjustment;

  const halftimeShownRef = useRef<boolean>(false);
  const matchInjuriesRef = useRef<InjuredStarter[]>([]);

  const speedTimings = getMatchSpeedTimings(matchSpeed);
  const speedTimingsRef = useRef(speedTimings);
  speedTimingsRef.current = speedTimings;

  const animTimerRef = useRef<number | null>(null);
  const aiPatTimerRef = useRef<number | null>(null);
  const autoDefTimerRef = useRef<number | null>(null);
  const autoOffTimerRef = useRef<number | null>(null);
  const skipFlashTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (animTimerRef.current !== null) {
      window.clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }
    if (aiPatTimerRef.current !== null) {
      window.clearTimeout(aiPatTimerRef.current);
      aiPatTimerRef.current = null;
    }
    if (autoDefTimerRef.current !== null) {
      window.clearTimeout(autoDefTimerRef.current);
      autoDefTimerRef.current = null;
    }
    if (autoOffTimerRef.current !== null) {
      window.clearTimeout(autoOffTimerRef.current);
      autoOffTimerRef.current = null;
    }
    if (skipFlashTimerRef.current !== null) {
      window.clearTimeout(skipFlashTimerRef.current);
      skipFlashTimerRef.current = null;
    }
  }, []);

  const flashClockSkip = useCallback((seconds: number) => {
    if (seconds <= 0) return;
    if (skipFlashTimerRef.current !== null) {
      window.clearTimeout(skipFlashTimerRef.current);
    }
    setLastClockSkip({ seconds, key: Date.now() });
    skipFlashTimerRef.current = window.setTimeout(() => {
      setLastClockSkip(null);
      skipFlashTimerRef.current = null;
    }, 1700);
  }, []);

  const resetTransientMatchUi = useCallback(() => {
    setActiveAnimation(null);
    setIsAnimating(false);
    setAutoOffensePausedReason('NONE');
    setAutoDefensePausedReason('NONE');
    setClutchAcknowledged(false);
    setLastClockSkip(null);
    setRecentUserPlays([]);
    recentUserPlaysRef.current = [];
    setHalftimeAdjustment(null);
    halftimeAdjustmentRef.current = null;
    setHalftimeModalOpen(false);
    setSkipConfirmOpen(false);
    setBroadcastIntro(null);
    setSignatureCallUsed(false);
    setDismissedConsultKey(null);
    halftimeShownRef.current = false;
    matchInjuriesRef.current = [];
  }, []);

  const handleChangeMatchSpeed = useCallback((speed: MatchSpeedMultiplier) => {
    setMatchSpeed(speed);
    saveMatchSpeed(speed);
  }, []);

  const getActiveKeyPlayerNames = useCallback(() => {
    const s = seasonStateRef.current;
    if (!s) return undefined;
    const trio = ensureSeasonKeyPlayers(s);
    const qb = trio.find((p) => p.slot === 'QB')?.name;
    const skill = trio.find((p) => p.slot === 'SKILL')?.name;
    const defense = trio.find((p) => p.slot === 'DEFENSE')?.name;
    return { qb, skill, defense };
  }, []);

  const postProcessLivePlay = useCallback(
    (params: {
      prevState: MatchState;
      nextState: MatchState;
      offensePlay?: OffensePlayType;
    }): MatchState => {
      const { prevState, offensePlay } = params;
      let cur = params.nextState;

      // 1. Halftime 2nd-half tactical adjustment (Q3+)
      cur = applyHalftimeAdjustmentToPlay({
        prevState,
        nextState: cur,
        offensePlay,
        adjustment: halftimeAdjustmentRef.current,
        rng: Math.random,
      });

      // 1.5 Coordinator Weekly Gameplan Install Buff (OC / DC)
      if (cur.mode === 'season') {
        const activeSeasonCoord = cur.isCfbMatch
          ? cfbSeasonStateRef.current?.coordinator
          : seasonStateRef.current?.coordinator;
        const activeSeasonYear = cur.isCfbMatch
          ? cfbSeasonStateRef.current?.seasonYear
          : seasonStateRef.current?.seasonYear;
        const activeWeek = cur.isCfbMatch
          ? cfbSeasonStateRef.current?.currentWeek
          : seasonStateRef.current?.currentWeek;
        const activeRole = getEffectiveCoachRole(activeSeasonCoord);
        const gp = activeSeasonCoord?.weeklyGameplan;
        const planMatches =
          gp &&
          gp.seasonYear === activeSeasonYear &&
          (gp.week === activeWeek || Boolean(cur.isPlayoff));
        if (planMatches && gp) {
          cur = applyCoordinatorGameplanToPlay({
            prevState,
            nextState: cur,
            offensePlay,
            role: activeRole,
            planId: gp.planId,
            rng: Math.random,
          });
        }
      }

      // 2. Division Rivalry & Away Crowd Noise penalty (3rd/4th down & No-Huddle)
      const userFanSupport =
        cur.mode === 'season'
          ? cur.isCfbMatch
            ? (cfbSeasonStateRef.current?.fanSupport ?? INITIAL_FAN_SUPPORT)
            : (seasonStateRef.current?.fanSupport ?? INITIAL_FAN_SUPPORT)
          : INITIAL_FAN_SUPPORT;
      const isDivRival =
        !cur.isCfbMatch && isDivisionRivalryMatchup(cur.homeTeam, cur.awayTeam);
      const noiseRes = applyCrowdNoiseToPlay({
        prevState,
        nextState: cur,
        userFanSupport,
        isDivisionRivalry: isDivRival,
        rng: Math.random,
      });
      cur = noiseRes.state;

      // 3. Big-Hit Starter Injury (2-3% chance on sack / fumble / hard tackle; NFL modes)
      if (!cur.isCfbMatch) {
        const existingInjuries = [
          ...(seasonStateRef.current?.activeInjuries ?? []),
          ...matchInjuriesRef.current,
        ];
        const injRes = maybeTriggerBigHitInjury({
          prevState,
          nextState: cur,
          existingInjuries,
          keyPlayerNames: getActiveKeyPlayerNames(),
          rng: Math.random,
        });
        cur = injRes.state;
        if (injRes.newInjury) {
          matchInjuriesRef.current = [...matchInjuriesRef.current, injRes.newInjury];
        }
      }

      // 4. Q2 -> Q3 Halftime Locker Room Adjustment trigger
      if (
        prevState.quarter === 2 &&
        cur.quarter === 3 &&
        cur.phase !== 'FINAL' &&
        !halftimeShownRef.current
      ) {
        halftimeShownRef.current = true;
        setHalftimeModalOpen(true);
      }

      // 5. NCAA College Football Overtime Reconciler (no-op for NFL matches)
      if (prevState.isCfbMatch || cur.isCfbMatch) {
        cur = reconcileCfbOvertimeTransition(prevState, cur);
      }

      return cur;
    },
    [getActiveKeyPlayerNames]
  );

  // Sync game state to document.body.dataset.state for testability
  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  const persistSeason = useCallback(
    (nextSeason: FranchiseSeasonState, slotOverride?: SaveSlotId) => {
      const targetSlot = slotOverride ?? activeSlotRef.current;
      saveActiveSlotId(targetSlot);
      deleteCfbSaveSlot(targetSlot);
      const saved = saveCareerToSlot(targetSlot, nextSeason);
      if (saved) {
        setLastSavedAt(saved.savedAt);
      }
      setSaveSlots(loadAllSaveSlots());
      setCfbSlots(loadAllCfbSaveSlots());
      setLegacyArchive(loadLegacyArchive());
    },
    []
  );

  const persistCfbSeason = useCallback(
    (nextCfb: CfbDynastyState, slotOverride?: SaveSlotId) => {
      const targetSlot = slotOverride ?? activeSlotRef.current;
      saveActiveSlotId(targetSlot);
      const saved = saveCfbCareerToSlot(targetSlot, nextCfb);
      if (saved) {
        setLastSavedAt(saved.savedAt);
      }
      setSaveSlots(loadAllSaveSlots());
      setCfbSlots(loadAllCfbSaveSlots());
    },
    []
  );

  const handleLoadSlot = useCallback(
    (slotId: SaveSlotId) => {
      const latest = loadSaveSlot(slotId) ?? saveSlots[slotId];
      if (latest) {
        clearTimers();
        saveActiveSlotId(slotId);
        activeSlotRef.current = slotId;
        setActiveSlot(slotId);
        setSaveSlots(loadAllSaveSlots());
        setCfbSlots(loadAllCfbSaveSlots());
        setLastSavedAt(latest.savedAt);
        setCfbSeasonState(null);
        setSeasonState(latest.season);
        setFranchiseTab(latest.season.postseason ? 'playoffs' : 'matchup');
        setShowCelebration(false);
        setMatchState(null);
        resetTransientMatchUi();
        setScreen('franchise');
        sfx.playWhistle();
        return;
      }

      const latestCfb = loadCfbSaveSlot(slotId) ?? cfbSlots[slotId];
      if (!latestCfb) return;
      clearTimers();
      saveActiveSlotId(slotId);
      activeSlotRef.current = slotId;
      setActiveSlot(slotId);
      setSaveSlots(loadAllSaveSlots());
      setCfbSlots(loadAllCfbSaveSlots());
      setLastSavedAt(latestCfb.savedAt);
      setSeasonState(null);
      setCfbSeasonState(latestCfb.cfbSeason);
      setCfbTab(latestCfb.cfbSeason.postseason ? 'cfp' : 'matchup');
      setShowCelebration(false);
      setMatchState(null);
      resetTransientMatchUi();
      setScreen('cfb_hub');
      sfx.playWhistle();
    },
    [saveSlots, cfbSlots, clearTimers, resetTransientMatchUi]
  );

  const handleStartNewCareerInSlot = useCallback((slotId: SaveSlotId) => {
    saveActiveSlotId(slotId);
    activeSlotRef.current = slotId;
    setActiveSlot(slotId);
    setScreen('title');
  }, []);

  const handleDeleteSlot = useCallback((slotId: SaveSlotId) => {
    deleteSaveSlot(slotId);
    deleteCfbSaveSlot(slotId);
    setSaveSlots(loadAllSaveSlots());
    setCfbSlots(loadAllCfbSaveSlots());
    setLegacyArchive(loadLegacyArchive());
    if (activeSlotRef.current === slotId) {
      setLastSavedAt(null);
    }
    sfx.playWhistle();
  }, []);

  const handleCopyToSlot = useCallback(
    (targetSlotId: SaveSlotId) => {
      if (!seasonState) return;
      deleteCfbSaveSlot(targetSlotId);
      const copied = copyCareerToSlot(targetSlotId, seasonState);
      if (copied && targetSlotId === activeSlotRef.current) {
        setLastSavedAt(copied.savedAt);
      }
      setSaveSlots(loadAllSaveSlots());
      setCfbSlots(loadAllCfbSaveSlots());
      setLegacyArchive(loadLegacyArchive());
      sfx.playWhistle();
    },
    [seasonState]
  );

  const handleGoToTitle = useCallback(() => {
    clearTimers();
    if (seasonState) {
      persistSeason(seasonState);
    } else if (cfbSeasonState) {
      persistCfbSeason(cfbSeasonState);
    }
    setIsAnimating(false);
    setActiveAnimation(null);
    setMatchState(null);
    setShowCelebration(false);
    setSaveSlots(loadAllSaveSlots());
    setCfbSlots(loadAllCfbSaveSlots());
    setLegacyArchive(loadLegacyArchive());
    setScreen('main_title');
  }, [clearTimers, seasonState, cfbSeasonState, persistSeason, persistCfbSeason]);

  const handleManualSave = useCallback(() => {
    if (seasonState) {
      persistSeason(seasonState);
      sfx.playWhistle();
    } else if (cfbSeasonState) {
      persistCfbSeason(cfbSeasonState);
      sfx.playWhistle();
    }
  }, [seasonState, cfbSeasonState, persistSeason, persistCfbSeason]);

  const handleImportBackup = useCallback(
    (
      rawJson: string,
      targetSlotId?: SaveSlotId
    ): { ok: boolean; message: string } => {
      const parsed = parseAndValidateBackupJson(rawJson);
      if (!parsed.ok) {
        return { ok: false, message: parsed.error };
      }

      const resolvedSlot = targetSlotId ?? activeSlotRef.current;
      const restored = restoreBackupToStorage(parsed, undefined, resolvedSlot);
      setSaveSlots(loadAllSaveSlots());
      setLegacyArchive(restored.legacyArchive);

      if (restored.activeCareer) {
        clearTimers();
        activeSlotRef.current = restored.slotId;
        setActiveSlot(restored.slotId);
        setLastSavedAt(restored.activeCareer.savedAt);
        setSeasonState(restored.activeCareer.season);
        setFranchiseTab(
          restored.activeCareer.season.postseason ? 'playoffs' : 'matchup'
        );
        setShowCelebration(false);
        setMatchState(null);
        resetTransientMatchUi();
        setScreen('franchise');
        sfx.playScoreFanfare();
        return {
          ok: true,
          message: `Slot ${restored.slotId}에 ${restored.activeCareer.summary.coachDisplayTitle} (${restored.activeCareer.summary.seasonYear} ${restored.activeCareer.summary.teamAbbr}) 백업을 복원했습니다.`,
        };
      }

      sfx.playWhistle();
      return {
        ok: true,
        message: '공용 명예의 전당 및 스코리가미 기록실 백업을 복원했습니다.',
      };
    },
    [clearTimers, resetTransientMatchUi]
  );

  const handleResetSave = useCallback(
    (includeLegacy: boolean) => {
      clearTimers();
      resetSaveStorage({
        includeLegacy,
        slotId: activeSlotRef.current,
      });
      setSaveSlots(loadAllSaveSlots());
      setLastSavedAt(null);
      setSeasonState(null);
      setMatchState(null);
      setShowCelebration(false);
      setLegacyArchive(loadLegacyArchive());
      resetTransientMatchUi();
      setScreen('main_title');
      sfx.playWhistle();
    },
    [clearTimers, resetTransientMatchUi]
  );

  const handleArchiveRetiredCoach = useCallback(() => {
    if (!seasonState) return;
    const updatedLegacy = archiveRetiredCoach(seasonState);
    setLegacyArchive(updatedLegacy);
    persistSeason(seasonState);
  }, [seasonState, persistSeason]);

  const handleCompleteRetirementNewCareer = useCallback(() => {
    if (seasonState) {
      const updatedLegacy = archiveRetiredCoach(seasonState);
      setLegacyArchive(updatedLegacy);
    }
    clearTimers();
    deleteSaveSlot(activeSlotRef.current);
    setSaveSlots(loadAllSaveSlots());
    setLastSavedAt(null);
    setSeasonState(null);
    setMatchState(null);
    setShowCelebration(false);
    resetTransientMatchUi();
    setScreen('main_title');
  }, [seasonState, clearTimers, resetTransientMatchUi]);

  const launchExhibitionMatch = useCallback(
    (
      userTeam: NFLTeam,
      opponentTeam: NFLTeam,
      difficulty: GameDifficulty = exhibitionDifficulty
    ) => {
      clearTimers();
      setExhibitionDifficulty(difficulty);
      const diffProfile = DIFFICULTY_PROFILES[difficulty];
      const adjustedOpp =
        diffProfile.opponentOvrBoost !== 0
          ? {
              ...opponentTeam,
              offenseRating: Math.max(
                70,
                Math.min(99, opponentTeam.offenseRating + diffProfile.opponentOvrBoost)
              ),
              defenseRating: Math.max(
                70,
                Math.min(99, opponentTeam.defenseRating + diffProfile.opponentOvrBoost)
              ),
            }
          : opponentTeam;
      const initial = createInitialMatchState(userTeam, adjustedOpp, 'friendly');
      setMatchState(initial);
      resetTransientMatchUi();
      setScreen('playing');
      sfx.playWhistle();
    },
    [clearTimers, resetTransientMatchUi, exhibitionDifficulty]
  );

  const handleStartFromSelect = useCallback(
    (
      userTeam: NFLTeam,
      opponentTeam: NFLTeam,
      mode: MatchMode,
      eraMode: SeasonEraMode = 'modern',
      coachConfig?: CoachStartConfig
    ) => {
      if (mode === 'season') {
        clearTimers();
        const freshSeason = createFranchiseSeason(userTeam.id, Math.random, {
          mode: eraMode,
          coachName: coachConfig?.coachName,
          coachStartAge: coachConfig?.coachStartAge,
          difficulty: coachConfig?.difficulty,
          startingRole: coachConfig?.startingRole,
        });
        setCfbSeasonState(null);
        setSeasonState(freshSeason);
        persistSeason(freshSeason);
        setFranchiseTab('matchup');
        setShowCelebration(false);
        setMatchState(null);
        resetTransientMatchUi();
        setScreen('franchise');
      } else {
        launchExhibitionMatch(
          userTeam,
          opponentTeam,
          coachConfig?.difficulty ?? DEFAULT_DIFFICULTY
        );
      }
    },
    [clearTimers, persistSeason, resetTransientMatchUi, launchExhibitionMatch]
  );

  const handleStartCfbFromSelect = useCallback(
    (
      userTeam: CfbTeam,
      opponentTeam: CfbTeam,
      mode: MatchMode,
      coachConfig?: CoachStartConfig
    ) => {
      clearTimers();
      if (mode === 'season') {
        const freshCfb = createCfbDynastySeason(userTeam.id, Math.random, {
          coachName: coachConfig?.coachName,
          coachStartAge: coachConfig?.coachStartAge,
          difficulty: coachConfig?.difficulty,
          startingRole: coachConfig?.startingRole,
        });
        setSeasonState(null);
        setCfbSeasonState(freshCfb);
        persistCfbSeason(freshCfb);
        setCfbTab('matchup');
        setShowCelebration(false);
        setMatchState(null);
        resetTransientMatchUi();
        setScreen('cfb_hub');
        sfx.playWhistle();
      } else {
        const difficulty = coachConfig?.difficulty ?? DEFAULT_DIFFICULTY;
        setExhibitionDifficulty(difficulty);
        const diffProfile = DIFFICULTY_PROFILES[difficulty];
        const homeMatch = cfbTeamToMatchTeam(userTeam);
        const awayMatch = cfbTeamToMatchTeam(opponentTeam, {
          offenseRating: Math.max(
            70,
            Math.min(99, opponentTeam.offenseRating + diffProfile.opponentOvrBoost)
          ),
          defenseRating: Math.max(
            70,
            Math.min(99, opponentTeam.defenseRating + diffProfile.opponentOvrBoost)
          ),
        });
        const initial: MatchState = {
          ...createInitialMatchState(homeMatch, awayMatch, 'friendly', Math.random, {
            userSide: 'home',
            seasonYear: 2026,
            twoPointConversionAllowed: true,
          }),
          isCfbMatch: true,
          homeApRank: null,
          awayApRank: null,
          cfbGameBadge: 'CFB 친선전 · NCAA OT 규정',
        };
        setMatchState(initial);
        resetTransientMatchUi();
        setScreen('playing');
        sfx.playWhistle();
      }
    },
    [clearTimers, persistCfbSeason, resetTransientMatchUi]
  );

  // =========================================================================
  // Mode 3: CFB Dynasty Hub Handlers
  // =========================================================================
  const handlePlayCfbRegularGame = useCallback(
    (game: CfbScheduledGame) => {
      const cfb = cfbSeasonStateRef.current;
      if (!cfb) return;
      clearTimers();
      const homeCfb = getCfbTeamWithRatings(cfb, game.homeTeamId);
      const awayCfb = getCfbTeamWithRatings(cfb, game.awayTeamId);
      const userSide = game.homeTeamId === cfb.userTeamId ? 'home' : 'away';

      let homeMatch = cfbTeamToMatchTeam(homeCfb);
      let awayMatch = cfbTeamToMatchTeam(awayCfb);

      // Apply optional weekly RPG dilemma coaching buff for CFB
      const activeBuff =
        cfb.weeklyBuff && cfb.weeklyBuff.week === game.week
          ? cfb.weeklyBuff
          : null;
      let effectiveUserPerks = cfb.userPerks;
      if (activeBuff) {
        if (userSide === 'home') {
          homeMatch = {
            ...homeMatch,
            offenseRating: Math.min(99, homeMatch.offenseRating + activeBuff.offenseBonus),
            defenseRating: Math.min(99, homeMatch.defenseRating + activeBuff.defenseBonus),
          };
        } else {
          awayMatch = {
            ...awayMatch,
            offenseRating: Math.min(99, awayMatch.offenseRating + activeBuff.offenseBonus),
            defenseRating: Math.min(99, awayMatch.defenseRating + activeBuff.defenseBonus),
          };
        }
        effectiveUserPerks = mergePerks(cfb.userPerks, [
          {
            deepPassBonus: activeBuff.deepPassBonus,
            sackReduction: activeBuff.sackReduction,
            fgBonus: activeBuff.fgBonus,
            label: activeBuff.choiceLabel,
          },
        ]);
      }

      if (userSide === 'home') {
        const fanHome = getFanHomeAdvantageEffect(cfb.fanSupport ?? INITIAL_FAN_SUPPORT);
        if (fanHome.ratingDelta !== 0) {
          homeMatch = {
            ...homeMatch,
            offenseRating: Math.max(70, Math.min(99, homeMatch.offenseRating + fanHome.ratingDelta)),
            defenseRating: Math.max(70, Math.min(99, homeMatch.defenseRating + fanHome.ratingDelta)),
          };
        }
      }

      const diffProfile = DIFFICULTY_PROFILES[cfb.difficulty ?? DEFAULT_DIFFICULTY];
      if (diffProfile.opponentOvrBoost !== 0) {
        if (userSide === 'home') {
          awayMatch = {
            ...awayMatch,
            offenseRating: Math.max(70, Math.min(99, awayMatch.offenseRating + diffProfile.opponentOvrBoost)),
            defenseRating: Math.max(70, Math.min(99, awayMatch.defenseRating + diffProfile.opponentOvrBoost)),
          };
        } else {
          homeMatch = {
            ...homeMatch,
            offenseRating: Math.max(70, Math.min(99, homeMatch.offenseRating + diffProfile.opponentOvrBoost)),
            defenseRating: Math.max(70, Math.min(99, homeMatch.defenseRating + diffProfile.opponentOvrBoost)),
          };
        }
      }

      const homeRank = cfb.apRanks[game.homeTeamId] ?? null;
      const awayRank = cfb.apRanks[game.awayTeamId] ?? null;
      const rivalryMeta = getCfbRivalryMeta(game.homeTeamId, game.awayTeamId);
      const isCampusGameday = isCfbCampusGamedayMatchup(homeRank, awayRank);

      // Traditional Rivalry Week / Rivalry Game underdog close-game grit boost (+2 OFF/DEF)
      if (game.isRivalryGame) {
        const homeAvg = (homeMatch.offenseRating + homeMatch.defenseRating) / 2;
        const awayAvg = (awayMatch.offenseRating + awayMatch.defenseRating) / 2;
        if (awayAvg - homeAvg >= 2) {
          homeMatch = {
            ...homeMatch,
            offenseRating: Math.min(99, homeMatch.offenseRating + 2),
            defenseRating: Math.min(99, homeMatch.defenseRating + 2),
          };
        } else if (homeAvg - awayAvg >= 2) {
          awayMatch = {
            ...awayMatch,
            offenseRating: Math.min(99, awayMatch.offenseRating + 2),
            defenseRating: Math.min(99, awayMatch.defenseRating + 2),
          };
        }
      }

      const initial: MatchState = {
        ...createInitialMatchState(homeMatch, awayMatch, 'season', Math.random, {
          userSide,
          seasonWeek: game.week,
          seasonGameId: game.id,
          seasonYear: cfb.seasonYear,
          twoPointConversionAllowed: true,
          userPerks: effectiveUserPerks,
        }),
        difficulty: cfb.difficulty ?? DEFAULT_DIFFICULTY,
        isCfbMatch: true,
        homeApRank: homeRank,
        awayApRank: awayRank,
        cfbRivalryName:
          rivalryMeta?.name ?? (game.isRivalryGame ? 'Rivalry Game' : undefined),
        cfbRivalryTrophy: rivalryMeta?.trophyName,
        cfbIsRivalryWeek: game.week === 12 && game.isRivalryGame,
        cfbIsCampusGameday: isCampusGameday,
        cfbGameBadge:
          game.week === 12 && game.isRivalryGame
            ? 'CFB WK 12 · RIVALRY WEEK'
            : game.isConferenceGame
              ? `CFB WK ${game.week} · 컨퍼런스전`
              : `CFB WK ${game.week} · 논컨퍼런스`,
      };
      setMatchState(initial);
      resetTransientMatchUi();
      setScreen('playing');
      sfx.playWhistle();
    },
    [clearTimers, resetTransientMatchUi]
  );

  const handlePlayCfbPostseasonGame = useCallback(
    (matchup: CfbPostseasonMatchup) => {
      const cfb = cfbSeasonStateRef.current;
      if (!cfb) return;
      clearTimers();
      const homeCfb = getCfbTeamWithRatings(cfb, matchup.homeTeamId);
      const awayCfb = getCfbTeamWithRatings(cfb, matchup.awayTeamId);
      const userSide = matchup.homeTeamId === cfb.userTeamId ? 'home' : 'away';

      let homeMatch = cfbTeamToMatchTeam(homeCfb);
      let awayMatch = cfbTeamToMatchTeam(awayCfb);

      const diffProfile = DIFFICULTY_PROFILES[cfb.difficulty ?? DEFAULT_DIFFICULTY];
      if (diffProfile.opponentOvrBoost !== 0) {
        if (userSide === 'home') {
          awayMatch = {
            ...awayMatch,
            offenseRating: Math.max(70, Math.min(99, awayMatch.offenseRating + diffProfile.opponentOvrBoost)),
            defenseRating: Math.max(70, Math.min(99, awayMatch.defenseRating + diffProfile.opponentOvrBoost)),
          };
        } else {
          homeMatch = {
            ...homeMatch,
            offenseRating: Math.max(70, Math.min(99, homeMatch.offenseRating + diffProfile.opponentOvrBoost)),
            defenseRating: Math.max(70, Math.min(99, homeMatch.defenseRating + diffProfile.opponentOvrBoost)),
          };
        }
      }

      const homeRank = cfb.apRanks[matchup.homeTeamId] ?? null;
      const awayRank = cfb.apRanks[matchup.awayTeamId] ?? null;
      const rivalryMeta = getCfbRivalryMeta(matchup.homeTeamId, matchup.awayTeamId);

      const bowlWeather = createCfbBowlWeather(matchup.gameName);
      const initial: MatchState = {
        ...createInitialMatchState(homeMatch, awayMatch, 'season', Math.random, {
          userSide,
          isPlayoff: true,
          playoffRoundLabel: matchup.gameName,
          playoffGameId: matchup.id,
          neutralSite: matchup.neutralSite,
          seasonYear: cfb.seasonYear,
          twoPointConversionAllowed: true,
          userPerks: cfb.userPerks,
          weather: bowlWeather,
        }),
        difficulty: cfb.difficulty ?? DEFAULT_DIFFICULTY,
        isCfbMatch: true,
        homeApRank: homeRank,
        awayApRank: awayRank,
        cfbRivalryName: rivalryMeta?.name,
        cfbRivalryTrophy: rivalryMeta?.trophyName,
        cfbIsCampusGameday: isCfbCampusGamedayMatchup(homeRank, awayRank),
        cfbGameBadge: matchup.gameName,
      };
      const introConfig = resolveBroadcastIntroConfig(initial, {
        cfbGameName: matchup.gameName,
        cfbSiteLabel: matchup.siteLabel,
        homeSeed: matchup.homeSeed,
        awaySeed: matchup.awaySeed,
        seasonYear: cfb.seasonYear,
      });
      setMatchState(initial);
      resetTransientMatchUi();
      if (introConfig) {
        setBroadcastIntro(introConfig);
        sfx.playScoreFanfare();
      } else {
        sfx.playWhistle();
      }
      setScreen('playing');
    },
    [clearTimers, resetTransientMatchUi]
  );

  const handleCfbQuickSimWeek = useCallback(() => {
    const prev = cfbSeasonStateRef.current;
    if (!prev) return;
    const next = resolveCfbSeasonWeek(prev);
    cfbSeasonStateRef.current = next;
    setCfbSeasonState(next);
    persistCfbSeason(next);
    if (next.pendingFieldStorming) {
      sfx.playScoreFanfare();
    } else {
      sfx.playWhistle();
    }
  }, [persistCfbSeason]);

  const handleCfbSimRestOfRegularSeason = useCallback(() => {
    const prev = cfbSeasonStateRef.current;
    if (!prev) return;
    const next = simulateRemainingCfbRegularSeason(prev);
    cfbSeasonStateRef.current = next;
    setCfbSeasonState(next);
    persistCfbSeason(next);
    sfx.playWhistle();
  }, [persistCfbSeason]);

  const handleCfbEnterConfChamp = useCallback(() => {
    const prev = cfbSeasonStateRef.current;
    if (!prev) return;
    const next = enterCfbConferenceChampionships(prev);
    cfbSeasonStateRef.current = next;
    setCfbSeasonState(next);
    persistCfbSeason(next);
    setCfbTab('cfp');
    sfx.playScoreFanfare();
  }, [persistCfbSeason]);

  const handleCfbSimPostseasonRound = useCallback(() => {
    const prev = cfbSeasonStateRef.current;
    if (!prev) return;
    const next = resolveCfbPostseasonRound(prev);
    cfbSeasonStateRef.current = next;
    setCfbSeasonState(next);
    persistCfbSeason(next);
    if (
      next.postseason?.currentRound === 'COMPLETE' &&
      next.postseason.nationalChampionId === next.userTeamId
    ) {
      setShowCfbCelebration(true);
    }
    if (next.postseason?.currentRound === 'COMPLETE' || next.pendingFieldStorming) {
      sfx.playScoreFanfare();
    } else {
      sfx.playWhistle();
    }
  }, [persistCfbSeason]);

  const handleCfbSimRestOfPostseason = useCallback(() => {
    const prev = cfbSeasonStateRef.current;
    if (!prev || !prev.postseason) return;
    let cur = prev;
    let guard = 0;
    while (cur.postseason && cur.postseason.currentRound !== 'COMPLETE' && guard < 8) {
      cur = resolveCfbPostseasonRound(cur);
      guard += 1;
    }
    cfbSeasonStateRef.current = cur;
    setCfbSeasonState(cur);
    persistCfbSeason(cur);
    if (
      cur.postseason?.currentRound === 'COMPLETE' &&
      cur.postseason.nationalChampionId === cur.userTeamId
    ) {
      setShowCfbCelebration(true);
    }
    sfx.playScoreFanfare();
  }, [persistCfbSeason]);

  const handleCfbOpenOffseason = useCallback(() => {
    const prev = cfbSeasonStateRef.current;
    if (!prev) return;
    setShowCfbCelebration(false);
    const next = openCfbOffseason(prev);
    cfbSeasonStateRef.current = next;
    setCfbSeasonState(next);
    persistCfbSeason(next);
    sfx.playWhistle();
  }, [persistCfbSeason]);

  const handleCfbCompleteOffseason = useCallback(
    (
      signedRecruits: CfbRecruitCard[],
      selectedTransfer?: CfbTransferPortalCard | null,
      promoteToHcTeamId?: string
    ) => {
      const prev = cfbSeasonStateRef.current;
      if (!prev) return;
      const next = completeCfbOffseasonAndStartNextSeason(
        prev,
        signedRecruits,
        Math.random,
        selectedTransfer ?? null,
        promoteToHcTeamId
      );
      cfbSeasonStateRef.current = next;
      setCfbSeasonState(next);
      persistCfbSeason(next);
      setCfbTab('matchup');
      sfx.playScoreFanfare();
    },
    [persistCfbSeason]
  );

  const handleCfbInstallGameplan = useCallback(
    (planId: CoordinatorGameplanId) => {
      const prev = cfbSeasonStateRef.current;
      if (!prev) return;
      const next = installCfbCoordinatorGameplan(prev, planId);
      cfbSeasonStateRef.current = next;
      setCfbSeasonState(next);
      persistCfbSeason(next);
      sfx.playWhistle();
    },
    [persistCfbSeason]
  );

  const handleCfbResolveStaffMeeting = useCallback(
    (choice: CoordinatorStaffChoice) => {
      const prev = cfbSeasonStateRef.current;
      if (!prev) return;
      const next = resolveCfbCoordinatorStaffMeeting(prev, choice);
      cfbSeasonStateRef.current = next;
      setCfbSeasonState(next);
      persistCfbSeason(next);
      sfx.playScoreFanfare();
    },
    [persistCfbSeason]
  );

  const handleCfbDismissFieldStorming = useCallback(() => {
    const prev = cfbSeasonStateRef.current;
    if (!prev) return;
    const next = dismissCfbFieldStorming(prev);
    cfbSeasonStateRef.current = next;
    setCfbSeasonState(next);
    persistCfbSeason(next);
  }, [persistCfbSeason]);

  const handleCfbChangeDifficulty = useCallback(
    (difficulty: GameDifficulty) => {
      const prev = cfbSeasonStateRef.current;
      if (!prev) return;
      const next = setCfbDifficulty(prev, difficulty);
      cfbSeasonStateRef.current = next;
      setCfbSeasonState(next);
      persistCfbSeason(next);
    },
    [persistCfbSeason]
  );

  const handleCfbSelectWeeklyChoice = useCallback(
    (choice: WeeklyRpgChoice) => {
      const prev = cfbSeasonStateRef.current;
      if (!prev) return;
      const next = applyCfbWeeklyRpgChoice(prev, choice);
      cfbSeasonStateRef.current = next;
      setCfbSeasonState(next);
      persistCfbSeason(next);
      sfx.playWhistle();
    },
    [persistCfbSeason]
  );

  const handleCfbDismissPrologue = useCallback(() => {
    const prev = cfbSeasonStateRef.current;
    if (!prev) return;
    const next = dismissCfbPrologue(prev);
    cfbSeasonStateRef.current = next;
    setCfbSeasonState(next);
    persistCfbSeason(next);
    sfx.playWhistle();
  }, [persistCfbSeason]);

  const handleJumpCfbToNfl = useCallback(
    (targetNflTeamId: string, offer?: CfbToNflJobOffer | null) => {
      const prevCfb = cfbSeasonStateRef.current;
      if (!prevCfb) return;
      clearTimers();
      const slotId = activeSlotRef.current;
      const nflSeason = transitionCfbCoachToNfl(prevCfb, targetNflTeamId, offer);
      deleteCfbSaveSlot(slotId);
      persistSeason(nflSeason, slotId);
      setCfbSlots(loadAllCfbSaveSlots());
      setSaveSlots(loadAllSaveSlots());
      cfbSeasonStateRef.current = null;
      setCfbSeasonState(null);
      setShowCfbCelebration(false);
      seasonStateRef.current = nflSeason;
      setSeasonState(nflSeason);
      setFranchiseTab('matchup');
      setShowCelebration(false);
      setMatchState(null);
      resetTransientMatchUi();
      setScreen('franchise');
      sfx.playScoreFanfare();
    },
    [clearTimers, persistSeason, resetTransientMatchUi]
  );

  const handleJumpNflToCfb = useCallback(
    (targetSchoolId: string, offer?: NflToCfbJobOffer | null) => {
      const prevNfl = seasonStateRef.current;
      if (!prevNfl) return;
      clearTimers();
      const slotId = activeSlotRef.current;
      const cfbSeason = transitionNflCoachToCfb(prevNfl, targetSchoolId, offer);
      deleteSaveSlot(slotId);
      persistCfbSeason(cfbSeason, slotId);
      setSaveSlots(loadAllSaveSlots());
      setCfbSlots(loadAllCfbSaveSlots());
      seasonStateRef.current = null;
      setSeasonState(null);
      setShowCelebration(false);
      cfbSeasonStateRef.current = cfbSeason;
      setCfbSeasonState(cfbSeason);
      setCfbTab('matchup');
      setShowCfbCelebration(false);
      setMatchState(null);
      resetTransientMatchUi();
      setScreen('cfb_hub');
      sfx.playScoreFanfare();
    },
    [clearTimers, persistCfbSeason, resetTransientMatchUi]
  );

  const handlePlaySeasonGame = useCallback(
    (game: ScheduledGame) => {
      if (!seasonState) return;
      clearTimers();
      let homeTeam = getSeasonTeam(seasonState, game.homeTeamId);
      let awayTeam = getSeasonTeam(seasonState, game.awayTeamId);
      const userSide =
        game.homeTeamId === seasonState.userTeamId ? 'home' : 'away';
      const eraRules = getSeasonEraRules(seasonState);

      // Apply optional weekly RPG dilemma coaching buff cleanly without modifying simulator.ts
      const activeBuff =
        seasonState.weeklyBuff && seasonState.weeklyBuff.week === game.week
          ? seasonState.weeklyBuff
          : null;
      let effectiveUserPerks = seasonState.userPerks;

      if (activeBuff) {
        if (userSide === 'home') {
          homeTeam = {
            ...homeTeam,
            offenseRating: Math.min(99, homeTeam.offenseRating + activeBuff.offenseBonus),
            defenseRating: Math.min(99, homeTeam.defenseRating + activeBuff.defenseBonus),
          };
        } else {
          awayTeam = {
            ...awayTeam,
            offenseRating: Math.min(99, awayTeam.offenseRating + activeBuff.offenseBonus),
            defenseRating: Math.min(99, awayTeam.defenseRating + activeBuff.defenseBonus),
          };
        }
        effectiveUserPerks = mergePerks(seasonState.userPerks, [
          {
            deepPassBonus: activeBuff.deepPassBonus,
            sackReduction: activeBuff.sackReduction,
            fgBonus: activeBuff.fgBonus,
            label: activeBuff.choiceLabel,
          },
        ]);
      }

      // Apply active Injured Reserve (IR) OVR penalties to user's team
      const irPenalties = getInjuryOvrPenalties(seasonState.activeInjuries);
      if (irPenalties.offPenalty > 0 || irPenalties.defPenalty > 0) {
        if (userSide === 'home') {
          homeTeam = {
            ...homeTeam,
            offenseRating: Math.max(70, homeTeam.offenseRating - irPenalties.offPenalty),
            defenseRating: Math.max(70, homeTeam.defenseRating - irPenalties.defPenalty),
          };
        } else {
          awayTeam = {
            ...awayTeam,
            offenseRating: Math.max(70, awayTeam.offenseRating - irPenalties.offPenalty),
            defenseRating: Math.max(70, awayTeam.defenseRating - irPenalties.defPenalty),
          };
        }
      }

      // Apply Fan Support Home Advantage (+2 if >=80%, -2 if <30%) on user's home game
      if (userSide === 'home') {
        const fanHome = getFanHomeAdvantageEffect(
          seasonState.fanSupport ?? INITIAL_FAN_SUPPORT
        );
        if (fanHome.ratingDelta !== 0) {
          homeTeam = {
            ...homeTeam,
            offenseRating: Math.max(70, Math.min(99, homeTeam.offenseRating + fanHome.ratingDelta)),
            defenseRating: Math.max(70, Math.min(99, homeTeam.defenseRating + fanHome.ratingDelta)),
          };
        }
      }

      // Apply Difficulty opponent OVR adjustment (e.g. Hall of Fame +3 OVR)
      const diffProfile =
        DIFFICULTY_PROFILES[seasonState.difficulty ?? DEFAULT_DIFFICULTY];
      if (diffProfile.opponentOvrBoost !== 0) {
        if (userSide === 'home') {
          awayTeam = {
            ...awayTeam,
            offenseRating: Math.max(70, Math.min(99, awayTeam.offenseRating + diffProfile.opponentOvrBoost)),
            defenseRating: Math.max(70, Math.min(99, awayTeam.defenseRating + diffProfile.opponentOvrBoost)),
          };
        } else {
          homeTeam = {
            ...homeTeam,
            offenseRating: Math.max(70, Math.min(99, homeTeam.offenseRating + diffProfile.opponentOvrBoost)),
            defenseRating: Math.max(70, Math.min(99, homeTeam.defenseRating + diffProfile.opponentOvrBoost)),
          };
        }
      }

      const initial: MatchState = {
        ...createInitialMatchState(homeTeam, awayTeam, 'season', Math.random, {
          userSide,
          seasonWeek: game.week,
          seasonGameId: game.id,
          seasonYear: seasonState.seasonYear,
          twoPointConversionAllowed: eraRules.twoPointConversionAllowed,
          userPerks: effectiveUserPerks,
        }),
        difficulty: seasonState.difficulty ?? DEFAULT_DIFFICULTY,
      };
      setMatchState(initial);
      resetTransientMatchUi();
      setScreen('playing');
      sfx.playWhistle();
    },
    [seasonState, clearTimers, resetTransientMatchUi]
  );

  const handlePlayPlayoffGame = useCallback(
    (matchup: PlayoffMatchup) => {
      if (!seasonState) return;
      clearTimers();
      let homeTeam = getSeasonTeam(seasonState, matchup.homeTeamId);
      let awayTeam = getSeasonTeam(seasonState, matchup.awayTeamId);
      const userSide =
        matchup.homeTeamId === seasonState.userTeamId ? 'home' : 'away';
      const eraRules = getSeasonEraRules(seasonState);

      // Apply active Injured Reserve (IR) OVR penalties to user's team
      const irPenalties = getInjuryOvrPenalties(seasonState.activeInjuries);
      if (irPenalties.offPenalty > 0 || irPenalties.defPenalty > 0) {
        if (userSide === 'home') {
          homeTeam = {
            ...homeTeam,
            offenseRating: Math.max(70, homeTeam.offenseRating - irPenalties.offPenalty),
            defenseRating: Math.max(70, homeTeam.defenseRating - irPenalties.defPenalty),
          };
        } else {
          awayTeam = {
            ...awayTeam,
            offenseRating: Math.max(70, awayTeam.offenseRating - irPenalties.offPenalty),
            defenseRating: Math.max(70, awayTeam.defenseRating - irPenalties.defPenalty),
          };
        }
      }

      if (userSide === 'home' && !matchup.neutralSite) {
        const fanHome = getFanHomeAdvantageEffect(
          seasonState.fanSupport ?? INITIAL_FAN_SUPPORT
        );
        if (fanHome.ratingDelta !== 0) {
          homeTeam = {
            ...homeTeam,
            offenseRating: Math.max(70, Math.min(99, homeTeam.offenseRating + fanHome.ratingDelta)),
            defenseRating: Math.max(70, Math.min(99, homeTeam.defenseRating + fanHome.ratingDelta)),
          };
        }
      }

      const diffProfile =
        DIFFICULTY_PROFILES[seasonState.difficulty ?? DEFAULT_DIFFICULTY];
      if (diffProfile.opponentOvrBoost !== 0) {
        if (userSide === 'home') {
          awayTeam = {
            ...awayTeam,
            offenseRating: Math.max(70, Math.min(99, awayTeam.offenseRating + diffProfile.opponentOvrBoost)),
            defenseRating: Math.max(70, Math.min(99, awayTeam.defenseRating + diffProfile.opponentOvrBoost)),
          };
        } else {
          homeTeam = {
            ...homeTeam,
            offenseRating: Math.max(70, Math.min(99, homeTeam.offenseRating + diffProfile.opponentOvrBoost)),
            defenseRating: Math.max(70, Math.min(99, homeTeam.defenseRating + diffProfile.opponentOvrBoost)),
          };
        }
      }

      const isSuperBowl = matchup.round === 'SUPER_BOWL';
      const roundLabel = getPlayoffRoundLabel(
        matchup.round,
        seasonState.seasonYear
      );
      const initial: MatchState = {
        ...createInitialMatchState(homeTeam, awayTeam, 'season', Math.random, {
          userSide,
          isPlayoff: true,
          isSuperBowl,
          superBowlRoman: isSuperBowl
            ? getSuperBowlRoman(seasonState.seasonYear)
            : undefined,
          playoffRoundLabel: roundLabel.short,
          playoffGameId: matchup.id,
          neutralSite: matchup.neutralSite,
          seasonYear: seasonState.seasonYear,
          twoPointConversionAllowed: eraRules.twoPointConversionAllowed,
          userPerks: seasonState.userPerks,
          weather: isSuperBowl
            ? createSuperBowlWeather(seasonState.seasonYear)
            : undefined,
        }),
        difficulty: seasonState.difficulty ?? DEFAULT_DIFFICULTY,
      };
      const introConfig = resolveBroadcastIntroConfig(initial, {
        nflRound: matchup.round,
        homeSeed: matchup.homeSeed,
        awaySeed: matchup.awaySeed,
        seasonYear: seasonState.seasonYear,
      });
      setMatchState(initial);
      resetTransientMatchUi();
      if (introConfig) {
        setBroadcastIntro(introConfig);
        sfx.playScoreFanfare();
      } else {
        sfx.playWhistle();
      }
      setScreen('playing');
    },
    [seasonState, clearTimers, resetTransientMatchUi]
  );

  const handleQuickSimWeek = useCallback(() => {
    const prev = seasonStateRef.current;
    if (!prev) return;
    const next = resolveSeasonWeek(prev);
    seasonStateRef.current = next;
    setSeasonState(next);
    persistSeason(next);
    sfx.playWhistle();
  }, [persistSeason]);

  const handleSimRestOfRegularSeason = useCallback(() => {
    const prev = seasonStateRef.current;
    if (!prev) return;
    const deadlineTriggerWeek = Math.min(8, Math.floor(prev.totalWeeks / 2)) + 1;
    let cur = prev;
    while (cur.currentWeek <= cur.totalWeeks) {
      if (!cur.tradeDeadlineResolved && cur.currentWeek === deadlineTriggerWeek) {
        break;
      }
      cur = resolveSeasonWeek(cur);
    }
    seasonStateRef.current = cur;
    setSeasonState(cur);
    persistSeason(cur);
    sfx.playWhistle();
  }, [persistSeason]);

  const handleDismissChronicle = useCallback(() => {
    const prev = seasonStateRef.current;
    if (!prev) return;
    const next = { ...prev, eraChronicleDismissed: true };
    seasonStateRef.current = next;
    setSeasonState(next);
    persistSeason(next);
  }, [persistSeason]);

  const handleEnterPostseason = useCallback(() => {
    const prev = seasonStateRef.current;
    if (!prev) return;
    const next = enterPostseason(prev);
    seasonStateRef.current = next;
    setSeasonState(next);
    persistSeason(next);
    setFranchiseTab('playoffs');
    sfx.playScoreFanfare();
  }, [persistSeason]);

  const handleSimPlayoffRound = useCallback(() => {
    const prev = seasonStateRef.current;
    if (!prev) return;
    const next = resolvePlayoffRound(prev);
    seasonStateRef.current = next;
    setSeasonState(next);
    persistSeason(next);
    if (next.postseason?.currentRound === 'COMPLETE') {
      setShowCelebration(true);
      sfx.playScoreFanfare();
    } else {
      sfx.playWhistle();
    }
  }, [persistSeason]);

  const handleSimRestOfPostseason = useCallback(() => {
    const prev = seasonStateRef.current;
    if (!prev || !prev.postseason) return;
    let cur = prev;
    let guard = 0;
    while (cur.postseason && cur.postseason.currentRound !== 'COMPLETE' && guard < 6) {
      cur = resolvePlayoffRound(cur);
      guard += 1;
    }
    seasonStateRef.current = cur;
    setSeasonState(cur);
    persistSeason(cur);
    if (cur.postseason?.currentRound === 'COMPLETE') {
      setShowCelebration(true);
      sfx.playScoreFanfare();
    }
  }, [persistSeason]);

  const handleResolveTradeDeadline = useCallback(
    (choice: TradeDeadlineChoice) => {
      const prev = seasonStateRef.current;
      if (!prev) return;
      const next = applyTradeDeadline(prev, choice);
      seasonStateRef.current = next;
      setSeasonState(next);
      persistSeason(next);
      sfx.playWhistle();
    },
    [persistSeason]
  );

  const handleOpenOffseason = useCallback(() => {
    const prev = seasonStateRef.current;
    if (!prev) return;
    const next = openOffseason(prev);
    seasonStateRef.current = next;
    setSeasonState(next);
    persistSeason(next);
    setShowCelebration(false);
    sfx.playWhistle();
  }, [persistSeason]);

  const handleCompleteOffseason = useCallback(
    (
      drafted: DraftProspectCard[],
      signedFa: FreeAgentCard[],
      transferToTeamId?: string,
      promoteToHcTeamId?: string
    ) => {
      const prev = seasonStateRef.current;
      if (!prev) return;
      const next = completeOffseasonAndStartNextSeason(
        prev,
        drafted,
        signedFa,
        Math.random,
        transferToTeamId,
        promoteToHcTeamId
      );
      seasonStateRef.current = next;
      setSeasonState(next);
      persistSeason(next);
      setShowCelebration(false);
      setFranchiseTab('matchup');
      sfx.playScoreFanfare();
    },
    [persistSeason]
  );

  const handleNflInstallGameplan = useCallback(
    (planId: CoordinatorGameplanId) => {
      const prev = seasonStateRef.current;
      if (!prev) return;
      const next = installNflCoordinatorGameplan(prev, planId);
      seasonStateRef.current = next;
      setSeasonState(next);
      persistSeason(next);
      sfx.playWhistle();
    },
    [persistSeason]
  );

  const handleNflResolveStaffMeeting = useCallback(
    (choice: CoordinatorStaffChoice) => {
      const prev = seasonStateRef.current;
      if (!prev) return;
      const next = resolveNflCoordinatorStaffMeeting(prev, choice);
      seasonStateRef.current = next;
      setSeasonState(next);
      persistSeason(next);
      sfx.playScoreFanfare();
    },
    [persistSeason]
  );

  const handleSelectWeeklyChoice = useCallback(
    (choice: WeeklyRpgChoice) => {
      const prev = seasonStateRef.current;
      if (!prev) return;
      const next = applyWeeklyRpgChoice(prev, choice);
      seasonStateRef.current = next;
      setSeasonState(next);
      persistSeason(next);
      sfx.playWhistle();
    },
    [persistSeason]
  );

  const handleDismissPrologue = useCallback(() => {
    const prev = seasonStateRef.current;
    if (!prev) return;
    const next = dismissPrologue(prev);
    seasonStateRef.current = next;
    setSeasonState(next);
    persistSeason(next);
    sfx.playWhistle();
  }, [persistSeason]);

  const handleDismissRetirementAdvice = useCallback(() => {
    const prev = seasonStateRef.current;
    if (!prev) return;
    const next = dismissRetirementAdvice(prev);
    seasonStateRef.current = next;
    setSeasonState(next);
    persistSeason(next);
  }, [persistSeason]);

  const handleSelectPressChoice = useCallback(
    (choice: PressEventChoice) => {
      const prev = seasonStateRef.current;
      if (!prev) return;
      const next = applyPressEventChoice(prev, choice);
      seasonStateRef.current = next;
      setSeasonState(next);
      persistSeason(next);
      sfx.playWhistle();
    },
    [persistSeason]
  );

  const handleChangeDifficulty = useCallback(
    (difficulty: GameDifficulty) => {
      const prev = seasonStateRef.current;
      if (!prev) return;
      const next = setSeasonDifficulty(prev, difficulty);
      seasonStateRef.current = next;
      setSeasonState(next);
      persistSeason(next);
    },
    [persistSeason]
  );

  const handleSelectInjuryDecision = useCallback(
    (injuryId: string, decision: InjuryWeeklyDecision) => {
      const prev = seasonStateRef.current;
      if (!prev) return;
      const next = applyInjuryWeeklyDecision(prev, injuryId, decision);
      seasonStateRef.current = next;
      setSeasonState(next);
      persistSeason(next);
      sfx.playWhistle();
    },
    [persistSeason]
  );

  const handleFinishSeasonMatch = useCallback(() => {
    if (!matchState) {
      setScreen(cfbSeasonState ? 'cfb_hub' : 'franchise');
      return;
    }

    // Mode 3: CFB Dynasty match completion
    if (matchState.isCfbMatch && cfbSeasonState) {
      const finalBox = toBoxScoreSnapshot(matchState);
      if (matchState.isPlayoff && matchState.playoffGameId) {
        const updatedCfb = resolveCfbPostseasonRound(cfbSeasonState, {
          gameId: matchState.playoffGameId,
          boxScore: finalBox,
        });
        clearTimers();
        cfbSeasonStateRef.current = updatedCfb;
        setCfbSeasonState(updatedCfb);
        persistCfbSeason(updatedCfb);
        setMatchState(null);
        resetTransientMatchUi();
        setCfbTab('cfp');
        if (
          updatedCfb.postseason?.currentRound === 'COMPLETE' &&
          updatedCfb.postseason.nationalChampionId === updatedCfb.userTeamId
        ) {
          setShowCfbCelebration(true);
        }
        if (updatedCfb.pendingFieldStorming || updatedCfb.postseason?.currentRound === 'COMPLETE') {
          sfx.playScoreFanfare();
        }
        setScreen('cfb_hub');
        return;
      }

      if (matchState.seasonGameId) {
        const updatedCfb = resolveCfbSeasonWeek(cfbSeasonState, {
          gameId: matchState.seasonGameId,
          boxScore: finalBox,
        });
        clearTimers();
        cfbSeasonStateRef.current = updatedCfb;
        setCfbSeasonState(updatedCfb);
        persistCfbSeason(updatedCfb);
        setMatchState(null);
        resetTransientMatchUi();
        setCfbTab('matchup');
        if (updatedCfb.pendingFieldStorming) {
          sfx.playScoreFanfare();
        }
        setScreen('cfb_hub');
        return;
      }
      setScreen('cfb_hub');
      return;
    }

    if (!seasonState) {
      setScreen('franchise');
      return;
    }

    const finalBox = toBoxScoreSnapshot(matchState);
    const liveInjuries = matchInjuriesRef.current;

    if (matchState.isPlayoff && matchState.playoffGameId) {
      let updatedSeason = resolvePlayoffRound(seasonState, {
        gameId: matchState.playoffGameId,
        boxScore: finalBox,
      });
      if (liveInjuries.length > 0) {
        updatedSeason = mergeLiveMatchInjuries(updatedSeason, liveInjuries);
      }
      clearTimers();
      seasonStateRef.current = updatedSeason;
      setSeasonState(updatedSeason);
      persistSeason(updatedSeason);
      setMatchState(null);
      resetTransientMatchUi();
      setFranchiseTab('playoffs');
      if (updatedSeason.postseason?.currentRound === 'COMPLETE') {
        setShowCelebration(true);
        sfx.playScoreFanfare();
      }
      setScreen('franchise');
      return;
    }

    if (!matchState.seasonGameId) {
      setScreen('franchise');
      return;
    }

    let updatedSeason = resolveSeasonWeek(seasonState, {
      gameId: matchState.seasonGameId,
      boxScore: finalBox,
    });
    if (liveInjuries.length > 0) {
      updatedSeason = mergeLiveMatchInjuries(updatedSeason, liveInjuries);
    }
    clearTimers();
    seasonStateRef.current = updatedSeason;
    setSeasonState(updatedSeason);
    persistSeason(updatedSeason);
    setMatchState(null);
    resetTransientMatchUi();
    setScreen('franchise');
  }, [
    seasonState,
    cfbSeasonState,
    matchState,
    clearTimers,
    persistSeason,
    persistCfbSeason,
    resetTransientMatchUi,
  ]);

  // Support ?autostart=1 (user offense), ?autostart=defense (opponent ball),
  // ?autostart=season (Week 1 Franchise Hub), or ?autostart=playoffs (Week 18 completed ready for Postseason)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const auto = params.get('autostart');
    if (auto === '1') {
      const kc = getTeamById('KC');
      const sf = getTeamById('SF');
      const initial = createInitialMatchState(kc, sf, 'friendly', () => 0.1);
      setMatchState(initial);
      resetTransientMatchUi();
      setScreen('playing');
    } else if (auto === 'defense') {
      const kc = getTeamById('KC');
      const sf = getTeamById('SF');
      const initial = createInitialMatchState(kc, sf, 'friendly', () => 0.9);
      setMatchState(initial);
      resetTransientMatchUi();
      setScreen('playing');
    } else if (auto === 'season') {
      const fresh = createFranchiseSeason('KC');
      setSeasonState(fresh);
      setFranchiseTab('matchup');
      setShowCelebration(false);
      setScreen('franchise');
    } else if (auto === 'playoffs') {
      let s = 2026;
      const detRng = () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 0x100000000;
      };
      const completedReg = simulateRemainingRegularSeason(
        createFranchiseSeason('KC', detRng),
        detRng
      );
      setSeasonState(completedReg);
      setFranchiseTab('playoffs');
      setShowCelebration(false);
      setScreen('franchise');
    } else if (auto === 'snow') {
      const gb = getTeamById('GB');
      const chi = getTeamById('CHI');
      const base = createInitialMatchState(gb, chi, 'season', () => 0.1, {
        userSide: 'home',
        seasonWeek: 15,
        weather: createWeatherPreset('SNOW', gb.stadiumName, 21, 18),
      });
      setMatchState({
        ...base,
        quarter: 4,
        clockSeconds: 112,
        homeScore: 17,
        awayScore: 20,
        possession: 'home',
        momentumSide: 'home',
        ballYard: 42,
        down: 4,
        yardsToGo: 6,
      });
      resetTransientMatchUi();
      setScreen('playing');
    } else if (auto === 'superbowl') {
      const kc = getTeamById('KC');
      const phi = getTeamById('PHI');
      const sbRoman = getSuperBowlRoman(2026);
      const sb = createInitialMatchState(kc, phi, 'season', () => 0.1, {
        userSide: 'home',
        isPlayoff: true,
        isSuperBowl: true,
        superBowlRoman: sbRoman,
        playoffRoundLabel: `SUPER BOWL ${sbRoman}`,
        neutralSite: true,
        weather: createSuperBowlWeather(2026),
      });
      const sbIntro = resolveBroadcastIntroConfig(sb, {
        nflRound: 'SUPER_BOWL',
        homeSeed: 1,
        awaySeed: 1,
        seasonYear: 2026,
      });
      setMatchState(sb);
      resetTransientMatchUi();
      if (sbIntro) setBroadcastIntro(sbIntro);
      setScreen('playing');
    } else if (auto === 'week8') {
      let s = 8808;
      const detRng = () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 0x100000000;
      };
      let sim = createFranchiseSeason('GB', detRng);
      for (let w = 0; w < 8; w += 1) {
        sim = resolveSeasonWeek(sim, undefined, detRng);
      }
      setSeasonState(sim);
      setFranchiseTab('matchup');
      setShowCelebration(false);
      setScreen('franchise');
    } else if (auto === 'historical') {
      const hist = createFranchiseSeason('GB', Math.random, {
        mode: 'historical',
        startYear: 1966,
      });
      setSeasonState(hist);
      setFranchiseTab('matchup');
      setShowCelebration(false);
      setScreen('franchise');
    } else if (auto === 'halftime') {
      const chi = getTeamById('CHI');
      const gb = getTeamById('GB');
      const base = createInitialMatchState(chi, gb, 'friendly', () => 0.9, {
        userSide: 'away',
      });
      setMatchState({
        ...base,
        quarter: 2,
        clockSeconds: 3,
        clockRunning: false,
        homeScore: 10,
        awayScore: 14,
        possession: 'away',
        ballYard: 55,
        down: 3,
        yardsToGo: 6,
      });
      resetTransientMatchUi();
      setScreen('playing');
    } else if (auto === 'cfb') {
      const freshCfb = createCfbDynastySeason('AUB');
      setSeasonState(null);
      setCfbSeasonState(freshCfb);
      setCfbTab('matchup');
      setScreen('cfb_hub');
    } else if (auto === 'cfb_ot') {
      const aub = cfbTeamToMatchTeam(getCfbTeamById('AUB'));
      const bama = cfbTeamToMatchTeam(getCfbTeamById('BAMA'));
      const base = createInitialMatchState(aub, bama, 'friendly', () => 0.1, {
        userSide: 'home',
        seasonYear: 2026,
        twoPointConversionAllowed: true,
      });
      setMatchState({
        ...base,
        isCfbMatch: true,
        homeApRank: null,
        awayApRank: 4,
        cfbGameBadge: 'IRON BOWL · CFB WK 12',
        quarter: 4,
        clockSeconds: 2,
        clockRunning: false,
        homeScore: 24,
        awayScore: 24,
        possession: 'home',
        ballYard: 45,
        down: 3,
        yardsToGo: 8,
      });
      resetTransientMatchUi();
      setScreen('playing');
    }
    return clearTimers;
  }, [clearTimers, resetTransientMatchUi]);

  const triggerPlayResult = useCallback((nextState: MatchState) => {
    const prevQuarter = matchStateRef.current?.quarter;
    matchStateRef.current = nextState;
    setMatchState(nextState);
    if (nextState.possession === nextState.userSide) {
      setAutoDefensePausedReason('NONE');
    }

    const latestTags = nextState.logs[0]?.tags ?? [];
    const hitTwoMin = latestTags.some((t) => t.label === '2-MINUTE WARNING');
    const animMs = speedTimingsRef.current.animationMs;
    const scale = animMs / 1050;

    if (nextState.lastAnimation) {
      setActiveAnimation(nextState.lastAnimation);
      setIsAnimating(true);

      sfx.playSnap();
      if (nextState.lastAnimation.tone === 'score') {
        window.setTimeout(() => sfx.playScoreFanfare(), Math.round(550 * scale));
      } else if (nextState.lastAnimation.tone === 'flag') {
        window.setTimeout(() => sfx.playFlagBuzzer(), Math.round(450 * scale));
      } else if (nextState.lastAnimation.tone === 'negative') {
        window.setTimeout(() => sfx.playFlagOrTurnover(), Math.round(500 * scale));
      }
      if (hitTwoMin) {
        window.setTimeout(() => sfx.playTwoMinuteChime(), Math.round(820 * scale));
      } else if (prevQuarter !== undefined && nextState.quarter !== prevQuarter) {
        window.setTimeout(() => sfx.playWhistle(), Math.round(820 * scale));
      }

      if (animTimerRef.current !== null) {
        window.clearTimeout(animTimerRef.current);
      }
      animTimerRef.current = window.setTimeout(() => {
        setIsAnimating(false);
        animTimerRef.current = null;
        if (nextState.phase === 'FINAL') {
          setScreen('gameover');
        }
      }, animMs);
    } else if (nextState.phase === 'FINAL') {
      sfx.playWhistle();
      setScreen('gameover');
    }
  }, []);

  const isFullSimCast = autoOffense && autoDefense;
  const isMatchOverlayBlocking =
    halftimeModalOpen || skipConfirmOpen || Boolean(broadcastIntro);

  const isAutoOffenseTurn =
    Boolean(matchState) &&
    !isMatchOverlayBlocking &&
    autoOffense &&
    autoOffensePausedReason === 'NONE' &&
    matchState!.phase !== 'FINAL' &&
    ((matchState!.phase === 'REGULAR' &&
      matchState!.possession === matchState!.userSide) ||
      (matchState!.phase === 'PAT' &&
        matchState!.patScoringSide === matchState!.userSide));

  const isAutoDefenseTurn =
    Boolean(matchState) &&
    !isMatchOverlayBlocking &&
    autoDefense &&
    autoDefensePausedReason === 'NONE' &&
    matchState!.phase !== 'FINAL' &&
    ((matchState!.phase === 'REGULAR' &&
      matchState!.possession !== matchState!.userSide) ||
      (matchState!.phase === 'PAT' &&
        matchState!.patScoringSide !== matchState!.userSide));

  // Real-time game clock interval (scaled by x1 / x2 / x4 playback speed)
  const shouldTickLiveClock =
    screen === 'playing' &&
    !isMatchOverlayBlocking &&
    Boolean(matchState) &&
    matchState!.phase === 'REGULAR' &&
    matchState!.clockRunning &&
    !isAnimating &&
    !isAutoDefenseTurn &&
    !isAutoOffenseTurn;

  useEffect(() => {
    if (!shouldTickLiveClock) return;
    const id = window.setInterval(() => {
      const cur = matchStateRef.current;
      if (!cur || cur.phase !== 'REGULAR' || !cur.clockRunning) return;
      const res = tickGameClock(cur, 1);
      const nextTickState = cur.isCfbMatch
        ? reconcileCfbOvertimeTransition(cur, res.state)
        : res.state;
      matchStateRef.current = nextTickState;
      setMatchState(nextTickState);

      if (res.twoMinuteWarningTriggered) {
        sfx.playTwoMinuteChime();
      } else if (res.quarterEnded) {
        sfx.playWhistle();
        if (
          cur.quarter === 2 &&
          nextTickState.quarter === 3 &&
          !halftimeShownRef.current
        ) {
          halftimeShownRef.current = true;
          setHalftimeModalOpen(true);
        }
      }
      if (nextTickState.phase === 'FINAL') {
        setScreen('gameover');
      }
    }, speedTimings.clockTickMs);

    return () => window.clearInterval(id);
  }, [shouldTickLiveClock, speedTimings.clockTickMs]);

  // Auto-Defense fast simulation loop (scaled by x1 / x2 / x4 playback speed)
  const shouldRunAutoDefense =
    screen === 'playing' &&
    !isMatchOverlayBlocking &&
    !isAnimating &&
    isAutoDefenseTurn;

  useEffect(() => {
    if (!shouldRunAutoDefense || !matchState) return;

    autoDefTimerRef.current = window.setTimeout(() => {
      autoDefTimerRef.current = null;
      const cur = matchStateRef.current;
      if (!cur) return;

      let stepState: MatchState;
      let stepStopReason: string = 'CONTINUE';
      if (cur.isCfbMatch && cur.cfbOvertime?.active) {
        if (cur.phase === 'PAT') {
          const patChoice =
            cur.cfbOvertime.otPeriod >= 2 ? 'TWO_POINT' : chooseAiPat(cur);
          stepState = executePat(cur, patChoice);
        } else {
          const aiOff = cur.cfbOvertime.isTwoPointShootout
            ? chooseCfbTwoPointShootoutPlay(Math.random)
            : (() => {
                const raw = chooseAiOffensePlay(cur);
                return raw === 'PUNT' ? 'FIELD_GOAL' : raw;
              })();
          stepState = executeScrimmagePlay(
            cur,
            aiOff,
            gameplanRef.current.firstDown
          );
        }
      } else {
        const step = advanceAutoDefenseWithClockAi(
          cur,
          Math.random,
          gameplanRef.current
        );
        stepState = step.state;
        stepStopReason = step.stopReason;
      }
      const processedState = postProcessLivePlay({
        prevState: cur,
        nextState: stepState,
      });
      matchStateRef.current = processedState;
      setMatchState(processedState);
      if (processedState.lastAnimation) {
        setActiveAnimation(processedState.lastAnimation);
      }

      if (processedState.lastAnimation?.tone === 'score') {
        sfx.playScoreFanfare();
      } else if (processedState.lastAnimation?.tone === 'flag') {
        sfx.playFlagBuzzer();
      } else if (processedState.lastAnimation?.tone === 'negative') {
        sfx.playFlagOrTurnover();
      } else {
        sfx.playSnap();
      }

      if (stepStopReason === 'FINAL' || processedState.phase === 'FINAL') {
        sfx.playWhistle();
        setScreen('gameover');
      } else if (stepStopReason === 'TWO_MINUTE_WARNING') {
        sfx.playTwoMinuteChime();
        if (!isFullSimCast || pauseOnClutch) {
          setAutoDefensePausedReason('TWO_MINUTE_WARNING');
        }
      } else if (stepStopReason === 'QUARTER_END') {
        sfx.playWhistle();
        if (
          !isFullSimCast &&
          processedState.phase === 'REGULAR' &&
          processedState.possession !== processedState.userSide
        ) {
          setAutoDefensePausedReason('QUARTER_END');
        } else {
          setAutoDefensePausedReason('NONE');
        }
      } else if (stepStopReason === 'POSSESSION_CHANGE') {
        setAutoDefensePausedReason('NONE');
      }
    }, speedTimings.autoTurnMs);

    return () => {
      if (autoDefTimerRef.current !== null) {
        window.clearTimeout(autoDefTimerRef.current);
        autoDefTimerRef.current = null;
      }
    };
  }, [
    shouldRunAutoDefense,
    isFullSimCast,
    pauseOnClutch,
    speedTimings.autoTurnMs,
    postProcessLivePlay,
    matchState?.playSequence,
    matchState?.clockSeconds,
    matchState?.quarter,
    matchState?.phase,
    matchState?.possession,
  ]);

  // Auto-Offense fast simulation loop (scaled by x1 / x2 / x4 playback speed)
  const shouldRunAutoOffense =
    screen === 'playing' &&
    !isMatchOverlayBlocking &&
    !isAnimating &&
    isAutoOffenseTurn;

  useEffect(() => {
    if (!shouldRunAutoOffense || !matchState) return;

    autoOffTimerRef.current = window.setTimeout(() => {
      autoOffTimerRef.current = null;
      const cur = matchStateRef.current;
      if (!cur) return;

      const activeDifficulty: GameDifficulty =
        cur.mode === 'season'
          ? cur.isCfbMatch
            ? (cfbSeasonStateRef.current?.difficulty ?? DEFAULT_DIFFICULTY)
            : (seasonStateRef.current?.difficulty ?? DEFAULT_DIFFICULTY)
          : exhibitionDifficulty;

      let stepState: MatchState;
      let stepStopReason: string = 'CONTINUE';
      if (cur.isCfbMatch && cur.cfbOvertime?.active) {
        if (cur.phase === 'PAT') {
          const patChoice =
            cur.cfbOvertime.otPeriod >= 2 ? 'TWO_POINT' : chooseAiPat(cur);
          stepState = executePat(cur, patChoice);
        } else if (cur.cfbOvertime.isTwoPointShootout) {
          const offPlay = chooseCfbTwoPointShootoutPlay(Math.random);
          const defChoices: DefensePlayType[] = [
            'RUN_STOP',
            'MAN_COVERAGE',
            'ZONE_COVERAGE',
            'ALL_OUT_BLITZ',
          ];
          const defPlay = defChoices[Math.floor(Math.random() * defChoices.length)];
          stepState = executeScrimmagePlay(cur, offPlay, defPlay);
        } else {
          const step = advanceAutoOffenseStep(cur, Math.random, {
            pauseOnClutch: false,
            clutchAcknowledged: true,
            continuousSimCast: true,
            difficulty: activeDifficulty,
            recentUserPlays: recentUserPlaysRef.current,
          });
          if (step.nextRecentUserPlays) {
            recentUserPlaysRef.current = step.nextRecentUserPlays;
            setRecentUserPlays(step.nextRecentUserPlays);
          }
          stepState = step.state;
          stepStopReason = step.stopReason;
        }
      } else {
        const step = advanceAutoOffenseStep(cur, Math.random, {
          pauseOnClutch,
          clutchAcknowledged,
          continuousSimCast: isFullSimCast,
          difficulty: activeDifficulty,
          recentUserPlays: recentUserPlaysRef.current,
        });

        if (step.nextRecentUserPlays) {
          recentUserPlaysRef.current = step.nextRecentUserPlays;
          setRecentUserPlays(step.nextRecentUserPlays);
        }
        stepState = step.state;
        stepStopReason = step.stopReason;
      }

      const processedState =
        stepStopReason === 'CLUTCH_MOMENT'
          ? stepState
          : postProcessLivePlay({
              prevState: cur,
              nextState: stepState,
            });

      matchStateRef.current = processedState;
      setMatchState(processedState);
      if (processedState.lastAnimation) {
        setActiveAnimation(processedState.lastAnimation);
      }

      if (stepStopReason === 'CLUTCH_MOMENT') {
        sfx.playTwoMinuteChime();
        setAutoOffensePausedReason('CLUTCH_MOMENT');
        return;
      }

      if (processedState.lastAnimation?.tone === 'score') {
        sfx.playScoreFanfare();
      } else if (processedState.lastAnimation?.tone === 'flag') {
        sfx.playFlagBuzzer();
      } else if (processedState.lastAnimation?.tone === 'negative') {
        sfx.playFlagOrTurnover();
      } else {
        sfx.playSnap();
      }

      if (stepStopReason === 'FINAL' || processedState.phase === 'FINAL') {
        sfx.playWhistle();
        setScreen('gameover');
      } else if (stepStopReason === 'TWO_MINUTE_WARNING') {
        sfx.playTwoMinuteChime();
        setAutoOffensePausedReason('TWO_MINUTE_WARNING');
      } else if (stepStopReason === 'QUARTER_END') {
        sfx.playWhistle();
        if (
          !isFullSimCast &&
          processedState.phase === 'REGULAR' &&
          processedState.possession === processedState.userSide
        ) {
          setAutoOffensePausedReason('QUARTER_END');
        } else {
          setAutoOffensePausedReason('NONE');
        }
      } else if (stepStopReason === 'POSSESSION_CHANGE') {
        setAutoOffensePausedReason('NONE');
      }
    }, speedTimings.autoTurnMs);

    return () => {
      if (autoOffTimerRef.current !== null) {
        window.clearTimeout(autoOffTimerRef.current);
        autoOffTimerRef.current = null;
      }
    };
  }, [
    shouldRunAutoOffense,
    pauseOnClutch,
    clutchAcknowledged,
    isFullSimCast,
    speedTimings.autoTurnMs,
    postProcessLivePlay,
    exhibitionDifficulty,
    matchState?.playSequence,
    matchState?.clockSeconds,
    matchState?.quarter,
    matchState?.phase,
    matchState?.possession,
  ]);

  // Auto-resolve AI PAT right after AI Touchdown animation completes (when Auto-Defense is OFF or paused)
  useEffect(() => {
    if (
      screen === 'playing' &&
      !isMatchOverlayBlocking &&
      matchState &&
      matchState.phase === 'PAT' &&
      matchState.patScoringSide !== matchState.userSide &&
      !isAnimating &&
      !isAutoDefenseTurn
    ) {
      aiPatTimerRef.current = window.setTimeout(() => {
        const aiChoice =
          matchState.isCfbMatch &&
          matchState.cfbOvertime?.active &&
          matchState.cfbOvertime.otPeriod >= 2
            ? 'TWO_POINT'
            : chooseAiPat(matchState);
        const afterPat = executePat(matchState, aiChoice);
        const finalAfterPat = matchState.isCfbMatch
          ? reconcileCfbOvertimeTransition(matchState, afterPat)
          : afterPat;
        triggerPlayResult(finalAfterPat);
      }, speedTimings.aiPatMs);
      return () => {
        if (aiPatTimerRef.current !== null) {
          window.clearTimeout(aiPatTimerRef.current);
          aiPatTimerRef.current = null;
        }
      };
    }
  }, [
    screen,
    isMatchOverlayBlocking,
    matchState,
    isAnimating,
    isAutoDefenseTurn,
    speedTimings.aiPatMs,
    triggerPlayResult,
  ]);

  // Instant Huddle Skip + Immediate Snap on Offense Play Selection
  const handleSelectOffense = useCallback(
    (play: OffensePlayType) => {
      const cur = matchStateRef.current;
      if (!cur || isAnimating || screen !== 'playing' || isMatchOverlayBlocking) {
        return;
      }
      if (cur.phase !== 'REGULAR' || cur.possession !== cur.userSide) {
        return;
      }

      let readyState = cur;
      if (cur.clockRunning) {
        const flushed = flushRemainingHuddleClock(cur);
        if (flushed.skippedSeconds > 0) {
          flashClockSkip(flushed.skippedSeconds);
        }
        readyState = cur.isCfbMatch
          ? reconcileCfbOvertimeTransition(cur, flushed.state)
          : flushed.state;
        if (flushed.twoMinuteWarningTriggered || flushed.quarterEnded) {
          if (flushed.twoMinuteWarningTriggered) {
            sfx.playTwoMinuteChime();
          } else {
            sfx.playWhistle();
            if (
              cur.quarter === 2 &&
              readyState.quarter === 3 &&
              !halftimeShownRef.current
            ) {
              halftimeShownRef.current = true;
              setHalftimeModalOpen(true);
            }
          }
          matchStateRef.current = readyState;
          setMatchState(readyState);
          if (readyState.phase === 'FINAL') {
            setScreen('gameover');
          }
          return;
        }
      }

      const activeDifficulty: GameDifficulty =
        readyState.mode === 'season'
          ? readyState.isCfbMatch
            ? (cfbSeasonStateRef.current?.difficulty ?? DEFAULT_DIFFICULTY)
            : (seasonStateRef.current?.difficulty ?? DEFAULT_DIFFICULTY)
          : exhibitionDifficulty;

      const execRes = executeUserOffenseWithRules({
        state: readyState,
        offensePlay: play,
        recentUserPlays: recentUserPlaysRef.current,
        difficulty: activeDifficulty,
        rng: Math.random,
      });
      recentUserPlaysRef.current = execRes.nextRecentUserPlays;
      setRecentUserPlays(execRes.nextRecentUserPlays);
      const processed = postProcessLivePlay({
        prevState: readyState,
        nextState: execRes.nextState,
        offensePlay: play,
      });
      triggerPlayResult(processed);
    },
    [
      isAnimating,
      screen,
      isMatchOverlayBlocking,
      flashClockSkip,
      postProcessLivePlay,
      triggerPlayResult,
      exhibitionDifficulty,
    ]
  );

  // Instant Huddle Skip + Immediate Snap on Manual Defense Play Selection (with AI Clock Management)
  const handleSelectDefense = useCallback(
    (play: DefensePlayType) => {
      const cur = matchStateRef.current;
      if (!cur || isAnimating || screen !== 'playing' || isMatchOverlayBlocking) {
        return;
      }
      if (cur.phase !== 'REGULAR' || cur.possession === cur.userSide) {
        return;
      }

      const aiOffSide = cur.possession;
      // Check <10s Buzzer-Beater FG before flushing huddle clock (regulation only; skip in untimed CFB OT)
      if (!cur.cfbOvertime?.active && isBuzzerBeaterFgWindow(cur)) {
        const next = executeBuzzerBeaterFg(cur, play, Math.random);
        const processed = postProcessLivePlay({
          prevState: cur,
          nextState: next,
          offensePlay: 'FIELD_GOAL',
        });
        triggerPlayResult(processed);
        return;
      }

      let readyState = cur;
      if (cur.clockRunning) {
        const flushed = flushRemainingHuddleClock(cur);
        if (flushed.skippedSeconds > 0) {
          flashClockSkip(flushed.skippedSeconds);
        }
        readyState = cur.isCfbMatch
          ? reconcileCfbOvertimeTransition(cur, flushed.state)
          : flushed.state;
        if (flushed.twoMinuteWarningTriggered || flushed.quarterEnded) {
          if (flushed.twoMinuteWarningTriggered) {
            sfx.playTwoMinuteChime();
          } else {
            sfx.playWhistle();
            if (
              cur.quarter === 2 &&
              readyState.quarter === 3 &&
              !halftimeShownRef.current
            ) {
              halftimeShownRef.current = true;
              setHalftimeModalOpen(true);
            }
          }
          matchStateRef.current = readyState;
          setMatchState(readyState);
          if (readyState.phase === 'FINAL') {
            setScreen('gameover');
          }
          return;
        }
      }

      if (!readyState.cfbOvertime?.active && isBuzzerBeaterFgWindow(readyState)) {
        const next = executeBuzzerBeaterFg(readyState, play, Math.random);
        const processed = postProcessLivePlay({
          prevState: readyState,
          nextState: next,
          offensePlay: 'FIELD_GOAL',
        });
        triggerPlayResult(processed);
        return;
      }

      let aiOffense: OffensePlayType;
      if (readyState.isCfbMatch && readyState.cfbOvertime?.active) {
        if (readyState.cfbOvertime.isTwoPointShootout) {
          aiOffense = chooseCfbTwoPointShootoutPlay(Math.random);
        } else {
          const rawAiOff = chooseAiOffensePlay(readyState);
          aiOffense = rawAiOff === 'PUNT' ? 'FIELD_GOAL' : rawAiOff;
        }
      } else {
        aiOffense = chooseAiOffensePlay(readyState);
      }
      const rawNext = executeScrimmagePlay(readyState, aiOffense, play);
      const afterClock = readyState.cfbOvertime?.active
        ? rawNext
        : applyPostPlayTwoMinuteClockAi(rawNext, aiOffSide).state;
      const processed = postProcessLivePlay({
        prevState: readyState,
        nextState: afterClock,
        offensePlay: aiOffense,
      });
      triggerPlayResult(processed);
    },
    [
      isAnimating,
      screen,
      isMatchOverlayBlocking,
      flashClockSkip,
      postProcessLivePlay,
      triggerPlayResult,
    ]
  );

  const handleSelectPat = useCallback(
    (choice: PatChoice) => {
      const cur = matchStateRef.current;
      if (!cur || isAnimating || screen !== 'playing' || isMatchOverlayBlocking) {
        return;
      }
      if (cur.phase !== 'PAT' || cur.patScoringSide !== cur.userSide) {
        return;
      }
      const resolvedChoice: PatChoice =
        cur.isCfbMatch &&
        cur.cfbOvertime?.active &&
        cur.cfbOvertime.otPeriod >= 2
          ? 'TWO_POINT'
          : choice;
      const next = executePat(cur, resolvedChoice);
      const reconciled = cur.isCfbMatch
        ? reconcileCfbOvertimeTransition(cur, next)
        : next;
      triggerPlayResult(reconciled);
    },
    [isAnimating, screen, isMatchOverlayBlocking, triggerPlayResult]
  );

  const handleSelectHalftimeAdjustment = useCallback(
    (adjustment: HalftimeAdjustmentId) => {
      halftimeAdjustmentRef.current = adjustment;
      setHalftimeAdjustment(adjustment);
      setHalftimeModalOpen(false);
      sfx.playWhistle();
    },
    []
  );

  const handleConfirmSkipMatch = useCallback(() => {
    const cur = matchStateRef.current;
    if (!cur) {
      setSkipConfirmOpen(false);
      return;
    }
    clearTimers();
    setIsAnimating(false);
    setActiveAnimation(null);
    setSkipConfirmOpen(false);
    setHalftimeModalOpen(false);

    const activeDifficulty: GameDifficulty =
      cur.mode === 'season'
        ? cur.isCfbMatch
          ? (cfbSeasonStateRef.current?.difficulty ?? DEFAULT_DIFFICULTY)
          : (seasonStateRef.current?.difficulty ?? DEFAULT_DIFFICULTY)
        : exhibitionDifficulty;

    if (cur.isCfbMatch) {
      const cfbSim = simulateCfbMatchToEnd(cur, {
        difficulty: activeDifficulty,
        defensiveGameplan: gameplanRef.current,
        recentUserPlays: recentUserPlaysRef.current,
        rng: Math.random,
      });
      matchStateRef.current = cfbSim.finalState;
      setMatchState(cfbSim.finalState);
      sfx.playWhistle();
      setScreen('gameover');
      return;
    }

    const userFanSupport =
      cur.mode === 'season'
        ? (seasonStateRef.current?.fanSupport ?? INITIAL_FAN_SUPPORT)
        : INITIAL_FAN_SUPPORT;

    const simRes = simulateMatchToEnd(cur, {
      difficulty: activeDifficulty,
      defensiveGameplan: gameplanRef.current,
      halftimeAdjustment: halftimeAdjustmentRef.current,
      userFanSupport,
      isDivisionRivalry: isDivisionRivalryMatchup(cur.homeTeam, cur.awayTeam),
      existingInjuries: [
        ...(seasonStateRef.current?.activeInjuries ?? []),
        ...matchInjuriesRef.current,
      ],
      keyPlayerNames: getActiveKeyPlayerNames(),
      recentUserPlays: recentUserPlaysRef.current,
      rng: Math.random,
    });

    if (simRes.newInjuries.length > 0) {
      matchInjuriesRef.current = [...matchInjuriesRef.current, ...simRes.newInjuries];
    }

    matchStateRef.current = simRes.finalState;
    setMatchState(simRes.finalState);
    sfx.playWhistle();
    setScreen('gameover');
  }, [clearTimers, exhibitionDifficulty, getActiveKeyPlayerNames]);

  const handleToggleNoHuddle = useCallback(() => {
    setMatchState((prev) => {
      if (!prev) return prev;
      const next = toggleNoHuddle(prev);
      matchStateRef.current = next;
      return next;
    });
  }, []);

  const handleCallTimeout = useCallback(() => {
    const cur = matchStateRef.current;
    if (!cur || screen !== 'playing' || cur.phase !== 'REGULAR') return;
    const remaining =
      cur.userSide === 'home' ? cur.homeTimeouts : cur.awayTimeouts;
    if (remaining <= 0) return;

    sfx.playWhistle();
    setLastClockSkip(null);
    const next = callTimeout(cur, cur.userSide);
    matchStateRef.current = next;
    setMatchState(next);
  }, [screen]);

  const activeLiveCoordinator =
    matchState?.mode === 'season'
      ? matchState.isCfbMatch
        ? cfbSeasonState?.coordinator
        : seasonState?.coordinator
      : undefined;
  const activeMatchRole: CoachCareerRole = getEffectiveCoachRole(
    activeLiveCoordinator
  );
  const activeMatchSeasonYear =
    matchState?.mode === 'season'
      ? matchState.isCfbMatch
        ? cfbSeasonState?.seasonYear
        : seasonState?.seasonYear
      : undefined;
  const activeMatchCurrentWeek =
    matchState?.mode === 'season'
      ? matchState.isCfbMatch
        ? cfbSeasonState?.currentWeek
        : seasonState?.currentWeek
      : undefined;

  const activeMatchGameplanId: CoordinatorGameplanId | null =
    activeLiveCoordinator?.weeklyGameplan &&
    activeLiveCoordinator.weeklyGameplan.seasonYear === activeMatchSeasonYear &&
    (activeLiveCoordinator.weeklyGameplan.week === activeMatchCurrentWeek ||
      Boolean(matchState?.isPlayoff))
      ? activeLiveCoordinator.weeklyGameplan.planId
      : null;

  const availableSignatureCall: SignatureCallType | null =
    !signatureCallUsed &&
    activeLiveCoordinator?.weeklyStaffMeeting &&
    activeLiveCoordinator.weeklyStaffMeeting.seasonYear ===
      activeMatchSeasonYear &&
    (activeLiveCoordinator.weeklyStaffMeeting.week === activeMatchCurrentWeek ||
      Boolean(matchState?.isPlayoff))
      ? activeLiveCoordinator.weeklyStaffMeeting.signatureCall
      : null;

  // Enforce Coordinator Role Lock on live match entry:
  // OC -> manual offense only (autoDefense locked ON)
  // DC -> manual defense only (autoOffense locked ON)
  useEffect(() => {
    if (screen !== 'playing') return;
    if (activeMatchRole === 'OC') {
      setAutoOffense(false);
      setAutoOffensePausedReason('NONE');
      setAutoDefense(true);
      setAutoDefensePausedReason('NONE');
    } else if (activeMatchRole === 'DC') {
      setAutoOffense(true);
      setAutoOffensePausedReason('NONE');
      setAutoDefense(false);
      setAutoDefensePausedReason('NONE');
    }
  }, [screen, activeMatchRole]);

  const rawHcConsultPrompt =
    matchState && screen === 'playing' && !isAnimating && !isMatchOverlayBlocking
      ? buildHcClutchConsultPrompt(matchState, activeMatchRole)
      : null;
  const activeHcConsultPrompt =
    rawHcConsultPrompt && rawHcConsultPrompt.triggerKey !== dismissedConsultKey
      ? rawHcConsultPrompt
      : null;

  const handleUseSignatureCall = useCallback(() => {
    const cur = matchStateRef.current;
    if (
      !cur ||
      !availableSignatureCall ||
      isAnimating ||
      screen !== 'playing' ||
      isMatchOverlayBlocking ||
      cur.phase !== 'REGULAR'
    ) {
      return;
    }

    let readyState = cur;
    if (cur.clockRunning) {
      const flushed = flushRemainingHuddleClock(cur);
      if (flushed.skippedSeconds > 0) {
        flashClockSkip(flushed.skippedSeconds);
      }
      readyState = cur.isCfbMatch
        ? reconcileCfbOvertimeTransition(cur, flushed.state)
        : flushed.state;
      if (flushed.twoMinuteWarningTriggered || flushed.quarterEnded) {
        matchStateRef.current = readyState;
        setMatchState(readyState);
        if (readyState.phase === 'FINAL') setScreen('gameover');
        return;
      }
    }

    const aiOffense = chooseAiOffensePlay(readyState);
    const cpuDef: DefensePlayType =
      readyState.yardsToGo >= 7 ? 'ZONE_COVERAGE' : 'RUN_STOP';
    const sigNext = executeCoordinatorSignaturePlay(
      readyState,
      availableSignatureCall,
      cpuDef,
      aiOffense,
      Math.random
    );
    setSignatureCallUsed(true);
    const processed = postProcessLivePlay({
      prevState: readyState,
      nextState: sigNext,
      offensePlay:
        availableSignatureCall === 'FLEA_FLICKER' ? 'PLAY_ACTION' : aiOffense,
    });
    triggerPlayResult(processed);
  }, [
    availableSignatureCall,
    isAnimating,
    screen,
    isMatchOverlayBlocking,
    flashClockSkip,
    postProcessLivePlay,
    triggerPlayResult,
  ]);

  const handleResolveHcConsult = useCallback(
    (decision: 'AGGRESSIVE' | 'CONSERVATIVE') => {
      if (!activeHcConsultPrompt) return;
      setDismissedConsultKey(activeHcConsultPrompt.triggerKey);
      sfx.playWhistle();

      if (activeHcConsultPrompt.role === 'OC') {
        if (
          activeHcConsultPrompt.situationType === 'FOURTH_DOWN' &&
          decision === 'CONSERVATIVE' &&
          activeHcConsultPrompt.recommendedConservativePlay
        ) {
          handleSelectOffense(
            activeHcConsultPrompt.recommendedConservativePlay
          );
          return;
        }
        if (
          activeHcConsultPrompt.situationType === 'TWO_MIN_CLUTCH' &&
          decision === 'AGGRESSIVE'
        ) {
          const cur = matchStateRef.current;
          if (cur && !cur.noHuddle) {
            const next = toggleNoHuddle(cur);
            matchStateRef.current = next;
            setMatchState(next);
          }
        }
        return;
      }

      if (activeHcConsultPrompt.role === 'DC') {
        if (activeHcConsultPrompt.situationType === 'FOURTH_DOWN') {
          handleSelectDefense(
            decision === 'AGGRESSIVE' ? 'ALL_OUT_BLITZ' : 'ZONE_COVERAGE'
          );
        }
      }
    },
    [activeHcConsultPrompt, handleSelectOffense, handleSelectDefense]
  );

  const handleToggleAutoOffense = useCallback(() => {
    if (activeMatchRole === 'OC' || activeMatchRole === 'DC') return;
    setAutoOffense((prev) => {
      setAutoOffensePausedReason('NONE');
      return !prev;
    });
  }, [activeMatchRole]);

  const handleResumeAutoOffense = useCallback(() => {
    setClutchAcknowledged(true);
    setAutoOffensePausedReason('NONE');
  }, []);

  const handleTogglePauseOnClutch = useCallback(() => {
    setPauseOnClutch((prev) => !prev);
  }, []);

  const handleToggleAutoDefense = useCallback(() => {
    if (activeMatchRole === 'OC' || activeMatchRole === 'DC') return;
    setAutoDefense((prev) => {
      setAutoDefensePausedReason('NONE');
      return !prev;
    });
  }, [activeMatchRole]);

  const handleResumeAutoDefense = useCallback(() => {
    setAutoDefensePausedReason('NONE');
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      sfx.muted = next;
      return next;
    });
  }, []);

  const handleRematch = useCallback(() => {
    if (!matchState) return;
    if (matchState.isCfbMatch) {
      clearTimers();
      const fresh: MatchState = {
        ...createInitialMatchState(
          matchState.homeTeam,
          matchState.awayTeam,
          'friendly',
          Math.random,
          { userSide: matchState.userSide, seasonYear: 2026, twoPointConversionAllowed: true }
        ),
        isCfbMatch: true,
        homeApRank: matchState.homeApRank ?? null,
        awayApRank: matchState.awayApRank ?? null,
        cfbGameBadge: matchState.cfbGameBadge ?? 'CFB 친선전 · NCAA OT 규정',
      };
      setMatchState(fresh);
      resetTransientMatchUi();
      setScreen('playing');
      sfx.playWhistle();
      return;
    }
    launchExhibitionMatch(matchState.homeTeam, matchState.awayTeam);
  }, [matchState, launchExhibitionMatch, clearTimers, resetTransientMatchUi]);

  const handleExitMatch = useCallback(() => {
    clearTimers();
    setIsAnimating(false);
    setActiveAnimation(null);
    if (matchState?.isCfbMatch && matchState.mode === 'season' && cfbSeasonState) {
      setMatchState(null);
      setScreen('cfb_hub');
    } else if (matchState?.mode === 'season' && seasonState) {
      setMatchState(null);
      setScreen('franchise');
    } else {
      setMatchState(null);
      setScreen('title');
    }
  }, [clearTimers, matchState, seasonState, cfbSeasonState]);

  const handleBackToSelect = useCallback(() => {
    clearTimers();
    setIsAnimating(false);
    setActiveAnimation(null);
    setMatchState(null);
    setShowCelebration(false);
    setScreen('title');
  }, [clearTimers]);

  // Keyboard shortcuts during live match (1-7 playcalling, Escape/P box score pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        screen === 'main_title' ||
        screen === 'title' ||
        screen === 'franchise' ||
        screen === 'cfb_hub'
      ) {
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (broadcastIntro) return;
        if (screen === 'playing') {
          setScreen('paused');
        } else if (screen === 'paused') {
          setScreen('playing');
        }
        return;
      }

      if (screen !== 'playing' || !matchState || isAnimating || isMatchOverlayBlocking) {
        return;
      }

      if (
        matchState.phase === 'PAT' &&
        matchState.patScoringSide === matchState.userSide
      ) {
        const isCfb2Ot = Boolean(
          matchState.isCfbMatch &&
            matchState.cfbOvertime?.active &&
            matchState.cfbOvertime.otPeriod >= 2
        );
        if (e.key === '1' && !isCfb2Ot) handleSelectPat('EXTRA_POINT');
        if (e.key === '2' && matchState.twoPointConversionAllowed !== false) {
          handleSelectPat('TWO_POINT');
        }
        return;
      }

      if (matchState.phase !== 'REGULAR') return;

      const isUserOff = matchState.possession === matchState.userSide;
      if (isUserOff && !isAutoOffenseTurn) {
        const map: Record<string, OffensePlayType> = {
          '1': 'INSIDE_RUN',
          '2': 'OUTSIDE_RUN',
          '3': 'SHORT_PASS',
          '4': 'PLAY_ACTION',
          '5': 'DEEP_PASS',
        };
        const isTwoMinSpecialTeams =
          (matchState.quarter === 2 || matchState.quarter === 4) &&
          matchState.clockSeconds <= 120;
        if (
          (matchState.down === 4 || isTwoMinSpecialTeams) &&
          !matchState.cfbOvertime?.isTwoPointShootout
        ) {
          if (!matchState.cfbOvertime?.active) {
            map['6'] = 'PUNT';
          }
          map['7'] = 'FIELD_GOAL';
        }
        if (map[e.key]) {
          handleSelectOffense(map[e.key]);
        }
      } else if (!isUserOff && !isAutoDefenseTurn) {
        const defMap: Record<string, DefensePlayType> = {
          '1': 'RUN_STOP',
          '2': 'ZONE_COVERAGE',
          '3': 'MAN_COVERAGE',
          '4': 'ALL_OUT_BLITZ',
        };
        if (defMap[e.key]) {
          handleSelectDefense(defMap[e.key]);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    matchState,
    broadcastIntro,
    isAnimating,
    isMatchOverlayBlocking,
    isAutoOffenseTurn,
    isAutoDefenseTurn,
    handleSelectOffense,
    handleSelectDefense,
    handleSelectPat,
  ]);

  if (screen === 'main_title') {
    return (
      <TitleScreen
        saveSlots={saveSlots}
        cfbSlots={cfbSlots}
        activeSlot={activeSlot}
        legacyArchive={legacyArchive}
        onLoadSlot={handleLoadSlot}
        onStartNewCareerInSlot={handleStartNewCareerInSlot}
        onDeleteSlot={handleDeleteSlot}
        onImportBackup={handleImportBackup}
      />
    );
  }

  if (screen === 'title') {
    return (
      <TeamSelectScreen
        targetSlot={activeSlot}
        onStartMatch={handleStartFromSelect}
        onStartCfbMatch={handleStartCfbFromSelect}
        onBackToTitle={() => {
          setSaveSlots(loadAllSaveSlots());
          setCfbSlots(loadAllCfbSaveSlots());
          setLegacyArchive(loadLegacyArchive());
          setScreen('main_title');
        }}
      />
    );
  }

  if (screen === 'cfb_hub' && cfbSeasonState) {
    return (
      <CfbHub
        season={cfbSeasonState}
        activeSlot={activeSlot}
        activeTab={cfbTab}
        onChangeTab={setCfbTab}
        showCelebration={showCfbCelebration}
        onOpenCelebration={() => setShowCfbCelebration(true)}
        onCloseCelebration={() => setShowCfbCelebration(false)}
        onPlayRegularGame={handlePlayCfbRegularGame}
        onQuickSimWeek={handleCfbQuickSimWeek}
        onSimRestOfRegularSeason={handleCfbSimRestOfRegularSeason}
        onEnterConferenceChampionships={handleCfbEnterConfChamp}
        onPlayPostseasonGame={handlePlayCfbPostseasonGame}
        onSimPostseasonRound={handleCfbSimPostseasonRound}
        onSimRestOfPostseason={handleCfbSimRestOfPostseason}
        onOpenOffseason={handleCfbOpenOffseason}
        onCompleteOffseason={handleCfbCompleteOffseason}
        onDismissFieldStorming={handleCfbDismissFieldStorming}
        onChangeDifficulty={handleCfbChangeDifficulty}
        onSelectWeeklyChoice={handleCfbSelectWeeklyChoice}
        onDismissPrologue={handleCfbDismissPrologue}
        matchSpeed={matchSpeed}
        onChangeMatchSpeed={handleChangeMatchSpeed}
        onManualSave={handleManualSave}
        onGoToTitle={handleGoToTitle}
        onJumpToNfl={handleJumpCfbToNfl}
        onInstallGameplan={handleCfbInstallGameplan}
        onResolveStaffMeeting={handleCfbResolveStaffMeeting}
      />
    );
  }

  if (screen === 'franchise' && seasonState) {
    return (
      <FranchiseHub
        season={seasonState}
        activeTab={franchiseTab}
        onChangeTab={setFranchiseTab}
        showCelebration={showCelebration}
        onOpenCelebration={() => setShowCelebration(true)}
        onCloseCelebration={() => setShowCelebration(false)}
        onPlayGame={handlePlaySeasonGame}
        onQuickSimWeek={handleQuickSimWeek}
        onSimRestOfRegularSeason={handleSimRestOfRegularSeason}
        onDismissChronicle={handleDismissChronicle}
        onEnterPostseason={handleEnterPostseason}
        onPlayPlayoffGame={handlePlayPlayoffGame}
        onSimPlayoffRound={handleSimPlayoffRound}
        onSimRestOfPostseason={handleSimRestOfPostseason}
        onResolveTradeDeadline={handleResolveTradeDeadline}
        onCompleteOffseason={handleCompleteOffseason}
        onStartNewSeason={handleOpenOffseason}
        onBackToTeamSelect={handleBackToSelect}
        onSelectWeeklyChoice={handleSelectWeeklyChoice}
        onDismissPrologue={handleDismissPrologue}
        onDismissRetirementAdvice={handleDismissRetirementAdvice}
        activeSlot={activeSlot}
        saveSlots={saveSlots}
        legacyArchive={legacyArchive}
        lastSavedAt={lastSavedAt}
        onManualSave={handleManualSave}
        onCopyToSlot={handleCopyToSlot}
        onImportBackup={handleImportBackup}
        onResetSave={handleResetSave}
        onGoToTitle={handleGoToTitle}
        onArchiveRetiredCoach={handleArchiveRetiredCoach}
        onCompleteRetirementNewCareer={handleCompleteRetirementNewCareer}
        onSelectPressChoice={handleSelectPressChoice}
        onChangeDifficulty={handleChangeDifficulty}
        onSelectInjuryDecision={handleSelectInjuryDecision}
        matchSpeed={matchSpeed}
        onChangeMatchSpeed={handleChangeMatchSpeed}
        onJumpToCfb={handleJumpNflToCfb}
        onInstallGameplan={handleNflInstallGameplan}
        onResolveStaffMeeting={handleNflResolveStaffMeeting}
      />
    );
  }

  if (!matchState) {
    return (
      <TitleScreen
        saveSlots={saveSlots}
        cfbSlots={cfbSlots}
        activeSlot={activeSlot}
        legacyArchive={legacyArchive}
        onLoadSlot={handleLoadSlot}
        onStartNewCareerInSlot={handleStartNewCareerInSlot}
        onDeleteSlot={handleDeleteSlot}
        onImportBackup={handleImportBackup}
      />
    );
  }

  const isSeasonMatch =
    matchState.mode === 'season' &&
    (matchState.isCfbMatch ? Boolean(cfbSeasonState) : Boolean(seasonState));
  const isPlayoffMatch = Boolean(matchState.isPlayoff);
  const boxSnapshot = toBoxScoreSnapshot(matchState);

  return (
    <div className="min-h-screen bg-[#0B1018] text-slate-100 flex flex-col">
      {/* Top Broadcast Scoreboard */}
      <Scoreboard
        state={matchState}
        muted={muted}
        clockSkipFeedback={lastClockSkip}
        matchSpeed={matchSpeed}
        onChangeMatchSpeed={handleChangeMatchSpeed}
        onRequestSkipMatch={() => setSkipConfirmOpen(true)}
        halftimeAdjustment={halftimeAdjustment}
        userFanSupport={
          isSeasonMatch
            ? matchState.isCfbMatch
              ? (cfbSeasonState?.fanSupport ?? INITIAL_FAN_SUPPORT)
              : (seasonState?.fanSupport ?? INITIAL_FAN_SUPPORT)
            : INITIAL_FAN_SUPPORT
        }
        onToggleMute={handleToggleMute}
        onOpenBoxScore={() => setScreen('paused')}
        onExitMatch={handleExitMatch}
      />

      {/* Main Match Dashboard Grid */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-5 py-4 flex flex-col gap-4">
        {/* Center 2D Tactical Field Map */}
        <FieldMap2D
          state={matchState}
          activeAnimation={activeAnimation}
          animationDurationMs={speedTimings.animationMs}
          toastDurationMs={speedTimings.toastMs}
        />

        {/* Bottom 2-Column Command & Commentary Area */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch flex-1">
          <div className="lg:col-span-7 flex flex-col">
            <PlaybookControls
              state={matchState}
              isAnimating={isAnimating}
              autoOffense={autoOffense}
              autoOffensePausedReason={autoOffensePausedReason}
              autoDefense={autoDefense}
              autoDefensePausedReason={autoDefensePausedReason}
              pauseOnClutch={pauseOnClutch}
              defensiveGameplan={defensiveGameplan}
              lastClockSkip={lastClockSkip}
              onChangeDefensiveGameplan={setDefensiveGameplan}
              onSelectOffense={handleSelectOffense}
              onSelectDefense={handleSelectDefense}
              onSelectPat={handleSelectPat}
              onToggleNoHuddle={handleToggleNoHuddle}
              onCallTimeout={handleCallTimeout}
              onToggleAutoOffense={handleToggleAutoOffense}
              onResumeAutoOffense={handleResumeAutoOffense}
              onToggleAutoDefense={handleToggleAutoDefense}
              onResumeAutoDefense={handleResumeAutoDefense}
              onTogglePauseOnClutch={handleTogglePauseOnClutch}
              recentUserPlays={recentUserPlays}
              difficulty={
                isSeasonMatch
                  ? matchState.isCfbMatch
                    ? (cfbSeasonState?.difficulty ?? DEFAULT_DIFFICULTY)
                    : (seasonState?.difficulty ?? DEFAULT_DIFFICULTY)
                  : exhibitionDifficulty
              }
              userRole={isSeasonMatch ? activeMatchRole : 'HC'}
              activeGameplanId={isSeasonMatch ? activeMatchGameplanId : null}
              availableSignatureCall={
                isSeasonMatch ? availableSignatureCall : null
              }
              onUseSignatureCall={handleUseSignatureCall}
              hcConsultPrompt={isSeasonMatch ? activeHcConsultPrompt : null}
              onResolveHcConsult={handleResolveHcConsult}
            />
          </div>
          <div className="lg:col-span-5 flex flex-col">
            <CommentaryLog state={matchState} />
          </div>
        </div>
      </main>

      {/* Live Box Score (Pause) or Final Box Score Modal */}
      {(screen === 'paused' || screen === 'gameover') && (
        <BoxScoreModal
          mode={screen === 'gameover' ? 'final' : 'live'}
          boxScore={boxSnapshot}
          userSide={matchState.userSide}
          isSeasonMatch={isSeasonMatch}
          finishButtonLabel={
            matchState.isCfbMatch
              ? isPlayoffMatch
                ? 'CFP / 볼 게임 결과 확정 및 CFB 허브로'
                : '대학 정규시즌 결과 확정 및 AP 랭킹 갱신'
              : isPlayoffMatch
                ? '플레이오프 라운드 결과 확정 및 다음 라운드 진행'
                : undefined
          }
          subtitle={
            isPlayoffMatch
              ? `${matchState.playoffRoundLabel ?? 'PLAYOFFS'} · ${boxSnapshot.statusLabel}`
              : isSeasonMatch && matchState.seasonWeek
                ? `${matchState.isCfbMatch ? 'CFB ' : ''}WEEK ${matchState.seasonWeek} · ${boxSnapshot.statusLabel}`
                : undefined
          }
          onClose={screen === 'paused' ? () => setScreen('playing') : undefined}
          onRematch={!isSeasonMatch ? handleRematch : undefined}
          onFinishSeasonGame={isSeasonMatch ? handleFinishSeasonMatch : undefined}
          onBackToSelect={handleExitMatch}
        />
      )}
      {/* Halftime Locker Room Adjustment Modal (Q2 -> Q3 Transition) */}
      {halftimeModalOpen && screen === 'playing' && (
        <HalftimeAdjustmentModal
          state={matchState}
          onSelectAdjustment={handleSelectHalftimeAdjustment}
        />
      )}

      {/* Mid-Match Instant Skip Confirmation Modal */}
      {skipConfirmOpen && screen === 'playing' && (
        <SkipMatchConfirmModal
          state={matchState}
          onConfirmSkip={handleConfirmSkipMatch}
          onCancel={() => setSkipConfirmOpen(false)}
        />
      )}

      {/* Postseason, Super Bowl & CFB NY6 Bowl 3-Second Broadcast Opening */}
      {broadcastIntro && screen === 'playing' && (
        <BroadcastOpeningOverlay
          config={broadcastIntro}
          onComplete={() => {
            setBroadcastIntro(null);
            sfx.playWhistle();
          }}
        />
      )}
    </div>
  );
}
