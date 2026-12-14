import React, { useMemo } from 'react';
import { Award, GraduationCap, Sparkles, Trophy, X } from 'lucide-react';
import { getCfbTeamById } from '../../data/cfbTeams';
import {
  computeCfbStandings,
  type CfbDynastyState,
  type CfbPostseasonMatchup,
} from '../../engine/cfbSeason';

interface CfbChampionCelebrationModalProps {
  season: CfbDynastyState;
  onClose: () => void;
  onStartOffseason?: () => void;
}

interface ConfettiPiece {
  id: number;
  leftPct: number;
  widthPx: number;
  heightPx: number;
  durationSec: number;
  delaySec: number;
  swayPx: number;
  color: string;
  isStreamer: boolean;
}

function buildTeamConfetti(primary: string, secondary: string): ConfettiPiece[] {
  const palette = [
    primary,
    secondary,
    primary,
    '#FACC15', // Championship Gold
    secondary,
    '#FFFFFF',
    primary,
  ];
  const pieces: ConfettiPiece[] = [];
  for (let i = 0; i < 42; i++) {
    const seed = (i * 37 + 13) % 100;
    const isStreamer = i % 3 === 0;
    pieces.push({
      id: i,
      leftPct: ((i * 23.7 + 5) % 96) + 2,
      widthPx: isStreamer ? 6 : 8 + (seed % 5),
      heightPx: isStreamer ? 24 + (seed % 14) : 10 + (seed % 7),
      durationSec: 3.1 + ((i * 19) % 24) / 10,
      delaySec: -(((i * 13) % 36) / 10),
      swayPx: (i % 2 === 0 ? 1 : -1) * (18 + (seed % 26)),
      color: palette[i % palette.length],
      isStreamer,
    });
  }
  return pieces;
}

function CfpTrophySvg({
  primaryColor,
  secondaryColor,
}: {
  primaryColor: string;
  secondaryColor: string;
}) {
  return (
    <svg
      viewBox="0 0 120 170"
      className="w-24 h-36 sm:w-28 sm:h-40 drop-shadow-[0_14px_28px_rgba(0,0,0,0.65)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="cfpGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="35%" stopColor="#F59E0B" />
          <stop offset="70%" stopColor="#B45309" />
          <stop offset="100%" stopColor="#FDE047" />
        </linearGradient>
        <linearGradient id="cfpBase" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="50%" stopColor="#334155" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
      </defs>

      {/* Luminous Halo Behind Football */}
      <circle cx="60" cy="54" r="42" fill={primaryColor} fillOpacity="0.26" />
      <circle cx="60" cy="54" r="30" fill={secondaryColor} fillOpacity="0.22" />

      {/* Iconic Vertical Golden Football */}
      <ellipse
        cx="60"
        cy="54"
        rx="22"
        ry="38"
        fill="url(#cfpGold)"
        stroke="#FEF9C3"
        strokeWidth="1.5"
      />
      {/* Highlight sheen */}
      <ellipse cx="52" cy="44" rx="6" ry="22" fill="#FFFFFF" fillOpacity="0.32" />
      {/* Laces */}
      <line x1="60" y1="34" x2="60" y2="74" stroke="#78350F" strokeWidth="2.2" />
      <line x1="54" y1="42" x2="66" y2="42" stroke="#FEF9C3" strokeWidth="2" />
      <line x1="54" y1="50" x2="66" y2="50" stroke="#FEF9C3" strokeWidth="2" />
      <line x1="54" y1="58" x2="66" y2="58" stroke="#FEF9C3" strokeWidth="2" />
      <line x1="54" y1="66" x2="66" y2="66" stroke="#FEF9C3" strokeWidth="2" />

      {/* Sculpted Neck */}
      <path d="M47 90 L73 90 L68 118 L52 118 Z" fill="url(#cfpGold)" />
      {/* Team Color Ribbon Collar */}
      <rect x="44" y="114" width="32" height="7" rx="2" fill={primaryColor} />
      <rect x="44" y="121" width="32" height="3" rx="1" fill={secondaryColor} />

      {/* Heavy Championship Pedestal */}
      <path d="M36 124 L84 124 L92 152 L28 152 Z" fill="url(#cfpBase)" stroke="#475569" strokeWidth="1" />
      <rect x="24" y="152" width="72" height="10" rx="3" fill="#090F1A" stroke="#F59E0B" strokeOpacity="0.6" strokeWidth="1" />
      <rect x="43" y="133" width="34" height="10" rx="1.5" fill="url(#cfpGold)" />
    </svg>
  );
}

export const CfbChampionCelebrationModal: React.FC<
  CfbChampionCelebrationModalProps
