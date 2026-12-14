import React, { useMemo } from 'react';
import { BarChart3, Crown, RotateCcw, Star, X } from 'lucide-react';
import {
  getPlayoffRoundLabel,
  getSuperBowlRoman,
  type PostseasonState,
} from '../../engine/playoffs';
import {
  formatRecord,
  getSeasonEraRules,
  getSeasonTeam,
  type FranchiseSeasonState,
  type TeamStanding,
} from '../../engine/season';
import type { BoxScoreSnapshot } from '../../engine/types';

interface SuperBowlCelebrationModalProps {
  season: FranchiseSeasonState;
  postseason: PostseasonState;
  standings: Record<string, TeamStanding>;
  onOpenSuperBowlBoxScore: (boxScore: BoxScoreSnapshot, subtitle: string) => void;
  onClose: () => void;
  onStartNewSeason: () => void;
}

function buildSuperBowlConfetti(primary: string, secondary: string) {
  const palette = [primary, secondary, primary, '#FACC15', secondary, '#E2E8F0'];
  return Array.from({ length: 38 }, (_, i) => {
    const seed = (i * 31 + 17) % 100;
    const isStreamer = i % 3 === 0;
    return {
      id: i,
      leftPct: ((i * 25.3 + 4) % 95) + 2,
      widthPx: isStreamer ? 6 : 8 + (seed % 5),
      heightPx: isStreamer ? 22 + (seed % 14) : 10 + (seed % 6),
      durationSec: 3.2 + ((i * 17) % 24) / 10,
      delaySec: -(((i * 11) % 34) / 10),
      swayPx: (i % 2 === 0 ? 1 : -1) * (16 + (seed % 26)),
      color: palette[i % palette.length],
    };
  });
}

/** Custom metallic Vince Lombardi-style Championship Trophy SVG */
function VinceLombardiTrophySvg({ superBowlRoman }: { superBowlRoman: string }) {
  return (
    <svg
      viewBox="0 0 120 190"
      className="w-24 h-36 sm:w-28 sm:h-44 drop-shadow-[0_12px_28px_rgba(248,250,252,0.22)] shrink-0"
      role="img"
      aria-label="빈스 롬바르디 스타일 슈퍼볼 트로피"
    >
      <defs>
        <linearGradient id="lombardi-silver-main" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#94A3B8" />
          <stop offset="28%" stopColor="#F8FAFC" />
          <stop offset="52%" stopColor="#E2E8F0" />
          <stop offset="78%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id="lombardi-silver-facet" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#64748B" />
        </linearGradient>
        <linearGradient id="lombardi-ball" x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="32%" stopColor="#E2E8F0" />
          <stop offset="68%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <linearGradient id="lombardi-gold" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#B45309" />
          <stop offset="50%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>

      {/* Subtle Championship Pedestal Shadow */}
      <ellipse cx="60" cy="180" rx="34" ry="5" fill="rgba(15, 23, 42, 0.7)" />

      {/* Three-sided tapered silver pedestal */}
      <polygon
        points="48,74 60,72 60,174 28,174"
        fill="url(#lombardi-silver-main)"
        stroke="#E2E8F0"
        strokeWidth="0.7"
      />
      <polygon
        points="60,72 72,74 92,174 60,174"
        fill="url(#lombardi-silver-facet)"
        stroke="#94A3B8"
        strokeWidth="0.7"
      />

      {/* Base plinth trim */}
      <rect
        x="24"
        y="171"
        width="72"
        height="7"
        rx="2"
        fill="url(#lombardi-silver-main)"
        stroke="#CBD5E1"
        strokeWidth="0.8"
      />

      {/* Etched Championship Plaque */}
      <rect
        x="43"
        y="128"
        width="34"
        height="16"
        rx="2"
        fill="#0F172A"
        stroke="url(#lombardi-gold)"
        strokeWidth="1"
      />
      <text
        x="60"
        y="136"
        textAnchor="middle"
        fill="#FDE68A"
        fontSize={superBowlRoman.length >= 5 ? '4.5' : '5.2'}
        fontWeight="700"
        fontFamily="monospace"
        letterSpacing="0.6"
      >
        SB {superBowlRoman}
      </text>
      <text
        x="60"
        y="141.8"
        textAnchor="middle"
        fill="#CBD5E1"
        fontSize="4.2"
        fontWeight="600"
        fontFamily="monospace"
      >
        CHAMPION
      </text>

      {/* Angled Regulation Metallic Football */}
      <g transform="translate(60, 44) rotate(-24)">
        <ellipse
          cx="0"
          cy="0"
          rx="36"
          ry="21"
          fill="url(#lombardi-ball)"
          stroke="#F8FAFC"
          strokeWidth="1"
        />
        {/* Specular highlight curve */}
        <path
          d="M -25 -7 Q 0 -17 25 -7"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.75"
        />
        {/* Football seam & laces */}
        <line
          x1="-14"
          y1="-2"
          x2="14"
          y2="-2"
          stroke="#475569"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {[-9, -4.5, 0, 4.5, 9].map((lx) => (
          <line
            key={lx}
            x1={lx}
            y1="-6"
            x2={lx}
            y2="2"
            stroke="#F8FAFC"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        ))}
      </g>
    </svg>
  );
}

