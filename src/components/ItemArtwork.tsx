import { BuildPieceId, CraftGearId, Inventory, SphereTier, WeaponId } from '../types/aether';

interface ItemIconProps {
  kind:
    | `weapon:${WeaponId}`
    | `sphere:${SphereTier}`
    | `gear:${CraftGearId}`
    | `mat:${keyof Inventory}`
    | `build:${BuildPieceId}`;
  size?: number;
  className?: string;
}

export function ItemIcon({ kind, size = 40, className = '' }: ItemIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden="true">
      {/* Weapons */}
      {kind === 'weapon:club' && (
        <g transform="rotate(-35 24 24)">
          <rect x="20" y="6" width="8" height="36" rx="4" fill="#92400e" stroke="#451a03" strokeWidth="1.5" />
          <ellipse cx="24" cy="11" rx="6" ry="7" fill="#b45309" />
        </g>
      )}
      {kind === 'weapon:torch' && (
        <g transform="rotate(-35 24 24)">
          <rect x="21" y="16" width="6" height="27" rx="2.5" fill="#92400e" stroke="#451a03" strokeWidth="1.3" />
          <rect x="19" y="13" width="10" height="6" rx="1.5" fill="#334155" />
          <path d="M24 2 C29 7 31 12 24 15 C17 12 19 7 24 2 Z" fill="#f97316" />
          <path d="M24 6 C26.5 9 27 12.5 24 14.5 C21 12.5 21.5 9 24 6 Z" fill="#fef08a" />
        </g>
      )}
      {kind === 'weapon:axe' && (
        <g transform="rotate(-35 24 24)">
          <rect x="21" y="7" width="5" height="35" rx="2" fill="#92400e" stroke="#451a03" strokeWidth="1.2" />
          <path d="M25 10 L39 7 C41 14 40 20 35 23 L25 19 Z" fill="#cbd5e1" stroke="#334155" strokeWidth="1.4" />
        </g>
      )}
      {kind === 'weapon:pickaxe' && (
        <g transform="rotate(-35 24 24)">
          <rect x="21.5" y="10" width="5" height="32" rx="2" fill="#92400e" stroke="#451a03" strokeWidth="1.2" />
          <path d="M10 15 Q24 6 38 15 L35 19 Q24 12 13 19 Z" fill="#94a3b8" stroke="#334155" strokeWidth="1.4" />
        </g>
      )}
      {kind === 'weapon:spear' && (
        <g transform="rotate(-40 24 24)">
          <rect x="22" y="14" width="4" height="29" rx="2" fill="#854d0e" />
          <polygon points="24,4 18,16 30,16" fill="#cbd5e1" stroke="#334155" strokeWidth="1.3" />
        </g>
      )}
      {kind === 'weapon:bow' && (
        <g>
          <path d="M14 9 C34 12 34 36 14 39" fill="none" stroke="#92400e" strokeWidth="4" strokeLinecap="round" />
          <line x1="14" y1="9" x2="14" y2="39" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="12" y1="24" x2="38" y2="24" stroke="#cbd5e1" strokeWidth="2.2" />
          <polygon points="41,24 35,20 35,28" fill="#cbd5e1" />
        </g>
      )}
      {kind === 'weapon:fire_bow' && (
        <g>
          <path d="M13 8 C35 12 35 36 13 40" fill="none" stroke="#f97316" strokeWidth="4.5" strokeLinecap="round" />
          <line x1="13" y1="8" x2="13" y2="40" stroke="#fef08a" strokeWidth="1.5" />
          <line x1="12" y1="24" x2="37" y2="24" stroke="#fb923c" strokeWidth="2.5" />
          <path d="M35 18 C42 20 44 24 35 30 L32 24 Z" fill="#ef4444" />
          <circle cx="37" cy="24" r="3" fill="#fde047" />
        </g>
      )}
      {kind === 'weapon:bomb' && (
        <g>
          <circle cx="23" cy="27" r="12.5" fill="#1e293b" stroke="#0f172a" strokeWidth="1.6" />
          <circle cx="19" cy="23" r="3.5" fill="#475569" />
          <rect x="20" y="12" width="6" height="4.5" rx="1" fill="#64748b" stroke="#0f172a" strokeWidth="1.2" />
          <path d="M23 12 Q28 7 34 9" fill="none" stroke="#d97706" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="36" cy="9.5" r="3.2" fill="#f97316" />
          <circle cx="36" cy="9.5" r="1.5" fill="#fef08a" />
        </g>
      )}
      {kind === 'weapon:fire_bomb' && (
        <g>
          <circle cx="23" cy="27" r="12.5" fill="#9a3412" stroke="#450a0a" strokeWidth="1.6" />
          <path d="M14 25 Q23 31 32 25" fill="none" stroke="#f97316" strokeWidth="2.5" />
          <circle cx="19" cy="22" r="3" fill="#fdba74" />
          <rect x="20" y="12" width="6" height="4.5" rx="1" fill="#eab308" stroke="#451a03" strokeWidth="1.2" />
          <path d="M23 12 Q29 6 35 8" fill="none" stroke="#fbbf24" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="36,3 39,9 43,7 39,12 42,16 36,13 32,16 34,10" fill="#ef4444" />
          <circle cx="37" cy="9.5" r="2" fill="#fef08a" />
        </g>
      )}
      {kind === 'weapon:shock_baton' && (
        <g transform="rotate(-35 24 24)">
          <rect x="21" y="12" width="6" height="30" rx="2.5" fill="#475569" />
          <circle cx="24" cy="11" r="6" fill="#22d3ee" stroke="#0891b2" strokeWidth="1.5" />
          <polygon points="23,6 20,12 24,12 22,17 28,10 24,10" fill="#fef08a" />
        </g>
      )}
      {kind === 'weapon:staff' && (
        <g transform="rotate(-35 24 24)">
          <rect x="22" y="14" width="4" height="29" rx="2" fill="#ca8a04" />
          <circle cx="24" cy="11" r="7" fill="#38bdf8" stroke="#fde047" strokeWidth="2" />
          <circle cx="22" cy="9" r="2.2" fill="#ffffff" />
        </g>
      )}
      {kind === 'weapon:musket' && (
        <g transform="rotate(-25 24 24)">
          <path d="M5 29 L18 25 L32 25 L32 29 L17 31 L8 36 Z" fill="#92400e" stroke="#451a03" strokeWidth="1.2" />
          <rect x="16" y="21.5" width="28" height="4" rx="1" fill="#64748b" stroke="#1e293b" strokeWidth="1.2" />
          <rect x="20" y="26" width="4" height="3" fill="#eab308" />
        </g>
      )}
      {kind === 'weapon:handgun' && (
        <g>
          <rect x="12" y="15" width="24" height="7" rx="1.5" fill="#475569" stroke="#0f172a" strokeWidth="1.4" />
          <rect x="33" y="16" width="5" height="4" fill="#94a3b8" />
          <path d="M13 22 L21 22 L18 36 L11 36 Z" fill="#78350f" stroke="#451a03" strokeWidth="1.3" />
          <circle cx="24" cy="25" r="2.5" fill="none" stroke="#94a3b8" strokeWidth="1.5" />
        </g>
      )}
      {kind === 'weapon:assault_rifle' && (
        <g transform="rotate(-20 24 24)">
          <path d="M4 25 L13 23 L13 28 L5 31 Z" fill="#1e293b" />
          <rect x="12" y="20" width="20" height="7" rx="1.2" fill="#334155" stroke="#0f172a" strokeWidth="1.3" />
          <rect x="32" y="21.5" width="12" height="3" fill="#64748b" />
          <path d="M22 27 L27 27 L29 37 L24 38 Z" fill="#475569" stroke="#0f172a" strokeWidth="1.1" />
          <rect x="18" y="16" width="9" height="3.5" rx="1" fill="#38bdf8" />
        </g>
      )}

      {/* Capture & Travel Balls */}
      {kind.startsWith('sphere:') && (
        <g>
          {(() => {
            const isTravel = kind === 'sphere:travel';
            const isDark = kind === 'sphere:dark';
            const topColor = isTravel
              ? '#06b6d4'
              : isDark
              ? '#9333ea'
              : kind === 'sphere:standard'
              ? '#38bdf8'
              : kind === 'sphere:mega'
              ? '#34d399'
              : kind === 'sphere:giga'
              ? '#f59e0b'
              : '#c084fc';
            return (
              <>
                <circle
                  cx="24"
                  cy="24"
                  r="17"
                  fill={isTravel ? '#0f172a' : isDark ? '#0f0720' : '#e2e8f0'}
                  stroke={isDark ? '#c026d3' : '#0f172a'}
                  strokeWidth="2"
                />
                <path d="M7 24 A17 17 0 0 1 41 24 Z" fill={topColor} stroke="#0f172a" strokeWidth="1.5" />
                <rect x="7" y="21.5" width="34" height="5" fill={isTravel ? '#facc15' : isDark ? '#c026d3' : '#1e293b'} />
                {isTravel ? (
                  <>
                    <polygon points="24,16.5 29,24 24,31.5 19,24" fill="#fef08a" stroke="#0f172a" strokeWidth="1.4" />
                    <circle cx="24" cy="24" r="2.2" fill="#22d3ee" />
                  </>
                ) : (
                  <>
                    <circle cx="24" cy="24" r="5.5" fill={isDark ? '#1e1b4b' : '#f8fafc'} stroke={isDark ? '#e879f9' : '#0f172a'} strokeWidth="2" />
                    <circle cx="24" cy="24" r="2.4" fill={isDark ? '#e879f9' : topColor} />
                  </>
                )}
              </>
            );
          })()}
        </g>
      )}

      {/* Craft Gear, Armor, Saddles & Glider */}
      {kind === 'gear:cloth_armor' && (
        <g>
          <path d="M13 10 L19 8 L24 13 L29 8 L35 10 L40 18 L34 22 L34 40 L14 40 L14 22 L8 18 Z" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.5" />
          <rect x="14" y="26" width="20" height="4" fill="#92400e" />
          <rect x="21" y="25" width="6" height="6" rx="1" fill="#facc15" />
        </g>
      )}
      {kind === 'gear:pelt_armor' && (
        <g>
          <path d="M12 10 L19 7 L24 13 L29 7 L36 10 L41 19 L35 23 L35 41 L13 41 L13 23 L7 19 Z" fill="#b45309" stroke="#451a03" strokeWidth="1.5" />
          <path d="M14 10 C18 16 30 16 34 10 L31 19 L17 19 Z" fill="#fef3c7" />
          <rect x="13" y="28" width="22" height="4" fill="#78350f" />
        </g>
      )}
      {kind === 'gear:metal_armor' && (
        <g>
          <path d="M12 10 L19 7 L24 13 L29 7 L36 10 L41 19 L35 23 L35 41 L13 41 L13 23 L7 19 Z" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.6" />
          <polygon points="24,17 29,24 24,31 19,24" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.2" />
        </g>
      )}
      {kind === 'gear:ground_saddle' && (
        <g>
          <path d="M9 28 C12 14 20 14 24 20 C28 14 36 14 39 28 L35 37 L13 37 Z" fill="#92400e" stroke="#451a03" strokeWidth="1.5" />
          <path d="M16 24 Q24 30 32 24" stroke="#f59e0b" strokeWidth="3" fill="none" />
          <circle cx="24" cy="31" r="3" fill="#facc15" />
        </g>
      )}
      {kind === 'gear:sky_saddle' && (
        <g>
          <path d="M8 29 C11 15 19 15 24 21 C29 15 37 15 40 29 L35 38 L13 38 Z" fill="#0284c7" stroke="#0f172a" strokeWidth="1.5" />
          <path d="M15 24 Q24 31 33 24" stroke="#facc15" strokeWidth="3" fill="none" />
          <polygon points="24,18 28,25 24,32 20,25" fill="#fef08a" />
        </g>
      )}
      {kind === 'gear:glider_pro' && (
        <g>
          <path d="M12 12 L24 12 L24 27 L38 29 L38 38 L12 38 Z" fill="#0ea5e9" stroke="#0c4a6e" strokeWidth="1.5" />
          <rect x="12" y="34" width="26" height="4" fill="#facc15" />
          <polygon points="29,15 25,21 29,21 27,26 33,19 29,19" fill="#fef08a" />
        </g>
      )}
      {kind === 'gear:cold_suit' && (
        <g>
          <path d="M12 11 L19 7 L24 12 L29 7 L36 11 L42 21 L35 25 L35 41 L13 41 L13 25 L6 21 Z" fill="#dc2626" stroke="#450a0a" strokeWidth="1.6" />
          <ellipse cx="24" cy="11" rx="9" ry="4" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.2" />
          <rect x="13" y="35" width="22" height="5" rx="1.5" fill="#f8fafc" />
          <rect x="22" y="15" width="4" height="20" fill="#fef08a" />
        </g>
      )}
      {kind === 'gear:winter_boots' && (
        <g>
          <path d="M13 11 L26 11 L26 27 L39 29 L39 39 L13 39 Z" fill="#0284c7" stroke="#082f49" strokeWidth="1.6" />
          <rect x="11" y="9" width="17" height="6" rx="2.5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.2" />
          <rect x="13" y="35" width="26" height="4.5" fill="#1e293b" />
          <path d="M18 22 L24 22 M18 26 L24 26" stroke="#e0f2fe" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}
      {kind === 'gear:pal_cold_suit' && (
        <g>
          <path d="M9 17 L19 10 L29 10 L39 17 L36 37 L12 37 Z" fill="#ef4444" stroke="#450a0a" strokeWidth="1.5" />
          <ellipse cx="24" cy="12" rx="10" ry="4" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.1" />
          <circle cx="24" cy="24" r="5" fill="#f59e0b" stroke="#78350f" strokeWidth="1.2" />
          <path d="M21 24 L24 20 L27 24 L24 28 Z" fill="#fef08a" />
        </g>
      )}

      {/* Raw Materials */}
      {kind === 'mat:sticks' && (
        <g>
          <rect x="8" y="25" width="30" height="5" rx="2.5" transform="rotate(-18 23 27)" fill="#78350f" stroke="#451a03" strokeWidth="1.2" />
          <rect x="11" y="16" width="28" height="4.5" rx="2" transform="rotate(14 25 18)" fill="#92400e" stroke="#451a03" strokeWidth="1.2" />
        </g>
      )}
      {kind === 'mat:flint' && (
        <g>
          <polygon points="12,33 17,15 31,11 37,24 31,36 16,37" fill="#475569" stroke="#1e293b" strokeWidth="1.5" />
          <polygon points="17,15 31,11 26,23 15,24" fill="#94a3b8" />
          <circle cx="31" cy="21" r="2" fill="#facc15" />
        </g>
      )}
      {kind === 'mat:firstAid' && (
        <g>
          <rect x="9" y="13" width="30" height="24" rx="4" fill="#f8fafc" stroke="#dc2626" strokeWidth="1.8" />
          <path d="M18 13 V9 H30 V13" fill="none" stroke="#991b1b" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="21.5" y="18" width="5" height="14" rx="1" fill="#dc2626" />
          <rect x="17" y="22.5" width="14" height="5" rx="1" fill="#dc2626" />
        </g>
      )}
      {kind === 'mat:wood' && (
        <g>
          <rect x="8" y="21" width="28" height="9" rx="3" fill="#92400e" stroke="#451a03" strokeWidth="1.3" />
          <rect x="13" y="12" width="27" height="9" rx="3" fill="#b45309" stroke="#451a03" strokeWidth="1.3" />
          <circle cx="37" cy="25.5" r="4.2" fill="#fde68a" />
          <circle cx="39" cy="16.5" r="4.2" fill="#fde68a" />
        </g>
      )}
      {kind === 'mat:stone' && (
        <g>
          <polygon points="10,34 15,17 28,12 39,22 36,36 16,38" fill="#94a3b8" stroke="#334155" strokeWidth="1.5" />
          <polygon points="15,17 28,12 25,24 14,26" fill="#cbd5e1" />
        </g>
      )}
      {kind === 'mat:aetherShard' && (
        <g>
          <polygon points="24,6 34,20 28,41 18,41 14,22" fill="#22d3ee" stroke="#0891b2" strokeWidth="1.5" />
          <polygon points="24,6 34,20 24,25 14,22" fill="#a5f3fc" opacity="0.8" />
        </g>
      )}
      {kind === 'mat:ingot' && (
        <g>
          <polygon points="10,30 18,17 38,17 34,30" fill="#f59e0b" stroke="#78350f" strokeWidth="1.4" />
          <polygon points="10,30 34,30 38,35 12,35" fill="#b45309" stroke="#78350f" strokeWidth="1.2" />
          <line x1="19" y1="21" x2="31" y2="21" stroke="#fef08a" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {kind === 'mat:fiber' && (
        <g>
          <path d="M12 34 C15 20 22 12 30 10 C27 22 24 30 20 38 Z" fill="#84cc16" stroke="#365314" strokeWidth="1.3" />
          <path d="M20 37 C24 24 30 16 37 15 C34 26 31 33 27 39 Z" fill="#4ade80" stroke="#14532d" strokeWidth="1.3" />
          <rect x="14" y="25" width="19" height="4" rx="2" transform="rotate(-12 24 27)" fill="#a16207" />
        </g>
      )}
      {kind === 'mat:coal' && (
        <g>
          <polygon points="11,33 14,17 26,11 38,19 36,34 19,38" fill="#1e293b" stroke="#0f172a" strokeWidth="1.6" />
          <polygon points="14,17 26,11 23,23 14,25" fill="#334155" />
          <circle cx="29" cy="27" r="2" fill="#64748b" />
        </g>
      )}
      {kind === 'mat:sulfur' && (
        <g>
          <polygon points="12,34 16,15 27,10 38,21 34,36 16,38" fill="#eab308" stroke="#854d0e" strokeWidth="1.5" />
          <polygon points="16,15 27,10 24,23 15,26" fill="#fef08a" />
          <circle cx="28" cy="28" r="2.2" fill="#ca8a04" />
        </g>
      )}
      {kind === 'mat:gunpowder' && (
        <g>
          <path d="M10 36 L19 20 L29 20 L38 36 Z" fill="#334155" stroke="#0f172a" strokeWidth="1.5" />
          <circle cx="24" cy="21" r="4" fill="#1e293b" />
          <circle cx="19" cy="14" r="2" fill="#f97316" />
          <circle cx="28" cy="12" r="2.2" fill="#fde047" />
          <circle cx="23" cy="10" r="1.6" fill="#ef4444" />
        </g>
      )}
      {kind === 'mat:berries' && (
        <g>
          <circle cx="20" cy="28" r="8" fill="#f43f5e" stroke="#881337" strokeWidth="1.3" />
          <circle cx="30" cy="30" r="8" fill="#e11d48" stroke="#881337" strokeWidth="1.3" />
          <circle cx="25" cy="20" r="7.5" fill="#fb7185" stroke="#881337" strokeWidth="1.3" />
          <path d="M22 13 C25 7 32 8 34 13 C28 15 24 14 22 13 Z" fill="#22c55e" />
        </g>
      )}
      {kind === 'mat:apples' && (
        <g>
          <circle cx="24" cy="27" r="13" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.5" />
          <ellipse cx="19" cy="23" rx="3" ry="5" fill="#fca5a5" opacity="0.6" />
          <rect x="22.5" y="9" width="3" height="6" rx="1" fill="#78350f" />
          <path d="M25 13 C30 8 36 10 35 15 C31 16 27 15 25 13 Z" fill="#22c55e" />
        </g>
      )}
      {kind === 'mat:mushrooms' && (
        <g>
          <rect x="19" y="25" width="10" height="14" rx="3" fill="#fef3c7" stroke="#78350f" strokeWidth="1.3" />
          <path d="M9 26 C9 12 39 12 39 26 Z" fill="#ea580c" stroke="#7c2d12" strokeWidth="1.4" />
          <circle cx="19" cy="19" r="2.5" fill="#fef08a" />
          <circle cx="29" cy="20" r="2" fill="#fef08a" />
        </g>
      )}
      {kind === 'mat:cookedFood' && (
        <g>
          <line x1="10" y1="38" x2="38" y2="10" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
          <circle cx="18" cy="30" r="5" fill="#f97316" stroke="#7c2d12" strokeWidth="1.2" />
          <circle cx="25" cy="23" r="5" fill="#fbbf24" stroke="#78350f" strokeWidth="1.2" />
          <circle cx="31" cy="17" r="4.5" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.2" />
        </g>
      )}
      {kind === 'mat:leather' && (
        <g>
          <path d="M12 14 C18 10 30 10 36 14 L38 22 L35 37 C28 34 20 34 13 37 L10 22 Z" fill="#b45309" stroke="#451a03" strokeWidth="1.4" />
          <path d="M17 17 C22 14 26 14 31 17 L30 32 C26 30 22 30 18 32 Z" fill="#d97706" />
        </g>
      )}
      {kind === 'mat:eggsCommon' && (
        <g>
          <defs>
            <clipPath id="commonEggClip">
              <path d="M24 7 C33 7 38 19 37 29 C36 37 30 41 24 41 C18 41 12 37 11 29 C10 19 15 7 24 7 Z" />
            </clipPath>
          </defs>
          <path d="M24 7 C33 7 38 19 37 29 C36 37 30 41 24 41 C18 41 12 37 11 29 C10 19 15 7 24 7 Z" fill="#fef3c7" stroke="#831843" strokeWidth="1.5" />
          <g clipPath="url(#commonEggClip)">
            <rect x="8" y="8" width="32" height="6" fill="#f472b6" />
            <rect x="8" y="18" width="32" height="5" fill="#fbcfe8" />
            <rect x="8" y="27" width="32" height="7" fill="#fb7185" />
            <rect x="8" y="36" width="32" height="6" fill="#fde68a" />
          </g>
          <path d="M24 7 C33 7 38 19 37 29 C36 37 30 41 24 41 C18 41 12 37 11 29 C10 19 15 7 24 7 Z" fill="none" stroke="#831843" strokeWidth="1.5" />
        </g>
      )}
      {kind === 'mat:eggsWind' && (
        <g>
          <path d="M24 7 C33 7 38 19 37 29 C36 37 30 41 24 41 C18 41 12 37 11 29 C10 19 15 7 24 7 Z" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="1.5" />
          <circle cx="19" cy="20" r="3.2" fill="#e0f2fe" />
          <circle cx="29" cy="27" r="3.6" fill="#bae6fd" />
          <circle cx="22" cy="33" r="2.5" fill="#e0f2fe" />
        </g>
      )}
      {kind === 'mat:eggsRocky' && (
        <g>
          <path d="M24 7 C33 7 38 19 37 29 C36 37 30 41 24 41 C18 41 12 37 11 29 C10 19 15 7 24 7 Z" fill="#a8a29e" stroke="#44403c" strokeWidth="1.5" />
          <polygon points="19,17 24,22 18,26 15,21" fill="#facc15" />
          <polygon points="29,24 33,29 28,34 24,29" fill="#eab308" />
        </g>
      )}
      {kind === 'mat:eggsFlame' && (
        <g>
          <path d="M24 7 C33 7 38 19 37 29 C36 37 30 41 24 41 C18 41 12 37 11 29 C10 19 15 7 24 7 Z" fill="#f97316" stroke="#7c2d12" strokeWidth="1.5" />
          <path d="M16 28 Q24 20 32 28 Q24 34 16 28 Z" fill="#fde047" />
          <circle cx="24" cy="17" r="3" fill="#ef4444" />
        </g>
      )}
      {kind === 'mat:wool' && (
        <g>
          <path d="M12 30 C9 23 15 15 24 14 C33 13 39 20 36 28 C39 34 33 40 24 39 C15 40 10 35 12 30 Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.4" />
          <circle cx="18" cy="22" r="6" fill="#ffffff" />
          <circle cx="29" cy="21" r="6.5" fill="#f1f5f9" />
          <circle cx="24" cy="29" r="7" fill="#ffffff" />
          <path d="M15 26 Q24 22 33 27" stroke="#cbd5e1" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </g>
      )}
      {kind === 'mat:aquaticFluids' && (
        <g>
          <rect x="19" y="7" width="10" height="5" rx="1.5" fill="#b45309" stroke="#451a03" strokeWidth="1.2" />
          <rect x="17" y="12" width="14" height="3.5" rx="1.5" fill="#cbd5e1" stroke="#334155" strokeWidth="1.1" />
          <path d="M15 16 H33 L35 37 C35 40 31 42 24 42 C17 42 13 40 13 37 Z" fill="#0f172a" fillOpacity="0.65" stroke="#94a3b8" strokeWidth="1.5" />
          <path d="M15 23 C19 21 29 25 33 23 L34 36 C34 39 30 40.5 24 40.5 C18 40.5 14 39 14 36 Z" fill="#0ea5e9" />
          <path d="M16 25 C20 24 28 27 32 25 L32 32 C27 34 21 31 16 32 Z" fill="#38bdf8" opacity="0.85" />
          <circle cx="21" cy="31" r="1.8" fill="#e0f2fe" />
          <circle cx="27" cy="28" r="1.3" fill="#bae6fd" />
          <line x1="18" y1="19" x2="18" y2="35" stroke="#ffffff" strokeWidth="1.4" strokeOpacity="0.45" strokeLinecap="round" />
        </g>
      )}
      {kind === 'mat:flameOrgan' && (
        <g>
          <circle cx="24" cy="27" r="11" fill="#ea580c" stroke="#7c2d12" strokeWidth="1.4" />
          <path d="M24 8 C31 15 33 23 24 30 C15 23 17 15 24 8 Z" fill="#f97316" stroke="#7c2d12" strokeWidth="1.1" />
          <path d="M24 15 C27 19 28 24 24 28 C20 24 21 19 24 15 Z" fill="#fef08a" />
          <circle cx="21" cy="30" r="2.2" fill="#fed7aa" opacity="0.7" />
        </g>
      )}
      {kind === 'mat:lamballMutton' && (
        <g>
          <path d="M11 27 C11 16 21 11 31 14 C38 17 39 28 33 35 C25 40 12 36 11 27 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.5" />
          <ellipse cx="22" cy="25" rx="7" ry="5.5" transform="rotate(-18 22 25)" fill="#ef4444" />
          <circle cx="31" cy="23" r="4" fill="#fef3c7" stroke="#b45309" strokeWidth="1" />
          <circle cx="31" cy="23" r="1.5" fill="#fca5a5" />
          <path d="M15 22 Q20 19 25 22" stroke="#fecaca" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </g>
      )}
      {kind === 'mat:ancientCivParts' && (
        <g>
          <circle cx="24" cy="24" r="14" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.8" />
          <circle cx="24" cy="24" r="9.5" fill="#0f172a" stroke="#22d3ee" strokeWidth="1.5" />
          <polygon points="24,10 27,15 21,15" fill="#67e8f9" />
          <polygon points="24,38 27,33 21,33" fill="#67e8f9" />
          <polygon points="10,24 15,21 15,27" fill="#67e8f9" />
          <polygon points="38,24 33,21 33,27" fill="#67e8f9" />
          <circle cx="24" cy="24" r="4.2" fill="#22d3ee" />
          <circle cx="24" cy="24" r="1.8" fill="#ecfeff" />
        </g>
      )}
      {kind === 'mat:preciousPelt' && (
        <g>
          <path d="M10 18 C16 11 32 11 38 18 L36 35 C29 38 19 38 12 35 Z" fill="#d6d3d1" stroke="#57534e" strokeWidth="1.4" />
          <path d="M15 17 C20 13 28 13 33 17 L31 32 C26 34 22 34 17 32 Z" fill="#f5f5f4" />
          <path d="M16 23 Q24 26 32 23" stroke="#a8a29e" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </g>
      )}
      {kind === 'mat:preciousClaw' && (
        <g>
          <path d="M13 36 C11 25 18 13 34 9 C27 18 26 28 24 38 Z" fill="#fef3c7" stroke="#78350f" strokeWidth="1.5" />
          <path d="M17 33 C17 24 23 16 31 12" stroke="#f59e0b" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <ellipse cx="18" cy="36" rx="5.5" ry="3.2" fill="#92400e" stroke="#451a03" strokeWidth="1.2" />
        </g>
      )}
      {kind === 'mat:chikipiPoultry' && (
        <g>
          <ellipse cx="22" cy="26" rx="11" ry="8.5" transform="rotate(-24 22 26)" fill="#fca5a5" stroke="#991b1b" strokeWidth="1.5" />
          <rect x="29" y="16" width="9" height="4.5" rx="2" transform="rotate(-35 29 16)" fill="#fef3c7" stroke="#b45309" strokeWidth="1.1" />
          <circle cx="36.5" cy="14" r="2.6" fill="#fef3c7" stroke="#b45309" strokeWidth="1" />
          <path d="M15 26 Q20 22 25 25" stroke="#fecaca" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </g>
      )}
      {kind === 'mat:smallPalSoul' && (
        <g>
          <circle cx="24" cy="25" r="14" fill="#1d4ed8" fillOpacity="0.28" />
          <path d="M24 8 C30 16 34 22 33 29 C32 36 28 39 24 39 C19 39 15 35 15 28 C15 21 20 15 24 8 Z" fill="#38bdf8" stroke="#bae6fd" strokeWidth="1.4" />
          <path d="M24 14 C27.5 20 29.5 24 29 29 C28.5 33.5 26.5 35.5 24 35.5 C21 35.5 19.5 33 19.5 28.5 C19.5 23.5 21.5 19.5 24 14 Z" fill="#e0f2fe" />
          <circle cx="15" cy="18" r="1.8" fill="#7dd3fc" />
          <circle cx="34" cy="15" r="1.4" fill="#bae6fd" />
        </g>
      )}
      {kind === 'mat:venomGland' && (
        <g>
          <path d="M16 14 C23 9 34 14 36 23 C37 32 30 39 22 38 C14 37 10 29 12 21 C13 17 14 15 16 14 Z" fill="#7e22ce" stroke="#4c1d95" strokeWidth="1.6" />
          <ellipse cx="22" cy="24" rx="7" ry="9" transform="rotate(-22 22 24)" fill="#a855f7" />
          <path d="M25 14 Q31 12 34 18" stroke="#e9d5ff" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <circle cx="31" cy="29" r="2.2" fill="#d8b4fe" />
        </g>
      )}

      {/* Build Pieces */}
      {kind.startsWith('build:') && (
        <g>
          {kind === 'build:palbox' && (
            <>
              <rect x="11" y="7" width="26" height="15" rx="2" fill="#22d3ee" fillOpacity="0.4" stroke="#67e8f9" strokeWidth="1.8" />
              <rect x="8" y="22" width="32" height="4" rx="1" fill="#cbd5e1" />
              <rect x="10" y="26" width="28" height="13" rx="1.5" fill="#1e293b" stroke="#0284c7" strokeWidth="1.5" />
              <circle cx="24" cy="23" r="4" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.2" />
              <circle cx="24" cy="33" r="3" fill="#22d3ee" />
            </>
          )}
          {kind === 'build:egg_incubator' && (
            <>
              <rect x="10" y="34" width="28" height="8" rx="2" fill="#92400e" stroke="#451a03" strokeWidth="1.4" />
              <ellipse cx="24" cy="33" rx="11" ry="3.5" fill="#be123c" />
              <path d="M12 33 A12 19 0 0 1 36 33 Z" fill="#bae6fd" fillOpacity="0.28" stroke="#f59e0b" strokeWidth="1.6" />
              <ellipse cx="24" cy="24" rx="7" ry="9" fill="#fef3c7" stroke="#831843" strokeWidth="1.2" />
              <rect x="18" y="20" width="12" height="3" rx="1" fill="#f472b6" />
              <rect x="18" y="25" width="12" height="3.5" rx="1" fill="#fb7185" />
              <polygon points="24,4 28,11 20,11" fill="#f59e0b" stroke="#78350f" strokeWidth="1" />
            </>
          )}
          {kind === 'build:workbench' && (
            <>
              <rect x="7" y="18" width="34" height="7" rx="1.5" fill="#b45309" stroke="#451a03" strokeWidth="1.4" />
              <rect x="11" y="25" width="5" height="14" fill="#78350f" />
              <rect x="32" y="25" width="5" height="14" fill="#78350f" />
              <rect x="15" y="12" width="12" height="6" rx="1" fill="#94a3b8" />
            </>
          )}
          {kind === 'build:campfire' && (
            <>
              <ellipse cx="24" cy="35" rx="14" ry="5" fill="#64748b" />
              <path d="M24 10 C32 18 33 29 24 34 C15 29 16 18 24 10 Z" fill="#f97316" />
              <path d="M24 18 C28 23 28 30 24 33 C20 30 20 23 24 18 Z" fill="#fde047" />
            </>
          )}
          {kind === 'build:chest' && (
            <>
              <rect x="9" y="16" width="30" height="22" rx="3" fill="#b45309" stroke="#451a03" strokeWidth="1.5" />
              <line x1="9" y1="24" x2="39" y2="24" stroke="#f59e0b" strokeWidth="2.5" />
              <rect x="21" y="22" width="6" height="6" rx="1" fill="#fde047" />
            </>
          )}
          {kind === 'build:pal_bed' && (
            <>
              <ellipse cx="24" cy="30" rx="16" ry="9" fill="#eab308" stroke="#854d0e" strokeWidth="1.5" />
              <ellipse cx="24" cy="28" rx="11" ry="5.5" fill="#fef08a" />
            </>
          )}
          {kind === 'build:pal_shell_bed' && (
            <>
              <path d="M6 28 Q6 10 24 9 Q42 10 42 28 Q35 24 24 24 Q13 24 6 28 Z" fill="#0ea5e9" stroke="#0c4a6e" strokeWidth="1.5" />
              <path d="M12 25 Q16 14 24 12 Q32 14 36 25" fill="none" stroke="#bae6fd" strokeWidth="1.5" opacity="0.7" />
              <line x1="24" y1="10" x2="24" y2="24" stroke="#7dd3fc" strokeWidth="1.4" opacity="0.8" />
              <ellipse cx="24" cy="32" rx="17" ry="8" fill="#0284c7" stroke="#0c4a6e" strokeWidth="1.5" />
              <ellipse cx="24" cy="30" rx="12.5" ry="5.4" fill="#fb7185" stroke="#fef08a" strokeWidth="1.3" />
              <circle cx="24" cy="14" r="3" fill="#fef08a" stroke="#f59e0b" strokeWidth="1" />
            </>
          )}
          {kind === 'build:feed_box' && (
            <>
              <rect x="10" y="22" width="28" height="14" rx="2.5" fill="#92400e" stroke="#451a03" strokeWidth="1.5" />
              <circle cx="19" cy="20" r="4.5" fill="#f43f5e" />
              <circle cx="26" cy="19" r="4.5" fill="#fb7185" />
              <circle cx="31" cy="21" r="4" fill="#e11d48" />
            </>
          )}
          {kind === 'build:breeding_farm' && (
            <>
              <rect x="7" y="22" width="34" height="16" rx="2" fill="#78350f" stroke="#451a03" strokeWidth="1.4" />
              <rect x="10" y="24" width="28" height="12" rx="1.5" fill="#84cc16" />
              <ellipse cx="24" cy="31" rx="9" ry="4.5" fill="#eab308" stroke="#a16207" strokeWidth="1.2" />
              <ellipse cx="21" cy="28" rx="3.5" ry="4.8" fill="#f472b6" stroke="#831843" strokeWidth="1.1" />
              <ellipse cx="27" cy="28" rx="3.5" ry="4.8" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="1.1" />
            </>
          )}
          {kind === 'build:wooden_bed' && (
            <>
              <rect x="6" y="18" width="4" height="20" rx="1" fill="#78350f" />
              <rect x="38" y="24" width="4" height="14" rx="1" fill="#78350f" />
              <rect x="8" y="27" width="32" height="7" rx="1" fill="#92400e" />
              <rect x="10" y="21" width="28" height="7" rx="2" fill="#e2e8f0" stroke="#475569" strokeWidth="1" />
              <rect x="20" y="21" width="18" height="7" rx="2" fill="#2563eb" />
              <rect x="11" y="18" width="8" height="4" rx="1.5" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.9" />
            </>
          )}
          {kind === 'build:luxury_bed' && (
            <>
              <rect x="5" y="12" width="6" height="26" rx="1.5" fill="#7f1d1d" stroke="#facc15" strokeWidth="1.2" />
              <rect x="37" y="22" width="5" height="16" rx="1" fill="#78350f" />
              <rect x="9" y="27" width="30" height="7" rx="1" fill="#451a03" />
              <rect x="10" y="19" width="28" height="9" rx="2" fill="#fef2f2" />
              <rect x="19" y="19" width="19" height="9" rx="2" fill="#dc2626" stroke="#facc15" strokeWidth="1" />
              <rect x="11" y="15" width="7" height="5" rx="1.5" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />
              <circle cx="8" cy="12" r="2" fill="#facc15" />
            </>
          )}
          {kind === 'build:drawer_chest' && (
            <>
              <rect x="9" y="12" width="30" height="28" rx="2" fill="#92400e" stroke="#451a03" strokeWidth="1.4" />
              <rect x="12" y="15" width="24" height="6.5" rx="1" fill="#b45309" stroke="#78350f" strokeWidth="1" />
              <rect x="12" y="23" width="24" height="6.5" rx="1" fill="#b45309" stroke="#78350f" strokeWidth="1" />
              <rect x="12" y="31" width="24" height="6.5" rx="1" fill="#b45309" stroke="#78350f" strokeWidth="1" />
              <rect x="21" y="17.5" width="6" height="1.8" rx="0.9" fill="#facc15" />
              <rect x="21" y="25.5" width="6" height="1.8" rx="0.9" fill="#facc15" />
              <rect x="21" y="33.5" width="6" height="1.8" rx="0.9" fill="#facc15" />
            </>
          )}
          {kind === 'build:nightstand' && (
            <>
              <rect x="13" y="22" width="22" height="18" rx="2" fill="#92400e" stroke="#451a03" strokeWidth="1.3" />
              <rect x="16" y="25" width="16" height="6" rx="1" fill="#b45309" />
              <circle cx="24" cy="28" r="1.4" fill="#facc15" />
              <rect x="22.5" y="17" width="3" height="5" fill="#cbd5e1" />
              <polygon points="16,17 32,17 29,9 19,9" fill="#fef08a" stroke="#d97706" strokeWidth="1.2" />
            </>
          )}
          {kind === 'build:wardrobe' && (
            <>
              <rect x="10" y="7" width="28" height="34" rx="2" fill="#78350f" stroke="#451a03" strokeWidth="1.4" />
              <rect x="12" y="10" width="11" height="28" rx="1" fill="#b45309" />
              <rect x="25" y="10" width="11" height="28" rx="1" fill="#b45309" />
              <circle cx="21" cy="24" r="1.6" fill="#facc15" />
              <circle cx="27" cy="24" r="1.6" fill="#facc15" />
            </>
          )}
          {kind === 'build:bookshelf' && (
            <>
              <rect x="10" y="7" width="28" height="34" rx="2" fill="#78350f" stroke="#451a03" strokeWidth="1.4" />
              <rect x="13" y="10" width="22" height="7" fill="#451a03" />
              <rect x="13" y="20" width="22" height="7" fill="#451a03" />
              <rect x="13" y="30" width="22" height="8" fill="#b45309" />
              <rect x="14" y="11" width="4" height="6" fill="#ef4444" />
              <rect x="19" y="11" width="4" height="6" fill="#38bdf8" />
              <rect x="24" y="11" width="4" height="6" fill="#22c55e" />
              <rect x="15" y="21" width="4" height="6" fill="#eab308" />
              <rect x="20" y="21" width="5" height="6" fill="#a855f7" />
            </>
          )}
          {kind === 'build:sofa' && (
            <>
              <rect x="8" y="15" width="32" height="14" rx="3" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="1.4" />
              <rect x="6" y="22" width="6" height="14" rx="2" fill="#1e40af" />
              <rect x="36" y="22" width="6" height="14" rx="2" fill="#1e40af" />
              <rect x="11" y="24" width="13" height="8" rx="2" fill="#3b82f6" />
              <rect x="24" y="24" width="13" height="8" rx="2" fill="#3b82f6" />
              <rect x="10" y="33" width="28" height="5" rx="1" fill="#78350f" />
            </>
          )}
          {kind === 'build:dining_table' && (
            <>
              <rect x="9" y="19" width="30" height="5" rx="1.5" fill="#b45309" stroke="#451a03" strokeWidth="1.3" />
              <rect x="13" y="24" width="4" height="15" fill="#78350f" />
              <rect x="31" y="24" width="4" height="15" fill="#78350f" />
              <circle cx="24" cy="17" r="3" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
              <rect x="6" y="25" width="5" height="13" rx="1" fill="#92400e" />
              <rect x="37" y="25" width="5" height="13" rx="1" fill="#92400e" />
            </>
          )}
          {kind === 'build:kitchen_stove' && (
            <>
              <rect x="7" y="19" width="34" height="21" rx="2" fill="#cbd5e1" stroke="#334155" strokeWidth="1.4" />
              <rect x="7" y="17" width="34" height="4" rx="1" fill="#475569" />
              <rect x="11" y="25" width="13" height="11" rx="1.5" fill="#1e293b" stroke="#f97316" strokeWidth="1.2" />
              <circle cx="14" cy="15" r="2.2" fill="#0f172a" />
              <circle cx="21" cy="15" r="2.2" fill="#0f172a" />
              <path d="M33 17 L33 11 Q33 9 36 10" fill="none" stroke="#94a3b8" strokeWidth="2.2" strokeLinecap="round" />
            </>
          )}
          {kind === 'build:study_desk' && (
            <>
              <rect x="7" y="21" width="34" height="4.5" rx="1.2" fill="#92400e" stroke="#451a03" strokeWidth="1.3" />
              <rect x="9" y="25.5" width="10" height="13" rx="1" fill="#b45309" />
              <rect x="34" y="25.5" width="4" height="13" fill="#78350f" />
              <polygon points="12,15 20,15 18,9 14,9" fill="#fde047" stroke="#ca8a04" strokeWidth="1" />
              <rect x="15" y="15" width="2" height="6" fill="#64748b" />
              <rect x="24" y="17" width="11" height="4" rx="0.8" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
            </>
          )}
          {kind === 'build:lantern_post' && (
            <>
              <rect x="22" y="16" width="4" height="24" fill="#334155" stroke="#0f172a" strokeWidth="1" />
              <rect x="18" y="38" width="12" height="4" rx="1" fill="#1e293b" />
              <polygon points="17,16 31,16 28,8 20,8" fill="#fef08a" stroke="#f59e0b" strokeWidth="1.4" />
              <circle cx="24" cy="12" r="3" fill="#ffffff" />
            </>
          )}
          {kind === 'build:small_wall' && (
            <>
              <rect x="6" y="23" width="36" height="15" rx="1.5" fill="#b45309" stroke="#451a03" strokeWidth="1.4" />
              <rect x="6" y="23" width="3.8" height="15" fill="#78350f" />
              <rect x="22" y="23" width="4" height="15" fill="#78350f" />
              <rect x="38.2" y="23" width="3.8" height="15" fill="#78350f" />
              <rect x="6" y="22.5" width="36" height="3.2" rx="1" fill="#5c2d0c" />
              <rect x="6" y="34.5" width="36" height="3.5" rx="1" fill="#5c2d0c" />
            </>
          )}
          {kind === 'build:big_wall' && (
            <>
              <rect x="6" y="8" width="36" height="31" rx="1.5" fill="#92400e" stroke="#451a03" strokeWidth="1.4" />
              <rect x="6" y="33.5" width="36" height="5.5" fill="#64748b" stroke="#334155" strokeWidth="1" />
              <rect x="6" y="8" width="4.2" height="31" fill="#5c2d0c" />
              <rect x="22" y="8" width="4" height="31" fill="#5c2d0c" />
              <rect x="37.8" y="8" width="4.2" height="31" fill="#5c2d0c" />
              <rect x="6" y="8" width="36" height="3" fill="#451a03" />
              <rect x="6" y="21.5" width="36" height="2.8" fill="#5c2d0c" />
              <line x1="9" y1="21" x2="22" y2="10" stroke="#78350f" strokeWidth="2.4" />
              <line x1="26" y1="21" x2="39" y2="10" stroke="#78350f" strokeWidth="2.4" />
            </>
          )}
          {kind === 'build:wooden_fence' && (
            <>
              <rect x="8" y="14" width="6" height="24" rx="1.5" fill="#92400e" stroke="#451a03" strokeWidth="1.2" />
              <rect x="21" y="14" width="6" height="24" rx="1.5" fill="#92400e" stroke="#451a03" strokeWidth="1.2" />
              <rect x="34" y="14" width="6" height="24" rx="1.5" fill="#92400e" stroke="#451a03" strokeWidth="1.2" />
              <rect x="6" y="19" width="36" height="4" rx="1" fill="#b45309" />
              <rect x="6" y="29" width="36" height="4" rx="1" fill="#b45309" />
            </>
          )}
          {kind === 'build:fence_gate' && (
            <>
              <rect x="5" y="13" width="5.5" height="25" rx="1.5" fill="#78350f" stroke="#451a03" strokeWidth="1.2" />
              <rect x="37.5" y="13" width="5.5" height="25" rx="1.5" fill="#78350f" stroke="#451a03" strokeWidth="1.2" />
              <rect x="13" y="17" width="4" height="19" rx="1" fill="#b45309" stroke="#451a03" strokeWidth="1" />
              <rect x="19" y="17" width="4" height="19" rx="1" fill="#b45309" stroke="#451a03" strokeWidth="1" />
              <rect x="25" y="17" width="4" height="19" rx="1" fill="#b45309" stroke="#451a03" strokeWidth="1" />
              <rect x="31" y="17" width="4" height="19" rx="1" fill="#b45309" stroke="#451a03" strokeWidth="1" />
              <rect x="10.5" y="20" width="27" height="3.2" rx="1" fill="#78350f" />
              <rect x="10.5" y="30" width="27" height="3.2" rx="1" fill="#78350f" />
              <line x1="12" y1="31" x2="36" y2="21" stroke="#5c2d0c" strokeWidth="2.8" strokeLinecap="round" />
              <rect x="33" y="24" width="4.5" height="3" rx="0.8" fill="#475569" stroke="#1e293b" strokeWidth="0.8" />
            </>
          )}
          {kind === 'build:wood_dock' && (
            <>
              <rect x="6" y="21" width="36" height="6" rx="1.5" fill="#92400e" stroke="#451a03" strokeWidth="1.4" />
              <rect x="10" y="27" width="4.5" height="14" fill="#78350f" />
              <rect x="21.75" y="27" width="4.5" height="14" fill="#78350f" />
              <rect x="33.5" y="27" width="4.5" height="14" fill="#78350f" />
              <path d="M5 36 Q15 33 24 36 Q33 39 43 36" fill="none" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />
            </>
          )}
          {kind === 'build:stone_pillar' && (
            <>
              <rect x="15" y="8" width="18" height="5" rx="1" fill="#94a3b8" stroke="#334155" strokeWidth="1.3" />
              <rect x="19" y="13" width="10" height="22" fill="#cbd5e1" stroke="#475569" strokeWidth="1.3" />
              <rect x="15" y="35" width="18" height="5" rx="1" fill="#94a3b8" stroke="#334155" strokeWidth="1.3" />
            </>
          )}
          {kind === 'build:shrine_roof' && (
            <>
              <path d="M4 26 Q24 11 44 26 L40 31 Q24 20 8 31 Z" fill="#334155" stroke="#0f172a" strokeWidth="1.4" />
              <rect x="15" y="13" width="18" height="4" rx="1" fill="#475569" />
              <rect x="12" y="29" width="24" height="8" fill="#78350f" />
            </>
          )}
          {kind === 'build:torii_gate' && (
            <>
              <path d="M6 12 Q24 15 42 12 L40 16 Q24 18 8 16 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.3" />
              <rect x="10" y="20" width="28" height="3.5" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1" />
              <rect x="14" y="15" width="4.5" height="26" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.2" />
              <rect x="29.5" y="15" width="4.5" height="26" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.2" />
              <rect x="22" y="16" width="4" height="5" fill="#1e293b" />
            </>
          )}
          {kind === 'build:sauna' && (
            <>
              <ellipse cx="24" cy="31" rx="16" ry="8" fill="#475569" stroke="#1e293b" strokeWidth="1.4" />
              <ellipse cx="24" cy="30" rx="11.5" ry="5" fill="#38bdf8" />
              <path d="M10 27 L15 13 L23 15 L25 27 Z" fill="#64748b" stroke="#1e293b" strokeWidth="1.2" />
              <path d="M18 16 L18 28" stroke="#bae6fd" strokeWidth="2.4" strokeLinecap="round" />
            </>
          )}
          {kind === 'build:flat_roof' && (
            <>
              <polygon points="6,23 24,14 42,23 24,32" fill="#b45309" stroke="#451a03" strokeWidth="1.5" />
              <polygon points="6,23 24,32 24,36 6,27" fill="#78350f" stroke="#451a03" strokeWidth="1.3" />
              <polygon points="42,23 24,32 24,36 42,27" fill="#92400e" stroke="#451a03" strokeWidth="1.3" />
              <line x1="15" y1="19" x2="33" y2="28" stroke="#fde68a" strokeOpacity="0.4" strokeWidth="1.2" />
            </>
          )}
          {kind === 'build:hearth' && (
            <>
              <ellipse cx="24" cy="34" rx="15" ry="6.5" fill="#9a3412" stroke="#431407" strokeWidth="1.5" />
              <ellipse cx="24" cy="31" rx="11" ry="4" fill="#f97316" />
              <path d="M15 31 L24 11 L33 31" fill="none" stroke="#334155" strokeWidth="2.2" strokeLinecap="round" />
              <ellipse cx="24" cy="24" rx="7" ry="5.5" fill="#1e293b" stroke="#0f172a" strokeWidth="1.3" />
              <ellipse cx="24" cy="20.5" rx="5.2" ry="2.2" fill="#f59e0b" />
              <path d="M21 29 Q24 23 27 29 Z" fill="#fef08a" />
            </>
          )}
          {kind !== 'build:palbox' &&
            kind !== 'build:egg_incubator' &&
            kind !== 'build:workbench' &&
            kind !== 'build:campfire' &&
            kind !== 'build:hearth' &&
            kind !== 'build:flat_roof' &&
            kind !== 'build:chest' &&
            kind !== 'build:pal_bed' &&
            kind !== 'build:pal_shell_bed' &&
            kind !== 'build:feed_box' &&
            kind !== 'build:breeding_farm' &&
            kind !== 'build:wooden_bed' &&
            kind !== 'build:luxury_bed' &&
            kind !== 'build:drawer_chest' &&
            kind !== 'build:nightstand' &&
            kind !== 'build:wardrobe' &&
            kind !== 'build:bookshelf' &&
            kind !== 'build:sofa' &&
            kind !== 'build:dining_table' &&
            kind !== 'build:kitchen_stove' &&
            kind !== 'build:study_desk' &&
            kind !== 'build:lantern_post' &&
            kind !== 'build:small_wall' &&
            kind !== 'build:big_wall' &&
            kind !== 'build:wooden_fence' &&
            kind !== 'build:fence_gate' &&
            kind !== 'build:wood_dock' &&
            kind !== 'build:stone_pillar' &&
            kind !== 'build:shrine_roof' &&
            kind !== 'build:torii_gate' &&
            kind !== 'build:sauna' && (
              <>
                <polygon points="24,9 41,22 36,22 36,38 12,38 12,22 7,22" fill="#b45309" stroke="#451a03" strokeWidth="1.5" />
                <rect x="20" y="26" width="8" height="12" fill="#fde68a" />
              </>
            )}
        </g>
      )}
    </svg>
  );
}
