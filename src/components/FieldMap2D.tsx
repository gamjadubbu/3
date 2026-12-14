import { useEffect, useRef, useState } from 'react';
import { getAttackDirection, yardToFieldX } from '../engine/playRoutes';
import type { FieldAnimationData, MatchState, Point2D } from '../engine/types';
import { getBigPlayVisualMeta, type BigPlayVisualMeta } from '../utils/bigPlayBadge';

interface FieldMap2DProps {
  state: MatchState;
  activeAnimation: FieldAnimationData | null;
  animationDurationMs?: number;
  toastDurationMs?: number;
}

const SVG_W = 1200;
const SVG_H = 330;
const X_SCALE = SVG_W / 120; // 10px per yard
const Y_SCALE = SVG_H / 100; // 3.3px per normalized Y unit

// Subtle deterministic snow frost positions for SNOW weather
const SNOW_SPECKS: { x: number; y: number; r: number; o: number }[] = [
  { x: 145, y: 42, r: 2.2, o: 0.48 },
  { x: 210, y: 120, r: 1.8, o: 0.4 },
  { x: 265, y: 268, r: 2.4, o: 0.46 },
  { x: 330, y: 74, r: 1.9, o: 0.42 },
  { x: 395, y: 196, r: 2.1, o: 0.36 },
  { x: 448, y: 58, r: 2.5, o: 0.5 },
  { x: 512, y: 282, r: 1.7, o: 0.4 },
  { x: 570, y: 92, r: 2.0, o: 0.44 },
  { x: 642, y: 244, r: 2.3, o: 0.42 },
  { x: 705, y: 66, r: 1.9, o: 0.48 },
  { x: 760, y: 185, r: 2.4, o: 0.38 },
  { x: 825, y: 295, r: 2.0, o: 0.46 },
  { x: 890, y: 82, r: 2.2, o: 0.44 },
  { x: 952, y: 214, r: 1.8, o: 0.4 },
  { x: 1018, y: 54, r: 2.5, o: 0.48 },
  { x: 1066, y: 260, r: 2.1, o: 0.45 },
  { x: 182, y: 222, r: 1.6, o: 0.35 },
  { x: 478, y: 152, r: 1.8, o: 0.34 },
  { x: 734, y: 118, r: 1.7, o: 0.36 },
  { x: 988, y: 146, r: 2.0, o: 0.38 },
];

