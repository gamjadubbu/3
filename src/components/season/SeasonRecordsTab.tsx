import { useState } from 'react';
import { Award, Flame, History, ScrollText, Sparkles, Star, Trophy } from 'lucide-react';
import { resolveTeamForYear } from '../../data/nflHistory';
import {
  SCORIGAMI_TIERS,
  SCORIGAMI_TIER_META,
  classifyScorigamiTier,
  type ScorigamiTier,
} from '../../engine/franchiseMeta';
import {
  formatWinPct,
  getSeasonTeam,
  type FranchiseSeasonState,
  type TeamStanding,
} from '../../engine/season';
import { getSuperBowlRoman } from '../../engine/playoffs';
import { formatCoachDisplayTitle } from '../../engine/coachChronicle';
import {
  loadSharedChronicleArchive,
  mergeChronicleEntries,
} from '../../engine/rivalryAndChronicle';
import {
  loadSharedFranchiseLegends,
  mergeFranchiseLegends,
} from '../../engine/keyPlayers';
import { ScorigamiGrid } from './ScorigamiGrid';

interface SeasonRecordsTabProps {
  season: FranchiseSeasonState;
  userStanding: TeamStanding;
}

function LombardiTrophySvg() {
  return (
    <svg
      viewBox="0 0 64 96"
      className="w-11 h-16 shrink-0 drop-shadow-[0_0_12px_rgba(250,204,21,0.45)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lombardiSilver" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="45%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#64748B" />
        </linearGradient>
        <linearGradient id="lombardiGold" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#FACC15" />
          <stop offset="100%" stopColor="#CA8A04" />
        </linearGradient>
      </defs>
      {/* Football atop trophy */}
      <ellipse
        cx="34"
        cy="22"
        rx="16"
        ry="10"
        transform="rotate(-24 34 22)"
        fill="url(#lombardiSilver)"
        stroke="#F8FAFC"
        strokeWidth="1.2"
      />
      {/* Triangular concave stem */}
      <polygon
        points="24,31 40,31 48,80 16,80"
        fill="url(#lombardiSilver)"
        stroke="#94A3B8"
        strokeWidth="1"
      />
      {/* Base plaque */}
      <rect x="12" y="80" width="40" height="8" rx="2" fill="url(#lombardiGold)" />
      <rect x="18" y="88" width="28" height="4" rx="1" fill="#92400E" />
    </svg>
  );
}

