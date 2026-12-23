import { BodyArchetype, ELEMENT_COLORS, ElementType, PAL_SPECIES, PalSpeciesId } from '../types/aether';
import type { PalExpression } from '../engine/Textures';
import { resolveFusionStyle } from '../data/fusionStyles';

interface PortraitProps {
  speciesId: PalSpeciesId;
  size?: number;
  className?: string;
  expression?: PalExpression;
  fusionColorHex?: string;
  fusionStyleId?: string;
  fusionElement?: ElementType;
}

function buildFusionColorMatrix(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  // Preserve luminance contrast for eyes/outlines while boldly shifting the creature's coat toward fusionColorHex
  const tint = 0.56;
  const keep = 1 - tint;
  const r1 = (keep + tint * 0.65 * r).toFixed(3);
  const r2 = (tint * 0.55 * r).toFixed(3);
  const r3 = (tint * 0.28 * r).toFixed(3);
  const g1 = (tint * 0.42 * g).toFixed(3);
  const g2 = (keep + tint * 0.65 * g).toFixed(3);
  const g3 = (tint * 0.28 * g).toFixed(3);
  const b1 = (tint * 0.36 * b).toFixed(3);
  const b2 = (tint * 0.42 * b).toFixed(3);
  const b3 = (keep + tint * 0.65 * b).toFixed(3);
  const ro = (r * 0.08).toFixed(3);
  const go = (g * 0.08).toFixed(3);
  const bo = (b * 0.08).toFixed(3);
  return `${r1} ${r2} ${r3} 0 ${ro}  ${g1} ${g2} ${g3} 0 ${go}  ${b1} ${b2} ${b3} 0 ${bo}  0 0 0 1 0`;
}

function FusionPortraitCrest({
  styleId,
  primary,
  accent,
}: {
  styleId: string;
  primary: string;
  accent: string;
}) {
  if (styleId === 'solar_flare' || styleId === 'obsidian_supernova' || styleId === 'celestial_seraph') {
    return (
      <g>
        <polygon points="32,1 35,8 29,8" fill={accent} />
        <polygon points="15,6 20,12 15,13" fill={primary} />
        <polygon points="49,6 44,12 49,13" fill={primary} />
        <circle cx="32" cy="32" r="28" fill="none" stroke={accent} strokeOpacity="0.65" strokeWidth="1" strokeDasharray="4 4" />
      </g>
    );
  }
  if (styleId === 'void_eclipse' || styleId === 'chrono_vortex' || styleId === 'abyssal_kraken') {
    return (
      <g>
        <ellipse cx="32" cy="32" rx="28.5" ry="12" transform="rotate(-24 32 32)" fill="none" stroke={accent} strokeOpacity="0.72" strokeWidth="1.4" />
        <circle cx="9" cy="21" r="2.2" fill={primary} stroke={accent} strokeWidth="0.7" />
        <circle cx="55" cy="43" r="2.2" fill={accent} stroke={primary} strokeWidth="0.7" />
      </g>
    );
  }
  if (styleId === 'frost_prism' || styleId === 'glacier_volt' || styleId === 'storm_tempest') {
    return (
      <g>
        <polygon points="11,10 15,16 10,18" fill={accent} />
        <polygon points="53,10 49,16 54,18" fill={accent} />
        <polygon points="8,44 13,42 12,48" fill={primary} />
        <polygon points="56,44 51,42 52,48" fill={primary} />
        <path d="M23 5 L27 11 L32 4 L37 11 L41 5" fill="none" stroke={accent} strokeWidth="1.3" strokeLinejoin="round" />
      </g>
    );
  }
  return (
    <g>
      <circle cx="32" cy="32" r="27.5" fill="none" stroke={primary} strokeOpacity="0.7" strokeWidth="1.2" strokeDasharray="7 3" />
      <polygon points="32,2 34.5,7 32,9.5 29.5,7" fill={accent} />
      <circle cx="11" cy="18" r="2" fill={accent} />
      <circle cx="53" cy="18" r="2" fill={accent} />
    </g>
  );
}

const BESPOKE_SPECIES = new Set<string>([
  'kingpaca',
  'kingpaca_cryst',
  'eikthyrdeer',
  'fenglope',
  'gorirat',
  'lamball',
  'foxparks',
  'fuack',
  'fuack_ignis',
  'tanzee',
  'tanzee_ignis',
  'demon_eye',
  'eye_of_cthulhu',
  'enchanted_sword',
  'red_slime',
  'blue_slime',
  'green_slime',
  'purple_slime',
  'illuminant_slime',
  'rainbow_slime',
  'gumoss',
  'sibelyx',
  'sibelyx_primo',
  'anubis',
  'grizzbolt',
  'mammorest',
  'lapure',
  'sky_dragon',
  'dinossom',
  'ragnahawk',
  'jormuntide',
  'jormuntide_ignis',
  'blazamut',
  'selyne',
  'knocklem',
  'shadow_cat',
  'gloopie',
  'vanwyrm',
  'beakon',
  'lifmunk',
  'mossanda_lux',
]);

function GenericCreatureArtwork({ speciesId }: { speciesId: PalSpeciesId }) {
  const sp = PAL_SPECIES[speciesId];
  if (!sp) return null;

  const archetype: BodyArchetype = sp.bodyArchetype ?? 'quadruped';
  const primary = sp.primaryColor || '#94a3b8';
  const secondary = sp.secondaryColor || '#334155';
  const accent = sp.accentColor || '#fbbf24';
  const eye = sp.eyeColor || '#ffffff';
  const elemColor = ELEMENT_COLORS[sp.element];

  return (
    <g>
      <circle cx="32" cy="32" r="26" fill={elemColor} opacity="0.14" />

      {archetype === 'bird' && (
        <g>
          <path d="M7 31 C13 15 24 19 29 30 Z" fill={secondary} stroke="#0f172a" strokeWidth="1" />
          <path d="M57 31 C51 15 40 19 35 30 Z" fill={secondary} stroke="#0f172a" strokeWidth="1" />
          <polygon points="32,7 26,19 38,19" fill={accent} />
          <ellipse cx="32" cy="36" rx="13" ry="15" fill={primary} stroke="#0f172a" strokeWidth="1" />
          <path d="M20 31 C24 20 40 20 44 31 C38 28 26 28 20 31 Z" fill={secondary} />
          <polygon points="29,33 35,33 32,41" fill={accent} />
          <circle cx="25.5" cy="30.5" r="2.5" fill="#0f172a" />
          <circle cx="38.5" cy="30.5" r="2.5" fill="#0f172a" />
          <circle cx="25.5" cy="30" r="1.1" fill={eye} />
          <circle cx="38.5" cy="30" r="1.1" fill={eye} />
        </g>
      )}

      {archetype === 'dragon' && (
        <g>
          <polygon points="14,25 9,7 25,18" fill={accent} stroke="#0f172a" strokeWidth="1" />
          <polygon points="50,25 55,7 39,18" fill={accent} stroke="#0f172a" strokeWidth="1" />
          <path d="M12 42 C8 32 14 23 24 27 Z" fill={secondary} />
          <path d="M52 42 C56 32 50 23 40 27 Z" fill={secondary} />
          <ellipse cx="32" cy="35" rx="14" ry="13" fill={primary} stroke="#0f172a" strokeWidth="1.1" />
          <ellipse cx="32" cy="41" rx="9" ry="6" fill={secondary} />
          <polygon points="32,14 27,22 37,22" fill={accent} />
          <circle cx="26" cy="33" r="2.7" fill="#0f172a" />
          <circle cx="38" cy="33" r="2.7" fill="#0f172a" />
          <circle cx="26" cy="32.5" r="1.3" fill={eye} />
          <circle cx="38" cy="32.5" r="1.3" fill={eye} />
          <polygon points="29,40 31,44 33,40 35,44 36,39" fill="#f8fafc" opacity="0.7" />
        </g>
      )}

      {archetype === 'serpent' && (
        <g>
          <path d="M18 52 C14 40 22 35 32 38 C42 41 48 49 38 56" fill="none" stroke={secondary} strokeWidth="7" strokeLinecap="round" />
          <path d="M14 24 C10 13 22 14 25 23 Z" fill={accent} />
          <path d="M50 24 C54 13 42 14 39 23 Z" fill={accent} />
          <ellipse cx="32" cy="31" rx="14" ry="11.5" fill={primary} stroke="#0f172a" strokeWidth="1" />
          <ellipse cx="32" cy="36" rx="9" ry="5.5" fill={secondary} />
          <circle cx="26" cy="29.5" r="2.6" fill="#0f172a" />
          <circle cx="38" cy="29.5" r="2.6" fill="#0f172a" />
          <circle cx="26" cy="29" r="1.2" fill={eye} />
          <circle cx="38" cy="29" r="1.2" fill={eye} />
          <path d="M28 36 Q32 39 36 36" stroke="#0f172a" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </g>
      )}

      {archetype === 'whale' && (
        <g>
          <path d="M26 14 C23 8 18 9 19 14" stroke={accent} strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M38 14 C41 8 46 9 45 14" stroke={accent} strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <ellipse cx="14" cy="39" rx="6" ry="3.5" transform="rotate(-22 14 39)" fill={secondary} />
          <ellipse cx="50" cy="39" rx="6" ry="3.5" transform="rotate(22 50 39)" fill={secondary} />
          <ellipse cx="32" cy="35" rx="18" ry="14" fill={primary} stroke="#0f172a" strokeWidth="1" />
          <path d="M16 39 C22 36 42 36 48 39 C45 48 20 48 16 39 Z" fill={secondary} />
          <circle cx="24" cy="33" r="2.5" fill="#0f172a" />
          <circle cx="40" cy="33" r="2.5" fill="#0f172a" />
          <circle cx="23.5" cy="32.2" r="1.1" fill={eye} />
          <circle cx="39.5" cy="32.2" r="1.1" fill={eye} />
          <polygon points="32,20 27,26 37,26" fill={accent} />
        </g>
      )}

      {archetype === 'golem' && (
        <g>
          <polygon points="17,20 32,12 47,20 51,43 32,52 13,43" fill={primary} stroke="#0f172a" strokeWidth="1.3" />
          <polygon points="22,20 32,15 42,20 38,26 26,26" fill={accent} />
          <rect x="20" y="29" width="24" height="7" rx="3" fill="#0f172a" />
          <circle cx="26" cy="32.5" r="2.4" fill={eye} />
          <circle cx="38" cy="32.5" r="2.4" fill={eye} />
          <polygon points="32,39 27,45 32,49 37,45" fill={secondary} />
        </g>
      )}

      {archetype === 'stag' && (
        <g>
          <path d="M23 23 L16 9 L12 13 M16 9 L21 12" stroke={accent} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M41 23 L48 9 L52 13 M48 9 L43 12" stroke={accent} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx="32" cy="44" rx="13" ry="10" fill={secondary} />
          <ellipse cx="32" cy="32" rx="12" ry="11.5" fill={primary} stroke="#0f172a" strokeWidth="1" />
          <ellipse cx="32" cy="38" rx="6.5" ry="4.5" fill={secondary} />
          <circle cx="26.5" cy="30.5" r="2.4" fill="#0f172a" />
          <circle cx="37.5" cy="30.5" r="2.4" fill="#0f172a" />
          <circle cx="26.5" cy="30" r="1.1" fill={eye} />
          <circle cx="37.5" cy="30" r="1.1" fill={eye} />
          <circle cx="32" cy="37" r="1.8" fill={accent} />
        </g>
      )}

      {archetype === 'biped' && (
        <g>
          <polygon points="18,24 14,10 26,18" fill={accent} />
          <polygon points="46,24 50,10 38,18" fill={accent} />
          <ellipse cx="32" cy="48" rx="13" ry="9" fill={secondary} />
          <circle cx="32" cy="31" r="13.5" fill={primary} stroke="#0f172a" strokeWidth="1" />
          <path d="M22 25 Q32 20 42 25" stroke={secondary} strokeWidth="2.2" fill="none" />
          <circle cx="26.5" cy="31" r="2.6" fill="#0f172a" />
          <circle cx="37.5" cy="31" r="2.6" fill="#0f172a" />
          <circle cx="26.5" cy="30.3" r="1.2" fill={eye} />
          <circle cx="37.5" cy="30.3" r="1.2" fill={eye} />
          <path d="M28 38 Q32 41 36 38" stroke="#0f172a" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </g>
      )}

      {archetype === 'sprite' && (
        <g>
          <path d="M16 26 C14 14 24 12 28 21 Z" fill={accent} />
          <path d="M48 26 C50 14 40 12 36 21 Z" fill={accent} />
          <path d="M20 44 C20 34 44 34 44 44 L46 53 L18 53 Z" fill={secondary} />
          <circle cx="32" cy="30" r="12" fill={primary} stroke="#0f172a" strokeWidth="1" />
          <path d="M20 26 C24 16 40 16 44 26" fill={accent} opacity="0.85" />
          <circle cx="27" cy="31" r="2.5" fill="#0f172a" />
          <circle cx="37" cy="31" r="2.5" fill="#0f172a" />
          <circle cx="26.8" cy="30.3" r="1.2" fill={eye} />
          <circle cx="36.8" cy="30.3" r="1.2" fill={eye} />
          <path d="M29 36.5 Q32 38.5 35 36.5" stroke="#0f172a" strokeWidth="1.3" fill="none" strokeLinecap="round" />
        </g>
      )}

      {archetype === 'quadruped' && (
        <g>
          <path d="M16 28 L12 10 L26 20 Z" fill={secondary} stroke="#0f172a" strokeWidth="1" />
          <path d="M48 28 L52 10 L38 20 Z" fill={secondary} stroke="#0f172a" strokeWidth="1" />
          <path d="M44 45 C54 39 55 27 48 24 C44 27 42 35 44 45 Z" fill={accent} />
          <ellipse cx="32" cy="36" rx="15" ry="13" fill={primary} stroke="#0f172a" strokeWidth="1" />
          <ellipse cx="32" cy="41" rx="9.5" ry="6.5" fill={secondary} />
          <circle cx="26" cy="33.5" r="2.6" fill="#0f172a" />
          <circle cx="38" cy="33.5" r="2.6" fill="#0f172a" />
          <circle cx="26" cy="32.8" r="1.2" fill={eye} />
          <circle cx="38" cy="32.8" r="1.2" fill={eye} />
          <polygon points="30,38.5 34,38.5 32,41.5" fill={accent} />
        </g>
      )}
    </g>
  );
}

