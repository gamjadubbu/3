import { useEffect, useState } from 'react';
import { FastForward } from 'lucide-react';
import type { BroadcastIntroConfig, StadiumSceneVariant } from '../data/broadcastStadiums';

import superBowlNightImg from '../assets/images/stadium_super_bowl_night_1796654146588.jpg';
import frozenTundraImg from '../assets/images/stadium_frozen_tundra_1796654140353.jpg';
import openBowlNightImg from '../assets/images/stadium_open_bowl_night_1796654142989.jpg';
import modernDomeImg from '../assets/images/stadium_modern_dome_interior_1796654143589.jpg';
import roseBowlSunsetImg from '../assets/images/stadium_rose_bowl_sunset_1796654145459.jpg';
import tropicalSunsetImg from '../assets/images/stadium_tropical_sunset_bowl_1796654148377.jpg';

interface BroadcastOpeningOverlayProps {
  config: BroadcastIntroConfig;
  durationMs?: number;
  onComplete: () => void;
}

const INTRO_FADE_MS = 350;

const SNOW_PARTICLES = [
  { x: 95, y: 60, r: 2.8, delay: '0s' },
  { x: 185, y: 120, r: 2.2, delay: '0.4s' },
  { x: 290, y: 45, r: 3.1, delay: '0.9s' },
  { x: 395, y: 155, r: 2.4, delay: '0.2s' },
  { x: 510, y: 80, r: 2.8, delay: '1.1s' },
  { x: 640, y: 40, r: 3.0, delay: '0.6s' },
  { x: 765, y: 130, r: 2.3, delay: '1.3s' },
  { x: 880, y: 70, r: 3.2, delay: '0.3s' },
  { x: 995, y: 165, r: 2.5, delay: '0.8s' },
  { x: 1110, y: 55, r: 2.9, delay: '1.4s' },
  { x: 1210, y: 115, r: 2.4, delay: '0.5s' },
  { x: 240, y: 240, r: 2.2, delay: '1.2s' },
  { x: 600, y: 210, r: 2.6, delay: '0.1s' },
  { x: 940, y: 220, r: 2.3, delay: '1.0s' },
];

const ROSE_PETALS = [
  { x: 170, y: 110, rot: 22, delay: '0s' },
  { x: 340, y: 70, rot: -18, delay: '0.5s' },
  { x: 520, y: 135, rot: 35, delay: '0.9s' },
  { x: 760, y: 85, rot: -28, delay: '0.3s' },
  { x: 930, y: 140, rot: 14, delay: '1.1s' },
  { x: 1120, y: 95, rot: -32, delay: '0.7s' },
];

interface StadiumPhotoSpec {
  src: string;
  objectPosition: string;
  colorGradeOverlay: string;
}

