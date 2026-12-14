import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  GraduationCap,
  Shield,
  Sparkles,
  UserMinus,
  Users,
  Zap,
} from 'lucide-react';
import type { NFLTeam } from '../../data/nflTeams';
import {
  ensureNflUserRoster,
  type NflRosterPlayer,
} from '../../engine/nflRoster';
import {
  ensureSeasonKeyPlayers,
  type FranchiseSeasonState,
} from '../../engine/season';
import { KeyPlayersSection } from './KeyPlayersSection';

interface SeasonRosterTabProps {
  season: FranchiseSeasonState;
  team: NFLTeam;
}

type RosterFilter = 'ALL' | 'ACQUIRED' | 'OFF' | 'DEF';

export function SeasonRosterTab({ season, team }: SeasonRosterTabProps) {
  const [filter, setFilter] = useState<RosterFilter>('ALL');

  const keyPlayers = useMemo(() => ensureSeasonKeyPlayers(season), [season]);
  const { active: activeRoster, departed: departedPlayers } = useMemo(
    () => ensureNflUserRoster(season),
    [season]
  );

  const acquiredPlayers = useMemo(
    () => activeRoster.filter((p) => p.origin !== 'INITIAL'),
    [activeRoster]
  );

  const filteredRoster = useMemo(() => {
    if (filter === 'ACQUIRED') return acquiredPlayers;
    if (filter === 'OFF') return activeRoster.filter((p) => p.side === 'OFF');
    if (filter === 'DEF') return activeRoster.filter((p) => p.side === 'DEF');
    return activeRoster;
  }, [activeRoster, acquiredPlayers, filter]);

  const collegeLegacy = season.career.collegeCareerSummary;

  return (
    <div data-testid="nfl-roster-tab" className="space-y-6">
      {/* Optional College Coaching Alma Mater Legacy Card */}
      {collegeLegacy && (
        <section
          data-testid="nfl-college-legacy-banner"
          className="rounded-xl border border-emerald-400/35 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
          style={{
            background: `linear-gradient(105deg, ${collegeLegacy.primaryColor}40 0%, #101928 55%, #0D1522 100%)`,
          }}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className="w-12 h-12 rounded-lg flex items-center justify-center font-display text-lg font-extrabold text-white border-2 shrink-0"
              style={{
                backgroundColor: collegeLegacy.primaryColor,
                borderColor: collegeLegacy.secondaryColor,
              }}
            >
              {collegeLegacy.schoolAbbr}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-mono-num font-bold text-emerald-300 flex items-center gap-1.5">
                <GraduationCap className="w-3.5 h-3.5" />
                <span>대학 풋볼(CFB) 감독 출신 커리어 레거시</span>
              </div>
              <div className="text-base font-extrabold text-white truncate">
                전 {collegeLegacy.schoolName} 감독 ({collegeLegacy.conferenceShort} ·{' '}
                {collegeLegacy.seasonsCoached}시즌)
              </div>
              <div className="text-xs text-slate-300 mt-0.5">
                대학 통산 {collegeLegacy.totalWins}승 {collegeLegacy.totalLosses}패 · 컨퍼런스 우승{' '}
                {collegeLegacy.confChampionships}회 · CFP {collegeLegacy.cfpAppearances}회 · 내셔널 타이틀{' '}
                {collegeLegacy.nationalChampionships}회
                {collegeLegacy.heismanWinners > 0
                  ? ` · 하이즈먼 배출 ${collegeLegacy.heismanWinners}명`
                  : ''}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Franchise Key Players Trio */}
      <KeyPlayersSection
        team={team}
        keyPlayers={keyPlayers}
        seasonYear={season.seasonYear}
        mode={season.mode}
      />

      {/* Roster Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          {
            label: `${season.seasonYear} 현역 핵심 로스터`,
            value: `${activeRoster.length}명`,
            sub: `공격 ${activeRoster.filter((p) => p.side === 'OFF').length} · 수비 ${activeRoster.filter((p) => p.side === 'DEF').length}`,
            tone: 'text-white',
          },
          {
            label: '직접 영입 선수 (드래프트·FA·트레이드)',
            value: `${acquiredPlayers.length}명`,
            sub: `드래프트 ${activeRoster.filter((p) => p.origin === 'DRAFT').length} · FA ${activeRoster.filter((p) => p.origin === 'FREE_AGENCY').length} · 트레이드 ${activeRoster.filter((p) => p.origin === 'TRADE').length}`,
            tone: 'text-emerald-300',
          },
          {
            label: '이적 · 은퇴 · 방출 명단',
            value: `${departedPlayers.length}명`,
            sub: '현역 로스터에서 자동 제외됨',
            tone: 'text-rose-300',
          },
          {
            label: '차기 1라운드 드래프트 지명권',
            value: `${season.nextDraftPickCount}장`,
            sub: season.tradeDeadlineSummary
              ? season.tradeDeadlineSummary.choice
              : '트레이드 데드라인 대기',
            tone: 'text-amber-300',
          },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-xl bg-[#111A2B] border border-white/[0.08] p-4"
          >
            <div className="text-xs text-slate-400">{metric.label}</div>
            <div
              className={`mt-1 font-display text-2xl font-extrabold tabular-nums ${metric.tone}`}
            >
              {metric.value}
            </div>
            <div className="mt-0.5 text-[11px] font-mono-num text-slate-400 truncate">
              {metric.sub}
            </div>
          </div>
        ))}
      </div>

      {/* Active Roster Grid */}
      <section className="rounded-xl bg-[#111A2B] border border-white/[0.08] overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-amber-400" />
              <span>{team.name} 현역 로스터 &amp; 영입 명단</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              드래프트 지명 신인, 오프시즌 FA 영입, 트레이드 데드라인 영입 선수가 즉시 추가되며, 트레이드·FA 이적·은퇴 선수는 현역에서 즉시 제외됩니다.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: `전체 (${activeRoster.length})` },
                { id: 'ACQUIRED', label: `영입 선수만 (${acquiredPlayers.length})` },
                {
                  id: 'OFF',
                  label: `공격 (${activeRoster.filter((p) => p.side === 'OFF').length})`,
                },
                {
                  id: 'DEF',
                  label: `수비 (${activeRoster.filter((p) => p.side === 'DEF').length})`,
                },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                data-testid={`nfl-roster-filter-${btn.id}`}
                onClick={() => setFilter(btn.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  filter === btn.id
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-[#0B121F] text-slate-300 hover:bg-[#17233A] border border-white/[0.08]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {filteredRoster.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <div className="text-sm font-bold text-slate-200">
              {filter === 'ACQUIRED'
                ? '아직 드래프트·FA·트레이드로 영입한 선수가 없습니다.'
                : '조건에 해당하는 현역 선수가 없습니다.'}
            </div>
            <p className="text-xs text-slate-400">
              트레이드 데드라인(바이어 영입) 또는 오프시즌 드래프트 &amp; FA에서 선수를 영입하면 이곳 현역 명단에 실시간으로 반영됩니다.
            </p>
          </div>
        ) : (
          <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredRoster.map((player) => (
              <NflActivePlayerCard key={player.id} player={player} team={team} />
            ))}
          </div>
        )}
      </section>

      {/* Departed / Traded / Retired Players Section */}
      <section
        data-testid="nfl-departed-roster-section"
        className="rounded-xl bg-[#111A2B] border border-white/[0.08] overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
            <UserMinus className="w-4 h-4 text-rose-400" />
            <span>이적 · 은퇴 · 방출 명단 (Departed / Exited)</span>
          </h3>
          <span className="font-mono-num text-xs text-slate-400">
            총 {departedPlayers.length}명
          </span>
        </div>

        {departedPlayers.length === 0 ? (
          <div className="p-5 text-xs text-slate-400">
            아직 팀을 떠난 선수가 없습니다. 트레이드 데드라인 셀러 매각, 오프시즌 FA 이적, 샐러리캡 방출, 또는 노장 은퇴가 발생하면 현역 로스터에서 제거되고 이곳 이적·은퇴 기록에 남습니다.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {departedPlayers.map((dp) => {
              const reasonMeta =
                dp.departureReason === 'TRADED'
                  ? { label: '트레이드 이적', color: 'text-amber-300' }
                  : dp.departureReason === 'RETIRED'
                    ? { label: '은퇴', color: 'text-sky-300' }
                    : dp.departureReason === 'CAP_CUT'
                      ? { label: '샐러리캡 방출', color: 'text-rose-300' }
                      : { label: 'FA 이적', color: 'text-orange-300' };

              return (
                <div
                  key={`${dp.id}-${dp.departedYear ?? 0}`}
                  className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono-num font-bold text-slate-400 w-14 shrink-0">
                      {dp.position} #{dp.jerseyNumber}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-slate-200 flex items-center gap-2 flex-wrap">
                        <span>{dp.name}</span>
                        <span className={`text-[11px] font-bold ${reasonMeta.color}`}>
                          [{reasonMeta.label}]
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {dp.departureNote ?? `${dp.departedYear ?? season.seasonYear}년 팀 이탈`}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono-num text-[11px] text-slate-400 shrink-0">
                    {dp.departedYear ?? season.seasonYear}년 · {dp.age}세
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function NflActivePlayerCard({
  player,
  team,
}: {
  player: NflRosterPlayer;
  team: NFLTeam;
}) {
  const originMeta =
    player.origin === 'DRAFT'
      ? {
          label: `드래프트 신인 · ${player.acquiredYear}`,
          borderClass: 'border-emerald-400/45',
          labelClass: 'text-emerald-300',
          Icon: Sparkles,
        }
      : player.origin === 'FREE_AGENCY'
        ? {
            label: `FA 영입 · ${player.acquiredYear}`,
            borderClass: 'border-sky-400/45',
            labelClass: 'text-sky-300',
            Icon: Zap,
          }
        : player.origin === 'TRADE'
          ? {
              label: `트레이드 영입 · ${player.acquiredYear}`,
              borderClass: 'border-amber-400/50',
              labelClass: 'text-amber-300',
              Icon: ArrowLeftRight,
            }
          : {
              label: player.isKeyStarter ? '프랜차이즈 핵심 주전' : '기존 로스터 주전',
              borderClass: 'border-white/[0.08]',
              labelClass: 'text-slate-400',
              Icon: Shield,
            };

  const OriginIcon = originMeta.Icon;

  return (
    <article
      className={`rounded-lg bg-[#0B121F] border ${originMeta.borderClass} p-3.5 flex flex-col justify-between gap-2.5`}
    >
      <div>
        <div className="flex items-center justify-between gap-2 text-xs font-mono-num">
          <div className="flex items-center gap-2">
            <span
              className="px-1.5 py-0.5 rounded font-bold text-white text-[11px]"
              style={{ backgroundColor: team.primaryColor }}
            >
              {player.position} #{player.jerseyNumber}
            </span>
            {player.isKeyStarter && (
              <span className="text-[10px] font-bold text-amber-300">
                ★ KEY
              </span>
            )}
          </div>
          <span
            className={
              player.age >= 34
                ? 'text-amber-300 font-bold text-[11px]'
                : 'text-slate-400 text-[11px]'
            }
          >
            {player.age}세{player.age >= 35 ? ' · 은퇴 임박' : ''}
          </span>
        </div>

        <div className="mt-2 text-sm font-extrabold text-white truncate">
          {player.name}
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
          <span
            className={`font-semibold inline-flex items-center gap-1 ${originMeta.labelClass}`}
          >
            <OriginIcon className="w-3 h-3" />
            <span>{originMeta.label}</span>
          </span>
          {player.college && (
            <span className="text-slate-500">· {player.college}</span>
          )}
        </div>

        <p className="mt-1.5 text-xs text-slate-400 leading-snug">
          {player.note}
        </p>
      </div>

      {((player.offenseDelta ?? 0) > 0 || (player.defenseDelta ?? 0) > 0) && (
        <div className="pt-2 border-t border-white/[0.06] flex items-center gap-2.5 text-[11px] font-mono-num">
          {(player.offenseDelta ?? 0) > 0 && (
            <span className="text-emerald-300 font-bold">
              OFF +{player.offenseDelta}
            </span>
          )}
          {(player.defenseDelta ?? 0) > 0 && (
            <span className="text-sky-300 font-bold">
              DEF +{player.defenseDelta}
            </span>
          )}
        </div>
      )}
    </article>
  );
}
