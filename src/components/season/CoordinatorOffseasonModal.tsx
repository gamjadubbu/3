import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  Check,
  Crown,
  Lock,
  Shield,
  Sparkles,
  UserPlus,
  Zap,
} from 'lucide-react';
import {
  getReputationTierLabel,
  getRoleKoreanTitle,
  type CoordinatorCareerState,
  type HcPromotionOffer,
} from '../../engine/coordinatorMode';

export interface CoordinatorProspectItem {
  id: string;
  name: string;
  position: string;
  side: 'OFF' | 'DEF';
  offenseDelta: number;
  defenseDelta: number;
  subtitle: string;
  note: string;
  badgeText?: string;
}

interface CoordinatorOffseasonModalProps {
  league: 'NFL' | 'CFB';
  seasonYear: number;
  teamName: string;
  teamAbbr: string;
  teamPrimaryColor: string;
  teamSecondaryColor: string;
  coordinator: CoordinatorCareerState;
  prospects: CoordinatorProspectItem[];
  onConfirm: (
    recommendedProspectId: string | null,
    promoteToHcTeamId?: string
  ) => void;
}

/**
 * Streamlined 2-step Coordinator Offseason Modal (shared by NFL & CFB modes):
 * - Step 1: Recommend 1 prospect matching the coordinator's side (OFF for OC, DEF for DC)
 * - Step 2: Unit performance & Reputation review + Head Coach (HC) Promotion Offers
 */
