import { useMemo, useState } from 'react';
import { Award, Calendar, Grid3X3, ScrollText, Sparkles, Star, Trophy, X } from 'lucide-react';
import type { FranchiseSeasonState } from '../../engine/season';
import type { ScorigamiTier } from '../../engine/franchiseMeta';
import {
  formatKoreanTimestamp,
  mergeScorigamisIntoArchive,
  type LegacyHallOfFameArchive,
} from '../../engine/careerStorage';
import {
  loadSharedChronicleArchive,
  mergeChronicleEntries,
} from '../../engine/rivalryAndChronicle';
import {
  loadSharedFranchiseLegends,
  mergeFranchiseLegends,
} from '../../engine/keyPlayers';
import { CoachPixelPortrait } from './CoachPixelPortraits';
import { ScorigamiGrid } from './ScorigamiGrid';

interface HallOfFameModalProps {
  legacyArchive: LegacyHallOfFameArchive;
  activeSeason?: FranchiseSeasonState | null;
  onClose: () => void;
}

type ArchiveTab = 'coaches' | 'scorigami' | 'chronicle' | 'legends';

export function HallOfFameModal({
  legacyArchive,
  activeSeason,
  onClose,
}: HallOfFameModalProps) {
  const [activeTab, setActiveTab] = useState<ArchiveTab>('coaches');
  const [tierFilter, setTierFilter] = useState<ScorigamiTier | 'ALL' | 'USER'>('ALL');
  const [selectedScoreKey, setSelectedScoreKey] = useState<string | null>(null);

  // Combine permanent cross-career archive with any active in-progress season Scorigamis
  const combinedArchive = useMemo(() => {
    if (!activeSeason?.career) return legacyArchive;
    return mergeScorigamisIntoArchive(
      legacyArchive,
      activeSeason.career.scorigamis ?? [],
      activeSeason.career.scoreCounts ?? {}
    );
  }, [legacyArchive, activeSeason]);

  const coaches = legacyArchive.retiredCoaches;
  const combinedChronicle = useMemo(
    () =>
      mergeChronicleEntries(
        activeSeason?.career.leagueChronicle,
        loadSharedChronicleArchive()
      ),
    [activeSeason]
  );
  const combinedLegends = useMemo(
    () =>
      mergeFranchiseLegends(
        activeSeason?.career.retiredLegends,
        loadSharedFranchiseLegends()
      ),
    [activeSeason]
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hof-modal-title"
      data-testid="hall-of-fame-modal"
    >
      <div className="w-full max-w-6xl max-h-[90vh] bg-[#071510] border-2 border-amber-500/45 rounded-xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Top Archival Banner */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#05160F] via-[#0B291C] to-[#05160F] border-b border-amber-500/25 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-amber-500/15 border border-amber-400/50 flex items-center justify-center shrink-0">
              <Trophy className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <h2
                id="hof-modal-title"
                className="font-display text-2xl font-extrabold tracking-wide text-amber-300 leading-none"
              >
                명예의 전당 &amp; 영구 기록실
              </h2>
              <p className="text-xs text-emerald-200/75 mt-1 font-mono-num">
                역대 은퇴 감독 {coaches.length}명 · 영구 누적 스코리가미 {combinedArchive.scorigamis.length}건 (새 커리어 시작 시에도 영구 보존)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="명예의 전당 닫기"
            data-testid="close-hof-modal-btn"
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="px-5 pt-3 bg-[#091B14] border-b border-white/[0.08] flex items-center gap-2 overflow-x-auto shrink-0">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'coaches'}
            data-testid="hof-tab-coaches"
            onClick={() => setActiveTab('coaches')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'coaches'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>역대 은퇴 감독 ({coaches.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'scorigami'}
            data-testid="hof-tab-scorigami"
            onClick={() => setActiveTab('scorigami')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'scorigami'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Grid3X3 className="w-4 h-4" />
            <span>영구 스코리가미 도감 ({combinedArchive.scorigamis.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'chronicle'}
            data-testid="hof-tab-chronicle"
            onClick={() => setActiveTab('chronicle')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'chronicle'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ScrollText className="w-4 h-4" />
            <span>📜 리그 연대기 ({combinedChronicle.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'legends'}
            data-testid="hof-tab-legends"
            onClick={() => setActiveTab('legends')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'legends'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Star className="w-4 h-4" />
            <span>🏆 구단 전설 ({combinedLegends.length})</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === 'coaches' ? (
            coaches.length === 0 ? (
              <div
                data-testid="hof-empty-coaches"
                className="rounded-xl border border-dashed border-amber-500/30 bg-[#05110C] py-14 px-6 text-center space-y-3"
              >
                <div className="w-14 h-14 mx-auto rounded-xl bg-amber-500/10 border border-amber-400/30 flex items-center justify-center">
                  <Trophy className="w-7 h-7 text-amber-300/70" />
                </div>
                <h3 className="text-base font-bold text-amber-200">
                  아직 은퇴하여 헌액된 감독이 없습니다
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
                  프랜차이즈 시즌 허브 또는 오프시즌에서 [명예로운 은퇴 선언]을 진행하면 감독의 통산 업적과 커리어 엔딩 등급이 이곳에 영구 기록됩니다.
                </p>
              </div>
            ) : (
              <div className="space-y-4" data-testid="hof-coaches-list">
                {coaches.map((coach, idx) => {
                  const winPctDisplay = `${(coach.winPct * 100).toFixed(1)}%`;
                  const recordText =
                    coach.totalTies > 0
                      ? `${coach.totalWins}승 ${coach.totalLosses}패 ${coach.totalTies}무`
                      : `${coach.totalWins}승 ${coach.totalLosses}패`;
                  return (
                    <article
                      key={coach.id}
                      data-testid={`hof-coach-card-${idx}`}
                      className="rounded-xl bg-[#0A1F17] border border-amber-500/30 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      {/* Left: Portrait + Identity + Stints */}
                      <div className="flex items-start gap-4 min-w-0">
                        <div
                          className="p-1.5 rounded-lg bg-[#05120D] border-2 shrink-0"
                          style={{ borderColor: coach.accentColor }}
                        >
                          <CoachPixelPortrait role="COACH" size={52} />
                        </div>
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-num text-xs font-bold text-amber-400">
                              #{idx + 1}
                            </span>
                            <span
                              className="px-2 py-0.5 rounded text-[11px] font-bold border"
                              style={{
                                borderColor: coach.accentColor,
                                color: coach.accentColor,
                                backgroundColor: 'rgba(5, 18, 13, 0.85)',
                              }}
                            >
                              {coach.endingBadge}
                            </span>
                            <span className="text-[11px] font-mono-num text-slate-400">
                              {coach.mode === 'historical' ? '1966 히스토리컬' : '현대 프랜차이즈'} ·{' '}
                              {coach.startYear}–{coach.retiredYear}
                            </span>
                          </div>

                          <h3 className="text-lg font-extrabold text-white tracking-tight flex flex-wrap items-baseline gap-2">
                            <span>{coach.coachDisplayTitle}</span>
                            <span className="text-xs font-mono-num font-semibold text-emerald-300">
                              {coach.startAge}세 → {coach.retiredAge}세 ({coach.careerYears}년차)
                            </span>
                          </h3>

                          <p
                            className="text-xs font-semibold"
                            style={{ color: coach.accentColor }}
                          >
                            {coach.endingTitle}
                          </p>

                          {/* Team Stints */}
                          {coach.teamStints.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              {coach.teamStints.map((stint, sIdx) => (
                                <span
                                  key={`${coach.id}-stint-${sIdx}`}
                                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#05120D] border border-white/10 text-[11px] font-mono-num text-slate-200"
                                >
                                  <span
                                    className="w-2.5 h-2.5 rounded-sm border shrink-0"
                                    style={{
                                      backgroundColor: stint.primaryColor,
                                      borderColor: stint.secondaryColor,
                                    }}
                                  />
                                  <span className="font-bold text-white">
                                    {stint.abbr}
                                  </span>
                                  <span className="text-slate-400">
                                    ({stint.fromYear}–{stint.toYear})
                                  </span>
                                  {stint.superBowlWins > 0 && (
                                    <span className="text-amber-300 font-bold">
                                      SB×{stint.superBowlWins}
                                    </span>
                                  )}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right: Tabular Career KPI Strip */}
                      <div className="flex flex-col items-start lg:items-end gap-2 shrink-0">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full lg:w-auto font-mono-num">
                          <div className="px-3 py-2 rounded-lg bg-[#05120D] border border-white/10 text-center">
                            <div className="text-[10px] text-slate-400">통산 전적</div>
                            <div className="text-xs font-bold text-white whitespace-nowrap">
                              {recordText}
                            </div>
                            <div className="text-[10px] text-emerald-300">
                              승률 {winPctDisplay}
                            </div>
                          </div>
                          <div className="px-3 py-2 rounded-lg bg-[#05120D] border border-white/10 text-center">
                            <div className="text-[10px] text-slate-400">슈퍼볼</div>
                            <div className="text-sm font-extrabold text-amber-300">
                              {coach.superBowlWins}회
                            </div>
                          </div>
                          <div className="px-3 py-2 rounded-lg bg-[#05120D] border border-white/10 text-center">
                            <div className="text-[10px] text-slate-400">플레이오프</div>
                            <div className="text-sm font-bold text-sky-300">
                              {coach.playoffAppearances}회
                            </div>
                          </div>
                          <div className="px-3 py-2 rounded-lg bg-[#05120D] border border-white/10 text-center">
                            <div className="text-[10px] text-slate-400">스코리가미</div>
                            <div className="text-sm font-bold text-fuchsia-300 inline-flex items-center gap-1 justify-center">
                              <Sparkles className="w-3 h-3" />
                              {coach.scorigamiCount}
                            </div>
                          </div>
                        </div>
                        <div className="text-[11px] font-mono-num text-slate-400 inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          <span>은퇴 기록일: {formatKoreanTimestamp(coach.retiredAt)}</span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )
          ) : activeTab === 'scorigami' ? (
            <div className="space-y-4" data-testid="hof-scorigami-panel">
              <div className="rounded-lg bg-[#0A1F17] border border-amber-500/25 px-4 py-3 text-xs text-emerald-100/90 flex flex-wrap items-center justify-between gap-2">
                <span>
                  지금까지 모든 커리어에서 탄생한 스코리가미가 영구 누적됩니다. 셀을 클릭해 최초 발생 경기와 연도를 확인하세요.
                </span>
                <span className="font-mono-num font-bold text-amber-300">
                  총 {combinedArchive.scorigamis.length}개 스코어 해금
                </span>
              </div>
              <ScorigamiGrid
                scorigamis={combinedArchive.scorigamis}
                scoreCounts={combinedArchive.scoreCounts}
                activeTierFilter={tierFilter}
                onSelectTierFilter={setTierFilter}
                selectedKey={selectedScoreKey}
                onSelectKey={setSelectedScoreKey}
              />
            </div>
          ) : activeTab === 'chronicle' ? (
            <div className="space-y-3" data-testid="hof-chronicle-panel">
              {combinedChronicle.length === 0 ? (
                <div className="rounded-xl border border-dashed border-amber-500/30 bg-[#05110C] py-14 px-6 text-center space-y-2">
                  <ScrollText className="w-8 h-8 text-amber-300/70 mx-auto" />
                  <h3 className="text-base font-bold text-amber-200">
                    아직 기록된 리그 연대기가 없습니다
                  </h3>
                  <p className="text-xs text-slate-400">
                    슈퍼볼 시즌을 완료할 때마다 우승팀, 올해의 감독상(COY), 리그 MVP가 영구 연대기에 자동 보관됩니다.
                  </p>
                </div>
              ) : (
                combinedChronicle.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl bg-[#0A1F17] border border-amber-500/30 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
                        <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-400/45 text-amber-300 font-bold">
                          {entry.seasonYear} · SB {entry.superBowlRoman}
                        </span>
                        <span className="font-bold text-white">
                          🏆 {entry.championName} ({entry.superBowlScore} vs {entry.runnerUpAbbr})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                        <span>
                          🏅 COY: <strong className="text-amber-300">{entry.coyCoachName} ({entry.coyTeamAbbr})</strong>
                        </span>
                        <span>
                          ⭐ MVP: <strong className="text-sky-300">{entry.leagueMvpName} ({entry.leagueMvpTeamAbbr})</strong>
                        </span>
                        <span className="text-slate-400">
                          내 기록: {entry.userTeamAbbr} {entry.userRecord} ({entry.userFinish})
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      {entry.highlights.map((hl, i) => (
                        <span
                          key={`${entry.id}-h-${i}`}
                          className="px-2 py-0.5 rounded bg-[#05120D] border border-emerald-400/30 text-[11px] font-semibold text-emerald-200"
                        >
                          {hl}
                        </span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-3" data-testid="hof-legends-panel">
              {combinedLegends.length === 0 ? (
                <div className="rounded-xl border border-dashed border-amber-500/30 bg-[#05110C] py-14 px-6 text-center space-y-2">
                  <Star className="w-8 h-8 text-yellow-300/70 mx-auto" />
                  <h3 className="text-base font-bold text-amber-200">
                    아직 영구결번으로 헌정된 구단 전설이 없습니다
                  </h3>
                  <p className="text-xs text-slate-400">
                    팀 핵심 스타(QB / 스킬 / 수비 캡틴)가 35세 이상으로 은퇴하면 등번호 영구결번 헌정식과 함께 이곳에 기록됩니다.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {combinedLegends.map((legend) => (
                    <div
                      key={legend.id}
                      className="rounded-xl bg-[#0A1F17] border border-yellow-400/35 p-4 flex items-center gap-3.5"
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
                          {legend.position} · {legend.teamName} ({legend.retiredAge}세)
                        </div>
                        <div className="text-[11px] font-mono-num text-emerald-300 mt-1 truncate">
                          {legend.careerStatSummary}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
