import React from 'react';
import type { CoachRole } from '../../engine/coachChronicle';

export type PortraitCharacter =
  | CoachRole
  | 'COACH'
  | 'REPORTER'
  | 'OWNER'
  | 'TRAINER'
  | 'RIVAL';

interface CoachPixelPortraitProps {
  role: PortraitCharacter;
  size?: number;
  className?: string;
}

/**
 * 16-bit retro pixel-art SVG portraits (24x24 grid, shapeRendering="crispEdges").
 * Zero external image URLs — crisp nostalgic RPG Maker / SNES aesthetic.
 */
export const CoachPixelPortrait: React.FC<CoachPixelPortraitProps> = ({
  role,
  size = 80,
  className = '',
}) => {
  if (role === 'OC') {
    // Offensive Coordinator: Strategist glasses + headset + boom mic + navy quarter-zip
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        shapeRendering="crispEdges"
        className={`shrink-0 ${className}`}
        aria-label="공격 코디네이터 픽셀 초상화"
      >
        {/* Background */}
        <rect width="24" height="24" fill="#0F2347" />
        <rect x="0" y="0" width="24" height="2" fill="#173566" />
        <rect x="0" y="21" width="24" height="3" fill="#09152E" />
        {/* Headset headband */}
        <rect x="5" y="3" width="14" height="1" fill="#38BDF8" />
        <rect x="4" y="4" width="2" height="5" fill="#1E293B" />
        <rect x="18" y="4" width="2" height="5" fill="#1E293B" />
        {/* Hair */}
        <rect x="7" y="4" width="10" height="2" fill="#1F2937" />
        <rect x="6" y="5" width="12" height="2" fill="#111827" />
        <rect x="8" y="4" width="4" height="1" fill="#374151" />
        {/* Face */}
        <rect x="7" y="7" width="10" height="8" fill="#F2C6A0" />
        <rect x="7" y="13" width="10" height="2" fill="#E3B18A" />
        {/* Headset Ear Cups */}
        <rect x="4" y="8" width="3" height="4" fill="#334155" />
        <rect x="5" y="9" width="1" height="2" fill="#38BDF8" />
        <rect x="17" y="8" width="3" height="4" fill="#334155" />
        <rect x="18" y="9" width="1" height="2" fill="#38BDF8" />
        {/* Strategist Glasses */}
        <rect x="7" y="9" width="4" height="3" fill="#0F172A" />
        <rect x="13" y="9" width="4" height="3" fill="#0F172A" />
        <rect x="11" y="10" width="2" height="1" fill="#0F172A" />
        {/* Lenses + Shine */}
        <rect x="8" y="10" width="2" height="1" fill="#BAE6FD" />
        <rect x="14" y="10" width="2" height="1" fill="#BAE6FD" />
        <rect x="8" y="10" width="1" height="1" fill="#FFFFFF" />
        <rect x="14" y="10" width="1" height="1" fill="#FFFFFF" />
        {/* Nose & Confident Smile */}
        <rect x="11" y="11" width="2" height="1" fill="#D49B74" />
        <rect x="10" y="13" width="4" height="1" fill="#9A5B3E" />
        {/* Boom Mic */}
        <rect x="5" y="12" width="2" height="1" fill="#475569" />
        <rect x="7" y="13" width="3" height="1" fill="#475569" />
        <rect x="9" y="13" width="2" height="1" fill="#0EA5E9" />
        {/* Neck & Quarter-Zip Collar */}
        <rect x="10" y="15" width="4" height="2" fill="#E3B18A" />
        <rect x="5" y="17" width="14" height="7" fill="#1D4ED8" />
        <rect x="6" y="17" width="12" height="7" fill="#1E40AF" />
        <rect x="9" y="16" width="6" height="2" fill="#1E3A8A" />
        <rect x="11" y="17" width="2" height="7" fill="#93C5FD" />
        {/* Play sheet wrist / badge accent */}
        <rect x="15" y="19" width="3" height="2" fill="#38BDF8" />
        <rect x="16" y="19" width="1" height="1" fill="#FFFFFF" />
      </svg>
    );
  }

  if (role === 'DC') {
    // Defensive Coordinator: Cap + thick charismatic beard + stern brows + tactical clipboard
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        shapeRendering="crispEdges"
        className={`shrink-0 ${className}`}
        aria-label="수비 코디네이터 픽셀 초상화"
      >
        {/* Background */}
        <rect width="24" height="24" fill="#27131B" />
        <rect x="0" y="0" width="24" height="2" fill="#431C2B" />
        <rect x="0" y="21" width="24" height="3" fill="#190A10" />
        {/* Coach Cap */}
        <rect x="5" y="3" width="12" height="3" fill="#B91C1C" />
        <rect x="6" y="2" width="10" height="2" fill="#DC2626" />
        <rect x="9" y="3" width="4" height="2" fill="#F8FAFC" />
        <rect x="4" y="6" width="14" height="1" fill="#7F1D1D" />
        {/* Face */}
        <rect x="6" y="7" width="10" height="7" fill="#EBB990" />
        {/* Stern Brows & Eyes */}
        <rect x="7" y="8" width="3" height="1" fill="#291A14" />
        <rect x="12" y="8" width="3" height="1" fill="#291A14" />
        <rect x="8" y="9" width="2" height="1" fill="#111827" />
        <rect x="13" y="9" width="2" height="1" fill="#111827" />
        {/* Thick Charismatic Beard */}
        <rect x="6" y="11" width="10" height="4" fill="#3F2A21" />
        <rect x="7" y="14" width="8" height="2" fill="#2B1C16" />
        <rect x="8" y="12" width="6" height="1" fill="#573B2F" />
        {/* Mustache & Mouth */}
        <rect x="9" y="12" width="4" height="1" fill="#D99B72" />
        {/* Heavy Defensive Hoodie */}
        <rect x="3" y="16" width="14" height="8" fill="#334155" />
        <rect x="4" y="17" width="12" height="7" fill="#1E293B" />
        <rect x="8" y="16" width="4" height="2" fill="#EF4444" />
        {/* Whistle Lanyard */}
        <rect x="9" y="18" width="1" height="3" fill="#CBD5E1" />
        <rect x="11" y="18" width="1" height="3" fill="#CBD5E1" />
        <rect x="10" y="21" width="2" height="1" fill="#FBBF24" />
        {/* Tactical Clipboard on Right */}
        <rect x="17" y="12" width="6" height="10" fill="#92400E" />
        <rect x="18" y="11" width="4" height="2" fill="#CBD5E1" />
        <rect x="18" y="14" width="4" height="7" fill="#F8FAFC" />
        {/* X / O Tactical Play Marks on Clipboard */}
        <rect x="19" y="15" width="1" height="1" fill="#DC2626" />
        <rect x="21" y="15" width="1" height="1" fill="#DC2626" />
        <rect x="20" y="16" width="1" height="1" fill="#2563EB" />
        <rect x="19" y="18" width="3" height="1" fill="#0F172A" />
        <rect x="19" y="20" width="2" height="1" fill="#DC2626" />
      </svg>
    );
  }

  if (role === 'GM') {
    // General Manager / Scout: Slick silver-streaked hair + sharp suit + tie + scouting dossier
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        shapeRendering="crispEdges"
        className={`shrink-0 ${className}`}
        aria-label="단장 픽셀 초상화"
      >
        {/* Background */}
        <rect width="24" height="24" fill="#1D1A33" />
        <rect x="0" y="0" width="24" height="2" fill="#312C54" />
        <rect x="0" y="21" width="24" height="3" fill="#121021" />
        {/* Slick Hair with Silver Temples */}
        <rect x="6" y="3" width="10" height="3" fill="#475569" />
        <rect x="7" y="3" width="8" height="2" fill="#64748B" />
        <rect x="6" y="6" width="1" height="3" fill="#94A3B8" />
        <rect x="15" y="6" width="1" height="3" fill="#94A3B8" />
        {/* Face */}
        <rect x="7" y="6" width="8" height="9" fill="#F3CBA5" />
        <rect x="7" y="13" width="8" height="2" fill="#E2B289" />
        {/* Eyes & Sharp Brows */}
        <rect x="8" y="8" width="2" height="1" fill="#334155" />
        <rect x="12" y="8" width="2" height="1" fill="#334155" />
        <rect x="8" y="9" width="2" height="1" fill="#0F172A" />
        <rect x="12" y="9" width="2" height="1" fill="#0F172A" />
        {/* Composed Smirk */}
        <rect x="9" y="12" width="4" height="1" fill="#A16244" />
        {/* Suit Jacket, White Shirt, Gold/Red Tie */}
        <rect x="3" y="16" width="15" height="8" fill="#0F172A" />
        <rect x="4" y="16" width="13" height="8" fill="#1E293B" />
        <rect x="9" y="15" width="4" height="6" fill="#F8FAFC" />
        <rect x="10" y="16" width="2" height="6" fill="#F59E0B" />
        <rect x="10" y="16" width="2" height="1" fill="#D97706" />
        {/* Pocket Square */}
        <rect x="6" y="19" width="2" height="1" fill="#F8FAFC" />
        {/* Scouting Dossier Folder in Hand */}
        <rect x="17" y="13" width="6" height="9" fill="#D97706" />
        <rect x="17" y="12" width="3" height="1" fill="#F59E0B" />
        <rect x="18" y="15" width="4" height="6" fill="#FEF3C7" />
        <rect x="19" y="16" width="2" height="1" fill="#92400E" />
        <rect x="19" y="18" width="2" height="1" fill="#92400E" />
        <rect x="19" y="20" width="1" height="1" fill="#DC2626" />
      </svg>
    );
  }

  if (role === 'REPORTER') {
    // Local Sports Reporter: Press badge, trench jacket, microphone & notepad
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        shapeRendering="crispEdges"
        className={`shrink-0 ${className}`}
        aria-label="로컬 스포츠 기자 픽셀 초상화"
      >
        <rect width="24" height="24" fill="#102238" />
        <rect x="0" y="0" width="24" height="2" fill="#1D3A5F" />
        <rect x="0" y="21" width="24" height="3" fill="#091322" />
        {/* Hair */}
        <rect x="6" y="3" width="10" height="3" fill="#78350F" />
        <rect x="5" y="5" width="12" height="2" fill="#92400E" />
        <rect x="5" y="7" width="2" height="5" fill="#78350F" />
        <rect x="15" y="7" width="2" height="5" fill="#78350F" />
        {/* Face */}
        <rect x="7" y="6" width="8" height="8" fill="#F5CBA7" />
        <rect x="7" y="12" width="8" height="2" fill="#E5B28B" />
        {/* Expressive Eyes & Smile */}
        <rect x="8" y="8" width="2" height="2" fill="#0F172A" />
        <rect x="12" y="8" width="2" height="2" fill="#0F172A" />
        <rect x="8" y="8" width="1" height="1" fill="#FFFFFF" />
        <rect x="12" y="8" width="1" height="1" fill="#FFFFFF" />
        <rect x="9" y="12" width="4" height="1" fill="#B45309" />
        {/* Press Jacket & Collar */}
        <rect x="4" y="15" width="14" height="9" fill="#0E7490" />
        <rect x="5" y="16" width="12" height="8" fill="#155E75" />
        <rect x="9" y="14" width="4" height="4" fill="#F8FAFC" />
        {/* PRESS Lanyard Badge */}
        <rect x="6" y="18" width="4" height="3" fill="#F8FAFC" />
        <rect x="6" y="18" width="4" height="1" fill="#F59E0B" />
        <rect x="7" y="20" width="2" height="1" fill="#0F172A" />
        {/* Broadcast Microphone on Right */}
        <rect x="18" y="10" width="4" height="4" fill="#334155" />
        <rect x="19" y="11" width="2" height="2" fill="#38BDF8" />
        <rect x="19" y="14" width="2" height="7" fill="#0F172A" />
        <rect x="18" y="16" width="4" height="2" fill="#F59E0B" />
      </svg>
    );
  }

  if (role === 'OWNER') {
    // Franchise Owner: Distinguished silver hair, tuxedo, crimson tie, gold lapel pin
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        shapeRendering="crispEdges"
        className={`shrink-0 ${className}`}
        aria-label="구단주 픽셀 초상화"
      >
        <rect width="24" height="24" fill="#1F1629" />
        <rect x="0" y="0" width="24" height="2" fill="#38254A" />
        <rect x="0" y="21" width="24" height="3" fill="#120C18" />
        {/* Silver Hair */}
        <rect x="6" y="3" width="12" height="3" fill="#CBD5E1" />
        <rect x="7" y="2" width="10" height="2" fill="#E2E8F0" />
        <rect x="5" y="5" width="2" height="4" fill="#94A3B8" />
        <rect x="17" y="5" width="2" height="4" fill="#94A3B8" />
        {/* Face */}
        <rect x="7" y="6" width="10" height="9" fill="#F0C29A" />
        <rect x="7" y="13" width="10" height="2" fill="#DEA97E" />
        {/* Silver Brows & Stern Eyes */}
        <rect x="8" y="8" width="3" height="1" fill="#94A3B8" />
        <rect x="13" y="8" width="3" height="1" fill="#94A3B8" />
        <rect x="9" y="9" width="2" height="1" fill="#0F172A" />
        <rect x="13" y="9" width="2" height="1" fill="#0F172A" />
        {/* Distinguished Mustache */}
        <rect x="9" y="12" width="6" height="1" fill="#CBD5E1" />
        <rect x="10" y="13" width="4" height="1" fill="#94A3B8" />
        {/* Luxury Suit + Crimson Tie + Gold Pin */}
        <rect x="3" y="16" width="18" height="8" fill="#0F172A" />
        <rect x="4" y="16" width="16" height="8" fill="#1E293B" />
        <rect x="9" y="15" width="6" height="6" fill="#FFFFFF" />
        <rect x="11" y="16" width="2" height="7" fill="#DC2626" />
        <rect x="11" y="16" width="2" height="1" fill="#991B1B" />
        {/* Gold Owner Pin & Cuff Accent */}
        <rect x="6" y="18" width="2" height="2" fill="#FBBF24" />
        <rect x="16" y="19" width="2" height="1" fill="#FBBF24" />
      </svg>
    );
  }

  if (role === 'TRAINER') {
    // Head Athletic Trainer: White medical coat, red cross cap, clipboard & med kit
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        shapeRendering="crispEdges"
        className={`shrink-0 ${className}`}
        aria-label="팀 닥터 픽셀 초상화"
      >
        <rect width="24" height="24" fill="#0B2228" />
        <rect x="0" y="0" width="24" height="2" fill="#133A44" />
        <rect x="0" y="21" width="24" height="3" fill="#071519" />
        {/* Medical Cap with Red Cross */}
        <rect x="6" y="2" width="12" height="4" fill="#F8FAFC" />
        <rect x="5" y="5" width="14" height="1" fill="#CBD5E1" />
        <rect x="11" y="3" width="2" height="2" fill="#EF4444" />
        <rect x="10" y="3" width="4" height="1" fill="#EF4444" />
        {/* Face */}
        <rect x="7" y="6" width="10" height="9" fill="#F4C9A4" />
        <rect x="7" y="13" width="10" height="2" fill="#E0AE85" />
        {/* Glasses & Focused Eyes */}
        <rect x="8" y="8" width="3" height="2" fill="#1E293B" />
        <rect x="13" y="8" width="3" height="2" fill="#1E293B" />
        <rect x="9" y="9" width="1" height="1" fill="#7DD3FC" />
        <rect x="14" y="9" width="1" height="1" fill="#7DD3FC" />
        <rect x="10" y="12" width="4" height="1" fill="#9A5B3E" />
        {/* White Medical Coat + Scrubs */}
        <rect x="3" y="15" width="15" height="9" fill="#F1F5F9" />
        <rect x="4" y="16" width="13" height="8" fill="#FFFFFF" />
        <rect x="9" y="15" width="4" height="7" fill="#0EA5E9" />
        {/* Stethoscope */}
        <rect x="8" y="16" width="1" height="4" fill="#334155" />
        <rect x="13" y="16" width="1" height="4" fill="#334155" />
        <rect x="8" y="20" width="6" height="1" fill="#64748B" />
        {/* Red Med Kit */}
        <rect x="17" y="15" width="6" height="7" fill="#DC2626" />
        <rect x="18" y="14" width="4" height="1" fill="#991B1B" />
        <rect x="19" y="17" width="2" height="3" fill="#FFFFFF" />
        <rect x="18" y="18" width="4" height="1" fill="#FFFFFF" />
      </svg>
    );
  }

  if (role === 'RIVAL') {
    // Rival Head Coach: Crimson visor, headset, intense expression
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        shapeRendering="crispEdges"
        className={`shrink-0 ${className}`}
        aria-label="숙적 상대 감독 픽셀 초상화"
      >
        <rect width="24" height="24" fill="#2A0C12" />
        <rect x="0" y="0" width="24" height="2" fill="#4C111E" />
        <rect x="0" y="21" width="24" height="3" fill="#18060A" />
        {/* Visor & Hair */}
        <rect x="6" y="3" width="12" height="2" fill="#1F2937" />
        <rect x="5" y="5" width="14" height="2" fill="#DC2626" />
        <rect x="4" y="6" width="16" height="1" fill="#991B1B" />
        {/* Face */}
        <rect x="7" y="7" width="10" height="8" fill="#E8B892" />
        {/* Intense Slanted Brows & Eyes */}
        <rect x="8" y="8" width="3" height="1" fill="#111827" />
        <rect x="13" y="8" width="3" height="1" fill="#111827" />
        <rect x="9" y="9" width="2" height="1" fill="#0F172A" />
        <rect x="13" y="9" width="2" height="1" fill="#0F172A" />
        {/* Headset & Mic */}
        <rect x="5" y="8" width="2" height="4" fill="#334155" />
        <rect x="17" y="8" width="2" height="4" fill="#334155" />
        <rect x="6" y="12" width="4" height="1" fill="#F97316" />
        {/* Smirk */}
        <rect x="10" y="13" width="4" height="1" fill="#7C2D12" />
        {/* Dark Windbreaker */}
        <rect x="4" y="16" width="16" height="8" fill="#111827" />
        <rect x="5" y="17" width="14" height="7" fill="#1F2937" />
        <rect x="10" y="16" width="4" height="8" fill="#DC2626" />
        <rect x="11" y="16" width="2" height="8" fill="#F97316" />
      </svg>
    );
  }

  // Head Coach Icon
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      shapeRendering="crispEdges"
      className={`shrink-0 ${className}`}
      aria-label="감독 픽셀 초상화"
    >
      <rect width="24" height="24" fill="#0C1B33" />
      <rect x="0" y="0" width="24" height="2" fill="#1B365D" />
      <rect x="6" y="3" width="12" height="3" fill="#0F766E" />
      <rect x="5" y="6" width="14" height="1" fill="#115E59" />
      <rect x="10" y="4" width="4" height="1" fill="#FBBF24" />
      <rect x="7" y="7" width="10" height="8" fill="#F2C6A0" />
      <rect x="5" y="8" width="2" height="4" fill="#334155" />
      <rect x="17" y="8" width="2" height="4" fill="#334155" />
      <rect x="9" y="9" width="2" height="2" fill="#0F172A" />
      <rect x="13" y="9" width="2" height="2" fill="#0F172A" />
      <rect x="10" y="13" width="4" height="1" fill="#9A5B3E" />
      <rect x="5" y="16" width="14" height="8" fill="#0F766E" />
      <rect x="11" y="16" width="2" height="8" fill="#F8FAFC" />
      <rect x="10" y="19" width="4" height="2" fill="#FBBF24" />
    </svg>
  );
};
