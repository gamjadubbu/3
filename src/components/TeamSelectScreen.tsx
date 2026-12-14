import { useEffect, useMemo, useState } from 'react';
import {
  Shuffle,
  Shield,
  Zap,
  ChevronRight,
  History,
  Sparkles,
  Home,
  GraduationCap,
  Star,
} from 'lucide-react';
import {
  CONFERENCES,
  DIVISIONS,
  NFL_TEAMS,
  getTeamById,
  pickDefaultOpponent,
  type Conference,
  type NFLTeam,
} from '../data/nflTeams';
import {
  ALL_CFB_TEAMS,
  CFB_CONFERENCE_META,
  CFB_OPPONENT_ONLY_TEAMS,
  CFB_PLAYABLE_CONFERENCES,
  CFB_PLAYABLE_TEAMS,
  getCfbTeamById,
  pickDefaultCfbOpponent,
  type CfbPlayableConference,
  type CfbTeam,
} from '../data/cfbTeams';
import {
  HISTORICAL_START_YEAR,
  MODERN_START_YEAR,
  createHistorical1966Ratings,
  getActiveTeamsForYear,
  getEraRulesForYear,
  type SeasonEraMode,
} from '../data/nflHistory';
import type { MatchMode } from '../engine/types';
import {
  COACH_START_AGE_OPTIONS,
  DEFAULT_COACH_NAME,
  DEFAULT_COACH_START_AGE,
} from '../engine/coachChronicle';
import { CoachPixelPortrait } from './season/CoachPixelPortraits';
import {
  DEFAULT_DIFFICULTY,
  DIFFICULTY_ORDER,
  DIFFICULTY_PROFILES,
  type GameDifficulty,
} from '../engine/difficultyAndRecognition';

import type { SaveSlotId } from '../engine/careerStorage';
import type { CoachCareerRole } from '../engine/coordinatorMode';

export interface CoachStartConfig {
  coachName: string;
  coachStartAge: number;
  difficulty: GameDifficulty;
  startingRole?: CoachCareerRole;
}

interface TeamSelectScreenProps {
  onStartMatch: (
    userTeam: NFLTeam,
    opponentTeam: NFLTeam,
    mode: MatchMode,
    eraMode?: SeasonEraMode,
    coachConfig?: CoachStartConfig
  ) => void;
  onStartCfbMatch?: (
    userTeam: CfbTeam,
    opponentTeam: CfbTeam,
    mode: MatchMode,
    coachConfig?: CoachStartConfig
  ) => void;
  onBackToTitle?: () => void;
  targetSlot?: SaveSlotId;
}

type SelectModeTab = SeasonEraMode | 'cfb';

const RATINGS_1966 = createHistorical1966Ratings();