function resolveStadiumPhoto(
  scene: StadiumSceneVariant,
  weatherType: BroadcastIntroConfig['weather']['type']
): StadiumPhotoSpec {
  if (scene === 'SUPER_BOWL_NIGHT') {
    return {
      src: superBowlNightImg,
      objectPosition: 'center 38%',
      colorGradeOverlay:
        'radial-gradient(circle at 50% 25%, rgba(250,204,21,0.14), transparent 62%)',
    };
  }
  if (scene === 'CFB_NATIONAL_CHAMPIONSHIP') {
    return {
      src: superBowlNightImg,
      objectPosition: 'center 40%',
      colorGradeOverlay:
        'linear-gradient(180deg, rgba(12,10,6,0.38) 0%, rgba(245,158,11,0.16) 45%, rgba(5,6,10,0.55) 100%)',
    };
  }
  if (scene === 'CFB_ROSE_BOWL') {
    return {
      src: roseBowlSunsetImg,
      objectPosition: 'center 42%',
      colorGradeOverlay:
        'linear-gradient(180deg, rgba(225,29,72,0.12) 0%, rgba(251,146,60,0.08) 55%, rgba(12,6,14,0.4) 100%)',
    };
  }
  if (scene === 'CFB_ORANGE_BOWL') {
    return {
      src: tropicalSunsetImg,
      objectPosition: 'center 46%',
      colorGradeOverlay:
        'linear-gradient(180deg, rgba(249,115,22,0.12) 0%, transparent 50%, rgba(10,12,20,0.42) 100%)',
    };
  }
  if (scene === 'CFB_FIESTA_BOWL') {
    return {
      src: tropicalSunsetImg,
      objectPosition: 'center 42%',
      colorGradeOverlay:
        'linear-gradient(180deg, rgba(185,28,28,0.22) 0%, rgba(245,158,11,0.14) 48%, rgba(16,8,10,0.48) 100%)',
    };
  }
  if (scene === 'CFB_SUGAR_BOWL') {
    return {
      src: modernDomeImg,
      objectPosition: 'center 46%',
      colorGradeOverlay:
        'linear-gradient(180deg, rgba(88,28,135,0.28) 0%, rgba(234,179,8,0.14) 50%, rgba(10,8,22,0.45) 100%)',
    };
  }
  if (scene === 'CFB_PEACH_BOWL') {
    return {
      src: modernDomeImg,
      objectPosition: 'center 44%',
      colorGradeOverlay:
        'linear-gradient(180deg, rgba(225,29,72,0.2) 0%, rgba(251,146,60,0.16) 50%, rgba(14,8,14,0.45) 100%)',
    };
  }
  if (scene === 'CFB_COTTON_BOWL') {
    return {
      src: modernDomeImg,
      objectPosition: 'center 44%',
      colorGradeOverlay:
        'linear-gradient(180deg, rgba(14,165,233,0.14) 0%, transparent 50%, rgba(6,14,28,0.45) 100%)',
    };
  }
  if (scene === 'FROZEN_TUNDRA' || weatherType === 'SNOW') {
    return {
      src: frozenTundraImg,
      objectPosition: 'center 48%',
      colorGradeOverlay:
        'linear-gradient(180deg, rgba(14,42,74,0.18) 0%, transparent 52%, rgba(6,12,24,0.45) 100%)',
    };
  }
  if (
    scene === 'SOFI_CANOPY' ||
    scene === 'ATT_MEGADOME' ||
    scene === 'OCULUS_DOME' ||
    scene === 'DEATH_STAR_DOME' ||
    scene === 'SUPERDOME' ||
    scene === 'VIKING_GLASS_DOME'
  ) {
    return {
      src: modernDomeImg,
      objectPosition: 'center 46%',
      colorGradeOverlay:
        'linear-gradient(180deg, rgba(15,23,42,0.16) 0%, transparent 52%, rgba(6,10,18,0.42) 100%)',
    };
  }
  if (scene === 'COASTAL_PALM_BOWL') {
    return {
      src: tropicalSunsetImg,
      objectPosition: 'center 48%',
      colorGradeOverlay:
        'linear-gradient(180deg, rgba(14,116,144,0.12) 0%, transparent 52%, rgba(6,12,22,0.42) 100%)',
    };
  }
  return {
    src: openBowlNightImg,
    objectPosition: 'center 48%',
    colorGradeOverlay:
      'linear-gradient(180deg, rgba(10,16,32,0.16) 0%, transparent 52%, rgba(6,10,18,0.42) 100%)',
  };
}

