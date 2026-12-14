import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Flame,
  GraduationCap,
  Repeat,
  Shield,
  Star,
  UserPlus,
  Zap,
} from 'lucide-react';
import { getCfbTeamById } from '../../data/cfbTeams';
import {
  applyCfbCollegeRatingCap,
  type CfbDynastyState,
  type CfbRecruitCard,
} from '../../engine/cfbSeason';
import {
  maybeTriggerRecruitingCommitFlip,
  type CfbCommitFlipEvent,
  type CfbTransferPortalCard,
} from '../../engine/cfbExtras';
import {
  getEffectiveCoachRole,
  isCoordinatorRole,
} from '../../engine/coordinatorMode';
import {
  CoordinatorOffseasonModal,
  type CoordinatorProspectItem,
} from '../season/CoordinatorOffseasonModal';

interface CfbRecruitingModalProps {
  season: CfbDynastyState;
  onCompleteRecruiting: (
    signedRecruits: CfbRecruitCard[],
    selectedTransfer?: CfbTransferPortalCard | null,
    promoteToHcTeamId?: string
  ) => void;
}

export function CfbRecruitingModal({
  season,
  onCompleteRecruiting,
}: CfbRecruitingModalProps) {
  const off = season.offseason;
  const [step, setStep] = useState<'RECRUITING' | 'PORTAL'>('RECRUITING');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sideFilter, setSideFilter] = useState<'ALL' | 'OFF' | 'DEF'>('ALL');
  const [commitFlip, setCommitFlip] = useState<CfbCommitFlipEvent | null>(null);
  const [selectedTransferId, setSelectedTransferId] = useState<string | null>(null);

  const userTeam = getCfbTeamById(season.userTeamId);

  const selectedRecruits = useMemo(() => {
    if (!off) return [];
    const set = new Set(selectedIds);
    return off.recruits.filter((r) => set.has(r.id));
  }, [off, selectedIds]);

  const portalCandidates = useMemo(
    () => off?.transferPortalCandidates ?? [],
    [off]
  );

  const selectedTransfer = useMemo(
    () => portalCandidates.find((c) => c.id === selectedTransferId) ?? null,
    [portalCandidates, selectedTransferId]
  );

  if (!off) return null;

  const coachRole = getEffectiveCoachRole(season.coordinator);
  if (season.coordinator && isCoordinatorRole(coachRole)) {
    const prospectItems: CoordinatorProspectItem[] = off.recruits.map((r) => ({
      id: r.id,
      name: r.name,
      position: r.position,
      side: r.side,
      offenseDelta: r.offenseDelta,
      defenseDelta: r.defenseDelta,
      subtitle: `${'★'.repeat(r.stars)} ${r.stars}성 · ${r.hometown}`,
      note: r.scoutNote,
      badgeText: r.perk?.label,
    }));

    return (
      <CoordinatorOffseasonModal
        league="CFB"
        seasonYear={off.completedYear}
        teamName={`${userTeam.school} ${userTeam.mascot}`}
        teamAbbr={userTeam.abbr}
        teamPrimaryColor={userTeam.primaryColor}
        teamSecondaryColor={userTeam.secondaryColor}
        coordinator={season.coordinator}
        prospects={prospectItems}
        onConfirm={(recommendedId, promoteToHcTeamId) => {
          const picked = recommendedId
            ? off.recruits.find((r) => r.id === recommendedId)
            : undefined;
          onCompleteRecruiting(picked ? [picked] : [], null, promoteToHcTeamId);
        }}
      />
    );
  }

  const allSignedRecruits = commitFlip
    ? [...selectedRecruits, commitFlip.recruit]
    : selectedRecruits;

  const spentPoints = selectedRecruits.reduce((sum, r) => sum + r.cost, 0);
  const remainingPoints = off.recruitingPoints - spentPoints;

  const projectedOffGain =
    allSignedRecruits.reduce((sum, r) => sum + r.offenseDelta, 0) +
    (selectedTransfer?.offenseDelta ?? 0);
  const projectedDefGain =
    allSignedRecruits.reduce((sum, r) => sum + r.defenseDelta, 0) +
    (selectedTransfer?.defenseDelta ?? 0);

  const nextOff = applyCfbCollegeRatingCap(off.postGradOffense, projectedOffGain);
  const nextDef = applyCfbCollegeRatingCap(off.postGradDefense, projectedDefGain);

  const visibleRecruits = off.recruits.filter((r) =>
    sideFilter === 'ALL' ? true : r.side === sideFilter
  );

  const toggleRecruit = (recruit: CfbRecruitCard) => {
    if (selectedIds.includes(recruit.id)) {
      setSelectedIds((prev) => prev.filter((id) => id !== recruit.id));
      return;
    }
    if (recruit.cost > remainingPoints) return;
    setSelectedIds((prev) => [...prev, recruit.id]);

    // Investing recruiting points has a surprise chance to trigger 🔥 COMMIT FLIP!
    if (!commitFlip) {
      const flip = maybeTriggerRecruitingCommitFlip({
        userTeamId: season.userTeamId,
        seasonYear: off.completedYear,
        alreadyFlippedThisOffseason: false,
      });
      if (flip) {
        setCommitFlip(flip);
      }
    }
  };

  const hasPortalStep = portalCandidates.length > 0;

  return (
    <div
      data-testid="cfb-recruiting-modal"
      role="dialog"
      aria-modal="true"
      aria-label="대학 오프시즌 졸업, 고교 리크루팅 및 트랜스퍼 포털"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-5xl my-auto rounded-2xl bg-[#0D1524] border border-amber-400/45 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <header className="px-5 sm:px-6 py-4 bg-[#121D31] border-b border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-lg flex items-center justify-center font-display text-lg font-extrabold text-white border-2 shrink-0"
              style={{
                backgroundColor: userTeam.primaryColor,
                borderColor: userTeam.secondaryColor,
              }}
            >
              {userTeam.abbr}
            </div>
            <div>
              <div className="text-xs font-mono-num font-bold text-amber-300">
                {off.completedYear} OFFSEASON ·{' '}
                {step === 'RECRUITING'
                  ? 'STEP 1/2 · NATIONAL SIGNING DAY'
                  : 'STEP 2/2 · TRANSFER PORTAL'}
              </div>
              <h2 className="font-display text-2xl font-extrabold text-white leading-tight">
                {step === 'RECRUITING'
                  ? '4학년 주전 졸업 & 고교 유망주 리크루팅'
                  : '트랜스퍼 포털 (즉시 전력감 전학생 1명 영입)'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-4 font-mono-num">
            {step === 'RECRUITING' ? (
              <div className="text-right">
                <div className="text-[11px] text-slate-400">남은 리크루팅 포인트</div>
                <div
                  data-testid="recruiting-points-remaining"
                  className="text-2xl font-extrabold text-amber-300 tabular-nums leading-none"
                >
                  {remainingPoints}{' '}
                  <span className="text-xs text-slate-400 font-normal">
                    / {off.recruitingPoints} PT
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-right">
                <div className="text-[11px] text-slate-400">포털 영입 슬롯</div>
                <div className="text-2xl font-extrabold text-cyan-300 tabular-nums leading-none">
                  {selectedTransfer ? '1 / 1' : '0 / 1'}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {/* Row 1: Senior Graduation Report + Projected Ratings */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-xl bg-[#0A101B] border border-rose-400/25 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-rose-300">
                  <GraduationCap className="w-4 h-4" />
                  <span>4학년 주전 졸업 &amp; NFL 드래프트 이탈</span>
                </div>
                <span className="font-mono-num text-xs font-bold text-rose-300">
                  OFF -{off.graduationOffLoss} · DEF -{off.graduationDefLoss}
                </span>
              </div>
              <div className="divide-y divide-white/[0.06] text-xs">
                {off.graduatingSeniors.map((sr, i) => (
                  <div
                    key={i}
                    className="py-1.5 flex items-center justify-between gap-2"
                  >
                    <span className="font-semibold text-slate-200">
                      {sr.name}{' '}
                      <span className="text-slate-400 font-mono-num">
                        ({sr.position})
                      </span>
                    </span>
                    <span className="text-slate-400">{sr.note}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-[#0A101B] border border-emerald-400/25 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-emerald-300">
                  영입 반영 후 {off.completedYear + 1} 시즌 예상 전력
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-3 font-mono-num tabular-nums">
                  <div className="rounded-lg bg-[#111A2B] p-2.5 border border-white/[0.07]">
                    <div className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Zap className="w-3 h-3 text-amber-400" />
                      <span>OFFENSE</span>
                    </div>
                    <div className="mt-1 flex items-baseline gap-1.5">
                      <span className="text-xs text-slate-400">
                        {off.postGradOffense} →
                      </span>
                      <span
                        data-testid="recruiting-preview-off"
                        className="text-xl font-extrabold text-amber-300"
                      >
                        {nextOff}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#111A2B] p-2.5 border border-white/[0.07]">
                    <div className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Shield className="w-3 h-3 text-sky-400" />
                      <span>DEFENSE</span>
                    </div>
                    <div className="mt-1 flex items-baseline gap-1.5">
                      <span className="text-xs text-slate-400">
                        {off.postGradDefense} →
                      </span>
                      <span
                        data-testid="recruiting-preview-def"
                        className="text-xl font-extrabold text-sky-300"
                      >
                        {nextDef}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-slate-400 space-y-0.5">
                {off.pointsBreakdown.map((b, idx) => (
                  <div key={idx} className="flex items-center justify-between">
                    <span>{b.label}</span>
                    <span className="font-mono-num text-emerald-300 font-semibold">
                      +{b.points} PT
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 🔥 COMMIT FLIP! Surprise Celebration Card */}
          {commitFlip && (
            <div
              data-testid="cfb-commit-flip-banner"
              className="rounded-xl bg-gradient-to-r from-orange-950/75 via-amber-950/60 to-rose-950/70 border-2 border-amber-400/80 p-4 shadow-[0_0_24px_rgba(251,191,36,0.2)] space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-extrabold text-amber-300">
                  <Flame className="w-4 h-4 text-orange-400" />
                  <span>🔥 COMMIT FLIP! 라이벌 학교 5성 유망주 전격 가로채기 성공!</span>
                </div>
                <span className="font-mono-num text-xs font-extrabold text-emerald-300">
                  추가 비용 0 PT · 자동 합류 완료
                </span>
              </div>
              <p className="text-xs text-amber-100 leading-relaxed">
                {commitFlip.headline}
              </p>
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono-num text-amber-200 pt-1">
                <span className="font-bold text-white">
                  ★★★★★ {commitFlip.recruit.name} ({commitFlip.recruit.position})
                </span>
                <span>·</span>
                <span>이전 진학 예정: {commitFlip.flippedFromSchool}</span>
                <span>·</span>
                <span className="text-emerald-300 font-bold">
                  {commitFlip.recruit.side === 'OFF'
                    ? `OFF +${commitFlip.recruit.offenseDelta}`
                    : `DEF +${commitFlip.recruit.defenseDelta}`}
                </span>
                {commitFlip.recruit.perk && (
                  <>
                    <span>·</span>
                    <span className="text-cyan-300">{commitFlip.recruit.perk.label}</span>
                  </>
                )}
              </div>
            </div>
          )}

          {/* STEP 1: High School Recruiting Board */}
          {step === 'RECRUITING' && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-amber-400" />
                    <span>전국 고교 유망주 보드 (5성 · 4성 · 3성)</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    포인트를 투자해 고교 유망주를 영입하세요. 투자 시 낮은 확률로 라이벌 진학 예정 5성 유망주를 가로채는 🔥 COMMIT FLIP! 이벤트가 발동합니다.
                  </p>
                </div>
                <div className="inline-flex items-center bg-[#090F1A] p-1 rounded-lg border border-white/10">
                  {(['ALL', 'OFF', 'DEF'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setSideFilter(tab)}
                      className={`px-3 py-1 text-xs font-bold rounded transition-colors cursor-pointer ${
                        sideFilter === tab
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {tab === 'ALL' ? '전체 (12)' : tab === 'OFF' ? '공격' : '수비'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {visibleRecruits.map((r) => {
                  const isSigned = selectedIds.includes(r.id);
                  const canAfford = isSigned || r.cost <= remainingPoints;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      data-testid={`recruit-card-${r.id}`}
                      disabled={!canAfford}
                      onClick={() => toggleRecruit(r)}
                      className={`text-left rounded-xl p-3.5 border transition-all flex flex-col justify-between gap-2.5 ${
                        isSigned
                          ? 'bg-emerald-950/55 border-emerald-400 ring-1 ring-emerald-400/50 cursor-pointer'
                          : canAfford
                            ? 'bg-[#121B2D] border-white/10 hover:border-amber-400/70 hover:bg-[#17233A] cursor-pointer'
                            : 'bg-[#0C121F] border-white/[0.05] opacity-45 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 text-amber-400 text-xs">
                            {Array.from({ length: r.stars }).map((_, idx) => (
                              <Star
                                key={idx}
                                className="w-3 h-3 fill-amber-400 text-amber-400"
                              />
                            ))}
                            <span className="ml-1 font-mono-num font-bold text-[11px] text-amber-200">
                              {r.stars}성 · {r.position}
                            </span>
                          </div>
                          <div className="mt-1 text-sm font-bold text-white truncate">
                            {r.name}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {r.hometown}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div
                            className={`font-mono-num text-sm font-extrabold ${
                              isSigned ? 'text-emerald-300' : 'text-amber-300'
                            }`}
                          >
                            {r.cost} PT
                          </div>
                          {isSigned && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-300">
                              <Check className="w-3 h-3" /> 영입됨
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-[11px] text-slate-300 leading-snug">
                        {r.scoutNote}
                      </div>

                      <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-xs font-mono-num">
                        <span
                          className={
                            r.side === 'OFF'
                              ? 'text-amber-300 font-bold'
                              : 'text-sky-300 font-bold'
                          }
                        >
                          {r.side === 'OFF'
                            ? `OFF +${r.offenseDelta}`
                            : `DEF +${r.defenseDelta}`}
                        </span>
                        {r.perk && (
                          <span className="text-[10px] text-emerald-300 font-semibold truncate max-w-[165px]">
                            {r.perk.label}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: Transfer Portal (Pick 1 of 3 Immediate-Impact Transfers) */}
          {step === 'PORTAL' && (
            <div data-testid="cfb-transfer-portal-step" className="space-y-4">
              <div>
                <h3 className="text-base font-bold text-cyan-300 flex items-center gap-2">
                  <Repeat className="w-4 h-4" />
                  <span>트랜스퍼 포털 (Transfer Portal) — 즉시 전력감 3명 중 1명 선택</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  4학년 졸업으로 생긴 핵심 포지션 공백을 메워줄 타 대학 출신 주전 전학생입니다. 추가 포인트 소모 없이 1명을 영입해 새 시즌 로스터를 완성하세요.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {portalCandidates.map((t) => {
                  const isPicked = selectedTransferId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      data-testid={`portal-card-${t.id}`}
                      onClick={() =>
                        setSelectedTransferId((prev) => (prev === t.id ? null : t.id))
                      }
                      className={`text-left rounded-xl p-4 border transition-all flex flex-col justify-between gap-3 cursor-pointer ${
                        isPicked
                          ? 'bg-cyan-950/55 border-cyan-400 ring-1 ring-cyan-400/60'
                          : 'bg-[#121B2D] border-white/10 hover:border-cyan-400/70 hover:bg-[#17243D]'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs font-mono-num">
                          <span className="font-bold text-cyan-300">
                            {t.position} · {t.classYear} · {t.impactTag}
                          </span>
                          {isPicked && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-300">
                              <Check className="w-3.5 h-3.5" /> 선택됨
                            </span>
                          )}
                        </div>
                        <div className="text-base font-extrabold text-white">
                          {t.name}
                        </div>
                        <div className="text-[11px] text-amber-300/90 font-semibold">
                          이전 소속: {t.originSchool}
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {t.scoutNote}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs font-mono-num">
                        <span className="font-bold text-emerald-300">
                          {t.offenseDelta > 0 && t.defenseDelta > 0
                            ? `OFF +${t.offenseDelta} · DEF +${t.defenseDelta}`
                            : t.offenseDelta > 0
                              ? `OFF +${t.offenseDelta}`
                              : `DEF +${t.defenseDelta}`}
                        </span>
                        {t.perk && (
                          <span className="text-[10px] text-cyan-300 font-semibold truncate max-w-[155px]">
                            {t.perk.label}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer Action */}
        <footer className="px-5 sm:px-6 py-4 bg-[#10192A] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-300 font-mono-num">
            고교 영입: <strong className="text-white">{allSignedRecruits.length}명</strong>
            {commitFlip ? (
              <span className="text-amber-300 font-bold"> (🔥 FLIP +1 포함)</span>
            ) : null}{' '}
            · 사용 <strong className="text-amber-300">{spentPoints} PT</strong>
            {selectedTransfer ? (
              <>
                {' '}
                · 포털{' '}
                <strong className="text-cyan-300">
                  {selectedTransfer.name} ({selectedTransfer.position})
                </strong>
              </>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            {step === 'RECRUITING' && hasPortalStep ? (
              <button
                type="button"
                data-testid="goto-transfer-portal-btn"
                onClick={() => setStep('PORTAL')}
                className="px-6 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-extrabold text-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>트랜스퍼 포털로 이동 (2/2)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <>
                {hasPortalStep && (
                  <button
                    type="button"
                    onClick={() => setStep('RECRUITING')}
                    className="px-4 py-2.5 rounded-lg bg-[#1A263D] hover:bg-[#243454] border border-white/15 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>고교 보드</span>
                  </button>
                )}
                <button
                  type="button"
                  data-testid="complete-recruiting-btn"
                  onClick={() =>
                    onCompleteRecruiting(allSignedRecruits, selectedTransfer)
                  }
                  className="px-6 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  로스터 확정 &amp; {off.completedYear + 1} 시즌 개막 →
                </button>
              </>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
