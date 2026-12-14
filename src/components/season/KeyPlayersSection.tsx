import { Shield, Star, Trophy, Zap } from 'lucide-react';
import type { NFLTeam } from '../../data/nflTeams';
import {
  formatKeyPlayerPrimaryStat,
  type FranchiseKeyPlayer,
} from '../../engine/keyPlayers';

interface KeyPlayersSectionProps {
  team: NFLTeam;
  keyPlayers: FranchiseKeyPlayer[];
  seasonYear: number;
  mode: 'modern' | 'historical';
}

export function KeyPlayersSection({
  team,
  keyPlayers,
  seasonYear,
  mode,
}: KeyPlayersSectionProps) {
  if (!keyPlayers || keyPlayers.length === 0) return null;

  return (
    <section
      aria-label="프랜차이즈 키 플레이어 핵심 스타 3인방"
      data-testid="key-players-section"
      className="bg-[#131A26] border border-white/[0.08] rounded-xl overflow-hidden"
    >
      <div className="px-5 py-3 bg-[#101723] border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
          <h3 className="text-sm sm:text-base font-bold text-white">
            {team.abbr} 프랜차이즈 키 플레이어 (핵심 스타 3인방)
          </h3>
        </div>
        <span className="text-xs font-mono-num text-slate-400">
          {mode === 'historical' ? `${seasonYear} 시대 레전드` : '팀 간판 스타'} · 매 경기 개인 통산 기록 자동 누적 · 35세+ 은퇴 시 영구결번 헌정
        </span>
      </div>

      <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {keyPlayers.map((player) => {
          const isLegendAge = player.age >= 35;
          const SlotIcon =
            player.slot === 'QB'
              ? Zap
              : player.slot === 'SKILL'
                ? Trophy
                : Shield;
          const accentText =
            player.slot === 'QB'
              ? 'text-amber-300'
              : player.slot === 'SKILL'
                ? 'text-emerald-300'
                : 'text-sky-300';

          return (
            <article
              key={player.id}
              data-testid={`key-player-card-${player.slot}`}
              className="rounded-xl bg-[#0D1420] border border-white/[0.08] p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start gap-3.5">
                {/* Team-colored Jersey Number Tile */}
                <div
                  className="w-14 h-14 rounded-lg flex flex-col items-center justify-center font-display font-extrabold text-white border-2 shrink-0"
                  style={{
                    backgroundColor: team.primaryColor,
                    borderColor: team.secondaryColor,
                  }}
                >
                  <span className="text-[10px] leading-none opacity-85">
                    {player.position}
                  </span>
                  <span className="text-2xl leading-none mt-0.5 tabular-nums">
                    #{player.jerseyNumber}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num">
                    <span className={`font-bold inline-flex items-center gap-1 ${accentText}`}>
                      <SlotIcon className="w-3 h-3" />
                      <span>{player.roleTitleKo}</span>
                    </span>
                    <span
                      className={
                        isLegendAge
                          ? 'text-amber-300 font-bold'
                          : 'text-slate-400'
                      }
                    >
                      {player.age}세{isLegendAge ? ' · 은퇴 임박' : ''}
                    </span>
                  </div>

                  <div className="text-base sm:text-lg font-extrabold text-white truncate mt-0.5">
                    {player.name}
                  </div>

                  <div className="text-[11px] font-mono-num text-slate-400 mt-0.5">
                    {player.joinedYear}년~ · 통산 {player.stats.gamesPlayed}경기 출전
                  </div>
                </div>
              </div>

              <div className="pt-2.5 border-t border-white/[0.07] flex items-center justify-between gap-2 font-mono-num text-xs">
                <span className="text-slate-400 text-[11px]">통산 기록</span>
                <span className="font-bold text-slate-100 tabular-nums text-right">
                  {formatKeyPlayerPrimaryStat(player)}
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