function VectorHelmet({
  primaryColor,
  secondaryColor,
  abbr,
  facing,
}: {
  primaryColor: string;
  secondaryColor: string;
  abbr: string;
  facing: 'right' | 'left';
}) {
  const flip = facing === 'left' ? 'scale(-1, 1) translate(-112, 0)' : undefined;
  return (
    <svg
      viewBox="0 0 112 94"
      className="w-14 h-12 sm:w-16 sm:h-14 md:w-20 md:h-16 shrink-0 drop-shadow-[0_8px_18px_rgba(0,0,0,0.7)]"
      aria-hidden="true"
    >
      <g transform={flip}>
        <path
          d="M16 56 C14 26, 36 10, 62 12 C84 13, 95 27, 94 46 L81 46 C77 46, 73 50, 72 56 L66 76 C47 82, 23 76, 16 56 Z"
          fill={primaryColor}
          stroke={secondaryColor}
          strokeWidth="2.6"
        />
        <path
          d="M36 17 C50 11, 69 12, 82 21 L76 26 C65 19, 50 18, 39 23 Z"
          fill={secondaryColor}
          opacity="0.92"
        />
        <path
          d="M27 32 C34 21, 52 17, 68 20 C52 22, 38 28, 32 40 Z"
          fill="#FFFFFF"
          opacity="0.24"
        />
        <circle cx="48" cy="54" r="5" fill="#0B1018" stroke={secondaryColor} strokeWidth="1.5" />
        <path d="M56 74 L74 79 L76 74 L59 69 Z" fill="#E2E8F0" opacity="0.88" />
        <path
          d="M78 44 L101 47 C104 48, 105 51, 104 54 L99 71 C97 76, 92 78, 86 78 L72 75"
          fill="none"
          stroke="#CBD5E1"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1="75" y1="54" x2="103" y2="57" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="74" y1="64" x2="100" y2="66" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="88" y1="46" x2="85" y2="76" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" />
      </g>
      <text
        x={facing === 'right' ? 46 : 66}
        y="46"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="15"
        fontWeight="800"
        fontFamily="var(--font-display)"
        letterSpacing="0.04em"
        style={{ paintOrder: 'stroke', stroke: '#070B12', strokeWidth: '2.5px' }}
      >
        {abbr}
      </text>
    </svg>
  );
}

