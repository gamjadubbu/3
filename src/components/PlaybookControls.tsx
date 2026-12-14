import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FastForward,
  Flame,
  Lock,
  Play,
  Radio,
  Shield,
  SlidersHorizontal,
  Timer,
  Tv,
  Zap,
} from 'lucide-react';
import { CoachPixelPortrait } from './season/CoachPixelPortraits';
import { HcClutchConsultBox } from './season/HcClutchConsultBox';
import {
  getGameplanOptionById,
  getSignatureCallMeta,
  type CoachCareerRole,
  type CoordinatorGameplanId,
  type HcClutchConsultPrompt,
  type SignatureCallType,
} from '../engine/coordinatorMode';
import {
  GAMEPLAN_DEFENSE_BONUS,
  MOMENTUM_OFFENSE_BONUS,
  calculateFieldGoalInfo,
  chooseDefenseFromGameplan,
  formatBallSpot,
  formatDownAndDistance,
  isTwoMinuteClutchActive,
} from '../engine/simulator';
import type {
  DefensePlayType,
  DefensiveGameplan,
  MatchState,
  OffensePlayType,
  PatChoice,
} from '../engine/types';
import {
  DEFAULT_DIFFICULTY,
  DIFFICULTY_PROFILES,
  isPlayAtRecognitionRisk,
  type GameDifficulty,
} from '../engine/difficultyAndRecognition';
import { getCfbOvertimeBannerLabel } from '../engine/cfbOvertime';

export type AutoDefensePauseReason =
  | 'NONE'
  | 'TWO_MINUTE_WARNING'
  | 'QUARTER_END';

export type AutoOffensePauseReason =
  | 'NONE'
  | 'TWO_MINUTE_WARNING'
  | 'CLUTCH_MOMENT'
  | 'QUARTER_END';

interface PlaybookControlsProps {
  state: MatchState;
  isAnimating: boolean;
  autoOffense: boolean;
  autoOffensePausedReason: AutoOffensePauseReason;
  autoDefense: boolean;
  autoDefensePausedReason: AutoDefensePauseReason;
  pauseOnClutch: boolean;
  defensiveGameplan: DefensiveGameplan;
  lastClockSkip: { seconds: number; key: number } | null;
  onChangeDefensiveGameplan: (next: DefensiveGameplan) => void;
  onSelectOffense: (play: OffensePlayType) => void;
  onSelectDefense: (play: DefensePlayType) => void;
  onSelectPat: (choice: PatChoice) => void;
  onToggleNoHuddle: () => void;
  onCallTimeout: () => void;
  onToggleAutoOffense: () => void;
  onResumeAutoOffense: () => void;
  onToggleAutoDefense: () => void;
  onResumeAutoDefense: () => void;
  onTogglePauseOnClutch: () => void;
  recentUserPlays?: OffensePlayType[];
  difficulty?: GameDifficulty;
  userRole?: CoachCareerRole;
  activeGameplanId?: CoordinatorGameplanId | null;
  availableSignatureCall?: SignatureCallType | null;
  onUseSignatureCall?: () => void;
  hcConsultPrompt?: HcClutchConsultPrompt | null;
  onResolveHcConsult?: (decision: 'AGGRESSIVE' | 'CONSERVATIVE') => void;
}

const OFFENSE_PLAYS: {
  id: OffensePlayType;
  keyNum: string;
  label: string;
  hint: string;
  tag: string;
}[] = [
  {
    id: 'INSIDE_RUN',
    keyNum: '1',
    label: '인사이드 런',
    hint: '중앙 돌파 · 안정적 전진 · 클락 소모',
    tag: 'RUN',
  },
  {
    id: 'OUTSIDE_RUN',
    keyNum: '2',
    label: '아웃사이드 런',
    hint: '외곽 스윕 · 빅플레이 · 사이드라인',
    tag: 'RUN',
  },
  {
    id: 'SHORT_PASS',
    keyNum: '3',
    label: '숏 패스',
    hint: '높은 성공률 · 블리츠 카운터',
    tag: 'PASS',
  },
  {
    id: 'PLAY_ACTION',
    keyNum: '4',
    label: '플레이액션 패스',
    hint: '런 페이크 · 런 스톱 카운터',
    tag: 'PASS',
  },
  {
    id: 'DEEP_PASS',
    keyNum: '5',
    label: '딥 패스',
    hint: '장거리 돌파 · 하이리스크 하이리턴',
    tag: 'PASS',
  },
];

const DEFENSE_PLAYS: {
  id: DefensePlayType;
  keyNum: string;
  label: string;
  shortLabel: string;
  hint: string;
  tag: string;
}[] = [
  {
    id: 'RUN_STOP',
    keyNum: '1',
    label: '런 스톱',
    shortLabel: '런 스톱',
    hint: '인사이드/아웃사이드 런 봉쇄 · PA 주의',
    tag: 'BOX',
  },
  {
    id: 'ZONE_COVERAGE',
    keyNum: '2',
    label: '존 커버리지',
    shortLabel: '존 커버',
    hint: '딥 패스 억제 · 인터셉션 유도',
    tag: 'ZONE',
  },
  {
    id: 'MAN_COVERAGE',
    keyNum: '3',
    label: '맨투맨 커버',
    shortLabel: '맨투맨',
    hint: '숏/미드 패스 대인 밀착 수비',
    tag: 'MAN',
  },
  {
    id: 'ALL_OUT_BLITZ',
    keyNum: '4',
    label: '올아웃 블리츠',
    shortLabel: '블리츠',
    hint: '강력한 QB 압박 & 색 · 숏패스 취약',
    tag: 'BLITZ',
  },
];

