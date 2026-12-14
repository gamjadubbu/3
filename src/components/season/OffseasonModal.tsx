import { useState } from 'react';
import {
  AlertTriangle,
  Award,
  Briefcase,
  Check,
  ChevronRight,
  Coins,
  Flame,
  Newspaper,
  Sparkles,
  TrendingDown,
  UserPlus,
} from 'lucide-react';
import type { NFLTeam } from '../../data/nflTeams';
import {
  formatCoachDisplayTitle,
  type CoachJobOffer,
  type CoachProfile,
} from '../../engine/coachChronicle';
import type {
  DraftProspectCard,
  FreeAgentCard,
  OffseasonState,
} from '../../engine/franchiseMeta';
import { applySoftCapGain, SOFT_CAP_THRESHOLD } from '../../engine/offseasonRebalance';
import { CoachPixelPortrait } from './CoachPixelPortraits';
import {
  getEffectiveCoachRole,
  isCoordinatorRole,
  type CoordinatorCareerState,
} from '../../engine/coordinatorMode';
import {
  CoordinatorOffseasonModal,
  type CoordinatorProspectItem,
} from './CoordinatorOffseasonModal';

interface OffseasonModalProps {
  offseason: OffseasonState;
  userTeam: NFLTeam;
  aiTeamCount?: number;
  coachProfile?: CoachProfile;
  coordinator?: CoordinatorCareerState;
  onRequestRetirement?: () => void;
  onComplete: (
    draftedCards: DraftProspectCard[],
    signedFaCards: FreeAgentCard[],
    transferToTeamId?: string,
    promoteToHcTeamId?: string
  ) => void;
}

type OffseasonStep = 'TURNOVER' | 'CAROUSEL' | 'DRAFT' | 'FA';

