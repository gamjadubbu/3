import { Trophy, Play, RotateCcw, Users, X, ArrowRight } from 'lucide-react';
import { formatPossessionTime } from '../engine/simulator';
import type { BoxScoreSnapshot, TeamSide } from '../engine/types';

interface BoxScoreModalProps {
  boxScore: BoxScoreSnapshot;
  mode: 'live' | 'final' | 'readonly';
  title?: string;
  subtitle?: string;
  userSide?: TeamSide;
  isSeasonMatch?: boolean;
  finishButtonLabel?: string;
  onClose?: () => void;
  onRematch?: () => void;
  onFinishSeasonGame?: () => void;
  onBackToSelect?: () => void;
}

function formatThirdDown(conv: number, att: number): string {
  if (att <= 0) return '0 / 0 (0%)';
  const pct = Math.round((conv / att) * 100);
  return `${conv} / ${att} (${pct}%)`;
}

export function BoxScoreModal({
  boxScore,
  mode,
  title,
  subtitle,
  userSide,
  isSeasonMatch = false,
  finishButtonLabel,
  onClose,
  onRematch,
  onFinishSeasonGame,
  onBackToSelect,
}: BoxScoreModalProps) {
  const { homeTeam, awayTeam, homeScore, awayScore, quarterScores, wentToOvertime, stats } =
    boxScore;

  const isFinal = mode === 'final';
  const isTie = homeScore === awayScore;
  const userScore = userSide === 'away' ? awayScore : homeScore;
  const oppScore = userSide === 'away' ? homeScore : awayScore;
  const userWon = userSide ? userScore > oppScore : homeScore > awayScore;
  const winnerTeam = homeScore > awayScore ? homeTeam : awayTeam;

  const computedTitle =
    title ??
    (isFinal
      ? isTie
        ? 'FINAL — 무승부'
        : userSide
          ? userWon
            ? `VICTORY — ${(userSide === 'home' ? homeTeam : awayTeam).name} 승리!`
            : `DEFEAT — ${winnerTeam.name} 승리`
          : `FINAL — ${winnerTeam.name} 승리`
      : mode === 'live'
        ? '팀 박스스코어 (LIVE BOX SCORE)'
        : `${awayTeam.abbr} @ ${homeTeam.abbr} 박스스코어`);

  const totalQuarters = wentToOvertime
    ? Math.max(5, quarterScores.home.length, quarterScores.away.length)
    : 4;
  const quarterHeaders = Array.from({ length: totalQuarters }, (_, idx) => {
    if (idx < 4) return `${idx + 1}Q`;
    return idx === 4 ? 'OT' : `${idx - 3}OT`;
  });

  const comparisonRows: {
    label: string;
    awayText: string;
    homeText: string;
    awayVal: number;
    homeVal: number;
    lowerIsBetter?: boolean;
  }[] = [
    {
      label: '총 획득 야드 (Total Yards)',
      awayText: `${stats.away.totalYards} YDS`,
      homeText: `${stats.home.totalYards} YDS`,
      awayVal: Math.max(0, stats.away.totalYards),
      homeVal: Math.max(0, stats.home.totalYards),
    },
    {
      label: '패싱 야드 (Passing Yards)',
      awayText: `${stats.away.passingYards} YDS`,
      homeText: `${stats.home.passingYards} YDS`,
      awayVal: Math.max(0, stats.away.passingYards),
      homeVal: Math.max(0, stats.home.passingYards),
    },
    {
      label: '러싱 야드 (Rushing Yards)',
      awayText: `${stats.away.rushingYards} YDS`,
      homeText: `${stats.home.rushingYards} YDS`,
      awayVal: Math.max(0, stats.away.rushingYards),
      homeVal: Math.max(0, stats.home.rushingYards),
    },
    {
      label: '3rd 다운 성공률 (3rd Down Eff.)',
      awayText: formatThirdDown(
        stats.away.thirdDownConversions,
        stats.away.thirdDownAttempts
      ),
      homeText: formatThirdDown(
        stats.home.thirdDownConversions,
        stats.home.thirdDownAttempts
      ),
      awayVal:
        stats.away.thirdDownAttempts > 0
          ? stats.away.thirdDownConversions / stats.away.thirdDownAttempts
          : 0,
      homeVal:
        stats.home.thirdDownAttempts > 0
          ? stats.home.thirdDownConversions / stats.home.thirdDownAttempts
          : 0,
    },
    {
      label: '점유 시간 (Time of Possession)',
      awayText: formatPossessionTime(stats.away.possessionSeconds),
      homeText: formatPossessionTime(stats.home.possessionSeconds),
      awayVal: stats.away.possessionSeconds,
      homeVal: stats.home.possessionSeconds,
    },
    {
      label: '턴오버 (Turnovers)',
      awayText: `${stats.away.turnovers}`,
      homeText: `${stats.home.turnovers}`,
      awayVal: stats.away.turnovers,
      homeVal: stats.home.turnovers,
      lowerIsBetter: true,
    },
    {
      label: '퍼스트 다운 (First Downs)',
      awayText: `${stats.away.firstDowns}`,
      homeText: `${stats.home.firstDowns}`,
      awayVal: stats.away.firstDowns,
      homeVal: stats.home.firstDowns,
    },
    {
      label: '수비 색 / 페널티',
      awayText: `${stats.away.sacks} SK · ${stats.away.penalties} (${stats.away.penaltyYards}Y)`,
      homeText: `${stats.home.sacks} SK · ${stats.home.penalties} (${stats.home.penaltyYards}Y)`,
      awayVal: 1,
      homeVal: 1,
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="boxscore-modal-title"
      data-testid="box-score-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-[#111927] border border-white/15 rounded-xl shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#0D131F] border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {isFinal && <Trophy className="w-5 h-5 text-amber-400 shrink-0" />}
            <div className="min-w-0">
              <h2
                id="boxscore-modal-title"
                className="font-display text-xl sm:text-2xl font-extrabold tracking-wide text-white leading-tight truncate"
              >
                {computedTitle}
              </h2>
              <p className="text-xs text-slate-400 font-mono-num mt-0.5">
                {subtitle ?? boxScore.statusLabel}
              </p>
            </div>
          </div>

          {mode !== 'final' && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="박스스코어 닫기"
              className="w-8 h-8 rounded-md bg-[#182234] hover:bg-[#23314A] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Quarter-by-Quarter Linescore Table */}
        <div className="px-5 py-4 bg-[#141D2E] border-b border-white/[0.08]">
          <div className="text-[11px] font-semibold text-slate-400 mb-2">
            쿼터별 득점표 (LINESCORE)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm font-mono-num">
              <thead>
                <tr className="text-slate-400 border-b border-white/10">
                  <th className="text-left pb-2 font-sans font-semibold">구단</th>
                  {quarterHeaders.map((q) => (
                    <th key={q} className="text-center pb-2 w-12 font-semibold">
                      {q}
                    </th>
                  ))}
                  <th className="text-right pb-2 w-16 font-bold text-amber-400">
                    TOTAL
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {/* Away Row */}
                <tr>
                  <td className="py-2.5 pr-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-9 h-7 rounded flex items-center justify-center font-display text-sm font-extrabold text-white border shrink-0"
                        style={{
                          backgroundColor: awayTeam.primaryColor,
                          borderColor: awayTeam.secondaryColor,
                        }}
                      >
                        {awayTeam.abbr}
                      </span>
                      <span className="font-sans font-semibold text-slate-100 whitespace-nowrap">
                        {awayTeam.name}
                      </span>
                      <span className="text-[10px] text-slate-500">AWAY</span>
                    </div>
                  </td>
                  {quarterHeaders.map((q, idx) => (
                    <td key={`away-${q}`} className="py-2.5 text-center text-slate-300">
                      {quarterScores.away[idx] ?? 0}
                    </td>
                  ))}
                  <td
                    className={`py-2.5 text-right text-lg font-extrabold ${
                      awayScore >= homeScore ? 'text-white' : 'text-slate-400'
                    }`}
                  >
                    {awayScore}
                  </td>
                </tr>

                {/* Home Row */}
                <tr>
                  <td className="py-2.5 pr-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-9 h-7 rounded flex items-center justify-center font-display text-sm font-extrabold text-white border shrink-0"
                        style={{
                          backgroundColor: homeTeam.primaryColor,
                          borderColor: homeTeam.secondaryColor,
                        }}
                      >
                        {homeTeam.abbr}
                      </span>
                      <span className="font-sans font-semibold text-slate-100 whitespace-nowrap">
                        {homeTeam.name}
                      </span>
                      <span className="text-[10px] text-amber-400/90">HOME</span>
                    </div>
                  </td>
                  {quarterHeaders.map((q, idx) => (
                    <td key={`home-${q}`} className="py-2.5 text-center text-slate-300">
                      {quarterScores.home[idx] ?? 0}
                    </td>
                  ))}
                  <td
                    className={`py-2.5 text-right text-lg font-extrabold ${
                      homeScore >= awayScore ? 'text-amber-400' : 'text-slate-400'
                    }`}
                  >
                    {homeScore}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Team Statistics Comparison */}
        <div className="px-5 py-4 max-h-[370px] overflow-y-auto">
          <div className="flex items-center justify-between text-xs font-mono-num text-slate-400 pb-2 border-b border-white/[0.08]">
            <span className="font-bold text-slate-200">{awayTeam.abbr} (AWAY)</span>
            <span className="font-sans">팀 주요 경기 기록</span>
            <span className="font-bold text-amber-300">{homeTeam.abbr} (HOME)</span>
          </div>

          <div className="divide-y divide-white/[0.05]">
            {comparisonRows.map((row) => {
              const total = row.awayVal + row.homeVal;
              const awayPct = total > 0 ? Math.round((row.awayVal / total) * 100) : 50;
              const awayLeads = row.lowerIsBetter
                ? row.awayVal < row.homeVal
                : row.awayVal > row.homeVal;
              const homeLeads = row.lowerIsBetter
                ? row.homeVal < row.awayVal
                : row.homeVal > row.awayVal;

              return (
                <div key={row.label} className="py-2.5">
                  <div className="grid grid-cols-3 items-center gap-2 text-xs sm:text-sm font-mono-num">
                    <div
                      className={`text-left ${
                        awayLeads ? 'text-white font-bold' : 'text-slate-300'
                      }`}
                    >
                      {row.awayText}
                    </div>
                    <div className="text-center font-sans text-xs text-slate-400">
                      {row.label}
                    </div>
                    <div
                      className={`text-right ${
                        homeLeads ? 'text-amber-300 font-bold' : 'text-slate-300'
                      }`}
                    >
                      {row.homeText}
                    </div>
                  </div>

                  {/* Clean horizontal split bar */}
                  {row.label !== '수비 색 / 페널티' && (
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#0B1018] overflow-hidden flex gap-0.5">
                      <div
                        className="h-full rounded-l-full transition-all"
                        style={{
                          width: `${awayPct}%`,
                          backgroundColor: awayTeam.primaryColor,
                        }}
                      />
                      <div
                        className="h-full rounded-r-full transition-all flex-1"
                        style={{
                          backgroundColor: homeTeam.primaryColor,
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-[#0D131F] border-t border-white/[0.08] flex flex-wrap items-center justify-end gap-2.5">
          {mode === 'readonly' && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-lg text-xs sm:text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors cursor-pointer"
            >
              닫기
            </button>
          )}

          {mode === 'live' && (
            <>
              {onBackToSelect && (
                <button
                  type="button"
                  onClick={onBackToSelect}
                  className="px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-slate-300 bg-[#182234] hover:bg-[#23314A] border border-white/10 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  <span>{isSeasonMatch ? '시즌 허브로' : '팀 선택'}</span>
                </button>
              )}
              {!isSeasonMatch && onRematch && (
                <button
                  type="button"
                  onClick={onRematch}
                  className="px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-slate-100 bg-[#1F2C43] hover:bg-[#2B3D5C] border border-white/15 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>재경기</span>
                </button>
              )}
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 rounded-lg text-xs sm:text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>경기 계속</span>
                </button>
              )}
            </>
          )}

          {mode === 'final' && isSeasonMatch && onFinishSeasonGame && (
            <button
              type="button"
              onClick={onFinishSeasonGame}
              className="px-5 py-2.5 rounded-lg text-xs sm:text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>
                {finishButtonLabel ?? '주간 결과 확정 및 타 구장 시뮬레이션'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {mode === 'final' && !isSeasonMatch && (
            <>
              {onBackToSelect && (
                <button
                  type="button"
                  onClick={onBackToSelect}
                  className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-slate-300 bg-[#182234] hover:bg-[#23314A] border border-white/10 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  <span>팀 선택</span>
                </button>
              )}
              {onRematch && (
                <button
                  type="button"
                  onClick={onRematch}
                  className="px-5 py-2 rounded-lg text-xs sm:text-sm font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>재경기 시작</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