export function SuperBowlCelebrationModal({
  season,
  postseason,
  standings,
  onOpenSuperBowlBoxScore,
  onClose,
  onStartNewSeason,
}: SuperBowlCelebrationModalProps) {
  if (
    !postseason.championTeamId ||
    !postseason.runnerUpTeamId ||
    !postseason.superBowlBoxScore ||
    !postseason.mvp
  ) {
    return null;
  }

  const eraRules = getSeasonEraRules(season);
  const champion = getSeasonTeam(season, postseason.championTeamId);
  const runnerUp = getSeasonTeam(season, postseason.runnerUpTeamId);
  const champStanding = standings[champion.id];
  const sbBox = postseason.superBowlBoxScore;
  const mvp = postseason.mvp;
  const isUserChampion = champion.id === season.userTeamId;
  const isUserRunnerUp = runnerUp.id === season.userTeamId;
  const sbRoman = getSuperBowlRoman(season.seasonYear);
  const champConfLabel = eraRules.conferenceLabels[champion.conference];

  const champSeed =
    postseason.seeds[champion.conference].find(
      (s) => s.standing.team.id === champion.id
    )?.seed ?? 1;
  const hadFirstRoundBye =
    eraRules.startingPlayoffRound === 'WILD_CARD' &&
    champSeed <= eraRules.byeCountPerConf;

  // Build champion's postseason victory path
  const champGames = postseason.matchups.filter(
    (m) =>
      m.played &&
      (m.homeTeamId === champion.id || m.awayTeamId === champion.id)
  );

  const confetti = useMemo(
    () => buildSuperBowlConfetti(champion.primaryColor, champion.secondaryColor),
    [champion.primaryColor, champion.secondaryColor]
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sb-celebration-title"
      data-testid="superbowl-celebration-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#050811]/90 backdrop-blur-sm overflow-y-auto"
    >
      {/* Team-Colored Sweeping Stadium Spotlights & Confetti Motion */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="animate-champ-spotlight-left absolute -bottom-24 -left-16 w-[44vw] h-[125vh] blur-3xl"
          style={{
            background: `linear-gradient(to top, ${champion.primaryColor}CC, ${champion.secondaryColor}55, transparent 78%)`,
          }}
        />
        <div
          className="animate-champ-spotlight-right absolute -bottom-24 -right-16 w-[44vw] h-[125vh] blur-3xl"
          style={{
            background: `linear-gradient(to top, ${champion.secondaryColor}BB, ${champion.primaryColor}55, transparent 78%)`,
          }}
        />
        {confetti.map((piece) => (
          <span
            key={piece.id}
            className="animate-champ-confetti absolute top-0 rounded-[2px] shadow-sm"
            style={
              {
                left: `${piece.leftPct}%`,
                width: `${piece.widthPx}px`,
                height: `${piece.heightPx}px`,
                backgroundColor: piece.color,
                '--confetti-dur': `${piece.durationSec}s`,
                '--confetti-delay': `${piece.delaySec}s`,
                '--confetti-sway': `${piece.swayPx}px`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      <div
        className="animate-champ-modal relative z-10 w-full max-w-3xl bg-[#0F1624] border-2 rounded-2xl shadow-2xl overflow-hidden my-auto"
        style={{
          borderColor: champion.primaryColor,
          boxShadow: `0 0 0 1px ${champion.secondaryColor}55, 0 28px 80px rgba(0,0,0,0.85), 0 0 56px ${champion.primaryColor}45`,
        }}
      >
        {/* Champion Team Official Color Banner */}
        <div
          data-testid="champion-color-banner"
          className="relative px-6 py-6 sm:px-8 sm:py-7 border-b-4"
          style={{
            backgroundColor: champion.primaryColor,
            borderBottomColor: champion.secondaryColor,
          }}
        >
          {/* Dark readability scrim over team primary color */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(120deg, rgba(8,12,20,0.45) 0%, rgba(8,12,20,0.72) 100%)',
            }}
          />

          <button
            type="button"
            onClick={onClose}
            aria-label="축하 화면 닫기"
            className="absolute top-4 right-4 z-10 w-8 h-8 rounded-md bg-black/40 hover:bg-black/60 border border-white/20 flex items-center justify-center text-white/90 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="relative z-10 flex flex-col sm:flex-row items-center gap-6">
            <div className="animate-champ-trophy relative flex items-center justify-center shrink-0">
              <span
                className="animate-champ-burst pointer-events-none absolute w-28 h-28 rounded-full border-2"
                style={{ borderColor: champion.secondaryColor }}
              />
              <VinceLombardiTrophySvg superBowlRoman={sbRoman} />
            </div>

            <div className="text-center sm:text-left flex-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-mono-num font-bold tracking-widest text-amber-300 uppercase">
                <Crown className="w-3.5 h-3.5" />
                <span>{season.seasonYear} SUPER BOWL {sbRoman} CHAMPIONS</span>
              </div>

              <h2
                id="sb-celebration-title"
                className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-wide leading-none mt-2"
              >
                {champion.name}
              </h2>

              <div className="mt-2.5 flex flex-wrap items-center justify-center sm:justify-start gap-2.5 text-xs sm:text-sm font-mono-num text-slate-100">
                <span className="font-bold">
                  {champConfLabel} #{champSeed} 시드
                </span>
                <span className="text-white/40" aria-hidden="true">
                  ·
                </span>
                <span>정규시즌 {formatRecord(champStanding)}</span>
                <span className="text-white/40" aria-hidden="true">
                  ·
                </span>
                <span className="font-bold text-amber-300">
                  최종 스코어 {sbBox.awayTeam.abbr} {sbBox.awayScore} -{' '}
                  {sbBox.homeScore} {sbBox.homeTeam.abbr} ({sbBox.statusLabel})
                </span>
              </div>

              <p className="mt-3 text-xs sm:text-sm text-slate-200 leading-relaxed">
                {isUserChampion
                  ? `축하합니다, 감독님! ${champion.name}을(를) 이끌고 빈스 롬바르디 트로피를 들어 올리며 NFL 최정상에 등극했습니다.`
                  : isUserRunnerUp
                    ? `아쉬운 준우승! ${runnerUp.name}의 위대한 도전은 슈퍼볼 결승 무대에서 마무리되었습니다.`
                    : `${champion.name}이(가) ${runnerUp.name}을(를) 꺾고 ${season.seasonYear} 시즌 슈퍼볼 챔피언에 올랐습니다.`}
              </p>
            </div>
          </div>
        </div>

        {/* Body: MVP Stat Card + Champion Bracket Run */}
        <div className="p-5 sm:p-6 space-y-5 bg-[#0F1624]">
          {/* Season & Super Bowl MVP Virtual Record */}
          <section
            aria-label="시즌 및 슈퍼볼 MVP 기록"
            data-testid="superbowl-mvp-card"
            className="rounded-xl bg-[#131C2D] border border-amber-400/30 p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                <span className="text-xs font-mono-num font-bold tracking-wider text-amber-300">
                  SUPER BOWL &amp; SEASON MVP
                </span>
              </div>
              <span className="text-xs text-slate-400">{mvp.headline}</span>
            </div>

            <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div
                  className="w-14 h-14 rounded-lg flex flex-col items-center justify-center font-display font-extrabold text-white border-2 shrink-0"
                  style={{
                    backgroundColor: champion.primaryColor,
                    borderColor: champion.secondaryColor,
                  }}
                >
                  <span className="text-[10px] leading-none opacity-80">
                    {mvp.position}
                  </span>
                  <span className="text-2xl leading-none mt-0.5 tabular-nums">
                    #{mvp.jerseyNumber}
                  </span>
                </div>
                <div>
                  <div className="font-display text-2xl font-extrabold text-white tracking-wide leading-tight">
                    {mvp.playerName}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {champion.name} · {mvp.position}
                  </div>
                </div>
              </div>

              <div className="sm:text-right font-mono-num space-y-1">
                <div className="text-sm font-bold text-amber-300">
                  {mvp.superBowlStatLine}
                </div>
                <div className="text-xs text-slate-300">{mvp.seasonStatLine}</div>
              </div>
            </div>
          </section>

          {/* Annual NFL Honors: Coach of the Year (COY) & Regular Season League MVP */}
          {postseason.seasonAwards && (
            <section
              aria-label="정규시즌 올해의 감독상 및 리그 MVP 시상식"
              data-testid="season-awards-ceremony"
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <div
                className={`rounded-xl p-4 border ${
                  postseason.seasonAwards.coy.isUser
                    ? 'bg-amber-950/35 border-amber-400/75 shadow-[0_0_16px_rgba(251,191,36,0.18)]'
                    : 'bg-[#121A28] border-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num font-bold text-amber-300">
                  <span>🏅 올해의 감독상 (COACH OF THE YEAR)</span>
                  {postseason.seasonAwards.coy.isUser && (
                    <span className="text-emerald-300">수상! +명예의 전당</span>
                  )}
                </div>
                <div className="text-base font-extrabold text-white mt-1.5">
                  {postseason.seasonAwards.coy.coachName}
                </div>
                <div className="text-xs font-mono-num text-slate-300 mt-0.5">
                  {postseason.seasonAwards.coy.teamName} ({postseason.seasonAwards.coy.record})
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  {postseason.seasonAwards.coy.reason}
                </div>
              </div>

              <div className="rounded-xl p-4 border bg-[#121A28] border-sky-400/35">
                <div className="text-[11px] font-mono-num font-bold text-sky-300">
                  ⭐ 정규시즌 리그 MVP (LEAGUE MVP)
                </div>
                <div className="text-base font-extrabold text-white mt-1.5">
                  {postseason.seasonAwards.leagueMvp.playerName}
                </div>
                <div className="text-xs font-mono-num text-slate-300 mt-0.5">
                  {postseason.seasonAwards.leagueMvp.teamName} ·{' '}
                  {postseason.seasonAwards.leagueMvp.position}
                </div>
                <div className="text-[11px] font-mono-num text-amber-300 mt-1">
                  {postseason.seasonAwards.leagueMvp.statLine}
                </div>
              </div>
            </section>
          )}

          {/* Champion Road to the Super Bowl */}
          <section aria-label="우승 팀 포스트시즌 전적">
            <div className="text-[11px] font-mono-num font-bold text-slate-400 mb-2">
              ROAD TO THE LOMBARDI ({champion.abbr} 포스트시즌 여정)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {hadFirstRoundBye && (
                <div className="rounded-lg bg-[#121A28] border border-white/[0.07] px-3 py-2.5">
                  <div className="text-[10px] font-mono-num text-amber-400 font-bold">
                    WILD CARD
                  </div>
                  <div className="text-xs font-semibold text-white mt-1">
                    #{champSeed} 시드 부전승
                  </div>
                  <div className="text-[11px] font-mono-num text-slate-400 mt-0.5">
                    FIRST-ROUND BYE
                  </div>
                </div>
              )}
              {champGames.map((g) => {
                const oppId =
                  g.homeTeamId === champion.id ? g.awayTeamId : g.homeTeamId;
                const opp = getSeasonTeam(season, oppId);
                const oppSeed =
                  g.homeTeamId === champion.id ? g.awaySeed : g.homeSeed;
                const myPts =
                  g.homeTeamId === champion.id ? g.homeScore : g.awayScore;
                const oppPts =
                  g.homeTeamId === champion.id ? g.awayScore : g.homeScore;
                return (
                  <div
                    key={g.id}
                    className="rounded-lg bg-[#121A28] border border-white/[0.07] px-3 py-2.5"
                  >
                    <div className="text-[10px] font-mono-num text-amber-400 font-bold">
                      {getPlayoffRoundLabel(g.round, season.seasonYear).short}
                    </div>
                    <div className="text-xs font-semibold text-white mt-1 truncate">
                      vs #{oppSeed} {opp.abbr}
                    </div>
                    <div className="text-xs font-mono-num font-bold text-emerald-400 mt-0.5">
                      W {myPts} - {oppPts}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-[#0B1018] border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              onOpenSuperBowlBoxScore(
                sbBox,
                `SUPER BOWL ${sbRoman} · ${sbBox.awayTeam.abbr} vs ${sbBox.homeTeam.abbr}`
              )
            }
            className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-slate-200 bg-[#172235] hover:bg-[#22314A] border border-white/10 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <BarChart3 className="w-4 h-4 text-amber-400" />
            <span>슈퍼볼 박스스코어</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-slate-300 bg-[#172235] hover:bg-[#22314A] border border-white/10 transition-colors cursor-pointer"
            >
              브래킷 보기
            </button>
            <button
              type="button"
              data-testid="celebration-new-season-btn"
              onClick={onStartNewSeason}
              className="px-5 py-2.5 rounded-lg text-xs sm:text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>오프시즌 진행 → 새 시즌 시작</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