export function OffseasonModal({
  offseason,
  userTeam,
  aiTeamCount = 31,
  coachProfile,
  coordinator,
  onRequestRetirement,
  onComplete,
}: OffseasonModalProps) {
  const coachRole = getEffectiveCoachRole(coordinator);
  const jobOffers = offseason.jobOffers ?? [];
  const hasTurnover = Boolean(offseason.turnoverReport);
  const isFired = Boolean(offseason.ownerFiringWarning);
  const hasCarousel = jobOffers.length > 0 || isFired;

  const [step, setStep] = useState<OffseasonStep>(
    hasTurnover
      ? 'TURNOVER'
      : hasCarousel
        ? 'CAROUSEL'
        : offseason.totalFirstRoundPicks > 0
          ? 'DRAFT'
          : 'FA'
  );
  // If fired by owner (< 25% trust), pre-select the first incoming job offer so user cannot stay
  const [selectedOfferTeamId, setSelectedOfferTeamId] = useState<string | null>(
    isFired && jobOffers.length > 0 ? jobOffers[0].teamId : null
  );
  const [draftPickIndex, setDraftPickIndex] = useState(0);
  const [draftedCards, setDraftedCards] = useState<DraftProspectCard[]>([]);
  const [signedFaIds, setSignedFaIds] = useState<string[]>([]);

  const turnoverReport = offseason.turnoverReport;
  const rpgDialogue = turnoverReport?.dialogue ?? '';

  const activeOffer: CoachJobOffer | null =
    jobOffers.find((o) => o.teamId === selectedOfferTeamId) ?? null;

  // When staying, Draft & FA visibly rebuild from post-decay rebalanced baseline!
  const stayBaseOff = turnoverReport ? turnoverReport.postDecayOff : userTeam.offenseRating;
  const stayBaseDef = turnoverReport ? turnoverReport.postDecayDef : userTeam.defenseRating;

  const activeTeamMeta = activeOffer
    ? {
        abbr: activeOffer.abbr,
        name: activeOffer.teamName,
        offenseRating: activeOffer.offenseRating,
        defenseRating: activeOffer.defenseRating,
        draftSlot: activeOffer.draftSlot,
      }
    : {
        abbr: userTeam.abbr,
        name: userTeam.name,
        offenseRating: stayBaseOff,
        defenseRating: stayBaseDef,
        draftSlot: offseason.draftSlot,
      };

  const currentRoundProspects = offseason.draftRounds[draftPickIndex] ?? [];
  const signedFaCards = offseason.freeAgents.filter((fa) =>
    signedFaIds.includes(fa.id)
  );
  const spentPoints = signedFaCards.reduce((sum, fa) => sum + fa.cost, 0);
  const remainingPoints = offseason.faBudget - spentPoints;

  const rawOffGain =
    draftedCards.reduce((s, c) => s + c.offenseDelta, 0) +
    signedFaCards.reduce((s, c) => s + c.offenseDelta, 0);
  const rawDefGain =
    draftedCards.reduce((s, c) => s + c.defenseDelta, 0) +
    signedFaCards.reduce((s, c) => s + c.defenseDelta, 0);

  const softOff = applySoftCapGain(activeTeamMeta.offenseRating, rawOffGain);
  const softDef = applySoftCapGain(activeTeamMeta.defenseRating, rawDefGain);

  if (coordinator && isCoordinatorRole(coachRole)) {
    const allDraftCards = offseason.draftRounds.flat();
    const prospectItems: CoordinatorProspectItem[] = allDraftCards.map((c) => ({
      id: c.id,
      name: c.name,
      position: c.position,
      side: c.offenseDelta >= c.defenseDelta ? 'OFF' : 'DEF',
      offenseDelta: c.offenseDelta,
      defenseDelta: c.defenseDelta,
      subtitle: `${c.college} · ${c.archetype}`,
      note: c.tagline,
      badgeText: c.perk?.label,
    }));

    return (
      <CoordinatorOffseasonModal
        league="NFL"
        seasonYear={offseason.fromSeasonYear}
        teamName={`${userTeam.city} ${userTeam.name}`}
        teamAbbr={userTeam.abbr}
        teamPrimaryColor={userTeam.primaryColor}
        teamSecondaryColor={userTeam.secondaryColor}
        coordinator={coordinator}
        prospects={prospectItems}
        onConfirm={(recommendedId, promoteToHcTeamId) => {
          const picked = recommendedId
            ? allDraftCards.find((c) => c.id === recommendedId)
            : undefined;
          onComplete(picked ? [picked] : [], [], undefined, promoteToHcTeamId);
        }}
      />
    );
  }

  const handleConfirmTurnover = () => {
    if (hasCarousel) {
      setStep('CAROUSEL');
    } else if (offseason.totalFirstRoundPicks > 0) {
      setStep('DRAFT');
    } else {
      setStep('FA');
    }
  };

  const handleConfirmCarousel = () => {
    if (isFired && !selectedOfferTeamId) return;
    if (offseason.totalFirstRoundPicks > 0) {
      setStep('DRAFT');
    } else {
      setStep('FA');
    }
  };

  const handleSelectProspect = (card: DraftProspectCard) => {
    const nextDrafted = [...draftedCards, card];
    setDraftedCards(nextDrafted);
    if (draftPickIndex + 1 < offseason.draftRounds.length) {
      setDraftPickIndex(draftPickIndex + 1);
    } else {
      setStep('FA');
    }
  };

  const handleToggleFa = (fa: FreeAgentCard) => {
    if (signedFaIds.includes(fa.id)) {
      setSignedFaIds((prev) => prev.filter((id) => id !== fa.id));
      return;
    }
    if (fa.cost > remainingPoints) return;
    setSignedFaIds((prev) => [...prev, fa.id]);
  };

  const stepNumOffset = hasTurnover ? 1 : 0;
  const headerTitle =
    step === 'TURNOVER'
      ? `STEP 1 · 시즌 결산 로스터 변동 & 여론 리포트`
      : step === 'CAROUSEL'
        ? `STEP ${1 + stepNumOffset} · 코칭 캐러셀 — ${offseason.fromSeasonYear + 1} 거취 결정${isFired ? ' (구단주 경질 통보)' : ''}`
        : step === 'DRAFT'
          ? `STEP ${(hasCarousel ? 2 : 1) + stepNumOffset} · NFL 신인 드래프트 (1라운드 전체 #${activeTeamMeta.draftSlot}순위)`
          : `STEP ${(hasCarousel ? 3 : 2) + stepNumOffset} · 핵심 베테랑 FA 영입 (예산 100 PT)`;

  return (
    <div
      data-testid="offseason-modal"
      role="dialog"
      aria-modal="true"
      aria-label="오프시즌 결산, 코칭 캐러셀, 드래프트 및 FA 영입"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-5xl rounded-2xl bg-[#0F1725] border-2 border-emerald-400/45 shadow-2xl overflow-hidden my-auto">
        {/* Top Offseason Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#0F2420] via-[#121C2E] to-[#101827] border-b border-emerald-400/25 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono-num text-[11px] font-bold text-emerald-300 tracking-wider">
              {offseason.fromSeasonYear + 1} OFFSEASON
              {coachProfile
                ? ` · ${formatCoachDisplayTitle(coachProfile.coachName)} (${coachProfile.currentAge + 1}세 · ${coachProfile.careerYear + 1}년차 진입)`
                : ' · 오프시즌 로스터 리툴링'}
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white tracking-wide">
              {headerTitle}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 rounded-lg bg-[#0A101B] border border-white/10 text-xs font-mono-num">
              <div className="text-slate-400 text-[10px]">
                {activeTeamMeta.abbr} 예상 전력{' '}
                {activeOffer ? '(이적 예정)' : '(에이징 반영 후)'}
              </div>
              <div className="font-bold text-white">
                OFF {softOff.finalRating}
                {softOff.effectiveGain > 0 && (
                  <span className="text-emerald-300 ml-1">
                    (+{softOff.effectiveGain}
                    {softOff.softCapped ? ` / 원+${rawOffGain}` : ''})
                  </span>
                )}
                <span className="text-slate-600 mx-1.5">/</span>
                DEF {softDef.finalRating}
                {softDef.effectiveGain > 0 && (
                  <span className="text-sky-300 ml-1">
                    (+{softDef.effectiveGain}
                    {softDef.softCapped ? ` / 원+${rawDefGain}` : ''})
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Stepper Indicator */}
        <div className="px-6 py-2.5 bg-[#0C121E] border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {hasTurnover && (
              <>
                <span
                  className={`px-2.5 py-1 rounded font-bold ${
                    step === 'TURNOVER'
                      ? 'bg-amber-400/25 text-amber-200 border border-amber-400/60'
                      : 'bg-slate-800 text-emerald-400'
                  }`}
                >
                  1. 로스터 결산
                </span>
                <ChevronRight className="w-4 h-4 text-slate-600" />
              </>
            )}
            {hasCarousel && (
              <>
                <span
                  className={`px-2.5 py-1 rounded font-bold ${
                    step === 'CAROUSEL'
                      ? 'bg-sky-500/25 text-sky-200 border border-sky-400/60'
                      : step === 'TURNOVER'
                        ? 'bg-slate-800/70 text-slate-400'
                        : 'bg-slate-800 text-emerald-400'
                  }`}
                >
                  {1 + stepNumOffset}. 감독 거취 (
                  {activeOffer
                    ? `${activeOffer.abbr} 이적`
                    : isFired
                      ? '경질 위기'
                      : `${userTeam.abbr} 잔류`}
                  )
                </span>
                <ChevronRight className="w-4 h-4 text-slate-600" />
              </>
            )}
            <span
              className={`px-2.5 py-1 rounded font-bold ${
                step === 'DRAFT'
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/60'
                  : step === 'FA'
                    ? 'bg-slate-800 text-emerald-400'
                    : 'bg-slate-800/70 text-slate-400'
              }`}
            >
              {(hasCarousel ? 2 : 1) + stepNumOffset}. 1라운드 드래프트 ({draftedCards.length}/
              {offseason.totalFirstRoundPicks})
            </span>
            <ChevronRight className="w-4 h-4 text-slate-600" />
            <span
              className={`px-2.5 py-1 rounded font-bold ${
                step === 'FA'
                  ? 'bg-amber-400/25 text-amber-200 border border-amber-400/60'
                  : 'bg-slate-800/70 text-slate-400'
              }`}
            >
              {(hasCarousel ? 3 : 2) + stepNumOffset}. 핵심 FA 영입 ({signedFaCards.length}명)
            </span>
          </div>

          <span className="text-[11px] text-slate-400">
            {step === 'TURNOVER'
              ? `오버롤 ${SOFT_CAP_THRESHOLD}+ 수확 체감 · 리그 전체 75~93 평균 회귀 적용`
              : step === 'CAROUSEL'
                ? isFired
                  ? '구단주 신뢰도 25% 미만 경질 통보 — 타 구단 이적 또는 은퇴 선택'
                  : '현재 팀 잔류 또는 새 NFL 구단 이적 선택'
                : offseason.tradePickNote}
          </span>
        </div>

        {/* Body */}
        <div className="p-6 max-h-[76vh] overflow-y-auto">
          {step === 'TURNOVER' && turnoverReport ? (
            <div data-testid="offseason-turnover-step" className="space-y-4">
              {/* Retro RPG Coaching Staff Roster Turnover Dialogue Box */}
              <div className="rounded-md bg-[#070E1E] border-4 border-double border-white/85 p-4 flex flex-col sm:flex-row items-start gap-4">
                <div className="flex sm:flex-col items-center gap-3 sm:gap-1.5 shrink-0 sm:w-28">
                  <div className="p-1 bg-[#0C1830] border-2 border-white/80 rounded-sm">
                    <CoachPixelPortrait role={turnoverReport.speaker} size={72} />
                  </div>
                  <div className="sm:text-center">
                    <div className="text-xs font-extrabold text-white">
                      {turnoverReport.speakerName}
                    </div>
                    <div className="text-[10px] font-mono-num text-amber-300 font-bold">
                      {turnoverReport.speakerTitle}
                    </div>
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 mb-2 border-b border-white/15">
                    <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <Newspaper className="w-3.5 h-3.5" />
                      <span>
                        {turnoverReport.seasonYear} 시즌 결산 로스터 변동 메신저
                      </span>
                    </span>
                    <span className="text-[11px] font-mono-num text-rose-300 font-bold">
                      OFF {turnoverReport.preDecayOff} → {turnoverReport.postDecayOff} (-
                      {turnoverReport.userOffDecay}) · DEF {turnoverReport.preDecayDef} →{' '}
                      {turnoverReport.postDecayDef} (-{turnoverReport.userDefDecay})
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-100 min-h-[2.75rem]">
                    {rpgDialogue}
                  </p>
                </div>
              </div>

              {/* Season-End Fan Support & Owner Trust One-Line Verdict */}
              {offseason.seasonVerdict && (
                <div
                  data-testid="offseason-season-verdict"
                  className={`rounded-xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    offseason.seasonVerdict.tone === 'DANGER'
                      ? 'bg-rose-950/40 border-rose-400/60'
                      : offseason.seasonVerdict.tone === 'LEGEND'
                        ? 'bg-amber-950/35 border-amber-400/60'
                        : 'bg-[#121D31] border-white/15'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      {offseason.seasonVerdict.isFired ? (
                        <AlertTriangle className="w-4 h-4 text-rose-400" />
                      ) : (
                        <Flame className="w-4 h-4 text-orange-400" />
                      )}
                      <span>시즌 종료 여론 & 구단주 평가 · {offseason.seasonVerdict.headline}</span>
                    </div>
                    <p className="text-sm font-bold text-white mt-1">
                      “{offseason.seasonVerdict.comment}”
                    </p>
                  </div>
                  <div className="flex items-center gap-3 font-mono-num text-xs shrink-0">
                    <span className="px-2.5 py-1 rounded bg-[#0A101B] border border-orange-400/35 text-orange-200 font-bold">
                      팬 민심 {offseason.seasonVerdict.finalFanSupport}%
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded bg-[#0A101B] border font-bold ${
                        offseason.seasonVerdict.isFired
                          ? 'border-rose-400 text-rose-300'
                          : 'border-amber-400/35 text-amber-200'
                      }`}
                    >
                      구단주 신뢰도 {offseason.seasonVerdict.finalOwnerTrust}%
                    </span>
                  </div>
                </div>
              )}

              {/* 16-bit RPG Special Event: 🏆 Jersey Retirement Ceremony (35+ Key Player) */}
              {offseason.jerseyRetirements &&
                offseason.jerseyRetirements.length > 0 && (
                  <div
                    data-testid="jersey-retirement-rpg-ceremony"
                    className="space-y-3"
                  >
                    {offseason.jerseyRetirements.map((ceremony) => (
                      <div
                        key={ceremony.legend.id}
                        className="rounded-md bg-[#171206] border-4 border-double border-amber-300/90 p-4 flex flex-col sm:flex-row items-start gap-4 shadow-[0_0_24px_rgba(251,191,36,0.18)]"
                      >
                        <div className="flex sm:flex-col items-center gap-3 sm:gap-2 shrink-0 sm:w-28">
                          <div className="p-1 bg-[#0C1830] border-2 border-amber-300 rounded-sm">
                            <CoachPixelPortrait role="OWNER" size={64} />
                          </div>
                          <div
                            className="w-14 h-12 rounded flex flex-col items-center justify-center font-display font-extrabold text-white border-2"
                            style={{
                              backgroundColor: ceremony.legend.primaryColor,
                              borderColor: ceremony.legend.secondaryColor,
                            }}
                          >
                            <span className="text-[9px] leading-none">
                              {ceremony.legend.position}
                            </span>
                            <span className="text-lg leading-none tabular-nums">
                              #{ceremony.legend.jerseyNumber}
                            </span>
                          </div>
                        </div>

                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-amber-300/25">
                            <span className="text-xs sm:text-sm font-extrabold text-amber-300">
                              {ceremony.headline}
                            </span>
                            <span className="text-[11px] font-mono-num font-bold text-emerald-300">
                              구단 전설 아카이브 영구 등재 · 팬 민심 +{ceremony.fanSupportBonus}%
                            </span>
                          </div>
                          <p className="text-sm leading-relaxed text-amber-50">
                            {ceremony.dialogue}
                          </p>
                          <div className="text-xs font-mono-num text-slate-300 pt-1">
                            차세대 후계자 합류 예정: <strong className="text-white">{ceremony.successor.name}</strong> ({ceremony.successor.position} #{ceremony.successor.jerseyNumber} · {ceremony.successor.age}세)
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

              {/* Super Bowl / Playoff Hangover Coordinator Poaching Alert */}
              {turnoverReport.hangoverEvent && (
                <div
                  data-testid="offseason-hangover-banner"
                  className="rounded-xl bg-fuchsia-950/35 border border-fuchsia-400/50 p-3.5 text-xs text-fuchsia-100 space-y-1"
                >
                  <div className="font-bold text-fuchsia-200 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-fuchsia-300 shrink-0" />
                    <span>{turnoverReport.hangoverEvent.headline}</span>
                  </div>
                  <p className="text-slate-300">
                    기존 축적 전술 보너스(Perks)가 초기화되었으며, 이번 1라운드 드래프트 유망주 풀이 하위 픽 등급으로 조정되었습니다.
                  </p>
                </div>
              )}

              {/* News Ticker Columns: User Team Departures vs League Headlines */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-[#131D30] border border-rose-400/25 p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-rose-300">
                    <span className="inline-flex items-center gap-1.5">
                      <TrendingDown className="w-4 h-4" />
                      <span>{userTeam.abbr} 구단 이탈 · 에이징 변동</span>
                    </span>
                    <span className="font-mono-num">
                      OFF -{turnoverReport.userOffDecay} / DEF -{turnoverReport.userDefDecay}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {turnoverReport.userEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-lg bg-[#0B1220] border border-white/[0.07] p-3"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-white">
                          <span>{ev.headline}</span>
                          <span className="text-[11px] font-mono-num text-slate-400 shrink-0">
                            {ev.roleLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                          {ev.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-[#131D30] border border-sky-400/25 p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-sky-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Newspaper className="w-4 h-4" />
                      <span>NFL 리그 전체 뉴스 티커</span>
                    </span>
                    <span className="font-mono-num text-[11px] text-slate-400">
                      평균 회귀 75~93 밸런스
                    </span>
                  </div>
                  <div className="space-y-2">
                    {turnoverReport.leagueEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-lg bg-[#0B1220] border border-white/[0.07] p-3"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-100">
                          <span>{ev.headline}</span>
                          <span className="text-[11px] font-mono-num text-sky-300 shrink-0">
                            {ev.roleLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                          {ev.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-3">
                <div className="text-xs text-slate-400">
                  에이징 하락분(OFF -{turnoverReport.userOffDecay}, DEF -{turnoverReport.userDefDecay})이 먼저 적용된 뒤 드래프트와 FA 영입으로 재건합니다.
                </div>
                <button
                  type="button"
                  data-testid="turnover-continue-btn"
                  onClick={handleConfirmTurnover}
                  className="px-5 py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0"
                >
                  <span>
                    {hasCarousel ? '감독 거취 결정으로 이동 →' : '드래프트 / FA로 이동 →'}
                  </span>
                </button>
              </div>
            </div>
          ) : step === 'CAROUSEL' ? (
            <div data-testid="coaching-carousel-step" className="space-y-4">
              {isFired && (
                <div
                  data-testid="owner-firing-alert"
                  className="rounded-xl bg-rose-950/50 border-2 border-rose-400/75 p-4 flex items-start gap-3"
                >
                  <div className="p-1 bg-[#0C1830] border border-rose-300 rounded-sm shrink-0">
                    <CoachPixelPortrait role="OWNER" size={52} />
                  </div>
                  <div className="text-xs space-y-1">
                    <div className="text-sm font-extrabold text-rose-200">
                      경질 통보! {userTeam.name} 구단주 신뢰도 25% 미만
                    </div>
                    <p className="text-rose-100/90 leading-relaxed">
                      구단주가 계약을 해지하여 현재 팀에 잔류할 수 없습니다. 아래 타 구단 오퍼 중 하나를 수락해 새로운 팀에서 재기하거나, 명예롭게 야인으로 은퇴를 선언하세요.
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-bold text-white flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-sky-400" />
                  <span>
                    {isFired
                      ? `재기할 새 NFL 구단을 선택하거나 야인으로 물러나세요.`
                      : `타 구단 감독직 오퍼가 도착했습니다! ${offseason.fromSeasonYear + 1} 시즌을 지휘할 팀을 선택하세요.`}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {/* Stay With Current Franchise Card (locked if fired by owner) */}
                <button
                  type="button"
                  disabled={isFired}
                  data-testid="carousel-stay-btn"
                  onClick={() => !isFired && setSelectedOfferTeamId(null)}
                  className={`text-left rounded-xl p-4 border-2 transition-all flex flex-col justify-between gap-3 ${
                    isFired
                      ? 'bg-[#121622] border-rose-500/40 opacity-50 cursor-not-allowed'
                      : selectedOfferTeamId === null
                        ? 'bg-emerald-500/15 border-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.2)] cursor-pointer'
                        : 'bg-[#141F32] hover:bg-[#1A2942] border-white/10 cursor-pointer'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded border text-[11px] font-bold ${
                          isFired
                            ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                            : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                        }`}
                      >
                        {isFired
                          ? '계약 해지 · 잔류 불가 (경질)'
                          : '현재 구단 잔류 · DYNASTY CONTINUE'}
                      </span>
                      {!isFired && selectedOfferTeamId === null && (
                        <Check className="w-4 h-4 text-emerald-400" />
                      )}
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <span
                        className="w-11 h-11 rounded-lg flex items-center justify-center font-display text-lg font-extrabold text-white border"
                        style={{
                          backgroundColor: userTeam.primaryColor,
                          borderColor: userTeam.secondaryColor,
                        }}
                      >
                        {userTeam.abbr}
                      </span>
                      <div>
                        <div className="text-base font-extrabold text-white">
                          {userTeam.name} 잔류
                        </div>
                        <div className="text-xs font-mono-num text-slate-300">
                          에이징 후 OFF {stayBaseOff} / DEF {stayBaseDef} · 1R #
                          {offseason.draftSlot}순위
                        </div>
                      </div>
                    </div>
                    <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">
                      {isFired
                        ? '구단주 신뢰도 25% 미만으로 재계약이 거부되었습니다.'
                        : '기존 팀에서 에이징 리밸런싱 이후 드래프트와 FA로 왕조를 이어갑니다.'}
                    </p>
                  </div>
                </button>

                {/* Incoming NFL Team Job Offers */}
                {jobOffers.map((offer) => {
                  const selected = selectedOfferTeamId === offer.teamId;
                  const badgeStyle =
                    offer.offerType === 'CONTENDER'
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                      : offer.offerType === 'PLAYOFF_HOPEFUL'
                        ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                        : 'bg-fuchsia-500/20 border-fuchsia-400/60 text-fuchsia-200';
                  return (
                    <button
                      key={offer.teamId}
                      type="button"
                      data-testid={`carousel-offer-${offer.teamId}`}
                      onClick={() => setSelectedOfferTeamId(offer.teamId)}
                      className={`text-left rounded-xl p-4 border-2 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                        selected
                          ? 'bg-sky-500/15 border-sky-400 shadow-[0_0_18px_rgba(56,189,248,0.22)]'
                          : 'bg-[#141F32] hover:bg-[#1A2942] border-white/10 hover:border-sky-400/50'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`px-2 py-0.5 rounded border text-[11px] font-bold ${badgeStyle}`}
                          >
                            {offer.badgeLabel}
                          </span>
                          {selected && (
                            <Check className="w-4 h-4 text-sky-400" />
                          )}
                        </div>
                        <div className="mt-3 flex items-center gap-3">
                          <span
                            className="w-11 h-11 rounded-lg flex items-center justify-center font-display text-lg font-extrabold text-white border"
                            style={{
                              backgroundColor: offer.primaryColor,
                              borderColor: offer.secondaryColor,
                            }}
                          >
                            {offer.abbr}
                          </span>
                          <div>
                            <div className="text-base font-extrabold text-white">
                              {offer.teamName} 이적
                            </div>
                            <div className="text-xs font-mono-num text-slate-300">
                              OFF {offer.offenseRating} / DEF{' '}
                              {offer.defenseRating} · 1R #{offer.draftSlot}순위
                            </div>
                          </div>
                        </div>
                        <div className="mt-2.5 text-xs font-bold text-amber-200">
                          {offer.headline}
                        </div>
                        <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                          {offer.pitch}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                {onRequestRetirement ? (
                  <button
                    type="button"
                    data-testid="carousel-retire-btn"
                    onClick={onRequestRetirement}
                    className="px-3.5 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/45 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>
                      {isFired
                        ? '야인으로 물러나기 (은퇴 선언)'
                        : '이번 시즌을 끝으로 명예로운 은퇴 선언'}
                    </span>
                  </button>
                ) : (
                  <span />
                )}

                <button
                  type="button"
                  disabled={isFired && !activeOffer}
                  data-testid="carousel-confirm-btn"
                  onClick={handleConfirmCarousel}
                  className="px-5 py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-slate-950 font-extrabold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer shadow-lg"
                >
                  <span>
                    {activeOffer
                      ? `${activeOffer.abbr} 감독 부임 & 드래프트 진입 →`
                      : `${userTeam.abbr} 잔류 & 드래프트 진입 →`}
                  </span>
                </button>
              </div>
            </div>
          ) : step === 'DRAFT' ? (
            <div className="space-y-4">
              {offseason.latePickDowngraded && (
                <div className="rounded-lg bg-fuchsia-500/10 border border-fuchsia-400/40 px-3.5 py-2 text-xs text-fuchsia-200">
                  플레이오프/슈퍼볼 진출에 따른 하위 1라운드 픽 등급이 적용되었습니다. (오버롤 {SOFT_CAP_THRESHOLD}+ 구간은 수확 체감 적용)
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  <span>
                    {offseason.totalFirstRoundPicks === 2
                      ? `지명 ${draftPickIndex + 1} / 2 — 5명의 실존 1라운드 유망주 중 1명을 지명하세요`
                      : '5명의 실존 1라운드 유망주 중 1명을 지명하세요'}
                  </span>
                </div>
                <span className="font-mono-num text-xs text-emerald-300 font-semibold">
                  ON THE CLOCK · {activeTeamMeta.abbr} PICK #
                  {activeTeamMeta.draftSlot}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {currentRoundProspects.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    data-testid={`draft-card-${card.position}`}
                    onClick={() => handleSelectProspect(card)}
                    className="group text-left rounded-xl bg-[#141F32] hover:bg-[#1A2942] border border-white/10 hover:border-emerald-400/80 p-4 transition-all cursor-pointer flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 font-mono-num text-xs font-extrabold text-emerald-200">
                          {card.position} · {card.archetype}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {card.college}
                        </span>
                      </div>
                      <div className="text-lg font-bold text-white mt-2 group-hover:text-emerald-200 transition-colors">
                        {card.name}
                      </div>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                        {card.tagline}
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-xs font-bold">
                        {card.offenseDelta > 0 && (
                          <span className="px-2 py-0.5 rounded bg-amber-400/20 text-amber-200">
                            OFF +{card.offenseDelta}
                          </span>
                        )}
                        {card.defenseDelta > 0 && (
                          <span className="px-2 py-0.5 rounded bg-sky-400/20 text-sky-200">
                            DEF +{card.defenseDelta}
                          </span>
                        )}
                        {card.perk && (
                          <span className="px-2 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-200">
                            ★ {card.perk.label}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-bold text-emerald-300 group-hover:translate-x-0.5 transition-transform">
                        지명하기 →
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {offseason.totalFirstRoundPicks === 0 && (
                <div className="rounded-lg bg-amber-500/10 border border-amber-400/35 px-3.5 py-2.5 text-xs text-amber-200">
                  트레이드 데드라인 윈나우 바이어 선택으로 이번 시즌 1라운드
                  드래프트 픽이 소진되어 바로 FA 영입 단계로 진입했습니다.
                </div>
              )}

              {/* FA Budget Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#131C2D] border border-amber-400/35 px-4 py-3">
                <div className="flex items-center gap-2">
                  <Coins className="w-5 h-5 text-amber-400" />
                  <div>
                    <div className="text-sm font-bold text-white">
                      FA 영입 예산 포인트 (잔여 {remainingPoints} /{' '}
                      {offseason.faBudget} PT)
                    </div>
                    <div className="text-[11px] text-slate-400">
                      오버롤 {SOFT_CAP_THRESHOLD} 초과 시 영입 상승폭 수확 체감(절반 이하 누적 반올림)이 자동 적용됩니다
                    </div>
                  </div>
                </div>
                <div className="w-40 h-2.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all"
                    style={{
                      width: `${Math.max(0, (remainingPoints / offseason.faBudget) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              {/* FA Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {offseason.freeAgents.map((fa) => {
                  const selected = signedFaIds.includes(fa.id);
                  const unaffordable = !selected && fa.cost > remainingPoints;
                  return (
                    <button
                      key={fa.id}
                      type="button"
                      disabled={unaffordable}
                      data-testid={`fa-card-${fa.position}`}
                      onClick={() => handleToggleFa(fa)}
                      className={`text-left rounded-xl p-3.5 border transition-all flex flex-col justify-between gap-2.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        selected
                          ? 'bg-emerald-500/15 border-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.2)]'
                          : 'bg-[#141F32] hover:bg-[#1B2A42] border-white/10 hover:border-amber-400/60'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-num text-[11px] font-bold text-amber-300">
                            {fa.position} · {fa.age}세
                          </span>
                          <span
                            className={`font-mono-num text-xs font-extrabold px-2 py-0.5 rounded ${
                              selected
                                ? 'bg-emerald-400 text-slate-950'
                                : 'bg-amber-400/20 text-amber-200'
                            }`}
                          >
                            {selected ? '영입 선택됨' : `${fa.cost} PT`}
                          </span>
                        </div>
                        <div className="text-base font-bold text-white mt-1.5 flex items-center gap-1.5">
                          <span>{fa.name}</span>
                          {selected && (
                            <Check className="w-4 h-4 text-emerald-400" />
                          )}
                        </div>
                        <div className="text-[11px] text-sky-300 font-semibold">
                          {fa.archetype}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                          {fa.tagline}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-white/[0.06] flex flex-wrap gap-1.5 font-mono-num text-[11px] font-bold">
                        {fa.offenseDelta > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200">
                            OFF +{fa.offenseDelta}
                          </span>
                        )}
                        {fa.defenseDelta > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-400/20 text-sky-200">
                            DEF +{fa.defenseDelta}
                          </span>
                        )}
                        {fa.perk && (
                          <span className="px-1.5 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-200">
                            ★ {fa.perk.label}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Footer CTA */}
              <div className="pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-400">
                  다음 시즌 개막 시 AI {aiTeamCount}개 구단도 평균 회귀(75~93 OVR) 리밸런싱이 자동 반영됩니다.
                </div>
                <button
                  type="button"
                  data-testid="start-next-season-btn"
                  onClick={() =>
                    onComplete(
                      draftedCards,
                      signedFaCards,
                      selectedOfferTeamId ?? undefined
                    )
                  }
                  className="px-5 py-2.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer shadow-lg"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>
                    {activeOffer
                      ? `${activeOffer.abbr}로 ${offseason.fromSeasonYear + 1} 시즌 시작 →`
                      : `${offseason.fromSeasonYear + 1} 시즌 1주차 시작 →`}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