function ExpressionStatusOverlay({ expression }: { expression: PalExpression }) {
  if (expression === 'idle') return null;
  return (
    <g>
      {expression === 'happy' && (
        <g>
          <path d="M21 25 Q25 20 29 25" stroke="#0f172a" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M35 25 Q39 20 43 25" stroke="#0f172a" strokeWidth="2" fill="none" strokeLinecap="round" />
          <ellipse cx="19" cy="30" rx="2.6" ry="1.4" fill="#fb7185" opacity="0.65" />
          <ellipse cx="45" cy="30" rx="2.6" ry="1.4" fill="#fb7185" opacity="0.65" />
        </g>
      )}
      {expression === 'angry' && (
        <g>
          <line x1="21" y1="22" x2="29" y2="25.5" stroke="#0f172a" strokeWidth="2.1" strokeLinecap="round" />
          <line x1="43" y1="22" x2="35" y2="25.5" stroke="#0f172a" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M51 12 L55 14 M53 10 L51 16" stroke="#ef4444" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}
      {expression === 'sad' && (
        <g>
          <line x1="21" y1="25" x2="28.5" y2="22" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="43" y1="25" x2="35.5" y2="22" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />
          <ellipse cx="23" cy="32" rx="1.8" ry="2.8" fill="#e0f2fe" />
          <ellipse cx="41" cy="32" rx="1.8" ry="2.8" fill="#e0f2fe" />
        </g>
      )}
      {expression === 'hungry' && (
        <g>
          <ellipse cx="25" cy="27" rx="2.4" ry="2.4" fill="none" stroke="#94a3b8" strokeWidth="1.2" />
          <ellipse cx="39" cy="27" rx="2.4" ry="2.4" fill="none" stroke="#94a3b8" strokeWidth="1.2" />
          <path d="M48 16 Q52 13 50 20" stroke="#94a3b8" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </g>
      )}
      {expression === 'eating' && (
        <g>
          <circle cx="51" cy="18" r="2.2" fill="#facc15" />
          <ellipse cx="19" cy="30" rx="2.8" ry="1.6" fill="#fb7185" opacity="0.7" />
          <ellipse cx="45" cy="30" rx="2.8" ry="1.6" fill="#fb7185" opacity="0.7" />
        </g>
      )}
      {expression === 'sleeping' && (
        <g fill="#bae6fd" fontSize="8" fontWeight="bold" fontFamily="sans-serif">
          <text x="46" y="16">Z</text>
          <text x="51" y="11" fontSize="6">z</text>
        </g>
      )}
      {expression === 'tired' && (
        <g>
          <path d="M21 24 L29 24" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
          <path d="M35 24 L43 24" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
          <path d="M48 14 C46 18 50 20 48 22 C46 20 46 16 48 14 Z" fill="#38bdf8" />
        </g>
      )}
      {expression === 'dizzy' && (
        <g>
          <path d="M22 27 C23 24 27 24 27 27 C27 29 24 29 24 27" stroke="#facc15" strokeWidth="1.5" fill="none" />
          <path d="M37 27 C38 24 42 24 42 27 C42 29 39 29 39 27" stroke="#facc15" strokeWidth="1.5" fill="none" />
          <ellipse cx="32" cy="11" rx="11" ry="2.8" fill="none" stroke="#facc15" strokeWidth="1.3" strokeDasharray="3 2" />
        </g>
      )}
      {expression === 'ko' && (
        <g>
          <path d="M22 25 L27 30 M27 25 L22 30" stroke="#f8fafc" strokeWidth="2" strokeLinecap="round" />
          <path d="M37 25 L42 30 M42 25 L37 30" stroke="#f8fafc" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {expression === 'charging' && (
        <g>
          <circle cx="25.5" cy="27" r="2.2" fill="#22d3ee" opacity="0.85" />
          <circle cx="38.5" cy="27" r="2.2" fill="#22d3ee" opacity="0.85" />
          <circle cx="32" cy="32" r="25" fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4 3" opacity="0.7" />
        </g>
      )}
      {expression === 'hurt' && (
        <g>
          <path d="M22 25 L28 27.5 L22 30" stroke="#f8fafc" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <path d="M42 25 L36 27.5 L42 30" stroke="#f8fafc" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </g>
      )}
      {expression === 'proud' && (
        <g>
          <polygon points="50,10 51.5,14 55.5,14.5 52.5,17 53.5,21 50,19 46.5,21 47.5,17 44.5,14.5 48.5,14" fill="#facc15" />
          <ellipse cx="19" cy="30" rx="2.3" ry="1.3" fill="#fb7185" opacity="0.55" />
          <ellipse cx="45" cy="30" rx="2.3" ry="1.3" fill="#fb7185" opacity="0.55" />
        </g>
      )}
    </g>
  );
}

export function CreaturePortrait({
  speciesId,
  size = 48,
  className = '',
  expression = 'idle',
  fusionColorHex,
  fusionStyleId,
  fusionElement,
}: PortraitProps) {
  const isBespoke = BESPOKE_SPECIES.has(speciesId);
  const spec = PAL_SPECIES[speciesId];
  const fStyle = fusionColorHex || fusionStyleId ? resolveFusionStyle(fusionStyleId, fusionColorHex, speciesId) : null;
  const fPrimary = fusionColorHex || fStyle?.primaryHex;
  const fAccent = fStyle?.accentHex || '#fef08a';
  const rimTint = fPrimary ?? (spec ? ELEMENT_COLORS[spec.element] : '#475569');
  const safeKey = `${speciesId}_${fStyle?.id ?? 'base'}_${(fPrimary ?? '').replace('#', '')}`;
  const bgId = `bg_${safeKey}`;
  const filterId = `fmat_${safeKey}`;
  const showGenericOverlay = speciesId !== 'fuack' && speciesId !== 'fuack_ignis' && expression !== 'idle';
  const fBadgeHex = fusionElement ? ELEMENT_COLORS[fusionElement] : fStyle ? ELEMENT_COLORS[fStyle.element] : null;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={bgId} cx="40%" cy="32%" r="72%">
          {fPrimary ? (
            <>
              <stop offset="0%" stopColor={fAccent} stopOpacity="0.45" />
              <stop offset="48%" stopColor={fPrimary} stopOpacity="0.88" />
              <stop offset="100%" stopColor="#090d16" stopOpacity="0.98" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#334155" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0.98" />
            </>
          )}
        </radialGradient>
        {fPrimary && (
          <filter id={filterId} colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values={buildFusionColorMatrix(fPrimary)} />
          </filter>
        )}
      </defs>
      <circle
        cx="32"
        cy="32"
        r="30"
        fill={`url(#${bgId})`}
        stroke={rimTint}
        strokeOpacity={fPrimary ? 0.96 : isBespoke ? 0.6 : 0.45}
        strokeWidth={fPrimary ? '2.2' : '1.25'}
      />

      {fStyle && fPrimary && (
        <FusionPortraitCrest styleId={fStyle.id} primary={fPrimary} accent={fAccent} />
      )}

      <g filter={fPrimary ? `url(#${filterId})` : undefined}>
      {!isBespoke && <GenericCreatureArtwork speciesId={speciesId} />}

      {speciesId === 'kingpaca' && (
        <g>
          {/* Pointed cream ears with crimson insides */}
          <polygon points="21,25 17,9 27,20" fill="#f3ebd8" stroke="#7c2d12" strokeWidth="1" />
          <polygon points="21.5,22 19,12.5 25,19.5" fill="#d9382e" />
          <polygon points="43,25 47,9 37,20" fill="#f3ebd8" stroke="#7c2d12" strokeWidth="1" />
          <polygon points="42.5,22 45,12.5 39,19.5" fill="#d9382e" />

          {/* Round red belly + cream bib with 3 gold spheres */}
          <ellipse cx="32" cy="46" rx="16" ry="12.5" fill="#d9382e" stroke="#7f1d1d" strokeWidth="1" />
          <path d="M18 39 Q22 49 27 45 Q32 51 37 45 Q42 49 46 39 Z" fill="#f3ebd8" />
          <circle cx="23.5" cy="42.5" r="2.2" fill="#eab308" stroke="#92400e" strokeWidth="0.7" />
          <circle cx="32" cy="45.5" r="2.5" fill="#eab308" stroke="#92400e" strokeWidth="0.7" />
          <circle cx="40.5" cy="42.5" r="2.2" fill="#eab308" stroke="#92400e" strokeWidth="0.7" />

          {/* Tall cream alpaca neck & face */}
          <path d="M22 36 C22 22 25 14 32 14 C39 14 42 22 42 36 Z" fill="#f3ebd8" />
          <circle cx="20" cy="36" r="5" fill="#f3ebd8" stroke="#cbd5e1" strokeWidth="0.6" />
          <circle cx="27" cy="37.5" r="5.5" fill="#f3ebd8" stroke="#cbd5e1" strokeWidth="0.6" />
          <circle cx="37" cy="37.5" r="5.5" fill="#f3ebd8" stroke="#cbd5e1" strokeWidth="0.6" />
          <circle cx="44" cy="36" r="5" fill="#f3ebd8" stroke="#cbd5e1" strokeWidth="0.6" />

          {/* Gold 3-pronged trident crown */}
          <path d="M24.5 18.5 Q32 22.5 39.5 18.5" stroke="#eab308" strokeWidth="3.2" fill="none" strokeLinecap="round" />
          <line x1="25" y1="18.5" x2="25" y2="10" stroke="#eab308" strokeWidth="2.2" />
          <line x1="32" y1="20" x2="32" y2="7" stroke="#eab308" strokeWidth="2.4" />
          <line x1="39" y1="18.5" x2="39" y2="10" stroke="#eab308" strokeWidth="2.2" />
          <polygon points="25,6.5 22.8,11 27.2,11" fill="#facc15" />
          <polygon points="32,3.5 29.4,9 34.6,9" fill="#facc15" />
          <polygon points="39,6.5 36.8,11 41.2,11" fill="#facc15" />

          {/* Eyes & tiny grumpy snout */}
          <circle cx="28.3" cy="23.5" r="1.7" fill="#1e293b" />
          <circle cx="35.7" cy="23.5" r="1.7" fill="#1e293b" />
          <circle cx="28.3" cy="23.2" r="0.7" fill="#e2e8f0" />
          <circle cx="35.7" cy="23.2" r="0.7" fill="#e2e8f0" />
          <polygon points="30.8,26 33.2,26 32,27.6" fill="#0f172a" />
          <path d="M29.8 29.5 L32 28 L34.2 29.5" stroke="#334155" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        </g>
      )}

      {speciesId === 'eikthyrdeer' && (
        <g>
          {/* Sprawling striped purple antlers with glowing cyan tips */}
          <path d="M28 24 C20 19 11 16 7 10" stroke="#6d28d9" strokeWidth="3.4" fill="none" strokeLinecap="round" />
          <path d="M36 24 C44 19 53 16 57 10" stroke="#6d28d9" strokeWidth="3.4" fill="none" strokeLinecap="round" />
          <path d="M23 20 L21 7" stroke="#8b5cf6" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M41 20 L43 7" stroke="#8b5cf6" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M14 15 L12 8" stroke="#4c1d95" strokeWidth="2" strokeLinecap="round" />
          <path d="M50 15 L52 8" stroke="#4c1d95" strokeWidth="2" strokeLinecap="round" />
          {/* Glowing cyan antler flame tips */}
          <polygon points="7,10 4.5,6 10,7.5" fill="#22d3ee" />
          <polygon points="57,10 59.5,6 54,7.5" fill="#22d3ee" />
          <polygon points="21,7 19.5,3 23.5,6.5" fill="#22d3ee" />
          <polygon points="43,7 44.5,3 40.5,6.5" fill="#22d3ee" />
          <polygon points="12,8 10.5,4.5 14,7.5" fill="#22d3ee" />
          <polygon points="52,8 53.5,4.5 50,7.5" fill="#22d3ee" />

          {/* Pointed cream ears with dark insides */}
          <polygon points="22,28 12,24 23,23" fill="#ede8d5" stroke="#4c1d95" strokeWidth="0.9" />
          <polygon points="42,28 52,24 41,23" fill="#ede8d5" stroke="#4c1d95" strokeWidth="0.9" />
          <polygon points="21,26.5 15,24.8 21.5,24.2" fill="#18181b" />
          <polygon points="43,26.5 49,24.8 42.5,24.2" fill="#18181b" />

          {/* Fluffy layered cream chest mane + purple neck mantle */}
          <path d="M21 38 L16 56 L32 60 L48 56 L43 38 Z" fill="#6d28d9" />
          <polygon points="32,59 22,49 26,48 21,41 32,37 43,41 38,48 42,49" fill="#ede8d5" stroke="#a8a29e" strokeWidth="0.8" />
          <polygon points="32,52 25,44 32,40 39,44" fill="#ded7bf" />

          {/* Cream deer head + glowing cyan brow crest & nose */}
          <ellipse cx="32" cy="30" rx="8.5" ry="9" fill="#ede8d5" stroke="#78716c" strokeWidth="0.9" />
          <polygon points="32,26 23,21 26,24 32,28 38,24 41,21" fill="#22d3ee" />
          <circle cx="27.5" cy="28.5" r="1.7" fill="#ef4444" />
          <circle cx="36.5" cy="28.5" r="1.7" fill="#ef4444" />
          <circle cx="32" cy="35" r="2.1" fill="#22d3ee" />
        </g>
      )}

      {speciesId === 'gorirat' && (
        <g>
          {/* Striped monkey tail curling behind */}
          <path d="M44 49 C55 44 57 32 52 24" stroke="#222824" strokeWidth="5.5" fill="none" strokeLinecap="round" />
          <path d="M51 39 L55 37 M53 31 L56 29" stroke="#f1f5f9" strokeWidth="2.5" strokeLinecap="round" />
          <polygon points="52,24 48,18 53,20 58,17 55,25" fill="#222824" />

          {/* Pointed ears with white tips & red insides */}
          <polygon points="19,31 9,20 22,25" fill="#222824" stroke="#0f172a" strokeWidth="0.9" />
          <polygon points="9,20 14,21 12,24" fill="#f1f5f9" />
          <polygon points="18,29 12.5,22.5 20.5,26" fill="#dc2626" />
          <polygon points="45,31 55,20 42,25" fill="#222824" stroke="#0f172a" strokeWidth="0.9" />
          <polygon points="55,20 50,21 52,24" fill="#f1f5f9" />
          <polygon points="46,29 51.5,22.5 43.5,26" fill="#dc2626" />

          {/* Muscular chest & spiky white chest tuft */}
          <path d="M18 42 Q32 36 46 42 L48 56 L16 56 Z" fill="#222824" />
          <polygon points="32,53 23,43 27,42 25,37 32,39 39,37 37,42 41,43" fill="#f1f5f9" />

          {/* Big striped forearm & fist */}
          <path d="M16 44 L14 54 L23 54 L24 44 Z" fill="#222824" />
          <line x1="15" y1="47" x2="23" y2="47" stroke="#f1f5f9" strokeWidth="2" />
          <circle cx="19" cy="54" r="4.5" fill="#f1f5f9" stroke="#475569" strokeWidth="0.8" />
          <path d="M40 44 L41 54 L50 54 L48 44 Z" fill="#222824" />
          <line x1="41" y1="47" x2="49" y2="47" stroke="#f1f5f9" strokeWidth="2" />
          <circle cx="45" cy="54" r="4.5" fill="#f1f5f9" stroke="#475569" strokeWidth="0.8" />

          {/* Tall spiky black-charcoal hair crown */}
          <polygon points="32,5 25,18 18,11 21,23 15,24 22,31 42,31 49,24 43,23 46,11 39,18" fill="#222824" stroke="#0f172a" strokeWidth="1" />

          {/* White muzzle & fierce brow */}
          <ellipse cx="32" cy="33" rx="9" ry="7.5" fill="#e2e8f0" stroke="#334155" strokeWidth="0.8" />
          <polygon points="22,27 32,30 42,27 38,24 26,24" fill="#222824" />
          {/* Glowing red-yellow eyes */}
          <polygon points="24.5,28 29.5,29.5 28.5,31.5 24,30" fill="#ef4444" />
          <circle cx="27" cy="29.8" r="1" fill="#facc15" />
          <polygon points="39.5,28 34.5,29.5 35.5,31.5 40,30" fill="#ef4444" />
          <circle cx="37" cy="29.8" r="1" fill="#facc15" />
          {/* Dark nose & scowl */}
          <ellipse cx="32" cy="33.2" rx="2.1" ry="1.2" fill="#0f172a" />
          <path d="M28.5 36.2 L30 35.2 L34 35.2 L35.5 36.2" stroke="#0f172a" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        </g>
      )}

      {speciesId === 'lamball' && (
        <g>
          <circle cx="32" cy="36" r="20" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.2" />
          <circle cx="18" cy="28" r="7" fill="#f8fafc" />
          <circle cx="46" cy="28" r="7" fill="#f8fafc" />
          <circle cx="32" cy="18" r="7.5" fill="#f8fafc" />
          <polygon points="22,18 19,9 26,15" fill="#eab308" />
          <polygon points="42,18 45,9 38,15" fill="#eab308" />
          <ellipse cx="14" cy="28" rx="6" ry="3.2" transform="rotate(-18 14 28)" fill="#5b5368" />
          <ellipse cx="50" cy="28" rx="6" ry="3.2" transform="rotate(18 50 28)" fill="#5b5368" />
          <ellipse cx="32" cy="30" rx="11" ry="9" fill="#5b5368" />
          <circle cx="27.5" cy="28" r="2.2" fill="#facc15" />
          <circle cx="36.5" cy="28" r="2.2" fill="#facc15" />
          <path d="M29 33 Q32 36 35 33" stroke="#fb7185" strokeWidth="2" fill="none" strokeLinecap="round" />
          <polygon points="32,42 29,46 32,50 35,46" fill="#eab308" />
          <polygon points="32,51 30,53.5 32,56 34,53.5" fill="#eab308" />
        </g>
      )}

      {speciesId === 'foxparks' && (
        <g>
          <path d="M42 46 C56 40 58 18 46 12 C40 16 40 30 42 46 Z" fill="#f97316" />
          <path d="M46 28 C53 23 53 14 47 10 C43 13 43 22 46 28 Z" fill="#fde047" />
          <polygon points="21,25 14,7 28,18" fill="#f97316" stroke="#7c2d12" strokeWidth="0.9" />
          <polygon points="43,25 50,7 36,18" fill="#f97316" stroke="#7c2d12" strokeWidth="0.9" />
          <polygon points="15.5,11 14,7 19,10" fill="#451a03" />
          <polygon points="48.5,11 50,7 45,10" fill="#451a03" />
          <ellipse cx="32" cy="46" rx="10" ry="8" fill="#fef3c7" />
          <ellipse cx="32" cy="31" rx="13" ry="11" fill="#f97316" />
          <circle cx="26.5" cy="29" r="2.5" fill="#ffffff" />
          <circle cx="37.5" cy="29" r="2.5" fill="#ffffff" />
          <circle cx="27" cy="29" r="1.4" fill="#ea580c" />
          <circle cx="37" cy="29" r="1.4" fill="#ea580c" />
          <circle cx="32" cy="35" r="1.8" fill="#451a03" />
        </g>
      )}

      {(speciesId === 'tanzee' || speciesId === 'tanzee_ignis') && (
        <g>
          <circle cx="15" cy="29" r="7" fill={speciesId === 'tanzee' ? '#22c55e' : '#f59e0b'} />
          <circle cx="15" cy="29" r="4.2" fill="#facc15" />
          <circle cx="49" cy="29" r="7" fill={speciesId === 'tanzee' ? '#22c55e' : '#f59e0b'} />
          <circle cx="49" cy="29" r="4.2" fill="#facc15" />
          <polygon points="32,7 26,18 32,16 38,18" fill={speciesId === 'tanzee' ? '#0d9488' : '#ef4444'} />
          <circle cx="32" cy="30" r="13.5" fill={speciesId === 'tanzee' ? '#22c55e' : '#f59e0b'} />
          <ellipse cx="32" cy="35" rx="9" ry="6" fill="#fef3c7" />
          <circle cx="26.5" cy="28" r="3" fill="#0f172a" />
          <circle cx="37.5" cy="28" r="3" fill="#0f172a" />
          <circle cx="26" cy="27.5" r="1.3" fill="#38bdf8" />
          <circle cx="37" cy="27.5" r="1.3" fill="#38bdf8" />
          <path d="M27 36 Q32 40 37 36" stroke="#7c2d12" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <rect x="14" y="45" width="36" height="5" rx="1.5" fill="#1e293b" />
          <rect x="12" y="44" width="10" height="6" rx="1" fill="#92400e" />
        </g>
      )}

      {speciesId === 'fenglope' && (
        <g>
          <path d="M26 24 C20 12 30 6 38 14 C46 10 54 16 48 26" fill="#e2e8f0" stroke="#93c5fd" strokeWidth="1" />
          <polygon points="22,26 11,22 23,21" fill="#4c4f9c" />
          <polygon points="42,26 53,22 41,21" fill="#4c4f9c" />
          <path d="M20 42 C24 35 40 35 44 42 L48 56 L16 56 Z" fill="#e2e8f0" />
          <ellipse cx="32" cy="30" rx="9.5" ry="10.5" fill="#4c4f9c" />
          <circle cx="27.5" cy="28.5" r="2" fill="#ef4444" />
          <circle cx="36.5" cy="28.5" r="2" fill="#ef4444" />
        </g>
      )}

      {speciesId === 'kingpaca_cryst' && (
        <g>
          <polygon points="32,4 28,15 36,15" fill="#7dd3fc" />
          <polygon points="22,8 20,16 26,15" fill="#38bdf8" />
          <polygon points="42,8 44,16 38,15" fill="#38bdf8" />
          <ellipse cx="32" cy="40" rx="15" ry="15" fill="#f0f9ff" stroke="#7dd3fc" strokeWidth="1.2" />
          <ellipse cx="32" cy="26" rx="9.5" ry="9" fill="#f0f9ff" />
          <circle cx="28" cy="25" r="2" fill="#38bdf8" />
          <circle cx="36" cy="25" r="2" fill="#38bdf8" />
        </g>
      )}

      {(speciesId === 'demon_eye' || speciesId === 'eye_of_cthulhu') && (
        <g>
          <path d="M16 46 L10 56 M24 48 L20 58 M40 48 L44 58" stroke="#dc2626" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="32" cy="31" r="18" fill="#f8fafc" stroke="#dc2626" strokeWidth="1.6" />
          <circle cx="32" cy="31" r="9.5" fill={speciesId === 'eye_of_cthulhu' ? '#06b6d4' : '#0284c7'} />
          <circle cx="32" cy="31" r="4.5" fill="#0f172a" />
          <circle cx="29" cy="28" r="2" fill="#ffffff" />
        </g>
      )}

      {speciesId === 'enchanted_sword' && (
        <g transform="rotate(20 32 32)">
          <polygon points="32,6 26,16 28,42 36,42 38,16" fill="#38bdf8" stroke="#0f172a" strokeWidth="1" />
          <rect x="20" y="40" width="24" height="5" rx="2" fill="#eab308" />
          <rect x="29.5" y="45" width="5" height="10" rx="1" fill="#eab308" />
          <circle cx="32" cy="42.5" r="3" fill="#a855f7" />
        </g>
      )}

      {(speciesId === 'red_slime' ||
        speciesId === 'blue_slime' ||
        speciesId === 'green_slime' ||
        speciesId === 'purple_slime' ||
        speciesId === 'illuminant_slime' ||
        speciesId === 'rainbow_slime' ||
        speciesId === 'gumoss') && (
        <g>
          <path
            d="M12 44 C12 22 52 22 52 44 C52 51 44 53 32 53 C20 53 12 51 12 44 Z"
            fill={PAL_SPECIES[speciesId].primaryColor}
            stroke="#0f172a"
            strokeWidth="1.1"
          />
          <ellipse cx="25" cy="31" rx="5" ry="2.5" fill="#ffffff" opacity="0.45" />
          <circle cx="25" cy="39" r="2.2" fill="#0f172a" />
          <circle cx="39" cy="39" r="2.2" fill="#0f172a" />
          {speciesId === 'gumoss' && (
            <g>
              <path d="M18 26 C22 16 42 16 46 26 Z" fill="#78350f" />
              <ellipse cx="32" cy="44" rx="3" ry="2.2" fill="#fb7185" />
            </g>
          )}
        </g>
      )}

      {(speciesId === 'sibelyx_primo' || speciesId === 'sibelyx') && (
        <g>
          {/* Wide-brimmed hat + twin ribbon ears */}
          <path d="M24 18 L19 7 L28 14 Z" fill="#f8fafc" stroke={speciesId === 'sibelyx_primo' ? '#ca8a04' : '#0284c7'} strokeWidth="1.2" />
          <path d="M40 18 L45 7 L36 14 Z" fill="#f8fafc" stroke={speciesId === 'sibelyx_primo' ? '#ca8a04' : '#0284c7'} strokeWidth="1.2" />
          <ellipse cx="32" cy="21" rx="25" ry="7" fill="#f8fafc" stroke={speciesId === 'sibelyx_primo' ? '#ca8a04' : '#0284c7'} strokeWidth="1.4" />
          <ellipse cx="32" cy="21" rx="17" ry="4" fill="none" stroke={speciesId === 'sibelyx_primo' ? '#eab308' : '#38bdf8'} strokeWidth="1.2" />
          {/* Flowing wing-sleeves */}
          <path d="M22 36 L6 46 L11 54 L25 45 Z" fill="#f8fafc" stroke={speciesId === 'sibelyx_primo' ? '#ca8a04' : '#0284c7'} strokeWidth="1.2" />
          <path d="M42 36 L58 46 L53 54 L39 45 Z" fill="#f8fafc" stroke={speciesId === 'sibelyx_primo' ? '#ca8a04' : '#0284c7'} strokeWidth="1.2" />
          {/* Porcelain body + collar */}
          <ellipse cx="32" cy="48" rx="9" ry="10" fill="#f8fafc" stroke={speciesId === 'sibelyx_primo' ? '#ca8a04' : '#0284c7'} strokeWidth="1.1" />
          <ellipse cx="32" cy="34" rx="10" ry="4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.9" />
          <circle cx="32" cy="28" r="7" fill="#f8fafc" />
          <circle cx="29" cy="28" r="1.8" fill="#2dd4bf" />
          <circle cx="35" cy="28" r="1.8" fill="#2dd4bf" />
        </g>
      )}

      {speciesId === 'anubis' && (
        <g>
          <polygon points="22,26 16,6 29,20" fill="#1e1b18" stroke="#eab308" strokeWidth="1" />
          <polygon points="42,26 48,6 35,20" fill="#1e1b18" stroke="#eab308" strokeWidth="1" />
          <path d="M18 42 L46 42 L42 56 L22 56 Z" fill="#eab308" stroke="#2dd4bf" strokeWidth="1.2" />
          <ellipse cx="32" cy="30" rx="11" ry="10" fill="#1e1b18" />
          <ellipse cx="32" cy="35" rx="6" ry="4" fill="#d97706" />
          <circle cx="32" cy="22" r="2.2" fill="#eab308" />
          <circle cx="27.5" cy="29" r="2" fill="#38bdf8" />
          <circle cx="36.5" cy="29" r="2" fill="#38bdf8" />
        </g>
      )}

      {speciesId === 'grizzbolt' && (
        <g>
          <polygon points="18,22 14,8 25,17" fill="#1e293b" />
          <polygon points="46,22 50,8 39,17" fill="#1e293b" />
          <ellipse cx="32" cy="40" rx="16" ry="15" fill="#facc15" stroke="#0f172a" strokeWidth="1" />
          <ellipse cx="32" cy="46" rx="10" ry="8" fill="#f8fafc" />
          <polygon points="34,38 28,46 33,46 29,54 37,44 32,44" fill="#1e293b" />
          <circle cx="26" cy="29" r="2.5" fill="#ffffff" stroke="#0f172a" strokeWidth="1" />
          <circle cx="38" cy="29" r="2.5" fill="#ffffff" stroke="#0f172a" strokeWidth="1" />
          <path d="M25 35 Q32 39 39 35" stroke="#0f172a" strokeWidth="2" fill="none" strokeLinecap="round" />
        </g>
      )}

      {speciesId === 'mammorest' && (
        <g>
          <path d="M14 34 C14 14 50 14 50 34 Z" fill="#22c55e" stroke="#15803d" strokeWidth="1.2" />
          <ellipse cx="32" cy="40" rx="14" ry="12" fill="#5c4d3c" />
          <path d="M22 44 Q14 48 16 36" stroke="#f8fafc" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <path d="M42 44 Q50 48 48 36" stroke="#f8fafc" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <circle cx="26" cy="36" r="2.2" fill="#f59e0b" />
          <circle cx="38" cy="36" r="2.2" fill="#f59e0b" />
        </g>
      )}

      {(speciesId === 'fuack' || speciesId === 'fuack_ignis') && (
        <g>
          {(() => {
            const isIgnis = speciesId === 'fuack_ignis';
            const bodyCol = isIgnis ? '#f97316' : '#2ea8e6';
            const darkCol = isIgnis ? '#c2410c' : '#1479b8';
            const wingTip = isIgnis ? '#fef3c7' : '#f8fafc';
            const billCol = isIgnis ? '#facc15' : '#f5b82e';
            const billShade = isIgnis ? '#ca8a04' : '#d98a16';
            const tailCol = isIgnis ? '#431407' : '#1e353d';
            const eyeArc = expression === 'happy' || expression === 'eating';
            const isSleeping = expression === 'sleeping';
            const isSad = expression === 'sad';
            const isAngry = expression === 'angry' || expression === 'charging';
            const isKo = expression === 'ko';
            const isDizzy = expression === 'dizzy';
            const isHurt = expression === 'hurt';
            const isTired = expression === 'tired' || expression === 'hungry';
            const billOpen = expression === 'happy' || expression === 'eating' || expression === 'sad' || expression === 'hurt';

            return (
              <g>
                {/* Flat Platypus Tail peeking behind left-bottom */}
                <ellipse cx="17" cy="49" rx="9.5" ry="4" transform="rotate(-14 17 49)" fill={tailCol} stroke="#0f172a" strokeWidth="0.9" />

                {/* White-tipped Wing Ears */}
                <path d="M19 25 L8 10 L13 8 L23 19 Z" fill={bodyCol} stroke={darkCol} strokeWidth="0.9" />
                <polygon points="8,10 13,8 15,13 10.5,14.5" fill={wingTip} />
                <path d="M13 22 L7 16 L12 16 Z" fill={bodyCol} />
                <path d="M45 25 L56 10 L51 8 L41 19 Z" fill={bodyCol} stroke={darkCol} strokeWidth="0.9" />
                <polygon points="56,10 51,8 49,13 53.5,14.5" fill={wingTip} />
                <path d="M51 22 L57 16 L52 16 Z" fill={bodyCol} />

                {/* 3-Spike Crest on Crown */}
                <polygon points="32,4 28,15 36,15" fill={bodyCol} stroke={darkCol} strokeWidth="0.8" />
                <polygon points="27,7 25,16 30,15" fill={bodyCol} />
                <polygon points="37,7 39,16 34,15" fill={bodyCol} />

                {/* Cheek Spikes */}
                <polygon points="18,30 11,29 18,33" fill={bodyCol} stroke={darkCol} strokeWidth="0.7" />
                <polygon points="46,30 53,29 46,33" fill={bodyCol} stroke={darkCol} strokeWidth="0.7" />

                {/* Orange 3-toe Webbed Feet */}
                <polygon points="21,54 29,54 27,58 23,58 19,57" fill={billCol} stroke="#92400e" strokeWidth="0.7" />
                <polygon points="35,54 43,54 45,57 41,58 37,58" fill={billCol} stroke="#92400e" strokeWidth="0.7" />

                {/* Pear-shaped Body + Flippers + White Belly */}
                <ellipse cx="32" cy="46" rx="11.5" ry="10.5" fill={bodyCol} stroke={darkCol} strokeWidth="0.9" />
                <ellipse cx="19" cy="45" rx="3.2" ry="6" transform="rotate(24 19 45)" fill={bodyCol} stroke={darkCol} strokeWidth="0.8" />
                <ellipse cx="45" cy="45" rx="3.2" ry="6" transform="rotate(-24 45 45)" fill={bodyCol} stroke={darkCol} strokeWidth="0.8" />
                <ellipse cx="32" cy="47.5" rx="7.2" ry="7.8" fill="#f8fafc" />

                {/* 6-Puff White Neck Collar */}
                <circle cx="21" cy="36.5" r="3.4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.6" />
                <circle cx="25.5" cy="37.8" r="3.7" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.6" />
                <circle cx="30" cy="38.5" r="3.9" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.6" />
                <circle cx="34.5" cy="38.5" r="3.9" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.6" />
                <circle cx="39" cy="37.8" r="3.7" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.6" />
                <circle cx="43" cy="36.5" r="3.4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.6" />

                {/* Large Round Chibi Head */}
                <ellipse cx="32" cy="25.5" rx="14.2" ry="12.2" fill={bodyCol} stroke={darkCol} strokeWidth="0.9" />

                {/* Eyes per Expression */}
                {eyeArc ? (
                  <g>
                    <path d="M21.5 24.5 Q25 19.5 28.5 24.5" stroke="#0f172a" strokeWidth="2.2" fill="none" strokeLinecap="round" />
                    <path d="M35.5 24.5 Q39 19.5 42.5 24.5" stroke="#0f172a" strokeWidth="2.2" fill="none" strokeLinecap="round" />
                    <ellipse cx="19.5" cy="27.5" rx="2.4" ry="1.3" fill="#fb7185" opacity="0.7" />
                    <ellipse cx="44.5" cy="27.5" rx="2.4" ry="1.3" fill="#fb7185" opacity="0.7" />
                  </g>
                ) : isSleeping ? (
                  <g>
                    <path d="M21.5 23.5 Q25 27 28.5 23.5" stroke="#0f172a" strokeWidth="2" fill="none" strokeLinecap="round" />
                    <path d="M35.5 23.5 Q39 27 42.5 23.5" stroke="#0f172a" strokeWidth="2" fill="none" strokeLinecap="round" />
                    <text x="46" y="15" fill="#bae6fd" fontSize="8" fontWeight="bold">Z</text>
                  </g>
                ) : isKo ? (
                  <g>
                    <path d="M22.5 21.5 L27.5 26.5 M27.5 21.5 L22.5 26.5" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
                    <path d="M36.5 21.5 L41.5 26.5 M41.5 21.5 L36.5 26.5" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
                  </g>
                ) : isHurt ? (
                  <g>
                    <path d="M22 22 L28 24.5 L22 27" stroke="#0f172a" strokeWidth="2" fill="none" strokeLinecap="round" />
                    <path d="M42 22 L36 24.5 L42 27" stroke="#0f172a" strokeWidth="2" fill="none" strokeLinecap="round" />
                  </g>
                ) : isDizzy ? (
                  <g>
                    <circle cx="25" cy="24" r="3.4" fill="#f8fafc" stroke="#0f172a" strokeWidth="1" />
                    <circle cx="39" cy="24" r="3.4" fill="#f8fafc" stroke="#0f172a" strokeWidth="1" />
                    <path d="M23.5 24 C24.5 22.5 26.5 22.5 26.5 24 C26.5 25.2 24.5 25.2 24.5 24" stroke="#0f172a" strokeWidth="1.2" fill="none" />
                    <path d="M37.5 24 C38.5 22.5 40.5 22.5 40.5 24 C40.5 25.2 38.5 25.2 38.5 24" stroke="#0f172a" strokeWidth="1.2" fill="none" />
                    <ellipse cx="32" cy="8.5" rx="10" ry="2.4" fill="none" stroke="#facc15" strokeWidth="1.2" strokeDasharray="3 2" />
                  </g>
                ) : (
                  <g>
                    {/* Crisp White Sclera + Deep Cyan/Cobalt Anime Iris */}
                    <ellipse cx="25.2" cy="23.8" rx="3.1" ry={isTired ? 2.2 : 3.7} fill="#ffffff" stroke="#0f172a" strokeWidth="0.9" />
                    <ellipse cx="38.8" cy="23.8" rx="3.1" ry={isTired ? 2.2 : 3.7} fill="#ffffff" stroke="#0f172a" strokeWidth="0.9" />
                    <ellipse cx="25.4" cy="24.2" rx="2.1" ry={isTired ? 1.5 : 2.6} fill={isIgnis ? '#ea580c' : '#0284c7'} />
                    <ellipse cx="38.6" cy="24.2" rx="2.1" ry={isTired ? 1.5 : 2.6} fill={isIgnis ? '#ea580c' : '#0284c7'} />
                    <circle cx="25.4" cy="24.3" r="1.2" fill="#0f172a" />
                    <circle cx="38.6" cy="24.3" r="1.2" fill="#0f172a" />
                    <circle cx="24.5" cy="22.4" r="1" fill="#ffffff" />
                    <circle cx="37.7" cy="22.4" r="1" fill="#ffffff" />

                    {/* Expressive Brows */}
                    {isAngry && (
                      <>
                        <line x1="21" y1="19.5" x2="29" y2="22" stroke="#0f172a" strokeWidth="1.9" strokeLinecap="round" />
                        <line x1="43" y1="19.5" x2="35" y2="22" stroke="#0f172a" strokeWidth="1.9" strokeLinecap="round" />
                      </>
                    )}
                    {isSad && (
                      <>
                        <line x1="21" y1="21.5" x2="28.5" y2="19" stroke="#0f172a" strokeWidth="1.6" strokeLinecap="round" />
                        <line x1="43" y1="21.5" x2="35.5" y2="19" stroke="#0f172a" strokeWidth="1.6" strokeLinecap="round" />
                        <ellipse cx="22.5" cy="27.2" rx="1.6" ry="2.2" fill="#f0f9ff" />
                        <ellipse cx="41.5" cy="27.2" rx="1.6" ry="2.2" fill="#f0f9ff" />
                      </>
                    )}
                    {isTired && (
                      <>
                        <line x1="21.5" y1="22.2" x2="29" y2="22.2" stroke={bodyCol} strokeWidth="2.2" />
                        <line x1="35" y1="22.2" x2="42.5" y2="22.2" stroke={bodyCol} strokeWidth="2.2" />
                      </>
                    )}
                    {expression === 'idle' && (
                      <>
                        <line x1="21.5" y1="20" x2="28.5" y2="21.6" stroke="#0f172a" strokeWidth="1.4" strokeLinecap="round" />
                        <line x1="42.5" y1="20" x2="35.5" y2="21.6" stroke="#0f172a" strokeWidth="1.4" strokeLinecap="round" />
                      </>
                    )}
                    {expression === 'proud' && (
                      <>
                        <ellipse cx="19.5" cy="27.5" rx="2.2" ry="1.2" fill="#fb7185" opacity="0.6" />
                        <ellipse cx="44.5" cy="27.5" rx="2.2" ry="1.2" fill="#fb7185" opacity="0.6" />
                        <polygon points="50,9 51.5,13 55.5,13.5 52.5,16 53.5,19.5 50,17.5 46.5,19.5 47.5,16 44.5,13.5 48.5,13" fill="#facc15" />
                      </>
                    )}
                  </g>
                )}

                {/* Articulated Upper + Lower Golden Duck Bill */}
                {billOpen && (
                  <ellipse cx="32" cy="31.5" rx="6.6" ry="3.2" fill={billShade} stroke="#92400e" strokeWidth="0.8" />
                )}
                <ellipse cx="32" cy="29.5" rx="8.6" ry="4.4" fill={billCol} stroke="#b45309" strokeWidth="0.9" />
                <ellipse cx="32" cy="28.2" rx="5.8" ry="2.2" fill="#fde047" opacity="0.45" />
                {expression === 'charging' && (
                  <circle cx="32" cy="32" r="27" fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeDasharray="4 3" />
                )}
              </g>
            );
          })()}
        </g>
      )}

      {speciesId === 'lapure' && (
        <g>
          <path d="M22 28 C10 22 6 38 14 44" stroke="#38bdf8" strokeWidth="6" fill="none" strokeLinecap="round" />
          <path d="M42 28 C54 22 58 38 50 44" stroke="#38bdf8" strokeWidth="6" fill="none" strokeLinecap="round" />
          <circle cx="32" cy="32" r="13" fill="#f8fafc" stroke="#bae6fd" strokeWidth="1.2" />
          <circle cx="32" cy="23" r="3.2" fill="#2dd4bf" />
          <circle cx="27" cy="32" r="2.6" fill="#10b981" />
          <circle cx="37" cy="32" r="2.6" fill="#10b981" />
        </g>
      )}

      {speciesId === 'sky_dragon' && (
        <g>
          {/* Broad Sky Wyrm Wings */}
          <path
            d="M27 33 L7 14 L5 29 L14 35 L25 38 Z"
            fill="#0284c7"
            stroke="#0f172a"
            strokeWidth="1.2"
          />
          <path
            d="M37 33 L57 14 L59 29 L50 35 L39 38 Z"
            fill="#0284c7"
            stroke="#0f172a"
            strokeWidth="1.2"
          />
          <path d="M24 31 L11 20 L16 33 Z" fill="#7dd3fc" opacity="0.65" />
          <path d="M40 31 L53 20 L48 33 Z" fill="#7dd3fc" opacity="0.65" />
          {/* Tail & Aerodynamic Body */}
          <path d="M28 45 L32 58 L36 45 Z" fill="#0369a1" stroke="#0f172a" strokeWidth="1" />
          <ellipse cx="32" cy="39" rx="9" ry="12" fill="#0ea5e9" stroke="#0f172a" strokeWidth="1.2" />
          <ellipse cx="32" cy="40" rx="5.2" ry="8.5" fill="#e0f2fe" />
          {/* Horned Dragon Head */}
          <polygon points="26,18 20,7 29,15" fill="#fbbf24" stroke="#0f172a" strokeWidth="0.9" />
          <polygon points="38,18 44,7 35,15" fill="#fbbf24" stroke="#0f172a" strokeWidth="0.9" />
          <polygon points="32,10 29,17 35,17" fill="#38bdf8" />
          <ellipse cx="32" cy="23" rx="9.5" ry="8.5" fill="#0ea5e9" stroke="#0f172a" strokeWidth="1.2" />
          <ellipse cx="32" cy="26" rx="5.5" ry="4" fill="#bae6fd" />
          {/* Golden Eyes */}
          <ellipse cx="27.8" cy="22" rx="2.1" ry="2.5" fill="#fef08a" stroke="#0f172a" strokeWidth="0.8" />
          <ellipse cx="36.2" cy="22" rx="2.1" ry="2.5" fill="#fef08a" stroke="#0f172a" strokeWidth="0.8" />
          <circle cx="28" cy="22.2" r="1" fill="#0f172a" />
          <circle cx="36" cy="22.2" r="1" fill="#0f172a" />
        </g>
      )}

      {speciesId === 'dinossom' && (
        <g>
          {/* Tail & Rounded Leaf Body */}
          <path d="M16 44 Q9 42 13 35 L25 36 Z" fill="#65a30d" stroke="#14532d" strokeWidth="1.2" />
          <ellipse cx="30" cy="40" rx="13" ry="12" fill="#84cc16" stroke="#14532d" strokeWidth="1.3" />
          <ellipse cx="30" cy="42" rx="7.5" ry="7.5" fill="#fef08a" />
          {/* Blossom Neck Collar */}
          <circle cx="24" cy="28" r="5" fill="#f472b6" stroke="#831843" strokeWidth="1" />
          <circle cx="32" cy="27" r="5.5" fill="#fb7185" stroke="#831843" strokeWidth="1" />
          <circle cx="40" cy="28" r="5" fill="#f472b6" stroke="#831843" strokeWidth="1" />
          <circle cx="32" cy="27" r="2.2" fill="#fde047" />
          {/* Long Neck & Dino Head */}
          <rect x="27" y="16" width="10" height="12" rx="4" fill="#a3e635" stroke="#14532d" strokeWidth="1.1" />
          <ellipse cx="34" cy="17" rx="9" ry="7" fill="#a3e635" stroke="#14532d" strokeWidth="1.3" />
          <polygon points="29,11 32,5 35,11" fill="#ec4899" />
          <circle cx="31" cy="16.5" r="2" fill="#ef4444" />
          <circle cx="37.5" cy="16.5" r="2" fill="#ef4444" />
          <circle cx="31.2" cy="16.3" r="0.8" fill="#0f172a" />
          <circle cx="37.7" cy="16.3" r="0.8" fill="#0f172a" />
        </g>
      )}

      {speciesId === 'ragnahawk' && (
        <g>
          {/* Blazing Wing Plumes */}
          <path d="M27 32 L5 13 L8 28 L17 34 L25 36 Z" fill="#dc2626" stroke="#450a0a" strokeWidth="1.2" />
          <path d="M37 32 L59 13 L56 28 L47 34 L39 36 Z" fill="#dc2626" stroke="#450a0a" strokeWidth="1.2" />
          <path d="M22 30 L9 18 L15 31 Z" fill="#f97316" />
          <path d="M42 30 L55 18 L49 31 Z" fill="#f97316" />
          {/* Tail Feathers */}
          <polygon points="26,46 32,59 38,46" fill="#f97316" stroke="#450a0a" strokeWidth="1" />
          {/* Crimson Raptor Torso & Head */}
          <ellipse cx="32" cy="38" rx="9.5" ry="12" fill="#b91c1c" stroke="#450a0a" strokeWidth="1.3" />
          <ellipse cx="32" cy="40" rx="5.5" ry="8" fill="#fb923c" />
          <polygon points="32,7 26,17 38,17" fill="#fde047" />
          <ellipse cx="32" cy="22" rx="8.5" ry="7.5" fill="#dc2626" stroke="#450a0a" strokeWidth="1.2" />
          <polygon points="32,24 28,28 32,33 36,28" fill="#fde047" stroke="#92400e" strokeWidth="0.9" />
          <circle cx="28" cy="21" r="1.9" fill="#fef08a" />
          <circle cx="36" cy="21" r="1.9" fill="#fef08a" />
          <circle cx="28" cy="21" r="0.8" fill="#0f172a" />
          <circle cx="36" cy="21" r="0.8" fill="#0f172a" />
        </g>
      )}

      {speciesId === 'jormuntide' && (
        <g>
          {/* Ocean Fin Wings */}
          <path d="M26 33 L5 15 L8 31 L18 37 Z" fill="#0f3d5e" stroke="#082f49" strokeWidth="1.2" />
          <path d="M38 33 L59 15 L56 31 L46 37 Z" fill="#0f3d5e" stroke="#082f49" strokeWidth="1.2" />
          <path d="M22 30 L10 20 L16 33 Z" fill="#38bdf8" />
          <path d="M42 30 L54 20 L48 33 Z" fill="#38bdf8" />
          {/* Serpentine Body & Cream Segmented Belly */}
          <path d="M27 45 L32 58 L37 45 Z" fill="#0f3d5e" stroke="#082f49" strokeWidth="1" />
          <ellipse cx="32" cy="39" rx="9" ry="12" fill="#0f3d5e" stroke="#082f49" strokeWidth="1.3" />
          <ellipse cx="32" cy="40" rx="5.2" ry="8.5" fill="#f8fafc" />
          <line x1="27.5" y1="36" x2="36.5" y2="36" stroke="#cbd5e1" strokeWidth="0.9" />
          <line x1="27" y1="41" x2="37" y2="41" stroke="#cbd5e1" strokeWidth="0.9" />
          {/* Aquatic Crest & Long White Whiskers */}
          <polygon points="25,18 18,6 29,15" fill="#38bdf8" stroke="#082f49" strokeWidth="0.9" />
          <polygon points="39,18 46,6 35,15" fill="#38bdf8" stroke="#082f49" strokeWidth="0.9" />
          <polygon points="32,7 28.5,16 32,21 35.5,16" fill="#facc15" stroke="#854d0e" strokeWidth="0.7" />
          <ellipse cx="32" cy="23" rx="9.5" ry="8.2" fill="#0f3d5e" stroke="#082f49" strokeWidth="1.2" />
          <path d="M24 25 Q14 21 9 28" stroke="#f8fafc" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <path d="M40 25 Q50 21 55 28" stroke="#f8fafc" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <circle cx="27.8" cy="22" r="2.1" fill="#ef4444" />
          <circle cx="36.2" cy="22" r="2.1" fill="#ef4444" />
          <circle cx="28" cy="22" r="0.9" fill="#0f172a" />
          <circle cx="36" cy="22" r="0.9" fill="#0f172a" />
        </g>
      )}

      {speciesId === 'jormuntide_ignis' && (
        <g>
          {/* Magma Fin Wings */}
          <path d="M26 33 L6 14 L8 30 L18 36 Z" fill="#991b1b" stroke="#450a0a" strokeWidth="1.2" />
          <path d="M38 33 L58 14 L56 30 L46 36 Z" fill="#991b1b" stroke="#450a0a" strokeWidth="1.2" />
          <path d="M22 30 L11 20 L17 32 Z" fill="#f97316" />
          <path d="M42 30 L53 20 L47 32 Z" fill="#f97316" />
          {/* Serpentine Lava Body */}
          <path d="M27 45 L32 58 L37 45 Z" fill="#ea580c" stroke="#450a0a" strokeWidth="1" />
          <ellipse cx="32" cy="39" rx="9" ry="12" fill="#b91c1c" stroke="#450a0a" strokeWidth="1.3" />
          <ellipse cx="32" cy="40" rx="5" ry="8.5" fill="#fdba74" />
          {/* Blazing Dragon Horns */}
          <polygon points="25,18 18,6 29,15" fill="#f97316" stroke="#450a0a" strokeWidth="0.9" />
          <polygon points="39,18 46,6 35,15" fill="#f97316" stroke="#450a0a" strokeWidth="0.9" />
          <polygon points="32,9 29,17 35,17" fill="#fde047" />
          <ellipse cx="32" cy="23" rx="9.5" ry="8.2" fill="#dc2626" stroke="#450a0a" strokeWidth="1.2" />
          <circle cx="27.8" cy="22" r="2.1" fill="#fef08a" />
          <circle cx="36.2" cy="22" r="2.1" fill="#fef08a" />
          <circle cx="28" cy="22" r="0.9" fill="#0f172a" />
          <circle cx="36" cy="22" r="0.9" fill="#0f172a" />
        </g>
      )}

      {speciesId === 'blazamut' && (
        <g>
          {/* Magma Flame Mane & Shoulder Armor */}
          <path d="M12 24 L20 10 L32 14 L44 10 L52 24 L46 37 L18 37 Z" fill="#f97316" stroke="#7c2d12" strokeWidth="1.3" />
          <ellipse cx="32" cy="42" rx="14" ry="11" fill="#292524" stroke="#0f172a" strokeWidth="1.4" />
          <path d="M24 37 L32 45 L40 37" stroke="#f97316" strokeWidth="2.8" fill="none" />
          {/* Obsidian Horned Lion Head */}
          <polygon points="22,19 15,7 27,15" fill="#ef4444" stroke="#450a0a" strokeWidth="1" />
          <polygon points="42,19 49,7 37,15" fill="#ef4444" stroke="#450a0a" strokeWidth="1" />
          <ellipse cx="32" cy="25" rx="10" ry="8.8" fill="#44403c" stroke="#0f172a" strokeWidth="1.3" />
          <circle cx="27.5" cy="24" r="2.1" fill="#f97316" />
          <circle cx="36.5" cy="24" r="2.1" fill="#f97316" />
          <circle cx="27.5" cy="24" r="0.8" fill="#fef08a" />
          <circle cx="36.5" cy="24" r="0.8" fill="#fef08a" />
        </g>
      )}

      {speciesId === 'selyne' && (
        <g>
          {/* Luminous Golden Crescent Moon */}
          <path
            d="M14 44 C18 55 46 55 50 42 C42 49 24 49 14 44 Z"
            fill="#facc15"
            stroke="#a16207"
            strokeWidth="1.2"
          />
          {/* Flowing Twilight Skirt & Sleeves */}
          <path d="M20 44 L25 27 L39 27 L44 44 Z" fill="#1e1b4b" stroke="#0f172a" strokeWidth="1.2" />
          <path d="M24 30 L12 37 L18 42 L26 35 Z" fill="#312e81" />
          <path d="M40 30 L52 37 L46 42 L38 35 Z" fill="#312e81" />
          {/* Serene Lunar Veil & Head */}
          <path d="M21 20 Q32 8 43 20 L40 28 L24 28 Z" fill="#f8fafc" stroke="#312e81" strokeWidth="1.1" />
          <circle cx="32" cy="21" r="6.8" fill="#e0e7ff" stroke="#1e1b4b" strokeWidth="1.1" />
          <circle cx="32" cy="14" r="2.2" fill="#facc15" />
          <circle cx="29" cy="21.5" r="1.5" fill="#38bdf8" />
          <circle cx="35" cy="21.5" r="1.5" fill="#38bdf8" />
        </g>
      )}

      {speciesId === 'knocklem' && (
        <g>
          {/* Broad Shielded Shoulders */}
          <polygon points="10,22 21,16 21,42 12,44" fill="#64748b" stroke="#0f172a" strokeWidth="1.4" />
          <polygon points="54,22 43,16 43,42 52,44" fill="#64748b" stroke="#0f172a" strokeWidth="1.4" />
          {/* Armored Torso & Glowing Cyan Core */}
          <rect x="21" y="20" width="22" height="25" rx="3" fill="#475569" stroke="#0f172a" strokeWidth="1.4" />
          <polygon points="32,27 37,33 32,39 27,33" fill="#38bdf8" stroke="#0284c7" strokeWidth="1.2" />
          {/* Crested Visor Helm */}
          <polygon points="32,8 25,21 39,21" fill="#94a3b8" stroke="#0f172a" strokeWidth="1.3" />
          <rect x="27" y="18" width="10" height="3.5" rx="1" fill="#0ea5e9" />
        </g>
      )}

      {speciesId === 'shadow_cat' && (
        <g>
          {/* Tall Golden Loop Tail with Rattle Bead */}
          <path d="M44 45 Q56 41 51 24" fill="none" stroke="#22302d" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M47 43 Q51 39 51.5 34" fill="none" stroke="#d4b468" strokeWidth="2.8" strokeLinecap="round" />
          <ellipse cx="51" cy="17" rx="5.6" ry="8.5" fill="none" stroke="#d4b468" strokeWidth="3.2" />
          <circle cx="51" cy="17.5" r="2.3" fill="#c29f52" />
          {/* Sleek Charcoal-Teal Cat Body & Pierced Gold Collar */}
          <ellipse cx="30" cy="43" rx="11.5" ry="9" fill="#1f2827" stroke="#0f172a" strokeWidth="1.2" />
          <path d="M22 36 Q30 40 38 36 L36 30 Q30 33 24 30 Z" fill="#d4b468" stroke="#785e24" strokeWidth="1.1" />
          <circle cx="26" cy="34.5" r="1.3" fill="#18201f" />
          <circle cx="30" cy="35" r="1.4" fill="#18201f" />
          <circle cx="34" cy="34.5" r="1.3" fill="#18201f" />
          {/* Pointed Ears with Gold Stripes */}
          <polygon points="20,21 15,7 27,15" fill="#1f2827" stroke="#0f172a" strokeWidth="1.1" />
          <polygon points="40,21 45,7 33,15" fill="#1f2827" stroke="#0f172a" strokeWidth="1.1" />
          <line x1="17" y1="12" x2="22" y2="11" stroke="#d4b468" strokeWidth="2" strokeLinecap="round" />
          <line x1="18" y1="15.5" x2="24" y2="14.5" stroke="#d4b468" strokeWidth="2" strokeLinecap="round" />
          <line x1="43" y1="12" x2="38" y2="11" stroke="#d4b468" strokeWidth="2" strokeLinecap="round" />
          <line x1="42" y1="15.5" x2="36" y2="14.5" stroke="#d4b468" strokeWidth="2" strokeLinecap="round" />
          {/* Feline Head & Glowing Emerald Eyes */}
          <ellipse cx="30" cy="23.5" rx="11" ry="9.2" fill="#232d2b" stroke="#0f172a" strokeWidth="1.2" />
          <ellipse cx="25" cy="23.5" rx="2.9" ry="2.4" fill="#22c55e" />
          <ellipse cx="35" cy="23.5" rx="2.9" ry="2.4" fill="#22c55e" />
          <ellipse cx="25.2" cy="23.5" rx="1.1" ry="2" fill="#064e3b" />
          <ellipse cx="34.8" cy="23.5" rx="1.1" ry="2" fill="#064e3b" />
          <circle cx="24.2" cy="22.5" r="0.9" fill="#ffffff" />
          <circle cx="33.8" cy="22.5" r="0.9" fill="#ffffff" />
          <path d="M22 19.5 L26 21 M38 19.5 L34 21" stroke="#d4b468" strokeWidth="1.8" strokeLinecap="round" />
          <polygon points="29,26 31,26 30,27.5" fill="#d4b468" />
        </g>
      )}

      {speciesId === 'gloopie' && (
        <g>
          {/* Violet Mantle Hood & Spotted Tentacle Skirt */}
          <path d="M16 40 C16 29 48 29 48 40 L50 53 Q42 50 38 54 Q32 50 26 54 Q20 50 14 53 Z" fill="#4c3d75" stroke="#1e1b4b" strokeWidth="1.2" />
          <circle cx="22" cy="46" r="2.2" fill="#b49be8" opacity="0.85" />
          <circle cx="32" cy="48" r="2.3" fill="#b49be8" opacity="0.85" />
          <circle cx="42" cy="46" r="2.2" fill="#b49be8" opacity="0.85" />
          {/* Black Collar Choker */}
          <rect x="23" y="34" width="18" height="3.5" rx="1.5" fill="#1e1b2e" />
          {/* Twin Horns */}
          <path d="M22 18 L18 7 L27 15 Z" fill="#9f7aea" stroke="#312e81" strokeWidth="1.1" />
          <path d="M42 18 L46 7 L37 15 Z" fill="#9f7aea" stroke="#312e81" strokeWidth="1.1" />
          {/* White Squid Sprite Head & Purple-Tipped Curled Bangs */}
          <ellipse cx="32" cy="24" rx="11.5" ry="10.2" fill="#f8fafc" stroke="#334155" strokeWidth="1.1" />
          <path d="M18 22 C16 14 27 11 32 13 C37 11 48 14 46 22 C44 26 43 32 45 34 C41 32 40 27 40 21 C36 18 28 18 24 21 C24 27 23 32 19 34 C21 32 20 26 18 22 Z" fill="#f1f5f9" stroke="#64748b" strokeWidth="0.9" />
          <circle cx="20.5" cy="33" r="2.5" fill="#9333ea" />
          <circle cx="43.5" cy="33" r="2.5" fill="#9333ea" />
          {/* Forehead Dots & Droopy Amber-Cyan Eyes */}
          <circle cx="29.5" cy="18.5" r="1.2" fill="#312e81" />
          <circle cx="34.5" cy="18.5" r="1.2" fill="#312e81" />
          <ellipse cx="27" cy="24.5" rx="2.6" ry="3.1" fill="#38bdf8" stroke="#1e293b" strokeWidth="1" />
          <ellipse cx="37" cy="24.5" rx="2.6" ry="3.1" fill="#38bdf8" stroke="#1e293b" strokeWidth="1" />
          <circle cx="27" cy="24.8" r="1.4" fill="#fbbf24" />
          <circle cx="37" cy="24.8" r="1.4" fill="#fbbf24" />
          <circle cx="26.2" cy="23.5" r="0.8" fill="#ffffff" />
          <circle cx="36.2" cy="23.5" r="0.8" fill="#ffffff" />
          <path d="M30 29 Q32 30.5 34 29" stroke="#334155" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        </g>
      )}

      {speciesId === 'vanwyrm' && (
        <g>
          {/* Crimson-lined Wyvern Wings */}
          <path d="M24 34 L5 18 L10 38 L22 40 Z" fill="#dc2626" stroke="#18181b" strokeWidth="1.3" />
          <path d="M40 34 L59 18 L54 38 L42 40 Z" fill="#dc2626" stroke="#18181b" strokeWidth="1.3" />
          {/* Horned Slate Dragon Head & Flame Chest */}
          <polygon points="23,22 16,8 28,17" fill="#f1f5f9" stroke="#18181b" strokeWidth="1" />
          <polygon points="41,22 48,8 36,17" fill="#f1f5f9" stroke="#18181b" strokeWidth="1" />
          <ellipse cx="32" cy="40" rx="11" ry="12" fill="#27272a" stroke="#0f172a" strokeWidth="1.1" />
          <path d="M25 36 Q32 45 39 36 L36 48 Q32 51 28 48 Z" fill="#f97316" />
          <ellipse cx="32" cy="27" rx="10" ry="9" fill="#27272a" stroke="#0f172a" strokeWidth="1.1" />
          <circle cx="27.5" cy="26.5" r="2.2" fill="#fbbf24" />
          <circle cx="36.5" cy="26.5" r="2.2" fill="#fbbf24" />
          <circle cx="27.8" cy="26.5" r="1" fill="#0f172a" />
          <circle cx="36.2" cy="26.5" r="1" fill="#0f172a" />
        </g>
      )}

      {speciesId === 'beakon' && (
        <g>
          {/* Golden & Navy Thunderbird Wings */}
          <path d="M24 33 L4 21 L9 39 L22 41 Z" fill="#facc15" stroke="#1e293b" strokeWidth="1.3" />
          <path d="M40 33 L60 21 L55 39 L42 41 Z" fill="#facc15" stroke="#1e293b" strokeWidth="1.3" />
          <path d="M5 21 L12 24 L10 35 Z" fill="#1e293b" />
          <path d="M59 21 L52 24 L54 35 Z" fill="#1e293b" />
          {/* Cyan Lightning Head Crest */}
          <polygon points="32,6 27,19 37,19" fill="#38bdf8" />
          <polygon points="24,10 25,20 30,19" fill="#facc15" />
          <polygon points="40,10 39,20 34,19" fill="#facc15" />
          <ellipse cx="32" cy="41" rx="11" ry="11" fill="#1e293b" stroke="#0f172a" strokeWidth="1.1" />
          <ellipse cx="32" cy="27" rx="10" ry="9" fill="#facc15" stroke="#0f172a" strokeWidth="1.1" />
          <polygon points="29.5,29.5 34.5,29.5 32,36" fill="#f59e0b" />
          <circle cx="27" cy="26" r="2.2" fill="#22d3ee" />
          <circle cx="37" cy="26" r="2.2" fill="#22d3ee" />
          <circle cx="27" cy="26" r="0.9" fill="#0f172a" />
          <circle cx="37" cy="26" r="0.9" fill="#0f172a" />
        </g>
      )}

      {speciesId === 'lifmunk' && (
        <g>
          {/* Swept Forest Leaf Plume Crest & Squirrel Tail */}
          <path d="M40 48 C54 44 56 26 47 23 C42 26 40 37 40 48 Z" fill="#16a34a" stroke="#14532d" strokeWidth="1" />
          <path d="M32 6 C22 14 23 23 32 23 C41 23 43 13 32 6 Z" fill="#16a34a" stroke="#14532d" strokeWidth="1" />
          <ellipse cx="32" cy="45" rx="9" ry="9" fill="#fef3c7" stroke="#65a30d" strokeWidth="1" />
          <path d="M23 39 Q32 43 41 39 L43 44 Q32 47 21 44 Z" fill="#16a34a" />
          <circle cx="32" cy="29" r="11.5" fill="#84cc16" stroke="#365314" strokeWidth="1.1" />
          <circle cx="27.2" cy="29" r="2.4" fill="#ef4444" />
          <circle cx="36.8" cy="29" r="2.4" fill="#ef4444" />
          <circle cx="26.8" cy="28.3" r="0.9" fill="#ffffff" />
          <circle cx="36.4" cy="28.3" r="0.9" fill="#ffffff" />
          <path d="M30 33.5 Q32 35 34 33.5" stroke="#365314" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        </g>
      )}

      {speciesId === 'mossanda_lux' && (
        <g>
          {/* Spiky Golden Electric Panda Ears & Crown Tuft */}
          <ellipse cx="19" cy="18" rx="5.5" ry="6" fill="#0f172a" stroke="#facc15" strokeWidth="1.2" />
          <ellipse cx="45" cy="18" rx="5.5" ry="6" fill="#0f172a" stroke="#facc15" strokeWidth="1.2" />
          <polygon points="32,4 26,16 38,16" fill="#facc15" stroke="#ca8a04" strokeWidth="1" />
          <polygon points="24,8 27,18 32,14" fill="#fde047" />
          <polygon points="40,8 37,18 32,14" fill="#fde047" />
          {/* Chubby Panda Torso & Shoulder Grenade Pods */}
          <ellipse cx="32" cy="44" rx="14.5" ry="13" fill="#facc15" stroke="#0f172a" strokeWidth="1.2" />
          <ellipse cx="32" cy="45" rx="9" ry="8" fill="#fefce8" />
          <circle cx="17" cy="39" r="4.5" fill="#1e293b" stroke="#38bdf8" strokeWidth="1" />
          <circle cx="47" cy="39" r="4.5" fill="#1e293b" stroke="#38bdf8" strokeWidth="1" />
          {/* Pale Gold/Cream Panda Face & Dark Eye Patches */}
          <ellipse cx="32" cy="27" rx="13.5" ry="11.5" fill="#facc15" stroke="#0f172a" strokeWidth="1.2" />
          <ellipse cx="32" cy="29.5" rx="10.5" ry="8" fill="#fef9c3" />
          <ellipse cx="26.5" cy="27.5" rx="3.8" ry="4.5" transform="rotate(-14 26.5 27.5)" fill="#0f172a" />
          <ellipse cx="37.5" cy="27.5" rx="3.8" ry="4.5" transform="rotate(14 37.5 27.5)" fill="#0f172a" />
          <circle cx="26.8" cy="27.2" r="1.7" fill="#38bdf8" />
          <circle cx="37.2" cy="27.2" r="1.7" fill="#38bdf8" />
          <circle cx="26.2" cy="26.5" r="0.7" fill="#ffffff" />
          <circle cx="36.6" cy="26.5" r="0.7" fill="#ffffff" />
          {/* Spark Cheeks & Smile */}
          <circle cx="21" cy="32" r="2.2" fill="#fde047" stroke="#eab308" strokeWidth="0.7" />
          <circle cx="43" cy="32" r="2.2" fill="#fde047" stroke="#eab308" strokeWidth="0.7" />
          <ellipse cx="32" cy="31" rx="2" ry="1.3" fill="#0f172a" />
          <path d="M29 33.8 Q32 36 35 33.8" stroke="#0f172a" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        </g>
      )}

      {showGenericOverlay && <ExpressionStatusOverlay expression={expression} />}
      </g>

      {fPrimary && (
        <g>
          {/* Fused color-sheen rim glint + corner star/element gem */}
          <circle cx="32" cy="32" r="29" fill="none" stroke={fAccent} strokeOpacity="0.32" strokeWidth="1" />
          {fBadgeHex && (
            <circle cx="13" cy="51" r="5.2" fill={fBadgeHex} stroke="#0f172a" strokeWidth="1.4" />
          )}
          <polygon
            points="52,44 53.7,48.5 58.2,50.2 53.7,51.9 52,56.4 50.3,51.9 45.8,50.2 50.3,48.5"
            fill={fAccent}
            stroke="#0f172a"
            strokeWidth="0.9"
          />
        </g>
      )}
    </svg>
  );
}
