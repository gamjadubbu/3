import { useState } from 'react';
import { CONFERENCES, DIVISIONS } from '../../data/nflTeams';
import {
  formatWinPct,
  getConferencePlayoffPicture,
  getDivisionStandings,
  getSeasonEraRules,
  type FranchiseSeasonState,
  type TeamStanding,
} from '../../engine/season';

interface SeasonStandingsTabProps {
  season: FranchiseSeasonState;
  userTeamId: string;
  standings: Record<string, TeamStanding>;
}

function StandingsTable({
  rows,
  userTeamId,
  showDivision,
}: {
  rows: TeamStanding[];
  userTeamId: string;
  showDivision?: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs font-mono-num">
        <thead>
          <tr className="text-slate-400 border-b border-white/[0.08] text-[11px]">
            <th className="text-left py-2 pl-3 pr-2 font-sans font-semibold">구단</th>
            <th className="text-right py-2 px-1.5">승</th>
            <th className="text-right py-2 px-1.5">패</th>
            <th className="text-right py-2 px-1.5">무</th>
            <th className="text-right py-2 px-2">승률</th>
            <th className="text-right py-2 px-1.5">득점</th>
            <th className="text-right py-2 px-1.5">실점</th>
            <th className="text-right py-2 px-2">득실</th>
            <th className="text-right py-2 px-2 hidden sm:table-cell">DIV</th>
            <th className="text-right py-2 pl-1.5 pr-3">연속</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.05]">
          {rows.map((s, idx) => {
            const isUser = s.team.id === userTeamId;
            return (
              <tr
                key={s.team.id}
                className={
                  isUser
                    ? 'bg-amber-400/[0.09] text-white'
                    : 'hover:bg-white/[0.02] text-slate-200'
                }
              >
                <td className="py-2 pl-3 pr-2">
                  <div className="flex items-center gap-2 min-w-[140px]">
                    <span className="text-slate-500 w-4 text-right">{idx + 1}</span>
                    <span
                      className="w-7 h-5 rounded flex items-center justify-center font-display text-[11px] font-extrabold text-white border shrink-0"
                      style={{
                        backgroundColor: s.team.primaryColor,
                        borderColor: s.team.secondaryColor,
                      }}
                    >
                      {s.team.abbr}
                    </span>
                    <span
                      className={`font-sans truncate ${
                        isUser ? 'font-bold text-amber-300' : 'font-medium'
                      }`}
                    >
                      {s.team.nickname}
                    </span>
                    {showDivision && (
                      <span className="text-[10px] text-slate-500 shrink-0">
                        {s.team.division}
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-2 px-1.5 text-right font-bold text-white">
                  {s.wins}
                </td>
                <td className="py-2 px-1.5 text-right">{s.losses}</td>
                <td className="py-2 px-1.5 text-right text-slate-400">{s.ties}</td>
                <td className="py-2 px-2 text-right font-semibold text-sky-300">
                  {formatWinPct(s.winPct)}
                </td>
                <td className="py-2 px-1.5 text-right text-slate-300">
                  {s.pointsFor}
                </td>
                <td className="py-2 px-1.5 text-right text-slate-400">
                  {s.pointsAgainst}
                </td>
                <td
                  className={`py-2 px-2 text-right font-semibold ${
                    s.pointDiff > 0
                      ? 'text-emerald-400'
                      : s.pointDiff < 0
                        ? 'text-rose-400'
                        : 'text-slate-400'
                  }`}
                >
                  {s.pointDiff > 0 ? `+${s.pointDiff}` : s.pointDiff}
                </td>
                <td className="py-2 px-2 text-right text-slate-400 hidden sm:table-cell">
                  {s.divWins}-{s.divLosses}
                  {s.divTies > 0 ? `-${s.divTies}` : ''}
                </td>
                <td
                  className={`py-2 pl-1.5 pr-3 text-right font-semibold ${
                    s.streak.startsWith('W')
                      ? 'text-emerald-400'
                      : s.streak.startsWith('L')
                        ? 'text-rose-400'
                        : 'text-slate-500'
                  }`}
                >
                  {s.streak}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function SeasonStandingsTab({
  season,
  userTeamId,
  standings,
}: SeasonStandingsTabProps) {
  const [viewMode, setViewMode] = useState<'division' | 'conference'>('division');
  const eraRules = getSeasonEraRules(season);
  const totalActiveDivisions = CONFERENCES.reduce(
    (acc, conf) =>
      acc +
      DIVISIONS.filter(
        (div) => getDivisionStandings(standings, conf, div).length > 0
      ).length,
    0
  );

  return (
    <div className="space-y-5">
      {/* View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white">
            디비전 & 컨퍼런스 순위표 (Standings)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {season.seasonYear} 시즌 ({season.activeTeamIds.length}개 구단) · 승률 · 승자승 · 디비전 승률 · 득실차 순 정렬
          </p>
        </div>

        <div
          className="inline-flex items-center bg-[#101723] p-1 rounded-lg border border-white/[0.08]"
          role="tablist"
          aria-label="순위표 보기 방식"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'division'}
            onClick={() => setViewMode('division')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              viewMode === 'division'
                ? 'bg-[#1E2A3F] text-amber-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            디비전별 ({totalActiveDivisions}개 지구)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'conference'}
            onClick={() => setViewMode('conference')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              viewMode === 'conference'
                ? 'bg-[#1E2A3F] text-amber-400'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            컨퍼런스별 ({eraRules.conferenceLabels.AFC} / {eraRules.conferenceLabels.NFC})
          </button>
        </div>
      </div>

      {viewMode === 'division' ? (
        <div className="space-y-6">
          {CONFERENCES.map((conf) => {
            const activeDivs = DIVISIONS.filter(
              (div) => getDivisionStandings(standings, conf, div).length > 0
            );
            return (
              <section key={conf} className="space-y-3">
                <h3 className="font-display text-xl font-bold tracking-wide text-white border-b border-white/[0.08] pb-1.5">
                  {eraRules.conferenceFullNames[conf]}
                </h3>
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {activeDivs.map((div) => {
                    const rows = getDivisionStandings(standings, conf, div);
                    return (
                      <div
                        key={`${conf}-${div}`}
                        className="bg-[#131A26] border border-white/[0.08] rounded-xl overflow-hidden"
                      >
                        <div className="px-3.5 py-2 bg-[#101723] border-b border-white/[0.07] text-xs font-bold tracking-wider text-slate-300 uppercase">
                          {eraRules.conferenceLabels[conf]} {eraRules.divisionLabels[div]}
                        </div>
                        <StandingsTable rows={rows} userTeamId={userTeamId} />
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {CONFERENCES.map((conf) => {
            const confRows = getConferencePlayoffPicture(
              standings,
              conf,
              eraRules
            ).map((p) => p.standing);
            return (
              <div
                key={conf}
                className="bg-[#131A26] border border-white/[0.08] rounded-xl overflow-hidden"
              >
                <div className="px-4 py-2.5 bg-[#101723] border-b border-white/[0.08] flex items-center justify-between">
                  <span className="font-display text-lg font-bold text-white">
                    {eraRules.conferenceLabels[conf]} STANDINGS
                  </span>
                  <span className="text-[11px] font-mono-num text-slate-400">
                    상위 {eraRules.playoffTeamsPerConf}팀 플레이오프 진출
                  </span>
                </div>
                <StandingsTable
                  rows={confRows}
                  userTeamId={userTeamId}
                  showDivision
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
