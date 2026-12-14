import { Volume2, VolumeX, BarChart3, RotateCcw, Trophy, FastForward } from 'lucide-react';
import {
  formatBallSpot,
  formatClock,
  formatDownAndDistance,
  formatQuarter,
  isTwoMinuteClutchActive,
} from '../engine/simulator';
import {
  evaluateCrowdNoiseStatus,
  getHalftimeAdjustmentMeta,
  isDivisionRivalryMatchup,
  type HalftimeAdjustmentId,
} from '../engine/halftimeAndInjury';
import {
  MATCH_SPEED_OPTIONS,
  type MatchSpeedMultiplier,
} from '../engine/matchSpeedAndSkip';
import { formatApRank } from '../engine/cfbSeason';
import { getCfbOvertimeBannerLabel } from '../engine/cfbOvertime';
import type { MatchState } from '../engine/types';

interface ScoreboardProps {
  state: MatchState;
  muted: boolean;
  clockSkipFeedback?: { seconds: number; key: number } | null;
  matchSpeed?: MatchSpeedMultiplier;
  onChangeMatchSpeed?: (speed: MatchSpeedMultiplier) => void;
  onRequestSkipMatch?: () => void;
  halftimeAdjustment?: HalftimeAdjustmentId | null;
  userFanSupport?: number;
  onToggleMute: () => void;
  onOpenBoxScore: () => void;
  onExitMatch: () => void;
}

function TimeoutBars({
  remaining,
  maxCount,
  teamAbbr,
}: {
  remaining: number;
  maxCount: number;
  teamAbbr: string;
}) {
  return (
    <div
      className="flex items-center gap-1"
      aria-label={`${teamAbbr} 잔여 타임아웃 ${remaining}개`}
      title={`잔여 타임아웃 ${remaining}/${maxCount}`}
    >
      {Array.from({ length: maxCount }).map((_, idx) => (
        <span
          key={idx}
          className={`h-1.5 w-5 rounded-[2px] transition-colors ${
            idx < remaining ? 'bg-amber-400' : 'bg-slate-700/80'
          }`}
        />
      ))}
    </div>
  );
}