const GAMEPLAN_SITUATIONS: {
  key: keyof DefensiveGameplan;
  num: string;
  label: string;
  sub: string;
}[] = [
  {
    key: 'firstDown',
    num: '①',
    label: '1st 다운 기본 수비',
    sub: '첫 다운 기본 포메이션',
  },
  {
    key: 'secondShort',
    num: '②',
    label: '2nd & 숏 (1~4야드)',
    sub: '단거리 러싱/숏패스 대응',
  },
  {
    key: 'secondLong',
    num: '③',
    label: '2nd & 롱 (5야드 이상)',
    sub: '중장거리 패스 견제',
  },
  {
    key: 'thirdPassing',
    num: '④',
    label: '3rd 다운 패싱 (4야드 이상)',
    sub: '서드다운 저지 핵심 전술',
  },
];

const DEFENSE_LABEL_MAP: Record<DefensePlayType, string> = {
  RUN_STOP: '런 스톱',
  ZONE_COVERAGE: '존 커버리지',
  MAN_COVERAGE: '맨투맨 커버',
  ALL_OUT_BLITZ: '올아웃 블리츠',
};

export function PlaybookControls({
  state,
  isAnimating,
  autoOffense,
  autoOffensePausedReason,
  autoDefense,
  autoDefensePausedReason,
  pauseOnClutch,
  defensiveGameplan,
  lastClockSkip,
  onChangeDefensiveGameplan,
  onSelectOffense,
  onSelectDefense,
  onSelectPat,
  onToggleNoHuddle,
  onCallTimeout,
  onToggleAutoOffense,
  onResumeAutoOffense,
  onToggleAutoDefense,
  onResumeAutoDefense,
  onTogglePauseOnClutch,
  recentUserPlays = [],
  difficulty = DEFAULT_DIFFICULTY,
  userRole = 'HC',
  activeGameplanId = null,
  availableSignatureCall = null,
  onUseSignatureCall,
  hcConsultPrompt = null,
  onResolveHcConsult,
}: PlaybookControlsProps) {
  const [showGameplanPanel, setShowGameplanPanel] = useState(false);
  const isOcLocked = userRole === 'OC';
  const isDcLocked = userRole === 'DC';
  const activeGameplanOpt = getGameplanOptionById(activeGameplanId);
  const signatureMeta = availableSignatureCall
    ? getSignatureCallMeta(availableSignatureCall)
    : null;

  const userTeam = state.userSide === 'home' ? state.homeTeam : state.awayTeam;
  const oppTeam = state.userSide === 'home' ? state.awayTeam : state.homeTeam;
  const isUserOffense = state.possession === state.userSide;
  const isPatPhase = state.phase === 'PAT';
  const isUserPat = isPatPhase && state.patScoringSide === state.userSide;
  const isAiPat = isPatPhase && state.patScoringSide !== state.userSide;
  const isCfbOt = Boolean(state.cfbOvertime?.active);
  const isCfbShootout = Boolean(isCfbOt && state.cfbOvertime?.isTwoPointShootout);
  const isCfb2OtPatMandatory = Boolean(
    isCfbOt && (state.cfbOvertime?.otPeriod ?? 1) >= 2 && isUserPat
  );
  const cfbOtBanner = getCfbOvertimeBannerLabel(state.cfbOvertime);

  const isTwoMinuteSpecialTeams =
    (state.quarter === 2 || state.quarter === 4) && state.clockSeconds <= 120;

  const isFourthDown =
    state.phase === 'REGULAR' &&
    isUserOffense &&
    state.down === 4 &&
    !isCfbShootout;

  const showSpecialTeams =
    state.phase === 'REGULAR' &&
    isUserOffense &&
    !isCfbShootout &&
    (state.down === 4 || isTwoMinuteSpecialTeams);

  const isFullSimCast = autoOffense && autoDefense;

  const isAutoOffenseRunning =
    autoOffense &&
    autoOffensePausedReason === 'NONE' &&
    state.phase !== 'FINAL' &&
    ((state.phase === 'REGULAR' && isUserOffense) || isUserPat);

  const isAutoOffensePaused =
    autoOffense &&
    autoOffensePausedReason !== 'NONE' &&
    state.phase === 'REGULAR' &&
    isUserOffense;

  const isAutoDefenseRunning =
    autoDefense &&
    autoDefensePausedReason === 'NONE' &&
    state.phase !== 'FINAL' &&
    ((state.phase === 'REGULAR' && !isUserOffense) || isAiPat);

  const isAutoDefensePaused =
    autoDefense &&
    autoDefensePausedReason !== 'NONE' &&
    state.phase === 'REGULAR' &&
    !isUserOffense;

  const userTimeouts =
    state.userSide === 'home' ? state.homeTimeouts : state.awayTimeouts;
  const canCallTimeout =
    state.phase === 'REGULAR' &&
    userTimeouts > 0 &&
    (!isAnimating || state.clockRunning);
  const canToggleNoHuddle =
    !isCfbOt && state.phase === 'REGULAR' && isUserOffense && !isAutoOffenseRunning;

  const huddleInProgress =
    state.phase === 'REGULAR' &&
    state.clockRunning &&
    state.huddleMaxSeconds > 0 &&
    !isAutoDefenseRunning &&
    !isAutoOffenseRunning;

  const remainingHuddleSeconds = Math.max(
    0,
    state.huddleMaxSeconds - state.huddleElapsedSeconds
  );
  const huddleProgressPct =
    state.huddleMaxSeconds > 0
      ? Math.min(100, (state.huddleElapsedSeconds / state.huddleMaxSeconds) * 100)
      : 0;

  const activeGameplanCall = chooseDefenseFromGameplan(state, defensiveGameplan);

  const fgInfo = calculateFieldGoalInfo(
    state.ballYard,
    state.weather,
    state.userPerks?.fgBonus ?? 0
  );
  const userHasMomentum = state.momentumSide === state.userSide;
  const clutchActive = isTwoMinuteClutchActive(state) && isUserOffense;
  const twoPtRate = Math.round(
    Math.max(
      32,
      Math.min(65, 48 + (userTeam.offenseRating - oppTeam.defenseRating))
    )
  );

  const headerTitle =
    isFullSimCast && state.phase !== 'FINAL'
      ? `완전 관전 모드 · SIM-CAST (${isUserOffense || isUserPat ? `${userTeam.abbr} 공격` : `${oppTeam.abbr} 공격`})`
      : isUserPat && !isAutoOffenseRunning
        ? '터치다운 추가 득점 선택 (PAT)'
        : isAutoOffenseRunning
          ? `공격 자동 진행 중 (${userTeam.abbr} OC CALLING)`
          : isAiPat
            ? '상대 팀 추가 득점 진행 중'
            : isUserOffense
              ? `공격 작전 호출 (${userTeam.abbr} OFFENSE)`
              : isAutoDefenseRunning
                ? `수비 자동 진행 중 (${oppTeam.abbr} OFFENSE)`
                : `수비 작전 호출 (${userTeam.abbr} DEFENSE)`;

  const subtitleText = isAnimating
    ? '작전 실행 중... 필드 움직임을 확인하세요'
    : isAutoOffenseRunning
      ? '공격 코디네이터(OC)가 4th 다운 펀트/FG 판단 포함 0.5초 간격으로 드라이브 진행 중'
      : isAutoOffensePaused
        ? autoOffensePausedReason === 'CLUTCH_MOMENT'
          ? '4쿼터 클러치 승부처 — 감독이 직접 작전을 지시하거나 자동 진행을 재개할 수 있습니다'
          : autoOffensePausedReason === 'TWO_MINUTE_WARNING'
            ? '2-Minute Warning 도달 — 공격 자동 진행이 일시 정지되었습니다'
            : '쿼터 종료로 공격 자동 진행이 일시 정지되었습니다'
        : isUserPat
          ? '1점 킥 또는 2점 공격 중 하나를 선택하세요'
          : isAutoDefenseRunning
            ? `설정된 수비 게임플랜 적용 중 (DEF +${GAMEPLAN_DEFENSE_BONUS} 보너스 · 0.5초 간격)`
            : isAutoDefensePaused
              ? autoDefensePausedReason === 'TWO_MINUTE_WARNING'
                ? '2-Minute Warning으로 수비 자동 진행이 일시 정지되었습니다'
                : '쿼터 종료로 수비 자동 진행이 일시 정지되었습니다'
              : isUserOffense
                ? state.clockRunning
                  ? `허들 진행 중 — 작전 선택 시 남은 허들(${remainingHuddleSeconds}s) 즉시 차감 후 바로 실행`
                  : state.noHuddle
                    ? '노허들 활성화 — 인바운드 플레이 총 22~28초 템포'
                    : '시계 정지 상태 — 작전을 선택하면 즉시 스냅됩니다'
                : state.clockRunning
                  ? '상대 허들 중 시계 가동 — 타임아웃으로 시계 정지 가능'
                  : '상대 공격에 맞설 수비 포메이션을 지시하세요';

  return (
    <section
      aria-label="전술 컨트롤 패널"
      className="bg-[#131A26] border border-white/[0.08] rounded-xl flex flex-col overflow-hidden h-full"
    >
      {/* Tactical Header with Auto-Defense, Defensive Gameplan, No-Huddle & Timeout Controls */}
      <div className="px-4 py-2.5 bg-[#101723] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-[180px]">
          <h2 className="text-sm sm:text-base font-bold text-white leading-tight">
            {headerTitle}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">{subtitleText}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Defensive Gameplan Coaching Config Button */}
          <button
            type="button"
            data-testid="gameplan-settings-btn"
            aria-expanded={showGameplanPanel}
            onClick={() => setShowGameplanPanel((prev) => !prev)}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              showGameplanPanel
                ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                : 'bg-[#192335] border-white/10 text-slate-200 hover:bg-[#223048]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-400" />
            <span>수비 게임플랜 설정</span>
            {showGameplanPanel ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Auto-Offense Toggle Switch (Locked ON for DC, Locked OFF for OC) */}
          <button
            type="button"
            role="switch"
            data-testid="auto-offense-toggle"
            aria-checked={autoOffense}
            aria-label="공격 자동 진행 ON/OFF"
            disabled={isDcLocked || isOcLocked}
            onClick={onToggleAutoOffense}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed ${
              autoOffense
                ? 'bg-amber-500/20 border-amber-400/80 text-amber-200 hover:bg-amber-500/30'
                : 'bg-[#192335] border-white/10 text-slate-400 hover:bg-[#223048] hover:text-slate-200'
            }`}
          >
            {isDcLocked || isOcLocked ? (
              <Lock className="w-3 h-3" />
            ) : (
              <Radio className="w-3.5 h-3.5" />
            )}
            <span>
              {isDcLocked
                ? '공격 자동 (DC 고정)'
                : isOcLocked
                  ? '공격 전담 (OC)'
                  : `공격 자동 진행 ${autoOffense ? 'ON' : 'OFF'}`}
            </span>
          </button>

          {/* Auto-Defense Toggle Switch (Locked ON for OC, Locked OFF for DC) */}
          <button
            type="button"
            role="switch"
            data-testid="auto-defense-toggle"
            aria-checked={autoDefense}
            aria-label="수비 자동 진행 ON/OFF"
            disabled={isOcLocked || isDcLocked}
            onClick={onToggleAutoDefense}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed ${
              autoDefense
                ? 'bg-sky-500/20 border-sky-400/70 text-sky-200 hover:bg-sky-500/30'
                : 'bg-[#192335] border-white/10 text-slate-400 hover:bg-[#223048] hover:text-slate-200'
            }`}
          >
            {isOcLocked || isDcLocked ? (
              <Lock className="w-3 h-3" />
            ) : (
              <FastForward className="w-3.5 h-3.5" />
            )}
            <span>
              {isOcLocked
                ? '수비 자동 (OC 고정)'
                : isDcLocked
                  ? '수비 전담 (DC)'
                  : `수비 자동 진행 ${autoDefense ? 'ON' : 'OFF'}`}
            </span>
          </button>

          {/* No-Huddle Toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={state.noHuddle}
            disabled={!canToggleNoHuddle}
            onClick={onToggleNoHuddle}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              state.noHuddle
                ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                : 'bg-[#192335] border-white/10 text-slate-300 hover:bg-[#223048]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>노허들 {state.noHuddle ? 'ON' : 'OFF'}</span>
          </button>

          {/* Timeout Button */}
          <button
            type="button"
            disabled={!canCallTimeout}
            onClick={onCallTimeout}
            className={`px-2.5 py-1.5 rounded-md text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              state.clockRunning && canCallTimeout
                ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/80 text-amber-200'
                : 'bg-[#192335] hover:bg-[#24324A] border-white/15 text-slate-100'
            }`}
          >
            <Timer className="w-3.5 h-3.5 text-amber-400" />
            <span>타임아웃 ({userTimeouts})</span>
          </button>
        </div>
      </div>

      {/* Active Coordinator Role + Weekly Gameplan Strip */}
      {(isOcLocked || isDcLocked) && state.phase !== 'FINAL' && (
        <div
          data-testid="coordinator-match-banner"
          className={`px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-xs ${
            isOcLocked
              ? 'bg-amber-950/35 border-amber-400/30 text-amber-200'
              : 'bg-sky-950/35 border-sky-400/30 text-sky-200'
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            <span>
              {isOcLocked
                ? '🎧 공격 코디네이터(OC) 전담 지휘 · 수비 자동 고정'
                : '🎧 수비 코디네이터(DC) 전담 지휘 · 공격 자동 고정'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono-num text-[11px]">
            {activeGameplanOpt && (
              <span className="text-emerald-300 font-bold">
                📋 {activeGameplanOpt.shortLabel} ({activeGameplanOpt.effectBadge})
              </span>
            )}
            {signatureMeta && (
              <span className="text-amber-300 font-bold">
                · {signatureMeta.shortLabel} 대기 중
              </span>
            )}
          </div>
        </div>
      )}

      {/* Full Sim-Cast (Auto-Offense + Auto-Defense) Broadcast Strip */}
      {isFullSimCast && state.phase !== 'FINAL' && (
        <div
          data-testid="full-simcast-banner"
          className="px-4 py-2 bg-gradient-to-r from-amber-500/15 via-sky-500/15 to-emerald-500/15 border-b border-amber-400/35 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <div className="flex items-center gap-2 font-bold text-amber-200">
            <Tv className="w-4 h-4 text-amber-300 shrink-0" />
            <span>SIM-CAST 완전 관전 모드</span>
            <span className="text-[11px] font-normal text-slate-300 hidden sm:inline">
              · OC &amp; DC가 전체 경기를 실시간 중계와 필드 맵으로 자동 진행합니다
            </span>
          </div>
          <button
            type="button"
            onClick={onTogglePauseOnClutch}
            className={`px-2.5 py-1 rounded text-[11px] font-bold border transition-colors cursor-pointer ${
              pauseOnClutch
                ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                : 'bg-slate-800/80 border-white/15 text-slate-300'
            }`}
          >
            클러치/2분 일시정지 {pauseOnClutch ? 'ON' : 'OFF'}
          </button>
        </div>
      )}

      {/* Collapsible Defensive Gameplan Coaching Settings Drawer */}
      {showGameplanPanel && (
        <div
          data-testid="defensive-gameplan-panel"
          className="px-4 py-3 bg-[#0D1421] border-b border-emerald-400/25 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              <span>수비 게임플랜 코칭 설정 (자동 수비 시 적용)</span>
            </div>
            <span className="text-[11px] font-mono-num font-semibold text-amber-300">
              코칭 보너스: DEF OVR +{GAMEPLAN_DEFENSE_BONUS}
            </span>
          </div>

          <div className="space-y-2">
            {GAMEPLAN_SITUATIONS.map((sit) => {
              const selected = defensiveGameplan[sit.key];
              return (
                <div
                  key={sit.key}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-1.5 border-t border-white/[0.06] first:border-t-0 first:pt-0"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100">
                      {sit.num} {sit.label}
                    </div>
                    <div className="text-[10px] text-slate-400">{sit.sub}</div>
                  </div>
                  <div
                    role="radiogroup"
                    aria-label={sit.label}
                    className="grid grid-cols-4 gap-1 shrink-0"
                  >
                    {DEFENSE_PLAYS.map((dp) => {
                      const active = selected === dp.id;
                      return (
                        <button
                          key={dp.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          data-testid={`gp-${sit.key}-${dp.id}`}
                          onClick={() =>
                            onChangeDefensiveGameplan({
                              ...defensiveGameplan,
                              [sit.key]: dp.id,
                            })
                          }
                          className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                              : 'bg-[#162032] border-white/[0.08] text-slate-400 hover:text-slate-200 hover:border-white/20'
                          }`}
                        >
                          {dp.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Real-Time Huddle Clock Progress Bar (Instant Skip Ready) */}
      {huddleInProgress && (
        <div
          data-testid="huddle-status-bar"
          className="px-4 py-1.5 bg-[#0D1522] border-b border-emerald-500/20 flex flex-col gap-1"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2 font-semibold text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>
                {state.noHuddle ? '노허들 신속 정렬 중' : '실시간 허들 진행 중'}
              </span>
              <span className="font-mono-num text-slate-300">
                ({state.huddleElapsedSeconds}s / {state.huddleMaxSeconds}s)
              </span>
            </div>
            <div className="font-mono-num text-amber-300 font-semibold">
              작전 클릭 시 남은 {remainingHuddleSeconds}s 즉시 차감 &amp; 스냅
            </div>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                state.noHuddle ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${huddleProgressPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Brief Clock-Skip Confirmation Bar when user skips huddle */}
      {!huddleInProgress && lastClockSkip && lastClockSkip.seconds > 0 && (
        <div
          data-testid="huddle-skip-banner"
          className="px-4 py-1 bg-amber-500/10 border-b border-amber-400/25 flex items-center justify-between text-[11px] font-mono-num text-amber-300"
        >
          <span>허들 대기 즉시 스킵 · 클락 동기화 완료</span>
          <span className="font-bold">-{lastClockSkip.seconds}초 차감</span>
        </div>
      )}

      {/* Active Momentum / 2-Min Clutch Tactical Banner */}
      {(userHasMomentum || clutchActive) && state.phase === 'REGULAR' && (
        <div className="px-4 py-1.5 bg-[#12192A] border-b border-white/[0.08] flex flex-wrap items-center gap-2 text-[11px]">
          {userHasMomentum && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-orange-500/20 border border-orange-400/60 text-orange-200 font-bold">
              🔥 MOMENTUM (+{MOMENTUM_OFFENSE_BONUS} OFF) · 이번 드라이브 공격력 강화
            </span>
          )}
          {clutchActive && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/60 text-cyan-200 font-bold">
              ⚡ 2-MIN CLUTCH · 노허들 페널티 면제 활성
            </span>
          )}
        </div>
      )}

      {/* Active NCAA CFB Overtime Tactical Strip */}
      {cfbOtBanner && state.phase !== 'FINAL' && (
        <div
          data-testid="playbook-cfb-ot-banner"
          className="px-4 py-2 bg-amber-500/15 border-b border-amber-400/45 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <span className="font-bold text-amber-200">
            {isCfbShootout ? '🔥' : '🏈'} {cfbOtBanner}
          </span>
          <span className="text-[11px] text-amber-100/85">
            {isCfbShootout
              ? '상대 3야드 라인(OPP 3)에서 단 1플레이 2포인트 컨버전 교대 승부!'
              : state.cfbOvertime?.otPeriod === 2
                ? '상대 25야드 라인 교대 공격 (시간 무제한 · TD 시 2PT 필수)'
                : '상대 25야드 라인 교대 공격 (시간 무제한 · 펀트 불가)'}
          </span>
        </div>
      )}

      {/* Play Buttons Area */}
      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
        {state.phase === 'FINAL' ? (
          <div className="py-10 text-center text-slate-400 text-sm my-auto">
            경기가 종료되었습니다. 경기 요약 창에서 재경기를 시작하거나 시즌 허브로 이동할 수 있습니다.
          </div>
        ) : isAutoOffenseRunning ? (
          /* OC Auto-Offense Active Drive Simulation Panel */
          <div
            data-testid="auto-offense-panel"
            className="my-auto rounded-lg bg-[#0F1724] border border-amber-400/40 p-5 flex flex-col gap-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2.5 text-xs font-bold text-amber-300">
                <div className="p-0.5 rounded bg-[#081229] border border-amber-400/60">
                  <CoachPixelPortrait role="OC" size={32} />
                </div>
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                <span>
                  {isFullSimCast
                    ? 'SIM-CAST 공격 진행 중 · OC 자동 작전 호출'
                    : '공격 자동 진행 ON · OC 자동 작전 호출 (0.5초 간격)'}
                </span>
              </div>
              <span className="font-mono-num text-xs font-semibold text-slate-300">
                {userTeam.abbr} ·{' '}
                {isUserPat
                  ? 'PAT 판단 중'
                  : `${formatDownAndDistance(state.down, state.yardsToGo, state.ballYard)} (${formatBallSpot(state.ballYard)})`}
              </span>
            </div>

            <div className="rounded-md bg-[#162032] border border-white/[0.07] px-3.5 py-3">
              <div className="text-[11px] text-amber-300/90 font-semibold">
                실시간 공격 중계 (4th 다운 펀트/필드골 자동 판단)
              </div>
              <div className="text-sm font-bold text-white mt-1">
                {state.logs[0]?.title ?? `${userTeam.name} 공격 드라이브 진행 중...`}
              </div>
              {state.logs[0]?.detail && (
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  {state.logs[0].detail}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!isDcLocked ? (
                <button
                  type="button"
                  onClick={onToggleAutoOffense}
                  className="px-3.5 py-2 rounded-md bg-[#1B2639] hover:bg-[#25344E] border border-white/15 text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  <span>수동 공격으로 직접 지휘</span>
                </button>
              ) : (
                <span className="px-3 py-1.5 rounded-md bg-sky-500/15 border border-sky-400/35 text-xs font-bold text-sky-200 inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>DC 직책 · 공격은 AI 코치가 자동 진행합니다</span>
                </span>
              )}

              {state.phase === 'REGULAR' && userTimeouts > 0 && (
                <button
                  type="button"
                  onClick={onCallTimeout}
                  className="px-3.5 py-2 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/60 text-xs font-semibold text-amber-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Timer className="w-3.5 h-3.5 text-amber-400" />
                  <span>타임아웃 ({userTimeouts})</span>
                </button>
              )}
            </div>
          </div>
        ) : isUserPat ? (
          /* PAT Selection after User Touchdown */
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-auto">
            <button
              type="button"
              disabled={isAnimating || isCfb2OtPatMandatory}
              onClick={() => onSelectPat('EXTRA_POINT')}
              className="text-left p-4 rounded-lg bg-[#192334] hover:bg-[#22314A] border border-emerald-400/40 hover:border-emerald-400 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-xs font-bold text-emerald-400">
                  [1] KICK · 33 YD
                </span>
                <span className="font-mono-num text-xs font-bold text-emerald-300">
                  {isCfb2OtPatMandatory ? '2OT 규정 불가' : '성공률 94%'}
                </span>
              </div>
              <div className="text-base font-bold text-white mt-1.5">
                엑스트라 포인트 (1점)
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {isCfb2OtPatMandatory
                  ? '대학 풋볼 2차 연장 규정상 터치다운 후 반드시 2포인트 컨버전을 시도해야 합니다.'
                  : '안정적인 33야드 킥으로 추가 1점을 확보합니다.'}
              </p>
            </button>

            <button
              type="button"
              disabled={isAnimating || state.twoPointConversionAllowed === false}
              onClick={() => onSelectPat('TWO_POINT')}
              className="text-left p-4 rounded-lg bg-[#192334] hover:bg-[#22314A] border border-amber-400/40 hover:border-amber-400 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-xs font-bold text-amber-400">
                  [2] CONVERSION · 2 YD
                </span>
                <span className="font-mono-num text-xs font-bold text-amber-300">
                  {state.twoPointConversionAllowed === false
                    ? '1994년 도입 예정'
                    : `성공률 ${twoPtRate}%`}
                </span>
              </div>
              <div className="text-base font-bold text-white mt-1.5">
                2포인트 컨버전 (2점)
              </div>
              <p className="text-xs text-slate-400 mt-1">
                {state.twoPointConversionAllowed === false
                  ? `${state.seasonYear ?? 1970}년 NFL 규정에서는 2포인트 컨버전이 허용되지 않습니다 (XP 전용).`
                  : '2야드 라인에서 단판 승부로 추가 2점을 노립니다.'}
              </p>
            </button>
          </div>
        ) : isAutoDefenseRunning ? (
          /* Auto-Defense Active Drive Simulation Panel */
          <div
            data-testid="auto-defense-panel"
            className="my-auto rounded-lg bg-[#0F1724] border border-sky-400/30 p-5 flex flex-col gap-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-sky-300">
                <span className="w-2 h-2 rounded-full bg-sky-400 animate-ping" />
                <span>수비 자동 진행 ON · 게임플랜 적용 (DEF +{GAMEPLAN_DEFENSE_BONUS})</span>
              </div>
              <span className="font-mono-num text-xs font-semibold text-slate-300">
                {oppTeam.abbr} ·{' '}
                {isAiPat
                  ? 'PAT 시도'
                  : `${formatDownAndDistance(state.down, state.yardsToGo, state.ballYard)} (${formatBallSpot(state.ballYard)})`}
              </span>
            </div>

            {!isAiPat && (
              <div
                data-testid="active-gameplan-call"
                className="rounded-md bg-emerald-500/10 border border-emerald-400/30 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <span className="text-emerald-200 font-semibold">
                  현재 호출 전술: {activeGameplanCall.situationLabel} →{' '}
                  <strong className="text-white">
                    {DEFENSE_LABEL_MAP[activeGameplanCall.play]}
                  </strong>
                </span>
                <span className="font-mono-num text-amber-300 font-bold">
                  DEF {userTeam.defenseRating} + {GAMEPLAN_DEFENSE_BONUS}
                </span>
              </div>
            )}

            <div className="rounded-md bg-[#162032] border border-white/[0.07] px-3.5 py-3">
              <div className="text-[11px] text-slate-400 font-semibold">
                최근 상대 공격 중계
              </div>
              <div className="text-sm font-bold text-white mt-1">
                {state.logs[0]?.title ?? `${oppTeam.name} 공격 드라이브 진행 중...`}
              </div>
              {state.logs[0]?.detail && (
                <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                  {state.logs[0].detail}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!isOcLocked ? (
                <button
                  type="button"
                  onClick={onToggleAutoDefense}
                  className="px-3.5 py-2 rounded-md bg-[#1B2639] hover:bg-[#25344E] border border-white/15 text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5 text-rose-400" />
                  <span>수동 수비로 전환</span>
                </button>
              ) : (
                <span className="px-3 py-1.5 rounded-md bg-amber-500/15 border border-amber-400/35 text-xs font-bold text-amber-200 inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>OC 직책 · 수비는 AI 코치가 자동 진행합니다</span>
                </span>
              )}

              {state.phase === 'REGULAR' && userTimeouts > 0 && (
                <button
                  type="button"
                  onClick={onCallTimeout}
                  className="px-3.5 py-2 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/60 text-xs font-semibold text-amber-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Timer className="w-3.5 h-3.5 text-amber-400" />
                  <span>수비 타임아웃으로 시계 정지 ({userTimeouts})</span>
                </button>
              )}
            </div>
          </div>
        ) : isAiPat ? (
          <div className="py-10 text-center text-slate-300 text-sm my-auto">
            {oppTeam.name} 추가 득점(PAT) 시도 중...
          </div>
        ) : isUserOffense ? (
          /* User Offense Playbook (Balanced 3-top + 2-bottom + 4th down special teams) */
          <div className="space-y-2.5 my-auto">
            {hcConsultPrompt && hcConsultPrompt.role === 'OC' && onResolveHcConsult && (
              <HcClutchConsultBox
                prompt={hcConsultPrompt}
                onChoose={onResolveHcConsult}
              />
            )}
            {signatureMeta &&
              signatureMeta.type === 'FLEA_FLICKER' &&
              onUseSignatureCall && (
                <button
                  type="button"
                  disabled={isAnimating}
                  data-testid="signature-call-btn"
                  onClick={onUseSignatureCall}
                  className="w-full text-left p-3 rounded-lg bg-gradient-to-r from-orange-950/75 via-amber-950/65 to-rose-950/75 hover:from-orange-900/80 hover:to-rose-900/80 border-2 border-amber-400/85 shadow-[0_0_18px_rgba(251,191,36,0.2)] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-mono-num font-extrabold text-amber-300">
                      <Flame className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                      <span>OC 시그니처 콜 · 1회 한정</span>
                    </div>
                    <div className="text-sm font-extrabold text-white mt-0.5">
                      🔥 {signatureMeta.label} 실행
                    </div>
                    <div className="text-[11px] text-amber-100/85 leading-snug">
                      {signatureMeta.description}
                    </div>
                  </div>
                  <span className="px-2.5 py-1.5 rounded bg-amber-400 text-slate-950 text-xs font-extrabold whitespace-nowrap shrink-0">
                    시그니처 콜!
                  </span>
                </button>
              )}
            {isAutoOffensePaused && (
              <div
                data-testid="auto-offense-paused-banner"
                className="rounded-lg bg-amber-500/15 border border-amber-400/60 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
              >
                <div className="text-xs font-semibold text-amber-200">
                  {autoOffensePausedReason === 'CLUTCH_MOMENT'
                    ? '⚡ 4쿼터 클러치 승부처 — 공격 자동 진행 일시 정지 (직접 호출하거나 재개 가능)'
                    : autoOffensePausedReason === 'TWO_MINUTE_WARNING'
                      ? '⏱ 2-Minute Warning 도달 — 공격 자동 진행 일시 정지됨'
                      : '쿼터 종료 — 공격 자동 진행 일시 정지됨'}
                </div>
                <button
                  type="button"
                  data-testid="resume-auto-offense-btn"
                  onClick={onResumeAutoOffense}
                  className="px-3 py-1.5 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>공격 자동 진행 계속하기</span>
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {OFFENSE_PLAYS.slice(0, 3).map((play) => {
                const recogRisk = isPlayAtRecognitionRisk(recentUserPlays, play.id);
                return (
                  <button
                    key={play.id}
                    type="button"
                    disabled={isAnimating}
                    data-testid={`offense-play-${play.id}`}
                    onClick={() => onSelectOffense(play.id)}
                    className={`group text-left p-3 rounded-lg border transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      recogRisk
                        ? 'bg-rose-950/30 hover:bg-rose-950/45 border-rose-400/60 hover:border-rose-300'
                        : 'bg-[#182132] hover:bg-[#212E46] border-white/[0.08] hover:border-sky-400/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-[11px] font-bold text-slate-400 group-hover:text-sky-300">
                        [{play.keyNum}] {play.tag}
                      </span>
                      {recogRisk ? (
                        <span
                          data-testid={`recog-warn-${play.id}`}
                          className="text-[10px] font-bold text-rose-300"
                        >
                          간파 주의
                        </span>
                      ) : (
                        huddleInProgress && (
                          <span className="text-[10px] font-mono-num text-amber-300/90">
                            -{remainingHuddleSeconds}s
                          </span>
                        )
                      )}
                    </div>
                    <div className="text-sm font-bold text-white mt-0.5 whitespace-nowrap">
                      {play.label}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                      {recogRisk
                        ? '최근 반복 호출됨 — AI 수비 간파 시 성공률 -20%'
                        : play.hint}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {OFFENSE_PLAYS.slice(3, 5).map((play) => {
                const recogRisk = isPlayAtRecognitionRisk(recentUserPlays, play.id);
                return (
                  <button
                    key={play.id}
                    type="button"
                    disabled={isAnimating}
                    data-testid={`offense-play-${play.id}`}
                    onClick={() => onSelectOffense(play.id)}
                    className={`group text-left p-3 rounded-lg border transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      recogRisk
                        ? 'bg-rose-950/30 hover:bg-rose-950/45 border-rose-400/60 hover:border-rose-300'
                        : 'bg-[#182132] hover:bg-[#212E46] border-white/[0.08] hover:border-sky-400/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-[11px] font-bold text-slate-400 group-hover:text-sky-300">
                        [{play.keyNum}] {play.tag}
                      </span>
                      {recogRisk ? (
                        <span
                          data-testid={`recog-warn-${play.id}`}
                          className="text-[10px] font-bold text-rose-300"
                        >
                          간파 주의
                        </span>
                      ) : (
                        huddleInProgress && (
                          <span className="text-[10px] font-mono-num text-amber-300/90">
                            -{remainingHuddleSeconds}s
                          </span>
                        )
                      )}
                    </div>
                    <div className="text-sm font-bold text-white mt-0.5 whitespace-nowrap">
                      {play.label}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                      {recogRisk
                        ? '최근 반복 호출됨 — AI 수비 간파 시 성공률 -20%'
                        : play.hint}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* 4th Down or Q2/Q4 <=2:00 Special Teams Row */}
            {showSpecialTeams && (
              <div
                data-testid="special-teams-row"
                className="pt-2.5 border-t border-white/[0.08]"
              >
                <div className="text-[11px] font-bold text-amber-400 mb-2">
                  {isFourthDown
                    ? '4TH DOWN 스페셜 팀 작전 활성화'
                    : `${state.quarter}Q 2분 이내 — 스페셜 팀 작전 조기 활성화 (펀트 · 필드골 가능)`}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isAnimating || isCfbOt}
                    onClick={() => onSelectOffense('PUNT')}
                    className="text-left p-3 rounded-lg border transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-[#1C2434] hover:bg-[#263147] border-amber-400/35 hover:border-amber-400"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono-num text-[11px] font-bold text-amber-300">
                        [6] SPECIAL TEAMS
                      </span>
                      <span className="font-mono-num text-[11px] text-slate-400">
                        {isCfbOt ? '대학 연장 불가' : '38~54 YD'}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-white mt-1">펀트</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {isCfbOt
                        ? '대학 연장전(OPP 25)에서는 펀트를 선택할 수 없습니다'
                        : '상대 진영 깊숙이 공을 차 보내며 공수 교대'}
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={isAnimating}
                    onClick={() => onSelectOffense('FIELD_GOAL')}
                    className="text-left p-3 rounded-lg border transition-all cursor-pointer disabled:opacity-45 bg-[#1C2434] hover:bg-[#263147] border-emerald-400/40 hover:border-emerald-400"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono-num text-[11px] font-bold text-emerald-300">
                        [7] FIELD GOAL (+3)
                      </span>
                      <span className="font-mono-num text-xs font-bold text-emerald-300">
                        {fgInfo.distance}YD · 성공률 {fgInfo.successRate}%
                      </span>
                    </div>
                    <div className="text-sm font-bold text-white mt-1 flex items-center gap-2">
                      <span>필드골 시도 ({fgInfo.distance}야드)</span>
                      {fgInfo.weatherPenaltyApplied && (
                        <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200">
                          {state.weather.shortLabel} -15%
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      성공 시 3점 득점 · 실패 시 킥 지점에서 공격권 이양
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* User Defense Playbook (4 plays, plus optional Auto-Defense Paused Resume Banner) */
          <div className="space-y-3 my-auto">
            {hcConsultPrompt && hcConsultPrompt.role === 'DC' && onResolveHcConsult && (
              <HcClutchConsultBox
                prompt={hcConsultPrompt}
                onChoose={onResolveHcConsult}
              />
            )}
            {signatureMeta &&
              signatureMeta.type === 'DISGUISED_BLITZ' &&
              onUseSignatureCall && (
                <button
                  type="button"
                  disabled={isAnimating}
                  data-testid="signature-call-btn"
                  onClick={onUseSignatureCall}
                  className="w-full text-left p-3 rounded-lg bg-gradient-to-r from-sky-950/80 via-indigo-950/75 to-cyan-950/80 hover:from-sky-900/85 hover:to-cyan-900/85 border-2 border-cyan-400/85 shadow-[0_0_18px_rgba(34,211,238,0.2)] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-mono-num font-extrabold text-cyan-300">
                      <Zap className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span>DC 시그니처 콜 · 1회 한정</span>
                    </div>
                    <div className="text-sm font-extrabold text-white mt-0.5">
                      ⚡ {signatureMeta.label} 실행
                    </div>
                    <div className="text-[11px] text-cyan-100/85 leading-snug">
                      {signatureMeta.description}
                    </div>
                  </div>
                  <span className="px-2.5 py-1.5 rounded bg-cyan-400 text-slate-950 text-xs font-extrabold whitespace-nowrap shrink-0">
                    위장 블리츠!
                  </span>
                </button>
              )}
            {isAutoDefensePaused && (
              <div
                data-testid="auto-defense-paused-banner"
                className="rounded-lg bg-amber-500/10 border border-amber-400/50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
              >
                <div className="text-xs font-semibold text-amber-200">
                  {autoDefensePausedReason === 'TWO_MINUTE_WARNING'
                    ? '2-Minute Warning 도달 — 수비 자동 진행 일시 정지됨'
                    : '쿼터 종료 — 수비 자동 진행 일시 정지됨'}
                </div>
                <button
                  type="button"
                  onClick={onResumeAutoDefense}
                  className="px-3 py-1.5 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>수비 자동 진행 계속하기</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {DEFENSE_PLAYS.map((play) => (
                <button
                  key={play.id}
                  type="button"
                  disabled={isAnimating}
                  onClick={() => onSelectDefense(play.id)}
                  className="group text-left p-4 rounded-lg border transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed bg-[#182132] hover:bg-[#232D42] border-white/[0.08] hover:border-rose-400/60"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[11px] font-bold text-slate-400 group-hover:text-rose-300">
                      [{play.keyNum}] {play.tag}
                    </span>
                    {huddleInProgress && (
                      <span className="text-[10px] font-mono-num text-amber-300/90">
                        -{remainingHuddleSeconds}s
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-bold text-white mt-1 whitespace-nowrap">
                    {play.label}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                    {play.hint}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quiet Single-Line Keyboard Hint */}
        <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-slate-500">
          <span>
            단축키: 1~{showSpecialTeams ? '7' : isUserOffense ? '5' : '4'} 작전 실행 · Esc 박스스코어
          </span>
          <span className="font-mono-num">
            {DIFFICULTY_PROFILES[difficulty].labelEn} · {userTeam.abbr} OFF{' '}
            {userTeam.offenseRating} / DEF {userTeam.defenseRating}
            {autoDefense ? ` (+${GAMEPLAN_DEFENSE_BONUS} GP)` : ''}
          </span>
        </div>
      </div>
    </section>
  );
}