> = ({ season, onClose, onStartOffseason }) => {
  const po = season.postseason;
  if (!po || !po.nationalChampionId) return null;

  const champion = getCfbTeamById(po.nationalChampionId);
  const runnerUp = po.runnerUpId ? getCfbTeamById(po.runnerUpId) : null;
  const isUserChampion = po.nationalChampionId === season.userTeamId;
  const finalGame = po.cfpMatchups.find((m) => m.round === 'CFP_FINAL');
  const standings = computeCfbStandings(season);
  const champStanding = standings[champion.id];
  const champSeed = po.cfpSeeds.find((s) => s.teamId === champion.id)?.seed ?? null;

  const champPath: CfbPostseasonMatchup[] = po.cfpMatchups.filter(
    (m) =>
      m.played &&
      (m.homeTeamId === champion.id || m.awayTeamId === champion.id)
  );

  const confetti = useMemo(
    () => buildTeamConfetti(champion.primaryColor, champion.secondaryColor),
    [champion.primaryColor, champion.secondaryColor]
  );

  const primaryColor = champion.primaryColor;
  const secondaryColor = champion.secondaryColor;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050811]/92 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label={`${season.seasonYear} CFP 내셔널 챔피언 축하`}
    >
      {/* Team-Colored Sweeping Stadium Spotlights */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="animate-champ-spotlight-left absolute -bottom-24 -left-16 w-[44vw] h-[125vh] blur-3xl"
          style={{
            background: `linear-gradient(to top, ${primaryColor}CC, ${secondaryColor}55, transparent 78%)`,
          }}
        />
        <div
          className="animate-champ-spotlight-right absolute -bottom-24 -right-16 w-[44vw] h-[125vh] blur-3xl"
          style={{
            background: `linear-gradient(to top, ${secondaryColor}BB, ${primaryColor}55, transparent 78%)`,
          }}
        />
        <div
          className="absolute inset-x-0 top-0 h-56 opacity-45"
          style={{
            background: `radial-gradient(ellipse at 50% 0%, ${primaryColor}, transparent 70%)`,
          }}
        />

        {/* Falling Team-Colored Confetti & Streamers */}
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

      {/* Main Celebration Card */}
      <div
        className="animate-champ-modal relative z-10 w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#0D1422]/95 border-2 shadow-[0_32px_90px_rgba(0,0,0,0.85)]"
        style={{
          borderColor: primaryColor,
          boxShadow: `0 0 0 1px ${secondaryColor}66, 0 28px 80px rgba(0,0,0,0.85), 0 0 60px ${primaryColor}45`,
        }}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 z-20 p-2 rounded-lg bg-black/55 hover:bg-black/75 text-white/90 hover:text-white border border-white/15 transition-colors cursor-pointer"
          aria-label="닫기"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Official Team-Color Hero Banner */}
        <div
          className="relative overflow-hidden px-5 sm:px-8 pt-7 pb-6 text-center border-b-4"
          style={{
            backgroundColor: primaryColor,
            borderBottomColor: secondaryColor,
          }}
        >
          {/* Contrast-preserving dark scrim + secondary color accent sheen */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: `linear-gradient(180deg, rgba(6,10,18,0.34) 0%, rgba(6,10,18,0.62) 60%, rgba(6,10,18,0.86) 100%)`,
            }}
          />
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-1.5"
            style={{ backgroundColor: secondaryColor }}
          />

          <div className="relative z-10 flex flex-col items-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-black/45 border border-white/20 text-[11px] font-bold tracking-[0.22em] uppercase text-amber-300 mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{season.seasonYear} CFP NATIONAL CHAMPIONS</span>
            </div>

            {/* Animated CFP Trophy + Team Color Burst Rings */}
            <div className="relative flex items-center justify-center my-1">
              <span
                className="animate-champ-burst pointer-events-none absolute w-36 h-36 rounded-full border-2"
                style={{ borderColor: secondaryColor }}
              />
              <span
                className="animate-champ-burst pointer-events-none absolute w-28 h-28 rounded-full border-2"
                style={{
                  borderColor: '#FACC15',
                  animationDelay: '0.9s',
                }}
              />
              <div className="animate-champ-trophy relative z-10">
                <CfpTrophySvg
                  primaryColor={primaryColor}
                  secondaryColor={secondaryColor}
                />
              </div>
            </div>

            {/* School Badge & Official Name */}
            <div className="mt-2 flex items-center justify-center gap-3">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center font-display text-lg font-black text-white border-2 shadow-lg shrink-0"
                style={{
                  backgroundColor: primaryColor,
                  borderColor: secondaryColor,
                }}
              >
                {champion.abbr}
              </div>
              <div className="text-left">
                <h2 className="font-display text-3xl sm:text-4xl font-black text-white tracking-wide uppercase leading-none drop-shadow">
                  {champion.name}
                </h2>
                <p className="text-xs sm:text-sm font-semibold text-white/90 mt-1">
                  {isUserChampion
                    ? `${season.career.coachName} 감독, 전미 대학 풋볼 정상 등극!`
                    : `${champion.school}가 ${season.seasonYear} 내셔널 챔피언십을 제패했습니다.`}
                </p>
              </div>
            </div>

            {/* Team Official Color Strip & Season Record */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs font-mono-num">
              <span className="px-2.5 py-1 rounded bg-black/50 border border-white/15 text-amber-300 font-bold">
                최종 전적 {champStanding ? `${champStanding.wins}-${champStanding.losses}` : 'CHAMPION'}
              </span>
              {champSeed && (
                <span className="px-2.5 py-1 rounded bg-black/50 border border-white/15 text-white font-bold">
                  CFP #{champSeed} 시드
                </span>
              )}
              <span className="px-2.5 py-1 rounded bg-black/50 border border-white/15 text-slate-200 font-sans">
                {champion.conference}
              </span>
            </div>
          </div>
        </div>

        {/* Championship Details Body */}
        <div className="p-5 sm:p-6 space-y-4">
          {/* Championship Final Score Box */}
          {finalGame && runnerUp && (
            <div
              className="rounded-xl p-4 bg-[#111B2E] border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              style={{ borderColor: `${primaryColor}88` }}
            >
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>{finalGame.gameName}</span>
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {finalGame.siteLabel}
                </div>
              </div>
              <div className="flex items-center gap-3 font-mono-num tabular-nums">
                <div className="text-right">
                  <div className="text-xs font-bold text-white">{champion.school}</div>
                  <div className="text-[10px] text-amber-300">CHAMPION</div>
                </div>
                <div
                  className="px-3.5 py-1.5 rounded-lg text-lg font-black text-white border"
                  style={{
                    backgroundColor: `${primaryColor}CC`,
                    borderColor: secondaryColor,
                  }}
                >
                  {finalGame.homeTeamId === champion.id
                    ? `${finalGame.homeScore} - ${finalGame.awayScore}`
                    : `${finalGame.awayScore} - ${finalGame.homeScore}`}
                </div>
                <div className="text-left">
                  <div className="text-xs font-semibold text-slate-300">
                    {runnerUp.school}
                  </div>
                  <div className="text-[10px] text-slate-500">RUNNER-UP</div>
                </div>
              </div>
            </div>
          )}

          {/* CFP Championship Road */}
          {champPath.length > 0 && (
            <div className="rounded-xl bg-[#0B1220] border border-white/[0.08] p-4 space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                내셔널 챔피언십 우승 여정
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {champPath.map((m) => {
                  const oppId =
                    m.homeTeamId === champion.id ? m.awayTeamId : m.homeTeamId;
                  const opp = getCfbTeamById(oppId);
                  const myScore =
                    m.homeTeamId === champion.id ? m.homeScore : m.awayScore;
                  const oppScore =
                    m.homeTeamId === champion.id ? m.awayScore : m.homeScore;
                  return (
                    <div
                      key={m.id}
                      className="rounded-lg bg-[#121D30] border border-white/[0.07] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] text-amber-300 font-semibold truncate">
                          {m.gameName}
                        </div>
                        <div className="text-white font-bold truncate">
                          vs {opp.school}
                        </div>
                      </div>
                      <span className="font-mono-num font-extrabold text-emerald-300 shrink-0">
                        W {myScore}-{oppScore}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Season Heisman Winner Callout */}
          {po.heismanWinner && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-amber-400/20 border border-amber-300/40 flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                    {season.seasonYear} HEISMAN TROPHY
                  </div>
                  <div className="text-sm font-extrabold text-white truncate">
                    {po.heismanWinner.playerName} ({po.heismanWinner.position}) ·{' '}
                    {po.heismanWinner.teamName}
                  </div>
                  <div className="text-[11px] font-mono-num text-amber-100/80">
                    {po.heismanWinner.statLine}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Footer CTA Buttons */}
          <div className="pt-1 flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg bg-[#172235] hover:bg-[#1E2C44] text-slate-200 text-xs font-bold border border-white/10 transition-colors cursor-pointer"
            >
              허브로 돌아가기
            </button>
            {onStartOffseason && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartOffseason();
                }}
                className="px-5 py-2.5 rounded-lg text-xs sm:text-sm font-extrabold text-white flex items-center gap-2 transition-transform hover:scale-[1.01] cursor-pointer shadow-lg border"
                style={{
                  backgroundColor: primaryColor,
                  borderColor: secondaryColor,
                }}
              >
                <GraduationCap className="w-4 h-4" />
                <span>오프시즌 졸업 & 고교 리크루팅 시작</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
