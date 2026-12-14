import { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  formatRecord,
  getSeasonTeam,
  type FranchiseSeasonState,
  type TeamStanding,
} from '../../engine/season';
import {
  SCORIGAMI_TIER_META,
  classifyScorigamiTier,
} from '../../engine/franchiseMeta';
import type { BoxScoreSnapshot } from '../../engine/types';

interface SeasonScoresTabProps {
  season: FranchiseSeasonState;
  standings: Record<string, TeamStanding>;
  onOpenBoxScore: (boxScore: BoxScoreSnapshot, subtitle: string) => void;
}

export function SeasonScoresTab({
  season,
  standings,
  onOpenBoxScore,
}: SeasonScoresTabProps) {
  const totalWeeks = season.weeks.length;
  // Default to the most recently completed week (or Week 1 if none played yet)
  const latestPlayedWeek = Math.max(1, Math.min(totalWeeks, season.currentWeek - 1));
  const [selectedWeek, setSelectedWeek] = useState<number>(latestPlayedWeek);

  useEffect(() => {
    setSelectedWeek(Math.max(1, Math.min(totalWeeks, season.currentWeek - 1)));
  }, [season.currentWeek, totalWeeks, season.seasonYear]);

  const weekData = season.weeks[selectedWeek - 1] ?? season.weeks[0];

  return (
    <div className="space-y-4">
      {/* Week Picker Bar */}
      <div className="bg-[#131A26] border border-white/[0.08] rounded-xl p-3">
        <div className="flex items-center justify-between gap-2 mb-2.5 px-1">
          <h2 className="text-sm font-bold text-white">
            리그 전체 경기 결과 — WEEK {selectedWeek} ({weekData.games.length}경기)
          </h2>
          <span className="text-xs text-slate-400">
            완료된 경기를 클릭하면 상세 박스스코어를 볼 수 있습니다
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="주차 선택">
          {season.weeks.map((wk) => {
            const active = wk.week === selectedWeek;
            const isCompleted = wk.games.every((g) => g.played);
            const isCurrent = wk.week === season.currentWeek;
            return (
              <button
                key={wk.week}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedWeek(wk.week)}
                className={`px-2.5 py-1 rounded text-xs font-mono-num font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : isCurrent
                      ? 'bg-[#1D2B42] text-amber-300 border border-amber-400/50'
                      : isCompleted
                        ? 'bg-[#182234] text-slate-200 hover:bg-[#223049]'
                        : 'bg-[#0E1521] text-slate-500 hover:text-slate-300'
                }`}
              >
                W{wk.week}
              </button>
            );
          })}
        </div>
      </div>

      {/* Games Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        {weekData.games.map((game) => {
          const home = getSeasonTeam(season, game.homeTeamId);
          const away = getSeasonTeam(season, game.awayTeamId);
          const isUserGame =
            home.id === season.userTeamId || away.id === season.userTeamId;
          const awayWon = game.played && game.awayScore > game.homeScore;
          const homeWon = game.played && game.homeScore > game.awayScore;
          const canOpen = Boolean(game.played && game.boxScore);
          const tierMeta = game.isScorigami
            ? SCORIGAMI_TIER_META[
                game.scorigamiTier ??
                  classifyScorigamiTier(game.homeScore, game.awayScore)
              ]
            : null;

          return (
            <button
              key={game.id}
              type="button"
              disabled={!canOpen}
              onClick={() => {
                if (game.boxScore) {
                  onOpenBoxScore(
                    game.boxScore,
                    `WEEK ${selectedWeek} · ${away.abbr} @ ${home.abbr}`
                  );
                }
              }}
              className={`text-left rounded-xl border p-3.5 transition-colors ${
                tierMeta
                  ? `bg-[#151C2B] ${tierMeta.cardBorderClass}`
                  : isUserGame
                    ? 'bg-[#182336] border-amber-400/70'
                    : 'bg-[#131A26] border-white/[0.08]'
              } ${
                canOpen
                  ? 'hover:border-white/30 cursor-pointer'
                  : 'cursor-default opacity-90'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-mono-num mb-2.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={
                      game.played ? 'text-emerald-400 font-bold' : 'text-slate-500'
                    }
                  >
                    {game.played
                      ? game.boxScore?.wentToOvertime
                        ? 'FINAL / OT'
                        : 'FINAL'
                      : '예정'}
                  </span>
                  {tierMeta && (
                    <span
                      data-testid="scorigami-badge"
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-extrabold whitespace-nowrap ${tierMeta.badgeClass}`}
                    >
                      🚨 SCORIGAMI · {tierMeta.labelKo}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-slate-400 shrink-0">
                  {game.isDivisionGame && (
                    <span className="text-sky-400 font-semibold">DIV</span>
                  )}
                  {canOpen && (
                    <span className="inline-flex items-center gap-1 text-slate-300">
                      <BarChart3 className="w-3 h-3" />
                      <span>BOX</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Away Row */}
              <div className="flex items-center justify-between gap-2 py-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-8 h-6 rounded flex items-center justify-center font-display text-xs font-extrabold text-white border shrink-0"
                    style={{
                      backgroundColor: away.primaryColor,
                      borderColor: away.secondaryColor,
                    }}
                  >
                    {away.abbr}
                  </span>
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-semibold truncate ${
                        awayWon ? 'text-white font-bold' : 'text-slate-300'
                      }`}
                    >
                      {away.nickname}
                    </div>
                    <div className="text-[10px] font-mono-num text-slate-500">
                      {formatRecord(standings[away.id])}
                    </div>
                  </div>
                </div>
                <div
                  className={`font-display text-2xl font-extrabold tabular-nums ${
                    game.played
                      ? awayWon
                        ? 'text-white'
                        : 'text-slate-500'
                      : 'text-slate-600'
                  }`}
                >
                  {game.played ? game.awayScore : '-'}
                </div>
              </div>

              {/* Home Row */}
              <div className="flex items-center justify-between gap-2 py-1 mt-1 border-t border-white/[0.05]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-8 h-6 rounded flex items-center justify-center font-display text-xs font-extrabold text-white border shrink-0"
                    style={{
                      backgroundColor: home.primaryColor,
                      borderColor: home.secondaryColor,
                    }}
                  >
                    {home.abbr}
                  </span>
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-semibold truncate ${
                        homeWon ? 'text-white font-bold' : 'text-slate-300'
                      }`}
                    >
                      {home.nickname}
                    </div>
                    <div className="text-[10px] font-mono-num text-slate-500">
                      {formatRecord(standings[home.id])} · H
                    </div>
                  </div>
                </div>
                <div
                  className={`font-display text-2xl font-extrabold tabular-nums ${
                    game.played
                      ? homeWon
                        ? 'text-amber-400'
                        : 'text-slate-500'
                      : 'text-slate-600'
                  }`}
                >
                  {game.played ? game.homeScore : '-'}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Bye Week Teams Strip */}
      {weekData.byeTeamIds.length > 0 && (
        <div className="bg-[#131A26] border border-white/[0.08] rounded-xl px-4 py-3 flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold text-slate-400 font-mono-num">
            WEEK {selectedWeek} BYE TEAMS:
          </span>
          {weekData.byeTeamIds.map((id) => {
            const t = getSeasonTeam(season, id);
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1.5 text-xs text-slate-300"
              >
                <span
                  className="w-6 h-5 rounded inline-flex items-center justify-center font-display text-[11px] font-extrabold text-white border"
                  style={{
                    backgroundColor: t.primaryColor,
                    borderColor: t.secondaryColor,
                  }}
                >
                  {t.abbr}
                </span>
                <span>{t.nickname}</span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