export function SeasonRecordsTab({
  season,
  userStanding,
}: SeasonRecordsTabProps) {
  const [scorigamiFilter, setScorigamiFilter] = useState<
    'ALL' | 'USER' | ScorigamiTier
  >('ALL');
  const [selectedScoreKey, setSelectedScoreKey] = useState<string | null>(null);
  const career = season.career;
  const userTeam = getSeasonTeam(season, season.userTeamId);
  const filteredScorigamis = career.scorigamis.filter((entry) => {
    if (scorigamiFilter === 'USER') return entry.isUserGame;
    if (scorigamiFilter !== 'ALL') {
      const t = entry.tier ?? classifyScorigamiTier(entry.homeScore, entry.awayScore);
      return t === scorigamiFilter;
    }
    return true;
  });

  // Include current in-progress season W-L-T in live career readout
  const combinedWins = career.totalWins + userStanding.wins;
  const combinedLosses = career.totalLosses + userStanding.losses;
  const combinedTies = career.totalTies + userStanding.ties;
  const combinedGames = combinedWins + combinedLosses + combinedTies;
  const combinedWinPct =
    combinedGames > 0 ? (combinedWins + combinedTies * 0.5) / combinedGames : 0;

  // Include current season's completed postseason title if not yet archived via offseason
  const currentTitleUnarchived =
    season.postseason?.currentRound === 'COMPLETE' &&
    season.postseason.championTeamId === season.userTeamId &&
    !career.lombardiTrophies.some((t) => t.seasonYear === season.seasonYear);

  const currentPlayoffUnarchived =
    Boolean(season.postseason?.active) &&
    (season.postseason!.seeds.AFC.some((s) => s.standing.team.id === season.userTeamId) ||
      season.postseason!.seeds.NFC.some((s) => s.standing.team.id === season.userTeamId)) &&
    !career.seasonHistory.some((h) => h.seasonYear === season.seasonYear);

  const displayPlayoffAppearances =
    career.playoffAppearances + (currentPlayoffUnarchived ? 1 : 0);
  const displaySuperBowlWins =
    career.superBowlWins + (currentTitleUnarchived ? 1 : 0);

  const displayTrophies = [...career.lombardiTrophies];
  if (currentTitleUnarchived && season.postseason?.superBowlBoxScore) {
    const sb = season.postseason.superBowlBoxScore;
    const isHome = sb.homeTeam.id === season.userTeamId;
    displayTrophies.unshift({
      seasonYear: season.seasonYear,
      teamId: season.userTeamId,
      opponentId: season.postseason.runnerUpTeamId ?? '',
      score: `${isHome ? sb.homeScore : sb.awayScore}-${isHome ? sb.awayScore : sb.homeScore}`,
      mvpName: season.postseason.mvp?.playerName ?? 'Super Bowl MVP',
      record: `${userStanding.wins}-${userStanding.losses}${userStanding.ties > 0 ? `-${userStanding.ties}` : ''}`,
    });
  }

  const coyAwardsCount = career.coyAwardsCount ?? 0;
  const mergedChronicle = mergeChronicleEntries(
    career.leagueChronicle,
    loadSharedChronicleArchive()
  );
  const mergedLegends = mergeFranchiseLegends(
    career.retiredLegends,
    loadSharedFranchiseLegends()
  );

  return (
    <div data-testid="records-scorigami-tab" className="space-y-5">
      {/* Coach Career Overview KPIs */}
      <section className="rounded-xl bg-[#111927] border border-white/[0.08] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-white/[0.07]">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-display text-xl font-extrabold text-white tracking-wide">
                감독 통산 전적 &amp; 프랜차이즈 명예의 전당
              </h2>
              <p className="text-xs text-slate-400">
                {career.coachProfile
                  ? `${formatCoachDisplayTitle(career.coachProfile.coachName)} (${career.coachProfile.currentAge}세 · ${career.coachProfile.careerYear}년차 · ${career.coachProfile.teamStints.length}개 구단 역임) · 현재 ${userTeam.name}`
                  : `${userTeam.name} 감독 통산 커리어 (${career.seasonsCompleted + 1}번째 시즌 진행 중)`}
              </p>
            </div>
          </div>

          {season.userPerks.labels.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {season.userPerks.labels.map((lbl) => (
                <span
                  key={lbl}
                  className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-[11px] font-semibold text-emerald-200"
                >
                  ★ {lbl}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
          <div className="rounded-lg bg-[#0D1420] border border-white/[0.07] p-3.5">
            <div className="text-[11px] font-semibold text-slate-400">감독 통산 승패</div>
            <div
              data-testid="career-record-value"
              className="font-display text-3xl font-extrabold text-white mt-1 tabular-nums"
            >
              {combinedWins}-{combinedLosses}
              {combinedTies > 0 ? `-${combinedTies}` : ''}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              정규시즌 통산 {combinedGames}경기
            </div>
          </div>

          <div className="rounded-lg bg-[#0D1420] border border-white/[0.07] p-3.5">
            <div className="text-[11px] font-semibold text-slate-400">통산 승률</div>
            <div className="font-display text-3xl font-extrabold text-sky-300 mt-1 tabular-nums">
              {formatWinPct(combinedWinPct)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              현재 로스터 OFF {userTeam.offenseRating} / DEF {userTeam.defenseRating}
            </div>
          </div>

          <div className="rounded-lg bg-[#0D1420] border border-white/[0.07] p-3.5">
            <div className="text-[11px] font-semibold text-slate-400">플레이오프 진출</div>
            <div className="font-display text-3xl font-extrabold text-emerald-300 mt-1 tabular-nums">
              {displayPlayoffAppearances}회
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              포스트시즌 토너먼트 진출
            </div>
          </div>

          <div className="rounded-lg bg-gradient-to-br from-[#1C170B] to-[#0D1420] border border-yellow-400/35 p-3.5">
            <div className="text-[11px] font-semibold text-yellow-300">
              슈퍼볼 우승 · COY
            </div>
            <div
              data-testid="career-sb-wins"
              className="font-display text-3xl font-extrabold text-yellow-300 mt-1 tabular-nums flex items-baseline gap-2"
            >
              <span>{displaySuperBowlWins}회</span>
              {coyAwardsCount > 0 && (
                <span
                  data-testid="career-coy-count"
                  className="text-xs font-mono-num px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/50 text-amber-200"
                >
                  🏅 COY ×{coyAwardsCount}
                </span>
              )}
            </div>
            <div className="text-[11px] text-yellow-200/70 mt-0.5">
              롬바르디 트로피 · 올해의 감독상 {coyAwardsCount}회
            </div>
          </div>
        </div>
      </section>

      {/* Vince Lombardi Trophy Display Case */}
      <section
        data-testid="lombardi-trophy-case"
        className="rounded-xl bg-gradient-to-b from-[#171611] via-[#111826] to-[#0E1521] border border-yellow-400/30 p-4 sm:p-5"
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-yellow-400/20">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-yellow-400" />
            <h3 className="font-display text-lg font-extrabold text-yellow-200 tracking-wide">
              빈스 롬바르디 트로피 진열대 (VINCE LOMBARDI TROPHY CASE)
            </h3>
          </div>
          <span className="font-mono-num text-xs font-bold text-yellow-300">
            {displayTrophies.length} TROPHIES
          </span>
        </div>

        {displayTrophies.length === 0 ? (
          <div className="py-8 text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-yellow-400/10 border border-yellow-400/25 mb-2.5">
              <Trophy className="w-6 h-6 text-yellow-400/60" />
            </div>
            <div className="text-sm font-semibold text-slate-300">
              아직 진열된 빈스 롬바르디 트로피가 없습니다
            </div>
            <p className="text-xs text-slate-500 mt-1">
              슈퍼볼에서 우승하면 이곳에 시즌 연도, 스코어, MVP가 각인된 트로피가 영구 보관됩니다.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
            {displayTrophies.map((trophy, idx) => {
              const champTeam = resolveTeamForYear(
                trophy.teamId,
                trophy.seasonYear,
                season.mode
              );
              const oppTeam = resolveTeamForYear(
                trophy.opponentId,
                trophy.seasonYear,
                season.mode
              );
              return (
                <div
                  key={`trophy-${trophy.seasonYear}-${idx}`}
                  className="rounded-lg bg-[#12161F] border border-yellow-400/45 p-3.5 flex items-center gap-3.5 shadow-[0_0_20px_rgba(250,204,21,0.08)]"
                >
                  <LombardiTrophySvg />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-xs font-bold text-yellow-300">
                        {trophy.seasonYear} · SB {getSuperBowlRoman(trophy.seasonYear)}
                      </span>
                      <span className="font-mono-num text-xs font-extrabold text-white bg-yellow-400/20 px-1.5 py-0.5 rounded">
                        {trophy.score}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-white mt-1 truncate">
                      {champTeam.name}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      vs {oppTeam.abbr} · 정규 {trophy.record}
                    </div>
                    <div className="text-[11px] text-amber-300/90 mt-1 truncate">
                      MVP: {trophy.mvpName}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Scorigami Matrix + 5-Tier Hall of Records */}
      <section
        data-testid="scorigami-tracker-section"
        className="rounded-xl bg-[#111927] border border-white/[0.08] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-fuchsia-400" />
            <div>
              <h3 className="font-display text-lg font-extrabold text-white tracking-wide">
                🚨 스코리가미 트래커 (SCORIGAMI HALL OF RECORDS)
              </h3>
              <p className="text-xs text-slate-400">
                세션 최초 달성 스코어를 5단계 희귀도(노말·언커먼·레어·스페셜·레전더리)로 분류하고 매트릭스에 영구 기록합니다
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center rounded-lg bg-[#0D1420] border border-white/10 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setScorigamiFilter('ALL')}
                className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                  scorigamiFilter === 'ALL'
                    ? 'bg-fuchsia-500/30 text-fuchsia-200'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                전체 ({career.scorigamis.length})
              </button>
              <button
                type="button"
                onClick={() => setScorigamiFilter('USER')}
                className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                  scorigamiFilter === 'USER'
                    ? 'bg-fuchsia-500/30 text-fuchsia-200'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                내 경기 ({career.scorigamis.filter((e) => e.isUserGame).length})
              </button>
              {SCORIGAMI_TIERS.map((tier) => {
                const meta = SCORIGAMI_TIER_META[tier];
                const cnt = career.scorigamis.filter(
                  (e) =>
                    (e.tier ?? classifyScorigamiTier(e.homeScore, e.awayScore)) ===
                    tier
                ).length;
                return (
                  <button
                    key={`filter-${tier}`}
                    type="button"
                    onClick={() => setScorigamiFilter(tier)}
                    className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                      scorigamiFilter === tier
                        ? 'bg-white/15 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {meta.labelKo} ({cnt})
                  </button>
                );
              })}
            </div>
            <span
              data-testid="scorigami-count-badge"
              className="px-2.5 py-1 rounded bg-fuchsia-500/20 border border-fuchsia-400/60 font-mono-num text-xs font-bold text-fuchsia-200"
            >
              고유 스코어 {career.seenScoreKeys.length}종 달성
            </span>
          </div>
        </div>

        {/* Triangular Winner vs Loser Scorigami Matrix */}
        <ScorigamiGrid
          scorigamis={career.scorigamis}
          scoreCounts={career.scoreCounts ?? {}}
          activeTierFilter={scorigamiFilter}
          onSelectTierFilter={setScorigamiFilter}
          selectedKey={selectedScoreKey}
          onSelectKey={setSelectedScoreKey}
        />

        {filteredScorigamis.length === 0 ? (
          <div className="py-6 text-center text-sm text-slate-400">
            {career.scorigamis.length === 0
              ? '아직 달성된 스코리가미가 없습니다. 경기를 진행하거나 주차를 시뮬레이션하면 세션 최초 스코어가 모두 자동 기록됩니다!'
              : '선택한 등급 필터에 해당하는 스코리가미 기록이 없습니다.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
            {filteredScorigamis.map((entry) => {
              const home = resolveTeamForYear(
                entry.homeTeamId,
                entry.seasonYear,
                season.mode
              );
              const away = resolveTeamForYear(
                entry.awayTeamId,
                entry.seasonYear,
                season.mode
              );
              const tier =
                entry.tier ??
                classifyScorigamiTier(entry.homeScore, entry.awayScore);
              const meta = SCORIGAMI_TIER_META[tier];
              const count = career.scoreCounts?.[entry.scoreKey] ?? 1;
              const isSelected = selectedScoreKey === entry.scoreKey;

              return (
                <button
                  key={entry.id}
                  type="button"
                  data-testid="scorigami-entry-card"
                  onClick={() =>
                    setSelectedScoreKey(isSelected ? null : entry.scoreKey)
                  }
                  className={`text-left rounded-lg p-3 border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#192338] border-white/70 ring-1 ring-white/40'
                      : entry.isUserGame
                        ? `bg-fuchsia-950/20 ${meta.cardBorderClass}`
                        : `bg-[#0D1420] ${meta.cardBorderClass} hover:bg-[#131D2F]`
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono-num font-extrabold ${meta.badgeClass}`}
                    >
                      <span
                        className="w-2 h-2 rounded-[2px]"
                        style={{ backgroundColor: meta.cellColor }}
                      />
                      <span>
                        {meta.labelKo} · {entry.scoreKey}
                      </span>
                    </span>
                    <span className="text-[10px] font-mono-num text-slate-400">
                      {entry.seasonYear} · {entry.stageLabel}
                    </span>
                  </div>

                  <div className="flex items-center justify-between mt-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                      <span
                        className="px-1.5 py-0.5 rounded text-[11px] font-display"
                        style={{ backgroundColor: away.primaryColor }}
                      >
                        {away.abbr}
                      </span>
                      <span className="font-mono-num text-base font-extrabold">
                        {entry.awayScore}
                      </span>
                      <span className="text-slate-500">:</span>
                      <span className="font-mono-num text-base font-extrabold">
                        {entry.homeScore}
                      </span>
                      <span
                        className="px-1.5 py-0.5 rounded text-[11px] font-display"
                        style={{ backgroundColor: home.primaryColor }}
                      >
                        {home.abbr}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 font-mono-num text-[10px]">
                      {entry.isUserGame && (
                        <span className="px-1.5 py-0.5 rounded bg-white/10 text-white font-bold">
                          MY
                        </span>
                      )}
                      <span className="text-slate-400">{count}회</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Offseason League Power Movers & Season History */}
      {(season.lastOffseasonMovers.length > 0 || career.seasonHistory.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {season.lastOffseasonMovers.length > 0 && (
            <section className="rounded-xl bg-[#111927] border border-white/[0.08] p-4">
              <div className="flex items-center gap-2 pb-2.5 border-b border-white/[0.07]">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">
                  {season.seasonYear} 오프시즌 AI 급상승 다크호스
                </h3>
              </div>
              <div className="space-y-2 mt-3">
                {season.lastOffseasonMovers.map((m) => {
                  const t = getSeasonTeam(season, m.teamId);
                  return (
                    <div
                      key={m.teamId}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0D1420] border border-white/[0.06] text-xs"
                    >
                      <div className="flex items-center gap-2 font-bold text-white">
                        <span
                          className="w-7 h-6 rounded flex items-center justify-center font-display text-xs"
                          style={{ backgroundColor: t.primaryColor }}
                        >
                          {t.abbr}
                        </span>
                        <span>{t.name}</span>
                      </div>
                      <div className="font-mono-num text-[11px] flex items-center gap-2">
                        <span className="text-slate-300">
                          OFF {t.offenseRating} ({m.offDelta >= 0 ? `+${m.offDelta}` : m.offDelta})
                        </span>
                        <span className="text-emerald-300 font-bold">
                          DEF {t.defenseRating} ({m.defDelta >= 0 ? `+${m.defDelta}` : m.defDelta})
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {career.seasonHistory.length > 0 && (
            <section className="rounded-xl bg-[#111927] border border-white/[0.08] p-4">
              <div className="flex items-center gap-2 pb-2.5 border-b border-white/[0.07]">
                <History className="w-4 h-4 text-sky-400" />
                <h3 className="text-sm font-bold text-white">시즌별 감독 커리어 히스토리</h3>
              </div>
              <div className="space-y-2 mt-3">
                {career.seasonHistory.map((h) => {
                  const champ = h.championTeamId
                    ? resolveTeamForYear(h.championTeamId, h.seasonYear, season.mode)
                    : null;
                  return (
                    <div
                      key={`hist-${h.seasonYear}`}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0D1420] border border-white/[0.06] text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono-num font-bold text-amber-300">
                          {h.seasonYear}
                        </span>
                        <span className="font-mono-num font-bold text-white">
                          {h.wins}-{h.losses}
                          {h.ties > 0 ? `-${h.ties}` : ''}
                        </span>
                        <span className="text-slate-300">{h.playoffResult}</span>
                      </div>
                      {champ && (
                        <span className="text-[11px] text-slate-400">
                          SB 우승: <strong className="text-yellow-300">{champ.abbr}</strong>
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
      {/* League Chronicle Timeline (📜 리그 연대기) */}
      <section
        data-testid="league-chronicle-section"
        className="rounded-xl bg-[#111927] border border-amber-400/25 p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
          <div className="flex items-center gap-2">
            <ScrollText className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="font-display text-lg font-extrabold text-white tracking-wide">
                📜 리그 연대기 (LEAGUE CHRONICLE)
              </h3>
              <p className="text-xs text-slate-400">
                매 시즌 슈퍼볼 우승팀, 올해의 감독상(COY), 리그 MVP, 무패·역전 하이라이트가 영구 타임라인으로 누적됩니다
              </p>
            </div>
          </div>
          <span className="font-mono-num text-xs font-bold text-amber-300">
            총 {mergedChronicle.length}시즌 기록
          </span>
        </div>

        {mergedChronicle.length === 0 ? (
          <div className="py-6 text-center text-xs sm:text-sm text-slate-400">
            아직 완료된 시즌 연대기가 없습니다. 슈퍼볼을 마무리하면 우승팀·COY·MVP가 자동으로 연대기에 등재됩니다.
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
            {mergedChronicle.map((entry) => (
              <div
                key={entry.id}
                data-testid={`chronicle-row-${entry.seasonYear}`}
                className="rounded-lg bg-[#0D1420] border border-white/[0.08] p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
                    <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/45 text-amber-300 font-bold">
                      {entry.seasonYear} · SB {entry.superBowlRoman}
                    </span>
                    <span className="text-white font-bold">
                      🏆 {entry.championName} ({entry.superBowlScore} vs {entry.runnerUpAbbr})
                    </span>
                    <span className="text-slate-400">
                      내 팀({entry.userTeamAbbr}): {entry.userRecord} · {entry.userFinish}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-300">
                    <span>
                      🏅 COY:{' '}
                      <strong className={entry.coyIsUser ? 'text-amber-300' : 'text-white'}>
                        {entry.coyCoachName} ({entry.coyTeamAbbr})
                      </strong>
                    </span>
                    <span>
                      ⭐ MVP:{' '}
                      <strong className="text-sky-300">
                        {entry.leagueMvpName} ({entry.leagueMvpTeamAbbr})
                      </strong>
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {entry.highlights.map((hl, idx) => (
                    <span
                      key={`${entry.id}-hl-${idx}`}
                      className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[11px] text-emerald-200 font-semibold"
                    >
                      {hl}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Retired Franchise Legends Archive (🏆 영구결번 전설 아카이브) */}
      <section
        data-testid="franchise-legends-archive-section"
        className="rounded-xl bg-[#111927] border border-yellow-400/25 p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
          <div className="flex items-center gap-2">
            <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
            <div>
              <h3 className="font-display text-lg font-extrabold text-yellow-200 tracking-wide">
                🏆 구단 전설 아카이브 — 영구결번 (RETIRED JERSEYS)
              </h3>
              <p className="text-xs text-slate-400">
                35세 이상으로 은퇴한 프랜차이즈 핵심 스타의 영구결번 등번호와 통산 기록이 영구 헌정됩니다
              </p>
            </div>
          </div>
          <span className="font-mono-num text-xs font-bold text-yellow-300">
            영구결번 {mergedLegends.length}명
          </span>
        </div>

        {mergedLegends.length === 0 ? (
          <div className="py-6 text-center text-xs sm:text-sm text-slate-400">
            아직 영구결번으로 헌정된 프랜차이즈 전설이 없습니다. 핵심 스타 3인방이 35세를 넘어 은퇴하면 오프시즌 헌정식과 함께 이곳에 등재됩니다.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {mergedLegends.map((legend) => (
              <div
                key={legend.id}
                data-testid={`retired-legend-card-${legend.id}`}
                className="rounded-lg bg-[#0D1420] border border-yellow-400/35 p-3.5 flex items-center gap-3.5"
              >
                <div
                  className="w-12 h-12 rounded-lg flex flex-col items-center justify-center font-display font-extrabold text-white border-2 shrink-0"
                  style={{
                    backgroundColor: legend.primaryColor,
                    borderColor: legend.secondaryColor,
                  }}
                >
                  <span className="text-[10px] leading-none opacity-85">
                    {legend.teamAbbr}
                  </span>
                  <span className="text-lg leading-none mt-0.5">
                    #{legend.jerseyNumber}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-white truncate">
                      {legend.playerName}
                    </span>
                    <span className="text-[10px] font-mono-num font-bold text-yellow-300 shrink-0">
                      {legend.retiredYear} 은퇴
                    </span>
                  </div>
                  <div className="text-[11px] font-mono-num text-slate-400 mt-0.5">
                    {legend.position} · {legend.teamName} · {legend.retiredAge}세 은퇴
                  </div>
                  <div className="text-[11px] font-mono-num text-emerald-300 mt-1 truncate">
                    {legend.careerStatSummary}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