export function Scoreboard({
  state,
  muted,
  clockSkipFeedback,
  matchSpeed = 1,
  onChangeMatchSpeed,
  onRequestSkipMatch,
  halftimeAdjustment = null,
  userFanSupport = 65,
  onToggleMute,
  onOpenBoxScore,
  onExitMatch,
}: ScoreboardProps) {
  const isCfbMatch = Boolean(state.isCfbMatch);
  const isCfbOt = Boolean(state.cfbOvertime?.active);
  const isCfbShootout = Boolean(isCfbOt && state.cfbOvertime?.isTwoPointShootout);
  const cfbOtBanner = getCfbOvertimeBannerLabel(state.cfbOvertime);
  const maxTimeouts = isCfbOt ? 1 : state.overtime.active ? 2 : 3;

  const downDistance =
    state.phase === 'PAT'
      ? isCfbOt && (state.cfbOvertime?.otPeriod ?? 1) >= 2
        ? '2PT 필수 (2OT)'
        : 'PAT (추가 득점)'
      : state.phase === 'FINAL'
        ? 'FINAL'
        : isCfbShootout
          ? '2PT TRY (단판)'
          : formatDownAndDistance(state.down, state.yardsToGo, state.ballYard);

  const ballSpotText =
    state.phase === 'PAT'
      ? 'OPP 2'
      : state.phase === 'FINAL'
        ? '경기 종료'
        : isCfbShootout
          ? 'OPP 3'
          : formatBallSpot(state.ballYard);

  const quarterText =
    isCfbOt && state.cfbOvertime
      ? state.cfbOvertime.otPeriod <= 1
        ? 'OT'
        : `${state.cfbOvertime.otPeriod}OT`
      : formatQuarter(state.quarter);

  const isUserAway = state.userSide === 'away';
  const isSuperBowl = Boolean(state.isSuperBowl);
  const isPlayoff = Boolean(state.isPlayoff);
  const isSeason = state.mode === 'season' && (Boolean(state.seasonWeek) || isPlayoff);
  const clutchActive = !isCfbOt && isTwoMinuteClutchActive(state);
  const isDivisionRivalry =
    !isCfbMatch && isDivisionRivalryMatchup(state.homeTeam, state.awayTeam);
  const crowdNoise = evaluateCrowdNoiseStatus({
    state,
    userFanSupport,
    isDivisionRivalry,
  });
  const awayApLabel = isCfbMatch ? formatApRank(state.awayApRank ?? null) : null;
  const homeApLabel = isCfbMatch ? formatApRank(state.homeApRank ?? null) : null;
  const halftimeMeta =
    state.quarter >= 3 ? getHalftimeAdjustmentMeta(halftimeAdjustment) : null;
  const momentumTeam =
    state.momentumSide === 'home'
      ? state.homeTeam
      : state.momentumSide === 'away'
        ? state.awayTeam
        : null;

  const weatherBadgeClass =
    state.weather.type === 'SNOW'
      ? 'bg-sky-400/15 border-sky-300/60 text-sky-200'
      : state.weather.type === 'RAIN'
        ? 'bg-blue-500/15 border-blue-400/55 text-blue-200'
        : state.weather.type === 'WINDY'
          ? 'bg-amber-500/15 border-amber-400/55 text-amber-200'
          : state.weather.type === 'DOME'
            ? 'bg-indigo-500/15 border-indigo-400/40 text-indigo-200'
            : 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200';

  return (
    <header
      aria-label="경기 스코어보드"
      data-testid="match-scoreboard"
      data-superbowl={isSuperBowl ? 'true' : 'false'}
      className={
        isSuperBowl
          ? 'bg-gradient-to-r from-[#1A1508] via-[#151A28] to-[#1A1508] border-b-2 border-yellow-400/75 px-3 sm:px-5 py-2.5 shadow-[0_4px_24px_rgba(250,204,21,0.12)]'
          : 'bg-[#111927] border-b border-white/[0.09] px-3 sm:px-5 py-2.5'
      }
    >
      <div className="max-w-[1440px] mx-auto space-y-2">
        {/* Top Stadium Weather, Super Bowl Crest & Live Situational Modifiers Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            {isSuperBowl && (
              <span
                data-testid="superbowl-scoreboard-crest"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-gradient-to-r from-yellow-400/25 via-amber-300/25 to-yellow-500/25 border border-yellow-400/80 text-yellow-200 font-display text-xs font-extrabold tracking-widest uppercase shadow-[0_0_12px_rgba(250,204,21,0.3)]"
              >
                <Trophy className="w-3.5 h-3.5 text-yellow-300" />
                <span>SUPER BOWL {state.superBowlRoman ?? 'LXI'} · CHAMPIONSHIP</span>
              </span>
            )}

            <span
              data-testid="weather-badge"
              title={
                state.weather.isBadWeather
                  ? '악천후 효과: 40야드 이상 FG 성공률 -15%, 딥 패스 성공률 -12%, 러싱 전진 보너스'
                  : `${state.weather.stadiumName} · 쾌적한 경기 환경`
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border font-semibold ${weatherBadgeClass}`}
            >
              <span>{state.weather.icon}</span>
              <span>{state.weather.label}</span>
              <span className="opacity-70">·</span>
              <span className="font-mono-num">{state.weather.tempF}°F</span>
              {state.weather.windMph > 0 && (
                <span className="font-mono-num text-[10px] opacity-85">
                  ({state.weather.windMph}mph)
                </span>
              )}
              <span className="hidden md:inline opacity-65 font-normal">
                · {state.weather.stadiumName}
              </span>
            </span>

            {isCfbMatch && state.cfbGameBadge && (
              <span
                data-testid="cfb-game-badge"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/70 text-emerald-200 font-mono-num text-[11px] font-extrabold"
              >
                <span>🎓 {state.cfbGameBadge}</span>
              </span>
            )}

            {isCfbMatch && state.cfbIsCampusGameday && (
              <span
                data-testid="cfb-campus-gameday-badge"
                title="전국 Top 10 빅매치! 캠퍼스 게임데이 중계 효과로 홈 관중 소음이 극대화되어 2nd~4th 다운 및 노허들 페널티가 강화됩니다."
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/80 text-cyan-200 font-mono-num text-[11px] font-extrabold shadow-[0_0_12px_rgba(34,211,238,0.28)]"
              >
                <span>📺 CAMPUS GAMEDAY</span>
              </span>
            )}

            {isCfbMatch && state.cfbRivalryName && (
              <span
                data-testid="cfb-rivalry-badge"
                title={
                  state.cfbRivalryTrophy
                    ? `${state.cfbRivalryName} (${state.cfbRivalryTrophy}) · 언더독 접전 보정 적용 · 승리 시 트로피 수집 & 팬 민심 +12%`
                    : `${state.cfbRivalryName} · 언더독 접전 보정 적용`
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/75 text-rose-200 font-mono-num text-[11px] font-extrabold"
              >
                <span>🏆 {state.cfbRivalryName.toUpperCase()}</span>
              </span>
            )}

            {cfbOtBanner && state.phase !== 'FINAL' && (
              <span
                data-testid="cfb-ot-badge"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-amber-500/25 border border-amber-400/80 text-amber-200 font-mono-num text-[11px] font-extrabold"
              >
                <span>{isCfbShootout ? '🔥' : '🏈'} {cfbOtBanner}</span>
              </span>
            )}

            {isDivisionRivalry && (
              <span
                data-testid="division-rivalry-badge"
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/70 text-rose-200 font-mono-num text-[11px] font-extrabold"
              >
                <span>⚔️ DIVISION RIVALRY</span>
              </span>
            )}

            {state.weather.isBadWeather && (
              <span className="hidden xl:inline-flex items-center gap-1 text-[10px] text-slate-400 font-mono-num">
                40+YD FG -15% · 딥패스 -12% · 러싱 보너스
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {crowdNoise.active && (
              <span
                data-testid="crowd-noise-badge"
                title={
                  state.cfbIsCampusGameday
                    ? `${crowdNoise.reasonLabel} — 2nd/3rd/4th 다운 및 노허들 시 폴스 스타트 · 패스 미스 위험 극대화!`
                    : `${crowdNoise.reasonLabel} — 3rd/4th 다운 및 노허들 시 폴스 스타트 · 패스 미스 위험 증가`
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border font-mono-num text-[11px] font-bold ${
                  crowdNoise.isHighRiskSnap
                    ? 'bg-orange-500/30 border-orange-400 text-orange-100 shadow-[0_0_12px_rgba(249,115,22,0.4)]'
                    : 'bg-orange-500/15 border-orange-400/55 text-orange-200'
                }`}
              >
                <span>🔊 CROWD NOISE</span>
                <span className="hidden sm:inline text-[10px] opacity-90">
                  {crowdNoise.isHighRiskSnap
                    ? state.cfbIsCampusGameday
                      ? '2nd~4th·노허들 초고음량!'
                      : '3rd/4th·노허들 위험!'
                    : crowdNoise.reasonLabel}
                </span>
              </span>
            )}

            {halftimeMeta && state.phase !== 'FINAL' && (
              <span
                data-testid="active-halftime-badge"
                title={`${halftimeMeta.titleKo}: ${halftimeMeta.buffSummary}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/50 text-sky-200 font-mono-num text-[11px] font-bold"
              >
                <span>후반전 지시: {halftimeMeta.shortBadge}</span>
              </span>
            )}

            {momentumTeam && state.phase !== 'FINAL' && (
              <span
                data-testid="momentum-badge"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-orange-500/20 border border-orange-400/80 text-orange-200 font-mono-num text-[11px] font-bold shadow-[0_0_12px_rgba(251,146,60,0.3)]"
              >
                <span>🔥 MOMENTUM (+3 OFF)</span>
                <span className="text-orange-300/90">· {momentumTeam.abbr}</span>
              </span>
            )}

            {clutchActive && (
              <span
                data-testid="clutch-badge"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/80 text-cyan-200 font-mono-num text-[11px] font-bold shadow-[0_0_12px_rgba(34,211,238,0.3)]"
              >
                <span>⚡ 2-MIN CLUTCH</span>
                <span className="hidden sm:inline text-[10px] text-cyan-300/90">
                  노허들 페널티 면제
                </span>
              </span>
            )}
          </div>
        </div>

        {/* Main Broadcast Scorebug Row */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
          {/* Left/Center Broadcast Scorebug */}
          <div className="flex flex-wrap items-center justify-between lg:justify-start gap-2 sm:gap-3 flex-1">
            {/* Away Team Block */}
            <div
              className={`flex items-center gap-2.5 sm:gap-3 px-3 py-1.5 rounded-md border transition-colors ${
                state.possession === 'away' && state.phase !== 'FINAL'
                  ? isSuperBowl
                    ? 'bg-[#211C0E] border-yellow-400/85'
                    : 'bg-[#192336] border-amber-400/70'
                  : isSuperBowl
                    ? 'bg-[#12131A] border-yellow-500/25'
                    : 'bg-[#0D131F] border-white/[0.07]'
              }`}
            >
              <div
                className="w-10 h-9 rounded flex items-center justify-center font-display text-base font-extrabold text-white shrink-0 border"
                style={{
                  backgroundColor: state.awayTeam.primaryColor,
                  borderColor: state.awayTeam.secondaryColor,
                }}
              >
                {state.awayTeam.abbr}
              </div>
              <div className="min-w-[82px]">
                <div className="flex items-center gap-1.5">
                  {awayApLabel && (
                    <span
                      data-testid="away-ap-rank"
                      className={`text-[11px] font-mono-num font-extrabold ${
                        state.awayApRank ? 'text-amber-300' : 'text-slate-400'
                      }`}
                    >
                      {awayApLabel}
                    </span>
                  )}
                  <span className="text-xs font-bold text-slate-200 whitespace-nowrap">
                    {isCfbMatch ? state.awayTeam.city : state.awayTeam.nickname}
                  </span>
                  <span
                    className={`text-[10px] font-mono-num ${
                      isUserAway ? 'text-amber-300/90 font-semibold' : 'text-slate-500'
                    }`}
                  >
                    {isUserAway ? 'MY' : 'AWAY'}
                  </span>
                  {state.possession === 'away' && state.phase !== 'FINAL' && (
                    <span
                      className="text-[10px] font-bold text-amber-400"
                      title="공격권 보유"
                    >
                      ● OFF
                    </span>
                  )}
                </div>
                <div className="mt-1">
                  <TimeoutBars
                    remaining={state.awayTimeouts}
                    maxCount={maxTimeouts}
                    teamAbbr={state.awayTeam.abbr}
                  />
                </div>
              </div>
              <div
                data-testid="away-score"
                className="font-display text-3xl font-extrabold text-white tabular-nums leading-none pl-1"
              >
                {state.awayScore}
              </div>
            </div>

            {/* Center Quarter / Clock / Down & Ball Spot */}
            <div
              className={`flex items-center bg-[#0B1018] rounded-md divide-x ${
                isSuperBowl
                  ? 'border border-yellow-400/55 divide-yellow-400/20'
                  : 'border border-white/10 divide-white/10'
              }`}
            >
              <div className="px-3 py-1.5 text-center">
                <div
                  className={`text-[10px] font-semibold leading-none whitespace-nowrap ${
                    isSuperBowl ? 'text-yellow-300 font-bold' : 'text-slate-400'
                  }`}
                >
                  {isSuperBowl
                    ? `SB ${state.superBowlRoman ?? 'LXI'}`
                    : isPlayoff
                      ? state.playoffRoundLabel ?? 'PLAYOFFS'
                      : isSeason
                        ? `WK ${state.seasonWeek}`
                        : 'QUARTER'}
                </div>
                <div
                  data-testid="quarter-display"
                  className="font-display text-xl font-extrabold text-amber-400 leading-tight mt-0.5 tabular-nums"
                >
                  {quarterText}
                </div>
              </div>

              <div className="px-3.5 py-1.5 text-center min-w-[100px]">
                <div
                  data-testid="clock-status"
                  className={`text-[10px] font-semibold leading-none inline-flex items-center justify-center gap-1 ${
                    isCfbOt
                      ? 'text-amber-300'
                      : clockSkipFeedback
                        ? 'text-amber-300'
                        : state.clockRunning
                          ? 'text-emerald-400'
                          : 'text-slate-400'
                  }`}
                >
                  {isCfbOt ? (
                    <span>NCAA OT</span>
                  ) : clockSkipFeedback ? (
                    <span data-testid="clock-skip-indicator">
                      -{clockSkipFeedback.seconds}s SKIP
                    </span>
                  ) : (
                    <>
                      {state.clockRunning && (
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      )}
                      <span>{state.clockRunning ? 'CLOCK RUN' : 'CLOCK STOP'}</span>
                    </>
                  )}
                </div>
                <div
                  data-testid="clock-display"
                  className={`font-mono-num text-lg font-bold leading-tight mt-0.5 transition-colors ${
                    isCfbOt
                      ? 'text-amber-300'
                      : clockSkipFeedback
                        ? 'text-amber-300'
                        : state.clockRunning
                          ? 'text-emerald-300'
                          : 'text-white'
                  }`}
                >
                  {isCfbOt ? 'UNTIMED' : formatClock(state.clockSeconds)}
                </div>
              </div>

              <div className="px-3.5 py-1.5 text-center min-w-[104px]">
                <div className="text-[10px] font-semibold text-slate-400 leading-none">
                  DOWN &amp; DIST
                </div>
                <div
                  data-testid="down-display"
                  className="font-mono-num text-sm sm:text-base font-bold text-sky-300 leading-tight mt-0.5 whitespace-nowrap"
                >
                  {downDistance}
                </div>
              </div>

              <div className="px-3 py-1.5 text-center min-w-[82px]">
                <div className="text-[10px] font-semibold text-slate-400 leading-none">
                  BALL ON
                </div>
                <div
                  data-testid="ball-spot-display"
                  className="font-mono-num text-sm sm:text-base font-bold text-slate-100 leading-tight mt-0.5 whitespace-nowrap"
                >
                  {ballSpotText}
                </div>
              </div>
            </div>

            {/* Home Team Block */}
            <div
              className={`flex items-center gap-2.5 sm:gap-3 px-3 py-1.5 rounded-md border transition-colors ${
                state.possession === 'home' && state.phase !== 'FINAL'
                  ? isSuperBowl
                    ? 'bg-[#211C0E] border-yellow-400/85'
                    : 'bg-[#192336] border-amber-400/70'
                  : isSuperBowl
                    ? 'bg-[#12131A] border-yellow-500/25'
                    : 'bg-[#0D131F] border-white/[0.07]'
              }`}
            >
              <div
                data-testid="home-score"
                className="font-display text-3xl font-extrabold text-white tabular-nums leading-none pr-1"
              >
                {state.homeScore}
              </div>
              <div className="min-w-[82px] text-right">
                <div className="flex items-center justify-end gap-1.5">
                  {state.possession === 'home' && state.phase !== 'FINAL' && (
                    <span
                      className="text-[10px] font-bold text-amber-400"
                      title="공격권 보유"
                    >
                      OFF ●
                    </span>
                  )}
                  <span
                    className={`text-[10px] font-mono-num ${
                      !isUserAway ? 'text-amber-300/90 font-semibold' : 'text-slate-500'
                    }`}
                  >
                    {!isUserAway ? 'MY' : 'HOME'}
                  </span>
                  {homeApLabel && (
                    <span
                      data-testid="home-ap-rank"
                      className={`text-[11px] font-mono-num font-extrabold ${
                        state.homeApRank ? 'text-amber-300' : 'text-slate-400'
                      }`}
                    >
                      {homeApLabel}
                    </span>
                  )}
                  <span className="text-xs font-bold text-slate-200 whitespace-nowrap">
                    {isCfbMatch ? state.homeTeam.city : state.homeTeam.nickname}
                  </span>
                </div>
                <div className="mt-1 flex justify-end">
                  <TimeoutBars
                    remaining={state.homeTimeouts}
                    maxCount={maxTimeouts}
                    teamAbbr={state.homeTeam.abbr}
                  />
                </div>
              </div>
              <div
                className="w-10 h-9 rounded flex items-center justify-center font-display text-base font-extrabold text-white shrink-0 border"
                style={{
                  backgroundColor: state.homeTeam.primaryColor,
                  borderColor: state.homeTeam.secondaryColor,
                }}
              >
                {state.homeTeam.abbr}
              </div>
            </div>
          </div>

          {/* Utility Buttons: Speed Toggle, Skip to End, Box Score, Sound & Exit */}
          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 shrink-0">
            {onChangeMatchSpeed && (
              <div
                data-testid="match-speed-control"
                role="group"
                aria-label="경기 진행 속도 배속"
                className="inline-flex items-center h-9 rounded-md bg-[#0B1018] border border-white/15 p-0.5 font-mono-num text-[11px]"
              >
                <span className="px-1.5 text-slate-400 hidden sm:inline">속도</span>
                {MATCH_SPEED_OPTIONS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    tabIndex={-1}
                    data-testid={`speed-btn-x${spd}`}
                    aria-pressed={matchSpeed === spd}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onChangeMatchSpeed(spd);
                    }}
                    className={`px-2 h-7 rounded text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      matchSpeed === spd
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    x{spd}
                  </button>
                ))}
              </div>
            )}

            {onRequestSkipMatch && state.phase !== 'FINAL' && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="skip-match-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRequestSkipMatch();
                }}
                aria-label="경기 스킵하고 결과 보기"
                className="px-2.5 h-9 rounded-md bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/45 inline-flex items-center gap-1.5 text-xs font-bold text-rose-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>경기 스킵</span>
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenBoxScore();
              }}
              aria-label="팀 박스스코어 보기"
              className="px-3 h-9 rounded-md bg-[#1C283D] hover:bg-[#263654] border border-amber-400/40 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>박스스코어</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="sound-toggle-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? '효과음 켜기' : '효과음 끄기'}
              title={muted ? '효과음 켜기 (Web Audio API)' : '효과음 끄기 (Web Audio API)'}
              className={`px-2.5 h-9 rounded-md border inline-flex items-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                muted
                  ? 'bg-[#182234] hover:bg-[#23314A] border-white/10 text-slate-400'
                  : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/40 text-emerald-200'
              }`}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{muted ? '음소거' : '사운드'}</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onExitMatch();
              }}
              aria-label={isSeason ? '시즌 허브로 돌아가기' : '팀 선택 화면으로 이동'}
              className="px-3 h-9 rounded-md bg-[#182234] hover:bg-[#23314A] border border-white/10 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isSeason ? '시즌 허브' : '팀 변경'}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