export function CoordinatorOffseasonModal({
  league,
  seasonYear,
  teamName,
  teamAbbr,
  teamPrimaryColor,
  teamSecondaryColor,
  coordinator,
  prospects,
  onConfirm,
}: CoordinatorOffseasonModalProps) {
  const role = coordinator.role === 'DC' ? 'DC' : 'OC';
  const mySide: 'OFF' | 'DEF' = role === 'OC' ? 'OFF' : 'DEF';

  const sideProspects = prospects.filter((p) => p.side === mySide);
  const displayProspects =
    sideProspects.length > 0 ? sideProspects.slice(0, 6) : prospects.slice(0, 4);

  const [step, setStep] = useState<'RECOMMEND' | 'OFFERS'>('RECOMMEND');
  const [selectedProspectId, setSelectedProspectId] = useState<string | null>(
    displayProspects[0]?.id ?? null
  );
  const [selectedOfferTeamId, setSelectedOfferTeamId] = useState<string | null>(
    null
  );

  const seasonEval = coordinator.lastSeasonEval;
  const newRep = seasonEval?.newReputation ?? coordinator.reputation;
  const repDelta = seasonEval?.reputationDelta ?? 0;
  const repTier = getReputationTierLabel(newRep);
  const offers: HcPromotionOffer[] = seasonEval?.hcOffers ?? [];

  const selectedOffer =
    offers.find((o) => o.teamId === selectedOfferTeamId) ?? null;

  return (
    <div
      data-testid="coordinator-offseason-modal"
      role="dialog"
      aria-modal="true"
      aria-label="코디네이터 오프시즌 유망주 추천 및 헤드코치 승격 오퍼"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-4xl my-auto rounded-2xl bg-[#0D1524] border border-amber-400/50 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <header className="px-5 sm:px-6 py-4 bg-[#121D31] border-b border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-lg flex items-center justify-center font-display text-lg font-extrabold text-white border-2 shrink-0"
              style={{
                backgroundColor: teamPrimaryColor,
                borderColor: teamSecondaryColor,
              }}
            >
              {teamAbbr}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
                <span className="font-bold text-amber-300">
                  {seasonYear} {league} OFFSEASON ·{' '}
                  {step === 'RECOMMEND'
                    ? 'STEP 1/2 · 담당 파트 유망주 추천'
                    : 'STEP 2/2 · 명성 평가 & HC 승격 오퍼'}
                </span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white leading-tight">
                {step === 'RECOMMEND'
                  ? `${getRoleKoreanTitle(role)} 오프시즌 유망주 1명 추천`
                  : '시즌 결산 명성 평가 & 헤드코치(HC) 승격 오퍼'}
              </h2>
            </div>
          </div>

          <div className="text-left sm:text-right font-mono-num shrink-0">
            <div className="text-[11px] text-slate-400">코디네이터 명성</div>
            <div className="text-xl font-extrabold text-amber-300 tabular-nums leading-none mt-0.5">
              {newRep}{' '}
              <span className="text-xs text-slate-400 font-normal">/ 100</span>
              {repDelta !== 0 && (
                <span
                  className={`ml-1.5 text-xs font-bold ${
                    repDelta > 0 ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  ({repDelta > 0 ? `+${repDelta}` : repDelta})
                </span>
              )}
            </div>
          </div>
        </header>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {/* Authority Notice */}
          <div className="rounded-xl bg-[#0A1120] border border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-200 font-semibold">
              <Lock className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                코디네이터({role}) 권한 안내: 오프시즌에는 담당 파트({role === 'OC' ? '공격' : '수비'}) 유망주{' '}
                <strong className="text-amber-300">1명 추천 영입</strong>만 가능하며, 정식 헤드코치(HC) 승격 시 전체 드래프트·FA·리크루팅·트레이드 권한이 모두 해금됩니다.
              </span>
            </div>
          </div>

          {step === 'RECOMMEND' && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-amber-400" />
                  <span>
                    {teamName} 프런트에 추천할 {role === 'OC' ? '공격' : '수비'} 유망주 1명 선택
                  </span>
                </h3>
                <span className="font-mono-num text-xs text-emerald-300 font-bold">
                  선택됨: {selectedProspectId ? '1 / 1명' : '0 / 1명'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {displayProspects.map((p) => {
                  const isSelected = selectedProspectId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      data-testid={`coord-prospect-${p.id}`}
                      onClick={() =>
                        setSelectedProspectId((prev) =>
                          prev === p.id ? null : p.id
                        )
                      }
                      className={`text-left rounded-xl p-3.5 border transition-all flex flex-col justify-between gap-2.5 cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-950/55 border-emerald-400 ring-1 ring-emerald-400/50'
                          : 'bg-[#121B2D] border-white/10 hover:border-amber-400/65 hover:bg-[#17233A]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs font-mono-num">
                          <span
                            className={`font-bold ${
                              p.side === 'OFF' ? 'text-amber-300' : 'text-sky-300'
                            }`}
                          >
                            {p.position} · {p.subtitle}
                          </span>
                          {isSelected && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-300">
                              <Check className="w-3.5 h-3.5" /> 추천
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-extrabold text-white">
                          {p.name}
                        </div>
                        <p className="text-[11px] text-slate-300 leading-snug">
                          {p.note}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-white/[0.07] flex items-center justify-between text-xs font-mono-num">
                        <span className="font-bold text-emerald-300">
                          {p.offenseDelta > 0
                            ? `OFF +${p.offenseDelta}`
                            : `DEF +${p.defenseDelta}`}
                        </span>
                        {p.badgeText && (
                          <span className="text-[10px] text-amber-300 font-semibold truncate max-w-[150px]">
                            {p.badgeText}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 'OFFERS' && (
            <div className="space-y-5">
              {/* Season Unit Performance & Reputation Card */}
              <div
                data-testid="coordinator-season-eval-card"
                className="rounded-xl bg-[#0A1120] border border-amber-400/35 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center"
              >
                <div className="md:col-span-7 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num">
                    <span className="font-bold text-amber-300">
                      {seasonYear} 시즌 담당 파트 성적표
                    </span>
                    <span className="text-slate-500">·</span>
                    <span className="text-emerald-300 font-bold">
                      등급 {seasonEval?.grade ?? 'B'}
                    </span>
                  </div>
                  <div className="text-base font-extrabold text-white flex items-center gap-2">
                    {role === 'OC' ? (
                      <Zap className="w-4 h-4 text-amber-400" />
                    ) : (
                      <Shield className="w-4 h-4 text-sky-400" />
                    )}
                    <span>
                      {seasonEval?.unitStatLabel ?? '담당 파트 기록'}:{' '}
                      <span className="text-amber-300 font-mono-num">
                        {seasonEval?.unitStatValue ?? '-'}
                      </span>
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {seasonEval?.summary ??
                      '시즌이 종료되었습니다. 명성에 따라 도착한 헤드코치 오퍼를 검토하세요.'}
                  </p>
                </div>

                <div className="md:col-span-5 rounded-lg bg-[#111B30] border border-white/10 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono-num">
                    <span className="text-slate-300 font-bold flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-amber-300" />
                      <span>감독 시장 명성</span>
                    </span>
                    <span className="font-extrabold text-amber-300 tabular-nums">
                      {seasonEval?.previousReputation ?? coordinator.reputation} →{' '}
                      {newRep} / 100
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all"
                      style={{ width: `${newRep}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-emerald-300 font-semibold">
                    {repTier.label} · {repTier.hint}
                  </div>
                </div>
              </div>

              {/* Head Coach Promotion Offers */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Crown className="w-4 h-4 text-amber-400" />
                    <span>도착한 정식 헤드코치(HC) 승격 오퍼 ({offers.length}건)</span>
                  </h3>
                  <span className="text-xs text-slate-400">
                    오퍼를 수락하면 정식 헤드코치(HC)로 승격해 전체 감독 권한이 해금됩니다.
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {offers.map((offer) => {
                    const isPicked = selectedOfferTeamId === offer.teamId;
                    return (
                      <button
                        key={offer.teamId}
                        type="button"
                        data-testid={`hc-offer-${offer.teamId}`}
                        onClick={() =>
                          setSelectedOfferTeamId((prev) =>
                            prev === offer.teamId ? null : offer.teamId
                          )
                        }
                        className={`text-left rounded-xl p-4 border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                          isPicked
                            ? 'bg-amber-950/55 border-amber-400 ring-1 ring-amber-400/60'
                            : 'bg-[#121B2D] border-white/10 hover:border-amber-400/60 hover:bg-[#17243D]'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className="w-9 h-9 rounded-lg flex items-center justify-center font-display text-sm font-extrabold text-white border shrink-0"
                                style={{
                                  backgroundColor: offer.primaryColor,
                                  borderColor: offer.secondaryColor,
                                }}
                              >
                                {offer.teamAbbr}
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-extrabold text-white truncate">
                                  {offer.teamName}
                                </div>
                                <div className="text-[11px] font-mono-num text-slate-400">
                                  {offer.conferenceLabel} · OFF {offer.offenseRating} / DEF{' '}
                                  {offer.defenseRating}
                                </div>
                              </div>
                            </div>
                            <span
                              className={`text-[11px] font-mono-num font-extrabold shrink-0 ${
                                offer.isInternalPromotion
                                  ? 'text-emerald-300'
                                  : offer.offerTier === 'ELITE'
                                    ? 'text-amber-300'
                                    : 'text-sky-300'
                              }`}
                            >
                              {offer.isInternalPromotion
                                ? '★ 내부 승진'
                                : offer.offerTier === 'ELITE'
                                  ? '강호 오퍼'
                                  : offer.offerTier === 'CONTENDER'
                                    ? 'PO 도약팀'
                                    : '리빌딩팀'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            {offer.pitch}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-white/[0.07] flex items-center justify-between text-xs font-bold">
                          <span
                            className={
                              isPicked ? 'text-amber-300' : 'text-slate-400'
                            }
                          >
                            {isPicked
                              ? '✓ 정식 헤드코치(HC) 오퍼 선택됨'
                              : '클릭해 HC 승격 수락'}
                          </span>
                          <Briefcase className="w-3.5 h-3.5 text-amber-400" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="px-5 sm:px-6 py-4 bg-[#10192A] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-300">
            {step === 'RECOMMEND' ? (
              <span>
                추천 유망주:{' '}
                <strong className="text-white">
                  {displayProspects.find((p) => p.id === selectedProspectId)
                    ?.name ?? '선택 안 함'}
                </strong>
              </span>
            ) : selectedOffer ? (
              <span className="text-amber-300 font-bold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                {selectedOffer.teamName} 정식 헤드코치(HC) 부임 선택됨 — 전체 감독 권한 해금!
              </span>
            ) : (
              <span>
                오퍼 미선택 시 현재 구단 {getRoleKoreanTitle(role)} 직책을 유지합니다.
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step === 'RECOMMEND' ? (
              <button
                type="button"
                data-testid="coord-next-to-offers-btn"
                onClick={() => setStep('OFFERS')}
                className="px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>명성 평가 &amp; HC 오퍼 확인 (2/2)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setStep('RECOMMEND')}
                  className="px-4 py-2.5 rounded-lg bg-[#1A263D] hover:bg-[#243454] border border-white/15 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>유망주 추천</span>
                </button>
                <button
                  type="button"
                  data-testid="coord-complete-offseason-btn"
                  onClick={() =>
                    onConfirm(
                      selectedProspectId,
                      selectedOffer ? selectedOffer.teamId : undefined
                    )
                  }
                  className={`px-5 py-2.5 rounded-lg font-extrabold text-sm transition-colors cursor-pointer whitespace-nowrap ${
                    selectedOffer
                      ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                      : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                  }`}
                >
                  {selectedOffer
                    ? `🏆 ${selectedOffer.teamAbbr} 정식 HC 승격 & ${seasonYear + 1} 개막 →`
                    : `${role} 직책 유지 & ${seasonYear + 1} 시즌 개막 →`}
                </button>
              </>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