function quadBezier(p0: Point2D, p1: Point2D, p2: Point2D, t: number): Point2D {
  const inv = 1 - t;
  return {
    x: inv * inv * p0.x + 2 * inv * t * p1.x + t * t * p2.x,
    y: inv * inv * p0.y + 2 * inv * t * p1.y + t * t * p2.y,
  };
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function FieldMap2D({
  state,
  activeAnimation,
  animationDurationMs = 1000,
  toastDurationMs = 1200,
}: FieldMap2DProps) {
  const [animProgress, setAnimProgress] = useState<number>(1);
  const animIdRef = useRef<number | null>(null);

  // Big-play / clutch toast banner at top of 2D field map (scales with Match Speed x1/x2/x4)
  const topLog = state.logs[0];
  const prevTopLogIdRef = useRef<string | undefined>(topLog?.id);
  const [fieldToast, setFieldToast] = useState<{
    id: string;
    meta: BigPlayVisualMeta;
  } | null>(null);

  useEffect(() => {
    if (!topLog) return;
    if (topLog.id === prevTopLogIdRef.current) return;
    prevTopLogIdRef.current = topLog.id;

    const bigPlay = getBigPlayVisualMeta(topLog);
    if (!bigPlay) return;

    setFieldToast({ id: topLog.id, meta: bigPlay });
    const timer = window.setTimeout(() => {
      setFieldToast((curr) => (curr?.id === topLog.id ? null : curr));
    }, toastDurationMs);

    return () => window.clearTimeout(timer);
  }, [topLog, toastDurationMs]);

  useEffect(() => {
    if (!activeAnimation) {
      setAnimProgress(1);
      return;
    }

    setAnimProgress(0);
    const startTime = performance.now();
    const duration = Math.max(180, animationDurationMs);

    let rafId = 0;
    const step = (now: number) => {
      const elapsed = now - startTime;
      const rawT = Math.min(1, elapsed / duration);
      setAnimProgress(rawT);
      if (rawT < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    animIdRef.current = activeAnimation.id;
    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [activeAnimation]);

  const isAnimating = Boolean(activeAnimation && animProgress < 1);
  const easedT = easeOutCubic(animProgress);
  const isSnow = state.weather?.type === 'SNOW';
  const isRain = state.weather?.type === 'RAIN';
  const isSuperBowl = Boolean(state.isSuperBowl);
  const isPlayoff = Boolean(state.isPlayoff);

  // Grass turf palette shifts to frosty snow-dusted green/white tone in SNOW games
  const baseTurfFill = isSnow ? '#2D4F46' : isRain ? '#103321' : '#133D26';
  const stripeEvenFill = isSnow ? '#3E655A' : isRain ? '#123A25' : '#15442A';
  const stripeOddFill = isSnow ? '#32584D' : isRain ? '#0E2E1E' : '#123A24';

  // Scrimmage & First Down line positions
  const losYard =
    isAnimating && activeAnimation
      ? activeAnimation.startBallX
      : yardToFieldX(state.ballYard, state.possession);

  const firstDownTargetYard = Math.min(100, state.ballYard + state.yardsToGo);
  const showFirstDownLine =
    state.phase === 'REGULAR' && firstDownTargetYard < 100;
  const firstDownX = yardToFieldX(firstDownTargetYard, state.possession) * X_SCALE;
  const losX = losYard * X_SCALE;

  const offenseTeam =
    (isAnimating && activeAnimation ? activeAnimation.offenseSide : state.possession) ===
    'home'
      ? state.homeTeam
      : state.awayTeam;
  const defenseTeam =
    (isAnimating && activeAnimation ? activeAnimation.offenseSide : state.possession) ===
    'home'
      ? state.awayTeam
      : state.homeTeam;

  const dir = getAttackDirection(
    isAnimating && activeAnimation ? activeAnimation.offenseSide : state.possession
  );

  // Compute ball position
  const ballPoint: Point2D =
    activeAnimation && isAnimating
      ? quadBezier(
          activeAnimation.ballPath.start,
          activeAnimation.ballPath.mid,
          activeAnimation.ballPath.end,
          easedT
        )
      : { x: yardToFieldX(state.ballYard, state.possession), y: 50 };

  // Idle formation markers when not animating
  const idleOffensePts: Point2D[] = [
    { x: Math.max(11, Math.min(109, losYard - dir * 1.4)), y: 42 },
    { x: Math.max(11, Math.min(109, losYard - dir * 1.4)), y: 50 },
    { x: Math.max(11, Math.min(109, losYard - dir * 1.4)), y: 58 },
    { x: Math.max(11, Math.min(109, losYard - dir * 4.2)), y: 50 },
    { x: Math.max(11, Math.min(109, losYard - dir * 7.0)), y: 53 },
    { x: Math.max(11, Math.min(109, losYard - dir * 1.6)), y: 20 },
    { x: Math.max(11, Math.min(109, losYard - dir * 1.6)), y: 80 },
  ];

  const idleDefensePts: Point2D[] = [
    { x: Math.max(11, Math.min(109, losYard + dir * 1.8)), y: 42 },
    { x: Math.max(11, Math.min(109, losYard + dir * 1.8)), y: 50 },
    { x: Math.max(11, Math.min(109, losYard + dir * 1.8)), y: 58 },
    { x: Math.max(11, Math.min(109, losYard + dir * 5.2)), y: 38 },
    { x: Math.max(11, Math.min(109, losYard + dir * 5.2)), y: 62 },
    { x: Math.max(11, Math.min(109, losYard + dir * 5.5)), y: 20 },
    { x: Math.max(11, Math.min(109, losYard + dir * 5.5)), y: 80 },
    { x: Math.max(11, Math.min(109, losYard + dir * 11.5)), y: 50 },
  ];

  const yardNumbers = [10, 20, 30, 40, 50, 40, 30, 20, 10];

  const bannerToneClass =
    activeAnimation?.tone === 'score'
      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
      : activeAnimation?.tone === 'flag'
        ? 'bg-amber-400/20 border-amber-400/70 text-amber-200'
        : activeAnimation?.tone === 'negative'
          ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
          : activeAnimation?.tone === 'positive'
            ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
            : 'bg-slate-700/40 border-slate-500/50 text-slate-200';

  return (
    <section
      aria-label="2D 미식축구 전술 필드 맵"
      data-testid="field-map-2d"
      data-weather={state.weather?.type ?? 'CLEAR'}
      data-field-theme={isSuperBowl ? 'superbowl' : isPlayoff ? 'playoffs' : 'regular'}
      className={`relative bg-[#0E1521] rounded-xl overflow-hidden shadow-lg ${
        isSuperBowl
          ? 'border-2 border-yellow-400/70 shadow-[0_0_24px_rgba(250,204,21,0.16)]'
          : 'border border-white/[0.09]'
      }`}
    >
      {/* Top Field Legend & Unobtrusive Play Result Readout Strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b text-xs ${
          isSuperBowl
            ? 'bg-gradient-to-r from-[#1A160A] via-[#131926] to-[#1A160A] border-yellow-400/30'
            : 'bg-[#111927] border-white/[0.07]'
        }`}
      >
        <div className="flex items-center gap-3 text-slate-300">
          <span className="font-semibold text-white whitespace-nowrap">
            공격 방향: {offenseTeam.abbr}{' '}
            {dir === 1 ? '→ (오른쪽 엔드존)' : '← (왼쪽 엔드존)'}
          </span>
          {isSnow && (
            <span className="px-2 py-0.5 rounded bg-sky-300/15 border border-sky-300/40 text-[10px] font-bold text-sky-200">
              ❄️ 설원 잔디
            </span>
          )}
          <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-slate-300">
            <span className="w-2.5 h-2.5 rounded-full bg-white border-2 border-sky-400 inline-block" />
            <span>공격 (O)</span>
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-slate-300">
            <span className="font-mono-num font-bold text-rose-400 leading-none">
              ✕
            </span>
            <span>수비 (X)</span>
          </span>
        </div>

        {/* Inline Live Play Outcome Readout (never covers field lines or markers) */}
        {activeAnimation && (
          <div
            data-testid="play-result-banner"
            className={`px-3 py-0.5 rounded border text-xs font-semibold flex items-center gap-2 ${bannerToneClass}`}
          >
            <span className="font-display text-sm font-extrabold tracking-wide whitespace-nowrap">
              {activeAnimation.headline}
            </span>
            <span className="text-[11px] opacity-85 hidden md:inline whitespace-nowrap">
              {activeAnimation.subline}
            </span>
          </div>
        )}

        <div className="flex items-center gap-4 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-3 h-0.5 bg-blue-500 inline-block" />
            <span>스크리미지 라인</span>
          </span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-3 h-0.5 bg-yellow-400 inline-block" />
            <span>퍼스트 다운 라인</span>
          </span>
        </div>
      </div>

      {/* Horizontal 100-Yard Turf SVG — Flush Edge-to-Edge */}
      <div
        className="relative w-full aspect-[1200/330]"
        style={{ backgroundColor: baseTurfFill }}
      >
        {/* 1.2s Big-Play / Clutch Notification Toast Banner */}
        {fieldToast && (
          <div
            key={fieldToast.id}
            data-testid="field-bigplay-toast"
            role="status"
            aria-live="polite"
            className={`animate-field-toast pointer-events-none absolute top-2.5 left-1/2 z-20 px-4 py-1.5 rounded-lg border-2 backdrop-blur-md flex items-center gap-2.5 whitespace-nowrap ${fieldToast.meta.toastClass}`}
          >
            <span className="font-display text-base sm:text-lg font-extrabold tracking-wider leading-none">
              {fieldToast.meta.toastTitle}
            </span>
            {fieldToast.meta.toastSubline && (
              <span className="text-[11px] font-mono-num font-bold opacity-90 border-l border-current/30 pl-2 leading-none">
                {fieldToast.meta.toastSubline}
              </span>
            )}
          </div>
        )}

        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full block"
          role="img"
          aria-label={`100야드 경기장 — ${state.homeTeam.abbr} vs ${state.awayTeam.abbr}`}
        >
          <defs>
            <linearGradient id="sbGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#CA8A04" />
            </linearGradient>
            <linearGradient id="snowFrostOverlay" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.22" />
              <stop offset="50%" stopColor="#F8FAFC" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#E0F2FE" stopOpacity="0.24" />
            </linearGradient>
          </defs>

          {/* Base Grass */}
          <rect x="0" y="0" width={SVG_W} height={SVG_H} fill={baseTurfFill} />

          {/* Alternating 5-yard Mowed Turf Stripes across 100-yard field */}
          {Array.from({ length: 20 }).map((_, i) => (
            <rect
              key={`stripe-${i}`}
              x={100 + i * 50}
              y={0}
              width={50}
              height={SVG_H}
              fill={i % 2 === 0 ? stripeEvenFill : stripeOddFill}
            />
          ))}

          {/* Frosty Snow Wash Overlay on Snow Games */}
          {isSnow && (
            <g>
              <rect
                x={100}
                y={0}
                width={1000}
                height={SVG_H}
                fill="url(#snowFrostOverlay)"
              />
              {SNOW_SPECKS.map((s, idx) => (
                <circle
                  key={`snow-${idx}`}
                  cx={s.x}
                  cy={s.y}
                  r={s.r}
                  fill="#F8FAFC"
                  opacity={s.o}
                />
              ))}
            </g>
          )}

          {/* Left Endzone (Home Team) */}
          <rect
            x={0}
            y={0}
            width={100}
            height={SVG_H}
            fill={state.homeTeam.primaryColor}
          />
          {isSuperBowl && (
            <rect
              x={4}
              y={6}
              width={90}
              height={SVG_H - 12}
              fill="none"
              stroke="url(#sbGoldGrad)"
              strokeWidth={3}
              opacity={0.85}
            />
          )}
          <rect
            x={94}
            y={0}
            width={6}
            height={SVG_H}
            fill={isSuperBowl ? '#FACC15' : state.homeTeam.secondaryColor}
            opacity={isSuperBowl ? 0.95 : 0.85}
          />
          <text
            x={48}
            y={SVG_H / 2}
            textAnchor="middle"
            dominantBaseline="central"
            transform={`rotate(-90 48 ${SVG_H / 2})`}
            fill={isSuperBowl ? '#FEF08A' : '#FFFFFF'}
            opacity={0.94}
            fontFamily="Barlow Condensed, sans-serif"
            fontSize="58"
            fontWeight="800"
            letterSpacing="8"
          >
            {state.homeTeam.abbr}
          </text>

          {/* Right Endzone (Away Team) */}
          <rect
            x={1100}
            y={0}
            width={100}
            height={SVG_H}
            fill={state.awayTeam.primaryColor}
          />
          {isSuperBowl && (
            <rect
              x={1106}
              y={6}
              width={90}
              height={SVG_H - 12}
              fill="none"
              stroke="url(#sbGoldGrad)"
              strokeWidth={3}
              opacity={0.85}
            />
          )}
          <rect
            x={1100}
            y={0}
            width={6}
            height={SVG_H}
            fill={isSuperBowl ? '#FACC15' : state.awayTeam.secondaryColor}
            opacity={isSuperBowl ? 0.95 : 0.85}
          />
          <text
            x={1152}
            y={SVG_H / 2}
            textAnchor="middle"
            dominantBaseline="central"
            transform={`rotate(90 1152 ${SVG_H / 2})`}
            fill={isSuperBowl ? '#FEF08A' : '#FFFFFF'}
            opacity={0.94}
            fontFamily="Barlow Condensed, sans-serif"
            fontSize="58"
            fontWeight="800"
            letterSpacing="8"
          >
            {state.awayTeam.abbr}
          </text>

          {/* Sideline Perimeter Borders */}
          <rect
            x={2}
            y={2}
            width={SVG_W - 4}
            height={SVG_H - 4}
            fill="none"
            stroke={isSuperBowl ? '#FACC15' : '#E2E8F0'}
            strokeWidth={isSuperBowl ? 4.5 : 4}
            opacity={isSuperBowl ? 0.9 : 0.75}
          />

          {/* 5-Yard & 10-Yard Field Lines */}
          {Array.from({ length: 21 }).map((_, i) => {
            const x = 100 + i * 50;
            const isMajor = i % 2 === 0;
            return (
              <line
                key={`yardline-${i}`}
                x1={x}
                y1={0}
                x2={x}
                y2={SVG_H}
                stroke={isSuperBowl && (i === 0 || i === 20) ? '#FACC15' : '#FFFFFF'}
                strokeWidth={i === 0 || i === 20 ? 3.5 : isMajor ? 2 : 1}
                opacity={i === 0 || i === 20 ? 0.92 : isMajor ? 0.55 : 0.25}
              />
            );
          })}

          {/* Hash Marks every 1 yard along upper & lower inner hashes */}
          {Array.from({ length: 99 }).map((_, idx) => {
            const x = 110 + idx * 10;
            if ((idx + 1) % 5 === 0) return null;
            return (
              <g key={`hash-${idx}`} stroke="#FFFFFF" strokeWidth={1.1} opacity={0.35}>
                <line x1={x} y1={118} x2={x} y2={127} />
                <line x1={x} y1={203} x2={x} y2={212} />
              </g>
            );
          })}

          {/* 10-Yard Numbers (Top & Bottom) */}
          {yardNumbers.map((num, idx) => {
            const x = 200 + idx * 100;
            return (
              <g
                key={`num-${idx}`}
                fill={isSuperBowl && num === 50 ? '#FEF08A' : '#FFFFFF'}
                opacity={isSuperBowl && num === 50 ? 0.85 : 0.62}
                fontFamily="Barlow Condensed, sans-serif"
                fontSize="22"
                fontWeight="700"
                textAnchor="middle"
              >
                <text x={x} y={38}>
                  {num}
                </text>
                <text x={x} y={SVG_H - 22}>
                  {num}
                </text>
              </g>
            );
          })}

          {/* Center 50-Yard Emblem: SUPER BOWL Gold Logo / PLAYOFFS Emblem / Standard NFL Shield */}
          {isSuperBowl ? (
            <g data-testid="midfield-superbowl-logo">
              <ellipse
                cx={600}
                cy={SVG_H / 2}
                rx={64}
                ry={34}
                fill="#181307"
                fillOpacity={0.78}
                stroke="url(#sbGoldGrad)"
                strokeWidth={3}
              />
              <ellipse
                cx={600}
                cy={SVG_H / 2}
                rx={56}
                ry={27}
                fill="none"
                stroke="#FEF08A"
                strokeWidth={1}
                strokeDasharray="4 3"
                opacity={0.75}
              />
              <text
                x={600}
                y={SVG_H / 2 - 7}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FEF08A"
                fontFamily="Barlow Condensed, sans-serif"
                fontSize="16"
                fontWeight="800"
                letterSpacing="2.5"
              >
                SUPER BOWL
              </text>
              <text
                x={600}
                y={SVG_H / 2 + 12}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FACC15"
                fontFamily="Barlow Condensed, sans-serif"
                fontSize={(state.superBowlRoman ?? 'LXI').length >= 5 ? '15' : '18'}
                fontWeight="900"
                letterSpacing={(state.superBowlRoman ?? 'LXI').length >= 5 ? '2.5' : '4'}
              >
                {state.superBowlRoman ?? 'LXI'}
              </text>
            </g>
          ) : isPlayoff ? (
            <g data-testid="midfield-playoffs-logo">
              <rect
                x={544}
                y={SVG_H / 2 - 24}
                width={112}
                height={48}
                rx={10}
                fill="#0C1B33"
                fillOpacity={0.72}
                stroke="#38BDF8"
                strokeWidth={2.2}
              />
              <text
                x={600}
                y={SVG_H / 2 - 7}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#7DD3FC"
                fontFamily="Barlow Condensed, sans-serif"
                fontSize="11"
                fontWeight="700"
                letterSpacing="3"
              >
                NFL POSTSEASON
              </text>
              <text
                x={600}
                y={SVG_H / 2 + 10}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                fontFamily="Barlow Condensed, sans-serif"
                fontSize="20"
                fontWeight="900"
                letterSpacing="2.5"
              >
                PLAYOFFS
              </text>
            </g>
          ) : (
            <g>
              <circle
                cx={600}
                cy={SVG_H / 2}
                r={24}
                fill="#0F2C1C"
                stroke="#FFFFFF"
                strokeWidth={1.5}
                opacity={0.35}
              />
              <text
                x={600}
                y={SVG_H / 2 + 1}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FFFFFF"
                opacity={0.45}
                fontFamily="Barlow Condensed, sans-serif"
                fontSize="20"
                fontWeight="800"
              >
                NFL
              </text>
            </g>
          )}

          {/* Yellow First Down Target Line */}
          {showFirstDownLine && (
            <g>
              <line
                x1={firstDownX}
                y1={0}
                x2={firstDownX}
                y2={SVG_H}
                stroke="#FACC15"
                strokeWidth={4}
                opacity={0.95}
              />
              <rect
                x={firstDownX - 18}
                y={6}
                width={36}
                height={18}
                rx={3}
                fill="#FACC15"
              />
              <text
                x={firstDownX}
                y={18.5}
                textAnchor="middle"
                fill="#0F172A"
                fontFamily="JetBrains Mono, monospace"
                fontSize="10"
                fontWeight="700"
              >
                1ST
              </text>
            </g>
          )}

          {/* Blue Line of Scrimmage */}
          <g>
            <line
              x1={losX}
              y1={0}
              x2={losX}
              y2={SVG_H}
              stroke="#3B82F6"
              strokeWidth={4}
              opacity={0.95}
            />
            <rect
              x={losX - 18}
              y={SVG_H - 24}
              width={36}
              height={18}
              rx={3}
              fill="#2563EB"
            />
            <text
              x={losX}
              y={SVG_H - 11.5}
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily="JetBrains Mono, monospace"
              fontSize="10"
              fontWeight="700"
            >
              LOS
            </text>
          </g>

          {/* Animated Play Routes & Actors (when play is running) */}
          {activeAnimation && isAnimating ? (
            <g>
              {/* Route Trails */}
              {activeAnimation.actors.map((actor) => {
                const pathD = `M ${actor.start.x * X_SCALE} ${actor.start.y * Y_SCALE} Q ${actor.mid.x * X_SCALE} ${actor.mid.y * Y_SCALE} ${actor.end.x * X_SCALE} ${actor.end.y * Y_SCALE}`;
                return (
                  <path
                    key={`trail-${actor.id}`}
                    d={pathD}
                    fill="none"
                    stroke={actor.role === 'offense' ? '#FDE68A' : '#FDA4AF'}
                    strokeWidth={actor.isBallCarrier ? 2.5 : 1.4}
                    strokeDasharray="5 4"
                    opacity={actor.isBallCarrier ? 0.85 : 0.4}
                  />
                );
              })}

              {/* Ball Flight Arc (for Pass or Kick) */}
              {(activeAnimation.isPass || activeAnimation.isKick) && (
                <path
                  d={`M ${activeAnimation.ballPath.start.x * X_SCALE} ${activeAnimation.ballPath.start.y * Y_SCALE} Q ${activeAnimation.ballPath.mid.x * X_SCALE} ${activeAnimation.ballPath.mid.y * Y_SCALE} ${activeAnimation.ballPath.end.x * X_SCALE} ${activeAnimation.ballPath.end.y * Y_SCALE}`}
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                  opacity={0.85}
                />
              )}

              {/* Moving Offense (O circles) & Defense (X icons) */}
              {activeAnimation.actors.map((actor) => {
                const pos = quadBezier(actor.start, actor.mid, actor.end, easedT);
                const cx = pos.x * X_SCALE;
                const cy = pos.y * Y_SCALE;

                if (actor.role === 'offense') {
                  return (
                    <g key={actor.id} transform={`translate(${cx}, ${cy})`}>
                      <circle
                        r={actor.isBallCarrier ? 11.5 : 9.5}
                        fill={offenseTeam.primaryColor}
                        stroke={actor.isBallCarrier ? '#FACC15' : '#FFFFFF'}
                        strokeWidth={actor.isBallCarrier ? 3 : 2}
                      />
                      <text
                        y={0.5}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#FFFFFF"
                        fontFamily="JetBrains Mono, monospace"
                        fontSize="8.5"
                        fontWeight="700"
                      >
                        {actor.label}
                      </text>
                    </g>
                  );
                }

                // Defense X icon
                return (
                  <g key={actor.id} transform={`translate(${cx}, ${cy})`}>
                    <circle r={10.5} fill="#0B1018" opacity={0.72} />
                    <path
                      d="M -6 -6 L 6 6 M 6 -6 L -6 6"
                      stroke={defenseTeam.secondaryColor === '#111111' ? '#F87171' : '#FB7185'}
                      strokeWidth={3.2}
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}
            </g>
          ) : (
            /* Idle Formation Preview at Line of Scrimmage */
            <g>
              {idleOffensePts.map((pt, idx) => (
                <circle
                  key={`idle-o-${idx}`}
                  cx={pt.x * X_SCALE}
                  cy={pt.y * Y_SCALE}
                  r={8.5}
                  fill={offenseTeam.primaryColor}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
              ))}
              {idleDefensePts.map((pt, idx) => (
                <g
                  key={`idle-x-${idx}`}
                  transform={`translate(${pt.x * X_SCALE}, ${pt.y * Y_SCALE})`}
                >
                  <circle r={9.5} fill="#0B1018" opacity={0.62} />
                  <path
                    d="M -5.5 -5.5 L 5.5 5.5 M 5.5 -5.5 L -5.5 5.5"
                    stroke="#FB7185"
                    strokeWidth={2.8}
                    strokeLinecap="round"
                  />
                </g>
              ))}
            </g>
          )}

          {/* Football Icon at Ball Spot */}
          <g
            transform={`translate(${ballPoint.x * X_SCALE}, ${ballPoint.y * Y_SCALE})`}
          >
            <ellipse
              rx={11.5}
              ry={7}
              fill="#92400E"
              stroke="#FEF3C7"
              strokeWidth={2}
            />
            <line
              x1={-5}
              y1={0}
              x2={5}
              y2={0}
              stroke="#FFFFFF"
              strokeWidth={1.6}
            />
            <line
              x1={-2.5}
              y1={-2.5}
              x2={-2.5}
              y2={2.5}
              stroke="#FFFFFF"
              strokeWidth={1.3}
            />
            <line
              x1={0}
              y1={-2.5}
              x2={0}
              y2={2.5}
              stroke="#FFFFFF"
              strokeWidth={1.3}
            />
            <line
              x1={2.5}
              y1={-2.5}
              x2={2.5}
              y2={2.5}
              stroke="#FFFFFF"
              strokeWidth={1.3}
            />
          </g>
        </svg>
      </div>
    </section>
  );
}