export function TeamSelectScreen({
  onStartMatch,
  onStartCfbMatch,
  onBackToTitle,
  targetSlot,
}: TeamSelectScreenProps) {
  const [selectMode, setSelectMode] = useState<SelectModeTab>('modern');
  const eraMode: SeasonEraMode = selectMode === 'historical' ? 'historical' : 'modern';
  const isCfbMode = selectMode === 'cfb';

  const [selectedTeamId, setSelectedTeamId] = useState<string>('KC');
  const [opponentTeamId, setOpponentTeamId] = useState<string>(() =>
    pickDefaultOpponent('KC').id
  );
  const [conferenceFilter, setConferenceFilter] = useState<'ALL' | Conference>('ALL');

  // CFB Dynasty Mode selection state
  const [selectedCfbTeamId, setSelectedCfbTeamId] = useState<string>('AUB');
  const [opponentCfbTeamId, setOpponentCfbTeamId] = useState<string>(() =>
    pickDefaultCfbOpponent('AUB').id
  );
  const [cfbConfFilter, setCfbConfFilter] = useState<'ALL' | CfbPlayableConference>('ALL');

  const [coachName, setCoachName] = useState<string>(DEFAULT_COACH_NAME);
  const [coachStartAge, setCoachStartAge] = useState<number>(DEFAULT_COACH_START_AGE);
  const [difficulty, setDifficulty] = useState<GameDifficulty>(DEFAULT_DIFFICULTY);
  const [startingRole, setStartingRole] = useState<CoachCareerRole>('HC');

  const displayYear = eraMode === 'historical' ? HISTORICAL_START_YEAR : MODERN_START_YEAR;

  const availableTeams = useMemo<NFLTeam[]>(() => {
    if (eraMode === 'modern') return NFL_TEAMS;
    return getActiveTeamsForYear(HISTORICAL_START_YEAR, 'historical').map((t) => {
      const r = RATINGS_1966[t.id];
      return r
        ? { ...t, offenseRating: r.offenseRating, defenseRating: r.defenseRating }
        : t;
    });
  }, [eraMode]);

  const eraRules = useMemo(
    () => getEraRulesForYear(displayYear, eraMode, availableTeams.length),
    [displayYear, eraMode, availableTeams.length]
  );

  const selectedTeam = useMemo(() => {
    return (
      availableTeams.find((t) => t.id === selectedTeamId) ??
      availableTeams.find((t) => t.id === 'GB') ??
      availableTeams[0] ??
      getTeamById('KC')
    );
  }, [availableTeams, selectedTeamId]);

  const opponentTeam = useMemo(() => {
    const found = availableTeams.find(
      (t) => t.id === opponentTeamId && t.id !== selectedTeam.id
    );
    if (found) return found;
    return (
      availableTeams.find((t) => t.id === 'KC' && t.id !== selectedTeam.id) ??
      availableTeams.find((t) => t.id !== selectedTeam.id) ??
      pickDefaultOpponent(selectedTeam.id)
    );
  }, [availableTeams, opponentTeamId, selectedTeam.id]);

  const selectedCfbTeam = useMemo<CfbTeam>(() => {
    return (
      CFB_PLAYABLE_TEAMS.find((t) => t.id === selectedCfbTeamId) ??
      getCfbTeamById('AUB')
    );
  }, [selectedCfbTeamId]);

  const opponentCfbTeam = useMemo<CfbTeam>(() => {
    const found = ALL_CFB_TEAMS.find(
      (t) => t.id === opponentCfbTeamId && t.id !== selectedCfbTeam.id
    );
    if (found) return found;
    return pickDefaultCfbOpponent(selectedCfbTeam.id);
  }, [opponentCfbTeamId, selectedCfbTeam.id]);

  const handleSwitchSelectMode = (nextMode: SelectModeTab) => {
    setSelectMode(nextMode);
    setConferenceFilter('ALL');
    setCfbConfFilter('ALL');
    if (nextMode === 'historical') {
      // Iconic Super Bowl I default pairing if current selection didn't exist in 1966
      const histTeams = getActiveTeamsForYear(HISTORICAL_START_YEAR, 'historical');
      const ids = new Set(histTeams.map((t) => t.id));
      if (!ids.has(selectedTeamId)) {
        setSelectedTeamId('GB');
        setOpponentTeamId('KC');
      } else if (!ids.has(opponentTeamId) || opponentTeamId === selectedTeamId) {
        setOpponentTeamId(selectedTeamId === 'KC' ? 'GB' : 'KC');
      }
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      if (
        e.target instanceof HTMLButtonElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLInputElement
      ) {
        return;
      }
      e.preventDefault();
      const cfg: CoachStartConfig = {
        coachName: coachName.trim() || DEFAULT_COACH_NAME,
        coachStartAge,
        difficulty,
        startingRole,
      };
      if (isCfbMode && onStartCfbMatch) {
        onStartCfbMatch(selectedCfbTeam, opponentCfbTeam, 'season', cfg);
        return;
      }
      onStartMatch(selectedTeam, opponentTeam, 'season', eraMode, cfg);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isCfbMode,
    onStartCfbMatch,
    selectedCfbTeam,
    opponentCfbTeam,
    onStartMatch,
    selectedTeam,
    opponentTeam,
    eraMode,
    coachName,
    coachStartAge,
    difficulty,
    startingRole,
  ]);

  const handleSelectUserTeam = (team: NFLTeam) => {
    setSelectedTeamId(team.id);
    if (opponentTeam.id === team.id) {
      const nextOpp = availableTeams.find((t) => t.id !== team.id);
      if (nextOpp) setOpponentTeamId(nextOpp.id);
    }
  };

  const handleSelectCfbUserTeam = (team: CfbTeam) => {
    setSelectedCfbTeamId(team.id);
    if (opponentCfbTeam.id === team.id) {
      setOpponentCfbTeamId(pickDefaultCfbOpponent(team.id).id);
    }
  };

  const handleRandomOpponent = () => {
    if (isCfbMode) {
      const candidates = ALL_CFB_TEAMS.filter((t) => t.id !== selectedCfbTeam.id);
      const randomTeam = candidates[Math.floor(Math.random() * candidates.length)];
      if (randomTeam) setOpponentCfbTeamId(randomTeam.id);
      return;
    }
    const candidates = availableTeams.filter((t) => t.id !== selectedTeam.id);
    const randomTeam = candidates[Math.floor(Math.random() * candidates.length)];
    if (randomTeam) setOpponentTeamId(randomTeam.id);
  };

  const visibleConferences: Conference[] =
    conferenceFilter === 'ALL' ? CONFERENCES : [conferenceFilter];

  const visibleCfbConferences: CfbPlayableConference[] =
    cfbConfFilter === 'ALL' ? CFB_PLAYABLE_CONFERENCES : [cfbConfFilter];

  const afcCount = availableTeams.filter((t) => t.conference === 'AFC').length;
  const nfcCount = availableTeams.filter((t) => t.conference === 'NFC').length;

  const userOverall = Math.round(
    (selectedTeam.offenseRating + selectedTeam.defenseRating) / 2
  );
  const oppOverall = Math.round(
    (opponentTeam.offenseRating + opponentTeam.defenseRating) / 2
  );
  const cfbUserOverall = Math.round(
    (selectedCfbTeam.offenseRating + selectedCfbTeam.defenseRating) / 2
  );
  const cfbOppOverall = Math.round(
    (opponentCfbTeam.offenseRating + opponentCfbTeam.defenseRating) / 2
  );

  return (
    <div className="min-h-screen bg-[#0B1018] text-slate-100 flex flex-col">
      {/* Broadcast Top Header & Title Lockup */}
      <header className="border-b border-white/[0.08] bg-[#0F1623]">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="flex items-center gap-4">
            {/* Custom Inline SVG Emblem */}
            <svg
              viewBox="0 0 48 48"
              className="w-11 h-11 shrink-0"
              aria-hidden="true"
            >
              <path
                d="M24 3L42 10V23.5C42 34.4 34.3 42.3 24 45C13.7 42.3 6 34.4 6 23.5V10L24 3Z"
                fill="#162033"
                stroke="#F59E0B"
                strokeWidth="2.2"
              />
              <ellipse
                cx="24"
                cy="24"
                rx="11"
                ry="6.8"
                transform="rotate(-32 24 24)"
                fill="#B45309"
                stroke="#FDE68A"
                strokeWidth="1.4"
              />
              <path
                d="M19.8 26.6L28.2 21.4M21.4 23.4L23.2 26.2M23.5 22.1L25.3 24.9M25.6 20.8L27.4 23.6"
                stroke="#FFFFFF"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-white leading-none">
                FOOTBALL MANAGER: NFL HEAD COACH SIM
                {targetSlot && (
                  <span
                    data-testid="team-select-target-slot"
                    className="ml-2.5 text-sm font-mono-num font-bold text-emerald-300 align-middle"
                  >
                    · SLOT {targetSlot}
                  </span>
                )}
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                {isCfbMode
                  ? '플레이어블 36개 파워 대학 + 상대 전용 28개 대학(총 64개 팀) · AP Top 25 · 12팀 CFP & 고교 리크루팅'
                  : eraMode === 'historical'
                    ? '1966년 슈퍼볼 I 원년(24개 구단)부터 합병·창단·연고지 이전을 거쳐 현대까지 지휘하세요'
                    : '32개 NFL 공식 구단 중 지휘할 팀을 선택하고 경기장에 입장하세요'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start xl:self-auto">
            {onBackToTitle && (
              <button
                type="button"
                data-testid="team-select-back-title"
                onClick={onBackToTitle}
                className="px-3 py-2 rounded-lg bg-[#162235] hover:bg-[#1E2E47] border border-white/15 text-xs font-semibold text-slate-200 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Home className="w-3.5 h-3.5 text-amber-400" />
                <span>타이틀로</span>
              </button>
            )}
            {/* 3 Career Modes Segmented Control: Modern NFL / 1966 Historical / CFB Dynasty */}
            <div
              className="inline-flex flex-wrap items-center bg-[#0B1018] p-1 rounded-lg border border-amber-400/25 gap-0.5"
              role="tablist"
              aria-label="커리어 모드 선택"
            >
              <button
                type="button"
                role="tab"
                data-testid="era-mode-modern"
                aria-selected={selectMode === 'modern'}
                onClick={() => handleSwitchSelectMode('modern')}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  selectMode === 'modern'
                    ? 'bg-[#1D283B] text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                <span>1. 2026 현대 NFL (32팀)</span>
              </button>
              <button
                type="button"
                role="tab"
                data-testid="era-mode-historical"
                aria-selected={selectMode === 'historical'}
                onClick={() => handleSwitchSelectMode('historical')}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  selectMode === 'historical'
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'text-amber-300/80 hover:text-amber-200'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>2. 1966 히스토리컬</span>
              </button>
              <button
                type="button"
                role="tab"
                data-testid="era-mode-cfb"
                aria-selected={isCfbMode}
                onClick={() => handleSwitchSelectMode('cfb')}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  isCfbMode
                    ? 'bg-emerald-400 text-slate-950 shadow-sm'
                    : 'text-emerald-300/85 hover:text-emerald-200'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>3. 대학 풋볼 다이너스티 (CFB 64팀)</span>
              </button>
            </div>

            {/* Conference Filter Segmented Control */}
            {isCfbMode ? (
              <div
                className="inline-flex flex-wrap items-center bg-[#0B1018] p-1 rounded-lg border border-emerald-400/20"
                role="tablist"
                aria-label="대학 컨퍼런스 필터"
              >
                {(['ALL', ...CFB_PLAYABLE_CONFERENCES] as const).map((conf) => {
                  const active = cfbConfFilter === conf;
                  const count =
                    conf === 'ALL'
                      ? CFB_PLAYABLE_TEAMS.length
                      : CFB_PLAYABLE_TEAMS.filter((t) => t.conference === conf).length;
                  const label =
                    conf === 'ALL'
                      ? `전체 ${count}팀`
                      : `${CFB_CONFERENCE_META[conf].short} (${count})`;
                  return (
                    <button
                      key={conf}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setCfbConfFilter(conf)}
                      className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#1D283B] text-emerald-300 shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div
                className="inline-flex items-center bg-[#0B1018] p-1 rounded-lg border border-white/[0.08]"
                role="tablist"
                aria-label="컨퍼런스 필터"
              >
                {(['ALL', 'AFC', 'NFC'] as const).map((conf) => {
                  const active = conferenceFilter === conf;
                  const label =
                    conf === 'ALL'
                      ? `전체 ${availableTeams.length}팀`
                      : conf === 'AFC'
                        ? `${eraRules.conferenceLabels.AFC} (${afcCount})`
                        : `${eraRules.conferenceLabels.NFC} (${nfcCount})`;
                  return (
                    <button
                      key={conf}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setConferenceFilter(conf)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#1D283B] text-amber-400 shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Historical Mode Context Banner */}
      {selectMode === 'historical' && (
        <div
          data-testid="historical-mode-banner"
          className="border-b border-amber-400/25 bg-[#161922]"
        >
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-amber-200 font-semibold">
              <History className="w-4 h-4 text-amber-400 shrink-0" />
              <span>1966 히스토리컬 다이너스티 모드:</span>
              <span className="text-slate-300 font-normal">
                1966년 AFL(9)·NFL(15) 24팀 슈퍼볼 I 개막 → 1970년 합병 → 세인츠·벵골스·시호크스·레이븐스·텍산스 순차 창단 및 실제 연고지 이전·규정 변화가 매년 반영됩니다.
              </span>
            </div>
            <span className="font-mono-num text-[11px] font-bold text-amber-300 shrink-0">
              14경기 · 4팀 결선 → 17경기 · 14팀 현대까지
            </span>
          </div>
        </div>
      )}

      {/* CFB Dynasty Mode Context Banner */}
      {isCfbMode && (
        <div
          data-testid="cfb-mode-banner"
          className="border-b border-emerald-400/25 bg-[#0B1C17]"
        >
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-emerald-200 font-semibold">
              <GraduationCap className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>대학 풋볼 다이너스티 (CFB 64팀):</span>
              <span className="text-slate-300 font-normal">
                핵심 36개 대학(SEC·Big Ten·Big 12·ACC/독립) + 논컨퍼런스·다크호스 28개 대학 · 매주 AP Top 25 랭킹 &amp; Field Storming · 12팀 CFP · 대학 연장전(OPP 25 / 3OT+ 2PT 승부) · 고교 리크루팅
              </span>
            </div>
            <span className="font-mono-num text-[11px] font-bold text-emerald-300 shrink-0">
              12경기 정규 · 컨퍼런스 결승 · 12팀 CFP
            </span>
          </div>
        </div>
      )}

      {/* Selected Matchup Command Bar */}
      <section
        aria-label="선택된 매치업 및 경기 시작"
        className="sticky top-0 z-20 border-b border-white/[0.08] bg-[#111927]/95"
      >
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          {/* Selected Team vs Opponent Summary */}
          {isCfbMode ? (
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              {/* My CFB Program */}
              <div className="flex items-center gap-3">
                <div
                  className="w-11 h-11 rounded-md flex items-center justify-center font-display text-base font-extrabold text-white shrink-0 border-2"
                  style={{
                    backgroundColor: selectedCfbTeam.primaryColor,
                    borderColor: selectedCfbTeam.secondaryColor,
                  }}
                >
                  {selectedCfbTeam.abbr}
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-emerald-300">
                    MY PROGRAM ({CFB_CONFERENCE_META[selectedCfbTeam.conference].short} · {'★'.repeat(selectedCfbTeam.prestige)})
                  </div>
                  <div className="text-sm sm:text-base font-bold text-white leading-tight">
                    {selectedCfbTeam.name}
                  </div>
                  <div className="text-xs text-slate-400 font-mono-num">
                    OVR {cfbUserOverall} · OFF {selectedCfbTeam.offenseRating} / DEF{' '}
                    {selectedCfbTeam.defenseRating}
                  </div>
                </div>
              </div>

              <span className="font-display text-lg font-bold text-slate-500 px-1">
                VS
              </span>

              {/* CFB Opponent Picker (All 64 Teams) */}
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-md flex items-center justify-center font-display text-xs font-extrabold text-white shrink-0 border"
                  style={{
                    backgroundColor: opponentCfbTeam.primaryColor,
                    borderColor: opponentCfbTeam.secondaryColor,
                  }}
                >
                  {opponentCfbTeam.abbr}
                </div>
                <div className="flex flex-col">
                  <label
                    htmlFor="cfb-opponent-select"
                    className="text-[11px] font-medium text-slate-400"
                  >
                    친선전 상대 대학 (64팀 풀 · OVR {cfbOppOverall})
                  </label>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <select
                      id="cfb-opponent-select"
                      value={opponentCfbTeam.id}
                      onChange={(e) => setOpponentCfbTeamId(e.target.value)}
                      className="bg-[#0B1018] border border-white/15 rounded px-2.5 py-1 text-xs font-medium text-slate-100 focus:outline-none focus:border-emerald-400 max-w-[260px]"
                    >
                      <optgroup label="플레이어블 핵심 36개 대학">
                        {CFB_PLAYABLE_TEAMS.filter(
                          (t) => t.id !== selectedCfbTeam.id
                        ).map((t) => (
                          <option key={t.id} value={t.id}>
                            [{t.abbr}] {t.name} ({t.offenseRating}/{t.defenseRating})
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="상대 전용 28개 대학 (다크호스 & P4)">
                        {CFB_OPPONENT_ONLY_TEAMS.filter(
                          (t) => t.id !== selectedCfbTeam.id
                        ).map((t) => (
                          <option key={t.id} value={t.id}>
                            [{t.abbr}] {t.name} ({t.offenseRating}/{t.defenseRating})
                          </option>
                        ))}
                      </optgroup>
                    </select>
                    <button
                      type="button"
                      onClick={handleRandomOpponent}
                      aria-label="상대 대학 무작위 변경"
                      title="상대 대학 무작위 변경"
                      className="p-1.5 rounded bg-[#1B2434] hover:bg-[#253247] text-slate-300 hover:text-white border border-white/10 transition-colors cursor-pointer"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              {/* My Team */}
              <div className="flex items-center gap-3">
                <div
                  className="w-11 h-11 rounded-md flex items-center justify-center font-display text-lg font-extrabold text-white shrink-0 border"
                  style={{
                    backgroundColor: selectedTeam.primaryColor,
                    borderColor: selectedTeam.secondaryColor,
                  }}
                >
                  {selectedTeam.abbr}
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-amber-400">
                    MY TEAM ({eraMode === 'historical' ? `${displayYear} ${eraRules.conferenceLabels[selectedTeam.conference]}` : 'HOME'})
                  </div>
                  <div className="text-sm sm:text-base font-bold text-white leading-tight">
                    {selectedTeam.name}
                  </div>
                  <div className="text-xs text-slate-400 font-mono-num">
                    OVR {userOverall} · OFF {selectedTeam.offenseRating} / DEF{' '}
                    {selectedTeam.defenseRating}
                  </div>
                </div>
              </div>

              <span className="font-display text-lg font-bold text-slate-500 px-1">
                VS
              </span>

              {/* Opponent Picker */}
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-md flex items-center justify-center font-display text-sm font-extrabold text-white shrink-0 border"
                  style={{
                    backgroundColor: opponentTeam.primaryColor,
                    borderColor: opponentTeam.secondaryColor,
                  }}
                >
                  {opponentTeam.abbr}
                </div>
                <div className="flex flex-col">
                  <label
                    htmlFor="opponent-select"
                    className="text-[11px] font-medium text-slate-400"
                  >
                    친선전 상대 구단 (AWAY · OVR {oppOverall})
                  </label>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <select
                      id="opponent-select"
                      value={opponentTeam.id}
                      onChange={(e) => setOpponentTeamId(e.target.value)}
                      className="bg-[#0B1018] border border-white/15 rounded px-2.5 py-1 text-xs font-medium text-slate-100 focus:outline-none focus:border-amber-400"
                    >
                      {availableTeams
                        .filter((t) => t.id !== selectedTeam.id)
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            [{t.abbr}] {t.name} ({t.offenseRating}/{t.defenseRating})
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleRandomOpponent}
                      aria-label="상대 구단 무작위 변경"
                      title="상대 구단 무작위 변경"
                      className="p-1.5 rounded bg-[#1B2434] hover:bg-[#253247] text-slate-300 hover:text-white border border-white/10 transition-colors cursor-pointer"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Primary Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              data-testid={isCfbMode ? 'cfb-start-friendly-btn' : undefined}
              onClick={() => {
                const cfg: CoachStartConfig = {
                  coachName: coachName.trim() || DEFAULT_COACH_NAME,
                  coachStartAge,
                  difficulty,
                  startingRole,
                };
                if (isCfbMode && onStartCfbMatch) {
                  onStartCfbMatch(selectedCfbTeam, opponentCfbTeam, 'friendly', cfg);
                } else {
                  onStartMatch(selectedTeam, opponentTeam, 'friendly', eraMode, cfg);
                }
              }}
              className="px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold text-slate-200 bg-[#1B2434] hover:bg-[#243146] border border-white/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              친선 경기 바로 시작
            </button>
            <button
              type="button"
              data-start="true"
              data-testid={isCfbMode ? 'cfb-start-dynasty-btn' : undefined}
              onClick={() => {
                const cfg: CoachStartConfig = {
                  coachName: coachName.trim() || DEFAULT_COACH_NAME,
                  coachStartAge,
                  difficulty,
                  startingRole,
                };
                if (isCfbMode && onStartCfbMatch) {
                  onStartCfbMatch(selectedCfbTeam, opponentCfbTeam, 'season', cfg);
                } else {
                  onStartMatch(selectedTeam, opponentTeam, 'season', eraMode, cfg);
                }
              }}
              className={`px-5 py-2.5 rounded-lg text-xs sm:text-sm font-bold text-slate-950 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                isCfbMode
                  ? 'bg-emerald-400 hover:bg-emerald-300'
                  : 'bg-amber-400 hover:bg-amber-300'
              }`}
            >
              <span>
                {isCfbMode
                  ? '대학 풋볼 다이너스티 시작'
                  : eraMode === 'historical'
                    ? '1966 슈퍼볼 I 시즌 시작'
                    : '프랜차이즈 시즌 시작'}
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* New Head Coach Chronicle Setup Bar */}
        <div className="border-t border-white/[0.06] bg-[#0B1220]">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <div className="p-0.5 rounded bg-[#070E1E] border border-amber-400/50">
                  <CoachPixelPortrait role="COACH" size={28} />
                </div>
                <span className="text-xs font-bold text-amber-300 tracking-wide">
                  신임 감독 연대기 프로필
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="coach-name-input"
                  className="text-[11px] font-semibold text-slate-400"
                >
                  감독 이름
                </label>
                <input
                  id="coach-name-input"
                  data-testid="coach-name-input"
                  type="text"
                  maxLength={16}
                  value={coachName}
                  onChange={(e) => setCoachName(e.target.value)}
                  placeholder="김감독"
                  className="w-28 sm:w-32 bg-[#131C2E] border border-white/15 rounded px-2.5 py-1 text-xs font-bold text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="coach-age-select"
                  className="text-[11px] font-semibold text-slate-400"
                >
                  부임 나이
                </label>
                <select
                  id="coach-age-select"
                  data-testid="coach-age-select"
                  value={coachStartAge}
                  onChange={(e) => setCoachStartAge(Number(e.target.value))}
                  className="bg-[#131C2E] border border-white/15 rounded px-2 py-1 text-xs font-mono-num font-bold text-amber-300 focus:outline-none focus:border-amber-400"
                >
                  {COACH_START_AGE_OPTIONS.map((age) => (
                    <option key={age} value={age}>
                      {age}세 (20대 천재 코치)
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-400">
                  난이도
                </span>
                <div
                  role="radiogroup"
                  aria-label="게임 난이도 선택"
                  className="inline-flex items-center bg-[#131C2E] p-0.5 rounded-md border border-white/15"
                >
                  {DIFFICULTY_ORDER.map((diff) => {
                    const prof = DIFFICULTY_PROFILES[diff];
                    const active = difficulty === diff;
                    return (
                      <button
                        key={diff}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-testid={`select-difficulty-${diff}`}
                        onClick={() => setDifficulty(diff)}
                        className={`px-2 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-amber-400 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {prof.labelEn}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-400">
                  시작 직책
                </span>
                <div
                  role="radiogroup"
                  aria-label="커리어 시작 직책 선택"
                  className="inline-flex items-center bg-[#131C2E] p-0.5 rounded-md border border-white/15"
                >
                  {(
                    [
                      { id: 'HC', label: '헤드코치 (HC)' },
                      { id: 'OC', label: '공격 코디 (OC)' },
                      { id: 'DC', label: '수비 코디 (DC)' },
                    ] as const
                  ).map((item) => {
                    const active = startingRole === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-testid={`select-role-${item.id}`}
                        onClick={() => setStartingRole(item.id)}
                        className={`px-2 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? item.id === 'HC'
                              ? 'bg-emerald-400 text-slate-950'
                              : item.id === 'OC'
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-sky-400 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="text-[11px] text-slate-400 hidden xl:block">
              {startingRole === 'HC'
                ? DIFFICULTY_PROFILES[difficulty].shortDesc
                : startingRole === 'OC'
                  ? '공격 코디네이터(OC): 공격 전담 지휘 · 주간 게임플랜 & 명성 쌓아 HC 승격 도전'
                  : '수비 코디네이터(DC): 수비 전담 지휘 · 주간 게임플랜 & 명성 쌓아 HC 승격 도전'}
            </div>
          </div>
        </div>
      </section>

      {/* Main Teams Grid: Either CFB 36 Playable Schools + 2026 Scouting Card OR NFL/AFL Grid */}
      <main className="flex-1 max-w-[1400px] w-full mx-auto px-4 sm:px-6 py-6 space-y-8">
        {isCfbMode ? (
          <>
            {/* Selected CFB Program 2026 Scouting Card (Team Traits & 3 Authentic Star Players) */}
            <section
              data-testid="cfb-selected-scouting-card"
              aria-label="선택한 대학 2026 팀 특징 및 대표 선수"
              className="rounded-xl border border-emerald-400/35 bg-gradient-to-br from-[#0F211B] via-[#121A26] to-[#0D1420] p-4 sm:p-5"
            >
              <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                <div className="space-y-2 lg:max-w-xl">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-12 h-12 rounded-lg flex items-center justify-center font-display text-lg font-extrabold text-white border-2 shrink-0"
                      style={{
                        backgroundColor: selectedCfbTeam.primaryColor,
                        borderColor: selectedCfbTeam.secondaryColor,
                      }}
                    >
                      {selectedCfbTeam.abbr}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
                        <span className="font-bold text-emerald-300">
                          {CFB_CONFERENCE_META[selectedCfbTeam.conference].short}
                        </span>
                        <span className="text-slate-500">·</span>
                        <span className="text-amber-300 font-bold">
                          프레스티지 {'★'.repeat(selectedCfbTeam.prestige)}
                        </span>
                        <span className="text-slate-500">·</span>
                        <span className="text-slate-300">{selectedCfbTeam.stadiumName}</span>
                      </div>
                      <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white leading-tight mt-0.5">
                        {selectedCfbTeam.name}{' '}
                        <span className="text-sm font-sans font-semibold text-emerald-300/90 ml-1">
                          — {selectedCfbTeam.styleTag}
                        </span>
                      </h2>
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    {selectedCfbTeam.traitsKo}
                  </p>
                </div>

                {/* 2026 Representative Star Players (3 Stars) */}
                <div className="flex-1 lg:max-w-2xl">
                  <div className="text-[11px] font-bold tracking-wider uppercase text-amber-300 mb-2 flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>2026 시즌 핵심 대표 선수 3인방</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {selectedCfbTeam.starPlayers2026.map((star) => (
                      <div
                        key={`${selectedCfbTeam.id}-${star.name}`}
                        className="rounded-lg bg-[#0B111C]/90 border border-white/[0.08] p-2.5"
                      >
                        <div className="flex items-center justify-between gap-1 text-[11px] font-mono-num">
                          <span className="font-bold text-emerald-300">
                            {star.position} · #{star.jersey}
                          </span>
                          <span className="text-slate-400">{star.classYear}</span>
                        </div>
                        <div className="text-sm font-bold text-white mt-0.5 truncate">
                          {star.name}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 leading-snug line-clamp-2">
                          {star.note}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* 4 Playable CFB Conferences Grid (36 Playable Schools) */}
            {visibleCfbConferences.map((conf) => {
              const confTeams = CFB_PLAYABLE_TEAMS.filter((t) => t.conference === conf);
              const meta = CFB_CONFERENCE_META[conf];
              return (
                <section key={conf} aria-labelledby={`cfb-conf-${conf}`}>
                  <div className="flex items-baseline justify-between border-b border-white/[0.08] pb-2 mb-4">
                    <h2
                      id={`cfb-conf-${conf}`}
                      className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white"
                    >
                      {meta.short}{' '}
                      <span className="text-sm font-sans font-normal text-slate-400 ml-1">
                        {meta.name}
                      </span>
                    </h2>
                    <span className="text-xs text-emerald-300/80 font-mono-num">
                      {confTeams.length} Playable Programs
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
                    {confTeams.map((team) => {
                      const isSelected = team.id === selectedCfbTeam.id;
                      const isOpponent = team.id === opponentCfbTeam.id;
                      return (
                        <button
                          key={team.id}
                          type="button"
                          data-testid={`cfb-team-card-${team.id}`}
                          onClick={() => handleSelectCfbUserTeam(team)}
                          aria-pressed={isSelected}
                          className={`w-full text-left rounded-lg px-3 py-2.5 transition-all border cursor-pointer flex items-center gap-2.5 ${
                            isSelected
                              ? 'bg-[#122620] border-emerald-400 ring-1 ring-emerald-400/40'
                              : 'bg-[#131A26] border-white/[0.07] hover:bg-[#192233] hover:border-white/20'
                          }`}
                        >
                          <div
                            className="w-11 h-10 rounded flex items-center justify-center font-display text-sm font-extrabold text-white shrink-0 border"
                            style={{
                              backgroundColor: team.primaryColor,
                              borderColor: team.secondaryColor,
                            }}
                          >
                            {team.abbr}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-sm font-semibold text-white truncate">
                                {team.school}
                              </span>
                              {isSelected ? (
                                <span className="text-[10px] font-bold text-emerald-300 shrink-0">
                                  MY
                                </span>
                              ) : isOpponent ? (
                                <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                                  OPP
                                </span>
                              ) : (
                                <span className="text-[10px] text-amber-300/80 font-mono-num shrink-0">
                                  {'★'.repeat(team.prestige)}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {team.mascot} · {team.styleTag}
                            </div>
                            <div className="mt-1 flex items-center gap-2.5 text-xs font-mono-num">
                              <span className="inline-flex items-center gap-0.5 text-slate-300">
                                <Zap className="w-3 h-3 text-amber-400" />
                                <span>{team.offenseRating}</span>
                              </span>
                              <span className="inline-flex items-center gap-0.5 text-slate-300">
                                <Shield className="w-3 h-3 text-sky-400" />
                                <span>{team.defenseRating}</span>
                              </span>
                              <div className="flex-1 h-1.5 bg-[#0B1018] rounded-full overflow-hidden">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.max(12, ((team.offenseRating + team.defenseRating) / 2 - 70) * 4)}%`,
                                    backgroundColor: isSelected
                                      ? '#34D399'
                                      : team.primaryColor,
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}

            {/* Opponent-Only 28 Teams Info Strip */}
            <section className="rounded-xl border border-white/[0.07] bg-[#0F1623] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <h3 className="text-xs font-bold tracking-wider uppercase text-slate-300">
                  상대 전용 풀 · 논컨퍼런스 &amp; CFP 다크호스 ({CFB_OPPONENT_ONLY_TEAMS.length}개 대학 자동 편성)
                </h3>
                <span className="text-[11px] font-mono-num text-slate-400">
                  총 64개 대학 리그 구성
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                {CFB_OPPONENT_ONLY_TEAMS.map((t) => `${t.school} (${t.abbr})`).join(' · ')}
              </p>
            </section>
          </>
        ) : (
          visibleConferences.map((conf) => {
            const activeDivisions = DIVISIONS.filter((div) =>
              availableTeams.some((t) => t.conference === conf && t.division === div)
            );
            const confTeamCount = availableTeams.filter(
              (t) => t.conference === conf
            ).length;

            return (
              <section key={conf} aria-labelledby={`conf-${conf}`}>
                <div className="flex items-baseline justify-between border-b border-white/[0.08] pb-2 mb-4">
                  <h2
                    id={`conf-${conf}`}
                    className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white"
                  >
                    {eraRules.conferenceFullNames[conf]}
                  </h2>
                  <span className="text-xs text-slate-400 font-mono-num">
                    {activeDivisions.length} Divisions · {confTeamCount} Teams
                  </span>
                </div>

                <div
                  className={`grid grid-cols-1 md:grid-cols-2 ${
                    activeDivisions.length >= 4
                      ? 'xl:grid-cols-4'
                      : activeDivisions.length === 3
                        ? 'xl:grid-cols-3'
                        : 'xl:grid-cols-2'
                  } gap-5`}
                >
                  {activeDivisions.map((div) => {
                    const divTeams = availableTeams.filter(
                      (t) => t.conference === conf && t.division === div
                    );
                    return (
                      <div key={`${conf}-${div}`} className="space-y-2.5">
                        <div className="flex items-center justify-between px-1">
                          <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                            {eraRules.conferenceLabels[conf]} {eraRules.divisionLabels[div]} ({divTeams.length})
                          </h3>
                          <span className="text-[11px] text-slate-500 font-mono-num">
                            OFF / DEF
                          </span>
                        </div>

                        <div className="space-y-2">
                          {divTeams.map((team) => {
                            const isSelected = team.id === selectedTeam.id;
                            const isOpponent = team.id === opponentTeam.id;
                            return (
                              <button
                                key={team.id}
                                type="button"
                                onClick={() => handleSelectUserTeam(team)}
                                aria-pressed={isSelected}
                                aria-label={`${team.name} (${team.abbr}) 선택, 공격 ${team.offenseRating}, 수비 ${team.defenseRating}`}
                                className={`w-full text-left rounded-lg px-3 py-2.5 transition-all border cursor-pointer flex items-center gap-3 ${
                                  isSelected
                                    ? 'bg-[#1A2538] border-amber-400 ring-1 ring-amber-400/40'
                                    : 'bg-[#131A26] border-white/[0.07] hover:bg-[#192233] hover:border-white/20'
                                }`}
                              >
                                {/* Team Color Abbreviation Badge */}
                                <div
                                  className="w-11 h-10 rounded flex items-center justify-center font-display text-base font-extrabold text-white shrink-0 border"
                                  style={{
                                    backgroundColor: team.primaryColor,
                                    borderColor: team.secondaryColor,
                                  }}
                                >
                                  {team.abbr}
                                </div>

                                {/* Team Info & Ratings */}
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-1.5">
                                    <span className="text-sm font-semibold text-white truncate">
                                      {team.city} {team.nickname}
                                    </span>
                                    {isSelected && (
                                      <span className="text-[10px] font-bold text-amber-400 shrink-0">
                                        MY TEAM
                                      </span>
                                    )}
                                    {!isSelected && isOpponent && (
                                      <span className="text-[10px] font-semibold text-slate-400 shrink-0">
                                        AWAY
                                      </span>
                                    )}
                                  </div>

                                  <div className="mt-1.5 flex items-center gap-3 text-xs font-mono-num">
                                    <span className="inline-flex items-center gap-1 text-slate-300">
                                      <Zap className="w-3 h-3 text-amber-400" />
                                      <span>{team.offenseRating}</span>
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-slate-300">
                                      <Shield className="w-3 h-3 text-sky-400" />
                                      <span>{team.defenseRating}</span>
                                    </span>
                                    {/* Compact rating comparison bar */}
                                    <div className="flex-1 h-1.5 bg-[#0B1018] rounded-full overflow-hidden">
                                      <div
                                        className="h-full rounded-full"
                                        style={{
                                          width: `${Math.max(12, ((team.offenseRating + team.defenseRating) / 2 - 70) * 4)}%`,
                                          backgroundColor: isSelected
                                            ? '#F59E0B'
                                            : team.primaryColor,
                                        }}
                                      />
                                    </div>
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })
        )}
      </main>
    </div>
  );
}