function BroadcastEmblem({ config }: { config: BroadcastIntroConfig }) {
  if (config.category === 'SUPER_BOWL') {
    return (
      <svg viewBox="0 0 110 110" className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 drop-shadow-[0_0_22px_rgba(250,204,21,0.55)]" aria-hidden="true">
        <defs>
          <linearGradient id="lombardiGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="50%" stopColor="#F8FAFC" />
            <stop offset="100%" stopColor="#CA8A04" />
          </linearGradient>
        </defs>
        <circle cx="55" cy="55" r="49" fill="rgba(10,14,24,0.8)" stroke="#FACC15" strokeWidth="2.4" />
        <ellipse cx="55" cy="31" rx="11" ry="17" transform="rotate(-14 55 31)" fill="url(#lombardiGrad)" />
        <path d="M47 45 L63 45 L67 86 L43 86 Z" fill="url(#lombardiGrad)" />
        <rect x="38" y="86" width="34" height="6" rx="1.5" fill="#FACC15" />
        <line x1="51" y1="24" x2="57" y2="33" stroke="#713F12" strokeWidth="1.4" />
      </svg>
    );
  }

  if (config.scene === 'CFB_NATIONAL_CHAMPIONSHIP') {
    return (
      <svg viewBox="0 0 110 110" className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 drop-shadow-[0_0_22px_rgba(245,158,11,0.55)]" aria-hidden="true">
        <defs>
          <linearGradient id="cfpGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FEF3C7" />
            <stop offset="48%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#92400E" />
          </linearGradient>
        </defs>
        <polygon points="55,6 98,30 98,80 55,104 12,80 12,30" fill="rgba(8,10,16,0.88)" stroke="#F59E0B" strokeWidth="2.4" />
        <path d="M43 22 C43 16, 67 16, 67 22 L62 76 L48 76 Z" fill="url(#cfpGold)" />
        <ellipse cx="55" cy="22" rx="12" ry="4" fill="#FEF08A" />
        <rect x="42" y="77" width="26" height="8" rx="1.5" fill="#1E293B" stroke="#F59E0B" strokeWidth="1.5" />
      </svg>
    );
  }

  if (config.scene === 'CFB_ROSE_BOWL') {
    return (
      <svg viewBox="0 0 110 110" className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 drop-shadow-[0_0_18px_rgba(225,29,72,0.55)]" aria-hidden="true">
        <circle cx="55" cy="55" r="48" fill="rgba(26,10,20,0.82)" stroke="#FB7185" strokeWidth="2.4" />
        <ellipse cx="36" cy="70" rx="13" ry="6" transform="rotate(-28 36 70)" fill="#10B981" />
        <ellipse cx="74" cy="70" rx="13" ry="6" transform="rotate(28 74 70)" fill="#059669" />
        <circle cx="55" cy="48" r="20" fill="#BE123C" />
        <path d="M41 44 C46 31, 64 31, 69 44 C64 56, 46 56, 41 44 Z" fill="#F43F5E" />
        <path d="M47 45 C50 37, 60 37, 63 45 C60 52, 50 52, 47 45 Z" fill="#FDA4AF" />
        <path d="M55 68 L55 88" stroke="#10B981" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
    );
  }

  if (config.scene === 'CFB_SUGAR_BOWL') {
    return (
      <svg viewBox="0 0 110 110" className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 drop-shadow-[0_0_18px_rgba(234,179,8,0.55)]" aria-hidden="true">
        <circle cx="55" cy="55" r="48" fill="rgba(24,14,42,0.84)" stroke="#EAB308" strokeWidth="2.4" />
        <path d="M55 18 C62 32, 62 48, 55 62 C48 48, 48 32, 55 18 Z" fill="#FACC15" />
        <path d="M55 58 C39 54, 30 43, 33 34 C38 35, 45 43, 50 55" fill="none" stroke="#FACC15" strokeWidth="6" strokeLinecap="round" />
        <path d="M55 58 C71 54, 80 43, 77 34 C72 35, 65 43, 60 55" fill="none" stroke="#FACC15" strokeWidth="6" strokeLinecap="round" />
        <rect x="37" y="62" width="36" height="6" rx="3" fill="#A855F7" stroke="#FACC15" strokeWidth="1.5" />
        <path d="M48 68 L62 68 L55 88 Z" fill="#FACC15" />
      </svg>
    );
  }

  if (config.scene === 'CFB_ORANGE_BOWL') {
    return (
      <svg viewBox="0 0 110 110" className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 drop-shadow-[0_0_18px_rgba(249,115,22,0.55)]" aria-hidden="true">
        <circle cx="55" cy="55" r="48" fill="rgba(20,16,28,0.84)" stroke="#FB923C" strokeWidth="2.4" />
        <circle cx="55" cy="56" r="24" fill="#F97316" stroke="#FDE68A" strokeWidth="2" />
        <ellipse cx="64" cy="30" rx="11" ry="5" transform="rotate(-24 64 30)" fill="#22C55E" />
        <path d="M40 56 C48 49, 62 49, 70 56" stroke="#FFF7ED" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </svg>
    );
  }

  if (config.scene === 'CFB_COTTON_BOWL') {
    return (
      <svg viewBox="0 0 110 110" className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 drop-shadow-[0_0_18px_rgba(56,189,248,0.5)]" aria-hidden="true">
        <circle cx="55" cy="55" r="48" fill="rgba(8,20,38,0.86)" stroke="#38BDF8" strokeWidth="2.4" />
        <polygon
          points="55,18 64,43 90,43 69,58 77,84 55,68 33,84 41,58 20,43 46,43"
          fill="#E2E8F0"
          stroke="#38BDF8"
          strokeWidth="2"
        />
      </svg>
    );
  }

  if (config.scene === 'CFB_PEACH_BOWL') {
    return (
      <svg viewBox="0 0 110 110" className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 drop-shadow-[0_0_18px_rgba(251,113,133,0.55)]" aria-hidden="true">
        <circle cx="55" cy="55" r="48" fill="rgba(26,12,20,0.84)" stroke="#FB7185" strokeWidth="2.4" />
        <path
          d="M55 34 C41 28, 30 41, 32 58 C34 73, 47 83, 55 86 C63 83, 76 73, 78 58 C80 41, 69 28, 55 34 Z"
          fill="#FB923C"
          stroke="#FFE4E6"
          strokeWidth="1.8"
        />
        <ellipse cx="64" cy="27" rx="11" ry="5" transform="rotate(-20 64 27)" fill="#10B981" />
      </svg>
    );
  }

  if (config.scene === 'CFB_FIESTA_BOWL') {
    return (
      <svg viewBox="0 0 110 110" className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 drop-shadow-[0_0_18px_rgba(245,158,11,0.55)]" aria-hidden="true">
        <polygon points="55,8 102,55 55,102 8,55" fill="rgba(36,12,12,0.84)" stroke="#F59E0B" strokeWidth="2.4" />
        <circle cx="55" cy="52" r="18" fill="#F59E0B" />
        <path d="M24 68 L44 48 L58 62 L74 44 L88 68 Z" fill="#991B1B" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 110 110" className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 drop-shadow-[0_0_18px_rgba(255,255,255,0.28)]" aria-hidden="true">
      <path
        d="M55 10 L92 22 L88 65 C86 82, 72 93, 55 100 C38 93, 24 82, 22 65 L18 22 Z"
        fill="rgba(9,15,28,0.88)"
        stroke={config.accentSecondary}
        strokeWidth="2.6"
      />
      <path d="M22 36 L88 36" stroke={config.accentPrimary} strokeWidth="4" />
      <text
        x="55"
        y="30"
        textAnchor="middle"
        fill="#F8FAFC"
        fontSize="11"
        fontWeight="800"
        fontFamily="var(--font-display)"
        letterSpacing="0.14em"
      >
        NFL
      </text>
      <text
        x="55"
        y="68"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="20"
        fontWeight="800"
        fontFamily="var(--font-display)"
        letterSpacing="0.06em"
      >
        {config.emblemCode}
      </text>
    </svg>
  );
}

/**
 * Resilient fallback vector stadium backdrop if image loading ever fails.
 */
function FallbackStadiumBackdrop({ config }: { config: BroadcastIntroConfig }) {
  return (
    <div
      className="w-full h-full"
      style={{
        background: `radial-gradient(circle at 50% 35%, ${config.accentPrimary}66 0%, #0A1324 55%, #050811 100%)`,
      }}
      aria-hidden="true"
    />
  );
}

/**
 * Live weather & championship atmospheric overlay rendered cleanly over the panoramic photo.
 */
function AtmosphericFxOverlay({ config }: { config: BroadcastIntroConfig }) {
  const isSnow = config.weather.type === 'SNOW' || config.scene === 'FROZEN_TUNDRA';
  const isRain = config.weather.type === 'RAIN';
  const isRose = config.scene === 'CFB_ROSE_BOWL';
  const isChampSpotlights =
    config.scene === 'SUPER_BOWL_NIGHT' ||
    config.scene === 'CFB_NATIONAL_CHAMPIONSHIP' ||
    config.scene === 'CFB_SUGAR_BOWL';

  if (!isSnow && !isRain && !isRose && !isChampSpotlights) return null;

  return (
    <svg
      viewBox="0 0 1280 720"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full pointer-events-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fxBeamGold" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#FACC15" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#FACC15" stopOpacity="0" />
        </linearGradient>
      </defs>

      {isChampSpotlights && (
        <g>
          <polygon
            points="210,560 250,560 410,10 170,10"
            fill="url(#fxBeamGold)"
            className="animate-broadcast-beam"
          />
          <polygon
            points="1030,560 1070,560 1110,10 870,10"
            fill="url(#fxBeamGold)"
            className="animate-broadcast-beam"
          />
        </g>
      )}

      {isRose && (
        <g>
          {ROSE_PETALS.map((p, i) => (
            <ellipse
              key={i}
              cx={p.x}
              cy={p.y}
              rx="7.5"
              ry="4"
              transform={`rotate(${p.rot} ${p.x} ${p.y})`}
              fill="#FB7185"
              opacity="0.72"
              className="animate-broadcast-snow"
              style={{ animationDelay: p.delay }}
            />
          ))}
        </g>
      )}

      {isSnow && (
        <g>
          {SNOW_PARTICLES.map((sp, i) => (
            <circle
              key={i}
              cx={sp.x}
              cy={sp.y}
              r={sp.r}
              fill="#F8FAFC"
              className="animate-broadcast-snow"
              style={{ animationDelay: sp.delay }}
            />
          ))}
        </g>
      )}

      {isRain && (
        <g stroke="#BAE6FD" strokeWidth="1.4" opacity="0.38">
          {SNOW_PARTICLES.map((sp, i) => (
            <line
              key={i}
              x1={sp.x}
              y1={sp.y}
              x2={sp.x - 16}
              y2={sp.y + 42}
              className="animate-broadcast-snow"
              style={{ animationDelay: sp.delay }}
            />
          ))}
        </g>
      )}
    </svg>
  );
}

export function BroadcastOpeningOverlay({
  config,
  durationMs = 5000,
  onComplete,
}: BroadcastOpeningOverlayProps) {
  const [fadingOut, setFadingOut] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const photo = resolveStadiumPhoto(config.scene, config.weather.type);

  useEffect(() => {
    setImgFailed(false);
    setFadingOut(false);
    const fadeStart = Math.max(200, durationMs - INTRO_FADE_MS);
    const fadeTimer = window.setTimeout(() => setFadingOut(true), fadeStart);
    const doneTimer = window.setTimeout(() => onComplete(), durationMs);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        onComplete();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [config.id, durationMs, onComplete]);

  const weatherSummary = `${config.weather.icon} ${config.weather.label} · ${config.weather.tempF}°F${
    config.weather.windMph > 0 ? ` · WIND ${config.weather.windMph}mph` : ''
  }`;

  const accentLabelColor =
    config.accentPrimary === '#111111' || config.accentPrimary === '#03202F'
      ? '#FACC15'
      : config.accentPrimary;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${config.eventTitle} 방송 인트로`}
      data-testid="broadcast-opening-overlay"
      data-scene={config.scene}
      data-category={config.category}
      className={`fixed inset-0 z-50 overflow-hidden bg-[#04070E] transition-opacity duration-300 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Full-Bleed Panoramic Aerial Stadium Photograph with Slow Broadcast Zoom */}
      <div className="absolute inset-0 overflow-hidden">
        {!imgFailed ? (
          <img
            src={photo.src}
            alt={`${config.stadiumName} 스타디움 전경`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover animate-broadcast-bg"
            style={{
              objectPosition: photo.objectPosition,
              animationDuration: `${durationMs}ms`,
            }}
          />
        ) : (
          <FallbackStadiumBackdrop config={config} />
        )}
      </div>

      {/* Subtle Venue/Bowl Atmospheric Color Grade */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: photo.colorGradeOverlay }}
        aria-hidden="true"
      />

      {/* Live Weather / Spotlight Particles over the Stadium Vista */}
      <div className="absolute inset-0 pointer-events-none">
        <AtmosphericFxOverlay config={config} />
      </div>

      {/* Measured Edge Scrims: Keep Center Panoramic Stadium View Crystal Clear! */}
      <div
        className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#04070E]/85 via-[#04070E]/35 to-transparent pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute inset-x-0 bottom-0 h-[46%] sm:h-[42%] bg-gradient-to-t from-[#04070E] via-[#04070E]/82 to-transparent pointer-events-none"
        aria-hidden="true"
      />

      {/* Broadcast Graphics Layer: Top Cinema Bar + Bottom Lower-Third Package */}
      <div className="relative z-10 h-full w-full max-w-[1440px] mx-auto px-4 sm:px-8 py-4 sm:py-6 flex flex-col justify-between">
        {/* Top Broadcast Bar: Live Feed Kicker + Skip Control */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-0.5 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs sm:text-sm font-mono-num tracking-wider">
              <span className="font-extrabold" style={{ color: accentLabelColor }}>
                LIVE BROADCAST
              </span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span className="text-white font-semibold">{config.networkKicker}</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-200/95 font-mono-num">
              <span className="font-semibold text-white">{config.cityLabel}</span>
              <span className="text-slate-400" aria-hidden="true">·</span>
              <span>{weatherSummary}</span>
            </div>
          </div>

          <button
            type="button"
            data-testid="broadcast-intro-skip-btn"
            onClick={onComplete}
            className="min-h-[40px] px-4 py-2 rounded-md bg-slate-950/75 hover:bg-slate-900 backdrop-blur-md border border-white/25 text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          >
            <FastForward className="w-4 h-4 text-amber-300" />
            <span>스킵 · 킥오프</span>
          </button>
        </div>

        {/* Bottom ESPN/CBS-Style Lower-Third Graphics Package (leaves upper 60% stadium panorama wide open!) */}
        <div className="space-y-3.5 animate-broadcast-title">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-6">
            {/* Left: Official Emblem + Championship Title + Stadium Name */}
            <div className="flex items-center gap-3.5 sm:gap-5 min-w-0">
              <BroadcastEmblem config={config} />
              <div className="min-w-0">
                <h1
                  data-testid="broadcast-intro-title"
                  className="font-display text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-white leading-none drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)]"
                  style={{ textWrap: 'balance' }}
                >
                  {config.eventTitle}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                  <span
                    data-testid="broadcast-intro-stadium"
                    className="font-display text-lg sm:text-2xl font-bold text-amber-300 tracking-wide leading-tight"
                  >
                    {config.stadiumName}
                  </span>
                  <span className="text-slate-500 hidden sm:inline" aria-hidden="true">·</span>
                  <span className="text-xs sm:text-sm text-slate-200/90 font-medium">
                    {config.landmarkNote}
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Sleek Facing Helmet Matchup Banner */}
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 sm:gap-4 px-4 sm:px-5 py-3 rounded-lg bg-[#070C17]/82 backdrop-blur-md border border-white/15 shadow-[0_14px_36px_rgba(0,0,0,0.65)] lg:min-w-[440px] shrink-0">
              {/* Away Team */}
              <div className="flex items-center justify-end gap-2.5 sm:gap-3 min-w-0 animate-broadcast-helmet-left">
                <div className="text-right min-w-0">
                  {config.awayBadgeText && (
                    <div className="text-[10px] font-mono-num font-bold tracking-wider text-amber-300 truncate">
                      {config.awayBadgeText}
                    </div>
                  )}
                  <div className="font-display text-lg sm:text-2xl font-extrabold text-white leading-tight truncate">
                    {config.awayTeam.city}
                  </div>
                  <div className="text-[11px] sm:text-xs font-semibold text-slate-300 truncate">
                    {config.awayTeam.nickname}
                  </div>
                </div>
                <VectorHelmet
                  primaryColor={config.awayTeam.primaryColor}
                  secondaryColor={config.awayTeam.secondaryColor}
                  abbr={config.awayTeam.abbr}
                  facing="right"
                />
              </div>

              {/* Center VS / @ */}
              <div className="flex flex-col items-center justify-center px-1">
                <span className="font-display text-xl sm:text-2xl font-extrabold text-amber-400 tracking-widest leading-none">
                  {config.isNeutralSite ? 'VS' : '@'}
                </span>
              </div>

              {/* Home Team */}
              <div className="flex items-center justify-start gap-2.5 sm:gap-3 min-w-0 animate-broadcast-helmet-right">
                <VectorHelmet
                  primaryColor={config.homeTeam.primaryColor}
                  secondaryColor={config.homeTeam.secondaryColor}
                  abbr={config.homeTeam.abbr}
                  facing="left"
                />
                <div className="text-left min-w-0">
                  {config.homeBadgeText && (
                    <div className="text-[10px] font-mono-num font-bold tracking-wider text-amber-300 truncate">
                      {config.homeBadgeText}
                    </div>
                  )}
                  <div className="font-display text-lg sm:text-2xl font-extrabold text-white leading-tight truncate">
                    {config.homeTeam.city}
                  </div>
                  <div className="text-[11px] sm:text-xs font-semibold text-slate-300 truncate">
                    {config.homeTeam.nickname}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 3-Second Compositor Progress Track */}
          <div className="h-1 w-full bg-white/15 rounded-full overflow-hidden">
            <div
              className="h-full w-full animate-broadcast-progress"
              style={{
                background: `linear-gradient(90deg, ${accentLabelColor}, #FACC15)`,
                animationDuration: `${durationMs}ms`,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
