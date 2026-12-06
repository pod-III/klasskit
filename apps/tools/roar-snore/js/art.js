/**
 * Roar & Snore — High-Craft Storybook Guardian Beasts & Articulated Boss Monsters
 * Pure layered vector rigs + Chromebook-optimized WeakMap-cached 60fps skeletal animators.
 * Zero SVG filter passes and view-box pivot transforms avoid layout thrashing.
 */
(function (global) {
  'use strict';

  /* =========================================================================
     0. CHROMEBOOK-OPTIMIZED RIG CACHE & DIRTY-CHECKED TRANSFORM HELPERS
     ========================================================================= */

  const rigCache = new WeakMap();

  function buildRigCache(svgEl) {
    const cache = {
      nodes: Object.create(null),
      displays: Object.create(null),
      origins: Object.create(null),
      transforms: Object.create(null),
      opacities: Object.create(null),
      lastFilter: undefined
    };

    if (svgEl && typeof svgEl.querySelectorAll === 'function') {
      const list = svgEl.querySelectorAll('[data-rig]');
      for (let i = 0; i < list.length; i++) {
        const node = list[i];
        const key = node.getAttribute('data-rig');
        if (key && !cache.nodes[key]) {
          cache.nodes[key] = node;
        }
      }
    }

    rigCache.set(svgEl, cache);
    return cache;
  }

  function getRigCache(svgEl) {
    if (!svgEl) return null;
    let cache = rigCache.get(svgEl);
    if (!cache) {
      cache = buildRigCache(svgEl);
    }
    return cache;
  }

  function getRigNode(svgEl, rigName) {
    const cache = getRigCache(svgEl);
    if (!cache) return null;
    let node = cache.nodes[rigName];
    if (node === undefined) {
      node = typeof svgEl.querySelector === 'function'
        ? (svgEl.querySelector(`[data-rig="${rigName}"]`) || null)
        : null;
      cache.nodes[rigName] = node;
    }
    return node;
  }

  function setRigDisplay(svgEl, rigName, visible) {
    const cache = getRigCache(svgEl);
    const el = getRigNode(svgEl, rigName);
    if (!cache || !el) return null;
    const next = visible ? '' : 'none';
    if (cache.displays[rigName] === next) return el;
    cache.displays[rigName] = next;
    el.style.display = next;
    return el;
  }

  function setRigTransform(svgEl, rigName, transformStr, originStr) {
    const cache = getRigCache(svgEl);
    const el = getRigNode(svgEl, rigName);
    if (!cache || !el) return null;
    if (originStr && cache.origins[rigName] !== originStr) {
      cache.origins[rigName] = originStr;
      el.style.transformOrigin = originStr;
    }
    if (cache.transforms[rigName] !== transformStr) {
      cache.transforms[rigName] = transformStr;
      el.style.transform = transformStr;
    }
    return el;
  }

  function setRigOpacity(svgEl, rigName, opacityVal) {
    const cache = getRigCache(svgEl);
    const el = getRigNode(svgEl, rigName);
    if (!cache || !el) return null;
    const str = String(opacityVal);
    if (cache.opacities[rigName] === str) return el;
    cache.opacities[rigName] = str;
    el.style.opacity = str;
    return el;
  }

  function setSvgFilter(svgEl, filterStr) {
    const cache = getRigCache(svgEl);
    if (!cache || !svgEl) return;
    if (cache.lastFilter === filterStr) return;
    cache.lastFilter = filterStr;
    svgEl.style.filter = filterStr;
  }

  /* =========================================================================
     1. GUARDIAN BEASTS (QUIET BEAST MODE) — viewBox="0 0 760 460"
     ========================================================================= */

  function buildDragonSvg() {
    return `
      <svg id="svgBeastActive" class="beast-svg" data-beast="dragon" viewBox="0 0 760 460" role="img" aria-label="Ember the Dragon">
        <defs>
          <radialGradient id="drg-glow" cx="50%" cy="54%" r="48%">
            <stop offset="0%" stop-color="#818CF8" stop-opacity="0.34"/>
            <stop offset="62%" stop-color="#4338CA" stop-opacity="0.10"/>
            <stop offset="100%" stop-color="#1E1B4B" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="drg-scales" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stop-color="#FB7185"/>
            <stop offset="48%" stop-color="#EF4444"/>
            <stop offset="100%" stop-color="#991B1B"/>
          </linearGradient>
          <linearGradient id="drg-head-grad" x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stop-color="#FDA4AF"/>
            <stop offset="45%" stop-color="#F43F5E"/>
            <stop offset="100%" stop-color="#BE123C"/>
          </linearGradient>
          <linearGradient id="drg-belly" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#FEF3C7"/>
            <stop offset="100%" stop-color="#FBBF24"/>
          </linearGradient>
          <linearGradient id="drg-wing" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#FB923C"/>
            <stop offset="100%" stop-color="#C2410C"/>
          </linearGradient>
          <linearGradient id="drg-horn" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#FEF08A"/>
            <stop offset="100%" stop-color="#D97706"/>
          </linearGradient>
          <linearGradient id="drg-crystal" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#DDD6FE"/>
            <stop offset="55%" stop-color="#8B5CF6"/>
            <stop offset="100%" stop-color="#5B21B6"/>
          </linearGradient>
          <linearGradient id="drg-fire-outer" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stop-color="#F97316"/>
            <stop offset="55%" stop-color="#EF4444"/>
            <stop offset="100%" stop-color="#DC2626" stop-opacity="0.18"/>
          </linearGradient>
          <linearGradient id="drg-fire-inner" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stop-color="#FEF9C3"/>
            <stop offset="65%" stop-color="#FDE047"/>
            <stop offset="100%" stop-color="#FB923C" stop-opacity="0.24"/>
          </linearGradient>
          <linearGradient id="drg-rock" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#64748B"/>
            <stop offset="55%" stop-color="#475569"/>
            <stop offset="100%" stop-color="#1E293B"/>
          </linearGradient>
        </defs>

        <!-- Cozy Starlit Crystal Cavern Habitat -->
        <g data-rig="habitat" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="380" cy="240" rx="310" ry="180" fill="url(#drg-glow)"/>
          <!-- Faceted Crystals Left & Right -->
          <polygon points="84,368 112,268 140,368" fill="url(#drg-crystal)" stroke="#1E293B" stroke-width="3.5"/>
          <polygon points="112,268 124,368 140,368" fill="#5B21B6" opacity="0.45" stroke="none"/>
          <line x1="106" y1="292" x2="96" y2="356" stroke="#F5F3FF" stroke-width="2.5" opacity="0.7"/>
          <polygon points="126,368 150,304 172,368" fill="#A78BFA" stroke="#1E293B" stroke-width="3"/>

          <polygon points="612,368 644,256 676,368" fill="url(#drg-crystal)" stroke="#1E293B" stroke-width="3.5"/>
          <polygon points="644,256 658,368 676,368" fill="#5B21B6" opacity="0.45" stroke="none"/>
          <line x1="638" y1="280" x2="626" y2="354" stroke="#F5F3FF" stroke-width="2.5" opacity="0.7"/>
          <polygon points="582,368 606,308 628,368" fill="#A78BFA" stroke="#1E293B" stroke-width="3"/>

          <!-- Animated Twinkling Cavern Stars -->
          <g data-rig="propA">
            <circle cx="170" cy="96" r="4.5" fill="#FDE68A" opacity="0.85"/>
            <circle cx="598" cy="90" r="5" fill="#FDE68A" opacity="0.8"/>
            <circle cx="494" cy="64" r="3.5" fill="#DDD6FE" opacity="0.85"/>
            <path d="M230 76 L234 86 L244 90 L234 94 L230 104 L226 94 L216 90 L226 86 Z" fill="#FDE047" opacity="0.9"/>
            <path d="M554 114 L557 120 L563 123 L557 126 L554 132 L551 126 L545 123 L551 120 Z" fill="#C4B5FD" opacity="0.8"/>
          </g>
          <!-- Animated Crystal Glint Jewels -->
          <g data-rig="propB">
            <polygon points="112,262 116,272 126,276 116,280 112,290 108,280 98,276 108,272" fill="#EDE9FE" opacity="0.85"/>
            <polygon points="644,248 648,258 658,262 648,266 644,276 640,266 630,262 640,258" fill="#EDE9FE" opacity="0.85"/>
          </g>

          <!-- Mossy Cavern Cushion Rock -->
          <ellipse cx="380" cy="394" rx="268" ry="38" fill="#0F172A" opacity="0.26"/>
          <path d="M126 382 Q155 344 265 346 L505 346 Q615 344 636 382 Q608 408 380 408 Q152 408 126 382 Z" fill="url(#drg-rock)" stroke="#1E293B" stroke-width="4"/>
          <path d="M172 362 Q380 350 588 362" fill="none" stroke="#CBD5E1" stroke-width="3" opacity="0.35"/>
          <ellipse cx="196" cy="382" rx="18" ry="6" fill="#059669" stroke="#1E293B" stroke-width="2.5"/>
          <ellipse cx="566" cy="380" rx="22" ry="7" fill="#059669" stroke="#1E293B" stroke-width="2.5"/>
        </g>

        <!-- 2-Joint Articulated Curled Tail -->
        <g data-rig="tail" stroke="#1E293B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M250 326 C188 340 144 320 134 276" fill="none" stroke="#1E293B" stroke-width="26"/>
          <path d="M250 326 C188 340 144 320 134 276" fill="none" stroke="url(#drg-scales)" stroke-width="17"/>
          <polygon points="184,319 172,300 162,317" fill="#F59E0B" stroke-width="3"/>
          <g data-rig="tailTip">
            <path d="M134 276 C122 232 146 192 178 194 C194 196 196 220 176 228" fill="none" stroke="#1E293B" stroke-width="22"/>
            <path d="M134 276 C122 232 146 192 178 194 C194 196 196 220 176 228" fill="none" stroke="url(#drg-scales)" stroke-width="14"/>
            <polygon points="122,256 100,248 118,234" fill="#F59E0B" stroke-width="3.2"/>
            <polygon points="146,204 138,182 160,192" fill="#F59E0B" stroke-width="3.2"/>
            <!-- Tail Spade -->
            <path d="M164 232 C142 216 142 188 168 182 C194 176 208 206 184 228 Z" fill="#FBBF24"/>
            <path d="M166 220 C156 210 158 194 172 192" fill="none" stroke="#FEF9C3" stroke-width="3"/>
          </g>
        </g>

        <!-- 2-Joint Articulated Left & Right Bat Wings -->
        <g data-rig="wingL" stroke="#1E293B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M276 242 C244 190 210 174 188 192 L208 268 C236 260 256 268 274 282 Z" fill="url(#drg-wing)"/>
          <path d="M274 244 C244 202 214 190 192 196" fill="none" stroke="#FED7AA" stroke-width="4" opacity="0.55"/>
          <g data-rig="wingTipL">
            <path d="M192 190 C154 156 116 172 104 214 C136 216 154 234 162 256 C184 246 198 256 210 270 Z" fill="url(#drg-wing)"/>
            <path d="M192 194 C156 176 126 184 114 212" fill="none" stroke="#9A3412" stroke-width="3"/>
            <path d="M196 216 C172 214 156 226 154 244" fill="none" stroke="#9A3412" stroke-width="3"/>
            <path d="M104 214 L92 204 L110 204 Z" fill="#FEF08A" stroke-width="3"/>
          </g>
        </g>

        <g data-rig="wingR" stroke="#1E293B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M478 236 C510 184 544 170 566 188 L546 266 C520 260 500 268 482 280 Z" fill="url(#drg-wing)"/>
          <path d="M480 238 C510 198 540 186 562 192" fill="none" stroke="#FED7AA" stroke-width="4" opacity="0.55"/>
          <g data-rig="wingTipR">
            <path d="M562 186 C602 152 638 170 652 208 C620 210 602 228 594 250 C572 242 558 252 544 268 Z" fill="url(#drg-wing)"/>
            <path d="M562 190 C598 172 628 180 642 206" fill="none" stroke="#9A3412" stroke-width="3"/>
            <path d="M558 214 C582 212 598 224 600 242" fill="none" stroke="#9A3412" stroke-width="3"/>
            <path d="M652 208 L664 198 L646 198 Z" fill="#FEF08A" stroke-width="3"/>
          </g>
        </g>

        <!-- Cozy Belly & Scaled Chest Rig -->
        <g data-rig="chest" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="290" cy="322" rx="68" ry="52" fill="url(#drg-scales)"/>
          <ellipse cx="380" cy="296" rx="124" ry="82" fill="url(#drg-scales)"/>
          <!-- Torso subtle rim shadow -->
          <path d="M276 340 Q380 374 484 340" fill="none" stroke="#7F1D1D" stroke-width="8" opacity="0.22"/>
          <!-- Belly cream shield -->
          <ellipse cx="395" cy="306" rx="84" ry="62" fill="url(#drg-belly)"/>
          <path d="M332 282 Q395 294 458 282" fill="none" stroke="#D97706" stroke-width="3"/>
          <path d="M320 310 Q395 324 466 310" fill="none" stroke="#D97706" stroke-width="3"/>
          <path d="M336 338 Q395 350 450 338" fill="none" stroke="#D97706" stroke-width="3"/>
          <!-- Specular highlight -->
          <ellipse cx="318" cy="246" rx="34" ry="12" transform="rotate(-18 318 246)" fill="#FFFFFF" opacity="0.26" stroke="none"/>
        </g>

        <!-- Individually Articulated Front Paws -->
        <g data-rig="paws" stroke="#1E293B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <g data-rig="pawL">
            <path d="M294 352 C294 328 344 328 348 354 L348 368 C332 374 306 374 294 366 Z" fill="url(#drg-scales)"/>
            <path d="M306 368 C306 360 314 360 316 368 M326 370 C326 361 335 361 336 369" fill="none" stroke="#FEF08A" stroke-width="3.5"/>
          </g>
          <g data-rig="pawR">
            <path d="M418 354 C422 328 472 328 474 354 L474 368 C458 374 432 374 418 368 Z" fill="url(#drg-scales)"/>
            <path d="M432 369 C434 361 442 361 442 369 M452 368 C454 360 462 360 462 368" fill="none" stroke="#FEF08A" stroke-width="3.5"/>
          </g>
        </g>

        <!-- Head Rig -->
        <g data-rig="head" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <g data-rig="earL">
            <path d="M306 168 L262 142 L274 186 Z" fill="url(#drg-wing)"/>
            <path d="M300 168 L274 156" stroke="#FEF08A" stroke-width="2.5"/>
          </g>
          <g data-rig="earR">
            <path d="M474 166 L518 140 L506 184 Z" fill="url(#drg-wing)"/>
            <path d="M480 166 L506 154" stroke="#FEF08A" stroke-width="2.5"/>
          </g>

          <!-- Swept Golden Ridged Horns -->
          <path d="M338 134 C324 88 292 74 274 88 C294 102 308 118 318 144 Z" fill="url(#drg-horn)"/>
          <path d="M312 108 L322 100 M296 96 L306 88" stroke="#92400E" stroke-width="2.5"/>
          <path d="M442 134 C456 88 488 74 506 88 C486 102 472 118 462 144 Z" fill="url(#drg-horn)"/>
          <path d="M468 108 L458 100 M484 96 L474 88" stroke="#92400E" stroke-width="2.5"/>

          <!-- Head Crest Spikes -->
          <polygon points="376,120 390,92 404,120" fill="#F59E0B" stroke-width="3.5"/>
          <polygon points="362,124 370,104 378,122" fill="#FBBF24" stroke-width="2.5"/>
          <polygon points="402,122 410,104 418,124" fill="#FBBF24" stroke-width="2.5"/>

          <!-- Cranium & Snout -->
          <ellipse cx="390" cy="186" rx="92" ry="70" fill="url(#drg-head-grad)"/>
          <ellipse cx="424" cy="212" rx="82" ry="44" fill="url(#drg-scales)"/>
          <path d="M342 142 Q390 126 446 144" fill="none" stroke="#FFFFFF" stroke-width="5" opacity="0.28" stroke-linecap="round"/>

          <!-- Cheek Blushes -->
          <ellipse cx="332" cy="212" rx="18" ry="10" fill="#FB7185" opacity="0.45" stroke="none"/>
          <ellipse cx="466" cy="216" rx="18" ry="10" fill="#FB7185" opacity="0.45" stroke="none"/>

          <!-- Nostrils + Warm Ember Glow -->
          <g data-rig="nostrilGlow">
            <circle cx="468" cy="194" r="10" fill="#FDBA74" opacity="0.42" stroke="none"/>
            <circle cx="492" cy="194" r="10" fill="#FDBA74" opacity="0.42" stroke="none"/>
          </g>
          <ellipse cx="468" cy="194" rx="5.5" ry="7" fill="#7F1D1D" stroke-width="2.5"/>
          <ellipse cx="492" cy="194" rx="5.5" ry="7" fill="#7F1D1D" stroke-width="2.5"/>

          <!-- Expressive Oversized Eyes -->
          <g>
            <ellipse cx="352" cy="174" rx="22" ry="24" fill="#FFFFFF" stroke-width="3.5"/>
            <g data-rig="pupilL">
              <circle cx="355" cy="176" r="12" fill="#F59E0B" stroke="#1E293B" stroke-width="2.5"/>
              <circle cx="356" cy="176" r="6.5" fill="#1E293B" stroke="none"/>
              <circle cx="351" cy="170" r="4" fill="#FFFFFF" stroke="none"/>
              <circle cx="360" cy="181" r="2" fill="#FFFFFF" stroke="none"/>
            </g>
            <g data-rig="eyelidL">
              <ellipse cx="352" cy="174" rx="22.5" ry="24.5" fill="#E11D48" stroke="#1E293B" stroke-width="3.5"/>
              <path d="M335 178 Q352 189 369 178" fill="none" stroke="#1E293B" stroke-width="3.5"/>
            </g>
          </g>

          <g>
            <ellipse cx="430" cy="174" rx="22" ry="24" fill="#FFFFFF" stroke-width="3.5"/>
            <g data-rig="pupilR">
              <circle cx="433" cy="176" r="12" fill="#F59E0B" stroke="#1E293B" stroke-width="2.5"/>
              <circle cx="434" cy="176" r="6.5" fill="#1E293B" stroke="none"/>
              <circle cx="429" cy="170" r="4" fill="#FFFFFF" stroke="none"/>
              <circle cx="438" cy="181" r="2" fill="#FFFFFF" stroke="none"/>
            </g>
            <g data-rig="eyelidR">
              <ellipse cx="430" cy="174" rx="22.5" ry="24.5" fill="#E11D48" stroke="#1E293B" stroke-width="3.5"/>
              <path d="M413 178 Q430 189 447 178" fill="none" stroke="#1E293B" stroke-width="3.5"/>
            </g>
          </g>

          <g data-rig="browL" style="display:none" fill="none" stroke="#1E293B" stroke-width="10" stroke-linecap="square" stroke-linejoin="miter">
            <path d="M329 147 L350 132 L375 157"/>
          </g>
          <g data-rig="browR" style="display:none" fill="none" stroke="#1E293B" stroke-width="10" stroke-linecap="square" stroke-linejoin="miter">
            <path d="M405 157 L430 132 L451 147"/>
          </g>

          <!-- Mouth States + Slumber Breath Bubble -->
          <g data-rig="mouthSleep">
            <path d="M394 230 Q434 242 478 228" fill="none" stroke="#1E293B" stroke-width="4"/>
            <ellipse cx="448" cy="239" rx="7" ry="4" fill="#FB7185" stroke="#1E293B" stroke-width="2.5"/>
          </g>
          <g data-rig="sleepBubble">
            <circle cx="482" cy="234" r="14" fill="#FEF3C7" opacity="0.65" stroke="#1E293B" stroke-width="2.8"/>
            <circle cx="478" cy="229" r="4" fill="#FFFFFF" opacity="0.85" stroke="none"/>
          </g>
          <g data-rig="mouthStir" style="display:none">
            <path d="M398 229 Q432 222 468 231" fill="none" stroke="#1E293B" stroke-width="4"/>
            <polygon points="418,227 424,238 430,227" fill="#FFFFFF" stroke="#1E293B" stroke-width="2.5"/>
            <polygon points="448,229 454,239 460,229" fill="#FFFFFF" stroke="#1E293B" stroke-width="2.5"/>
          </g>
          <g data-rig="mouthRoar" style="display:none">
            <path d="M396 222 Q446 212 496 226 C504 256 462 270 418 258 C398 252 390 238 396 222 Z" fill="#7F1D1D"/>
            <ellipse cx="446" cy="252" rx="28" ry="10" fill="#FB7185" stroke="none"/>
            <polygon points="412,223 419,238 426,222" fill="#FFFFFF" stroke="#1E293B" stroke-width="2.5"/>
            <polygon points="468,223 475,238 482,225" fill="#FFFFFF" stroke="#1E293B" stroke-width="2.5"/>
          </g>
        </g>

        <!-- Volumetric Roar Fire Cone -->
        <g data-rig="roarFx" style="display:none" stroke-linecap="round" stroke-linejoin="round">
          <path d="M494 234 C562 204 654 176 734 202 C698 230 718 252 742 268 C658 292 566 268 494 246 Z" fill="url(#drg-fire-outer)" stroke="#1E293B" stroke-width="3.5"/>
          <path d="M500 236 C560 218 628 206 692 226 C668 240 680 250 698 256 C634 268 564 256 500 242 Z" fill="url(#drg-fire-inner)"/>
          <circle cx="662" cy="190" r="6" fill="#FEF08A"/>
          <circle cx="712" cy="236" r="8" fill="#FDE047"/>
          <circle cx="678" cy="284" r="5" fill="#FDBA74"/>
        </g>
      </svg>
    `;
  }

  function buildLionSvg() {
    return `
      <svg id="svgBeastActive" class="beast-svg" data-beast="lion" viewBox="0 0 760 460" role="img" aria-label="Leo the Lion">
        <defs>
          <radialGradient id="lio-glow" cx="50%" cy="54%" r="50%">
            <stop offset="0%" stop-color="#FBBF24" stop-opacity="0.34"/>
            <stop offset="65%" stop-color="#F59E0B" stop-opacity="0.10"/>
            <stop offset="100%" stop-color="#D97706" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="lio-fur" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stop-color="#FDE68A"/>
            <stop offset="50%" stop-color="#FBBF24"/>
            <stop offset="100%" stop-color="#D97706"/>
          </linearGradient>
          <linearGradient id="lio-mane" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#FB923C"/>
            <stop offset="55%" stop-color="#EA580C"/>
            <stop offset="100%" stop-color="#9A3412"/>
          </linearGradient>
          <linearGradient id="lio-muzzle" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#FFFBEB"/>
            <stop offset="100%" stop-color="#FDE68A"/>
          </linearGradient>
          <linearGradient id="lio-rock" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#D6D3D1"/>
            <stop offset="100%" stop-color="#78716C"/>
          </linearGradient>
        </defs>

        <!-- Golden Twilight Savanna Habitat -->
        <g data-rig="habitat" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="380" cy="240" rx="310" ry="180" fill="url(#lio-glow)"/>
          <!-- Crescent moon & twinkling stars -->
          <g data-rig="propA">
            <path d="M598 76 A26 26 0 1 0 628 112 A20 20 0 1 1 598 76 Z" fill="#FDE047" stroke="#1E293B" stroke-width="3"/>
            <path d="M548 64 L551 70 L557 73 L551 76 L548 82 L545 76 L539 73 L545 70 Z" fill="#FEF08A" opacity="0.85"/>
            <circle cx="174" cy="88" r="4" fill="#FEF08A" opacity="0.8"/>
          </g>
          <!-- Acacia Silhouette & Swaying Savanna Grass -->
          <g data-rig="propB">
            <path d="M98 358 L98 258 M98 282 L68 256 M98 272 L134 252" fill="none" stroke="#92400E" stroke-width="6" opacity="0.5"/>
            <ellipse cx="98" cy="248" rx="58" ry="16" fill="#059669" stroke="#1E293B" stroke-width="3" opacity="0.6"/>
            <path d="M622 372 L610 338 M632 372 L636 330 M642 372 L658 344" stroke="#65A30D" stroke-width="4.5"/>
          </g>
          <ellipse cx="380" cy="392" rx="268" ry="38" fill="#0F172A" opacity="0.22"/>
          <!-- Sun-baked Pride Rock -->
          <path d="M128 380 Q158 344 260 346 L510 346 Q612 344 636 380 Q606 408 380 408 Q154 408 128 380 Z" fill="url(#lio-rock)" stroke="#1E293B" stroke-width="4"/>
          <path d="M174 362 Q380 350 586 362" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.32"/>
        </g>

        <!-- 2-Joint Swinging Tufted Tail -->
        <g data-rig="tail" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M250 326 C188 340 144 318 134 274" fill="none" stroke="#1E293B" stroke-width="20"/>
          <path d="M250 326 C188 340 144 318 134 274" fill="none" stroke="url(#lio-fur)" stroke-width="12"/>
          <g data-rig="tailTip">
            <path d="M134 274 C124 240 142 204 176 208" fill="none" stroke="#1E293B" stroke-width="18"/>
            <path d="M134 274 C124 240 142 204 176 208" fill="none" stroke="url(#lio-fur)" stroke-width="10"/>
            <path d="M174 218 C160 192 178 168 202 176 C220 184 216 216 190 222 Z" fill="url(#lio-mane)"/>
            <path d="M180 188 Q194 186 200 198" fill="none" stroke="#FDBA74" stroke-width="2.5"/>
          </g>
        </g>

        <g data-rig="wingL"></g>
        <g data-rig="wingR"></g>

        <!-- Plush Chest & Torso -->
        <g data-rig="chest" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="294" cy="322" rx="66" ry="52" fill="url(#lio-fur)"/>
          <ellipse cx="386" cy="296" rx="122" ry="82" fill="url(#lio-fur)"/>
          <path d="M286 340 Q386 372 486 340" fill="none" stroke="#B45309" stroke-width="8" opacity="0.22"/>
          <ellipse cx="402" cy="312" rx="82" ry="56" fill="url(#lio-muzzle)"/>
          <ellipse cx="324" cy="244" rx="34" ry="12" transform="rotate(-18 324 244)" fill="#FFFFFF" opacity="0.28" stroke="none"/>
        </g>

        <!-- Articulated Fuzzy Paws -->
        <g data-rig="paws" stroke="#1E293B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <g data-rig="pawL">
            <path d="M294 352 C294 328 352 328 356 354 L356 369 C338 375 308 375 294 367 Z" fill="url(#lio-fur)"/>
            <path d="M312 369 L312 356 M334 370 L334 356" fill="none" stroke="#1E293B" stroke-width="3"/>
          </g>
          <g data-rig="pawR">
            <path d="M422 354 C426 328 482 328 484 354 L484 369 C466 375 436 375 422 367 Z" fill="url(#lio-fur)"/>
            <path d="M442 370 L442 356 M464 369 L464 356" fill="none" stroke="#1E293B" stroke-width="3"/>
          </g>
        </g>

        <!-- Head + Sculpted Multi-Layered Fiery Mane -->
        <g data-rig="head" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <g data-rig="mane">
            <path d="M390 64 C424 64 446 82 470 82 C498 82 514 108 530 128 C548 152 538 186 534 214 C530 244 514 270 484 284 C454 300 424 304 390 304 C356 304 326 300 296 284 C266 270 250 244 246 214 C242 186 232 152 250 128 C266 108 282 82 310 82 C334 82 356 64 390 64 Z" fill="url(#lio-mane)"/>
            <path d="M306 116 Q390 82 474 116" fill="none" stroke="#FED7AA" stroke-width="4.5" opacity="0.5"/>
            <path d="M270 218 Q284 258 320 274 M510 218 Q496 258 460 274" fill="none" stroke="#C2410C" stroke-width="4" opacity="0.55"/>
          </g>

          <g data-rig="earL">
            <circle cx="304" cy="128" r="24" fill="url(#lio-fur)"/>
            <circle cx="304" cy="128" r="13" fill="#FDA4AF" stroke-width="3"/>
          </g>
          <g data-rig="earR">
            <circle cx="476" cy="128" r="24" fill="url(#lio-fur)"/>
            <circle cx="476" cy="128" r="13" fill="#FDA4AF" stroke-width="3"/>
          </g>

          <ellipse cx="390" cy="188" rx="84" ry="74" fill="url(#lio-fur)"/>
          <ellipse cx="366" cy="216" rx="28" ry="22" fill="url(#lio-muzzle)" stroke-width="3.5"/>
          <ellipse cx="414" cy="216" rx="28" ry="22" fill="url(#lio-muzzle)" stroke-width="3.5"/>

          <!-- Articulated Whisker Tufts -->
          <g data-rig="whiskerL">
            <path d="M342 214 L304 205 M342 222 L302 224" fill="none" stroke="#78350F" stroke-width="3"/>
            <circle cx="356" cy="214" r="2.2" fill="#78350F" stroke="none"/>
            <circle cx="364" cy="222" r="2.2" fill="#78350F" stroke="none"/>
          </g>
          <g data-rig="whiskerR">
            <path d="M438 214 L476 205 M438 222 L478 224" fill="none" stroke="#78350F" stroke-width="3"/>
            <circle cx="424" cy="214" r="2.2" fill="#78350F" stroke="none"/>
            <circle cx="416" cy="222" r="2.2" fill="#78350F" stroke="none"/>
          </g>

          <g>
            <ellipse cx="352" cy="168" rx="20" ry="22" fill="#FFFFFF" stroke-width="3.5"/>
            <g data-rig="pupilL">
              <circle cx="353" cy="170" r="11" fill="#92400E" stroke="#1E293B" stroke-width="2.5"/>
              <circle cx="354" cy="170" r="6" fill="#1E293B" stroke="none"/>
              <circle cx="349" cy="165" r="3.8" fill="#FFFFFF" stroke="none"/>
            </g>
            <g data-rig="eyelidL">
              <ellipse cx="352" cy="168" rx="20.5" ry="22.5" fill="#F59E0B" stroke="#1E293B" stroke-width="3.5"/>
              <path d="M337 172 Q352 183 367 172" fill="none" stroke="#1E293B" stroke-width="3.5"/>
            </g>
          </g>

          <g>
            <ellipse cx="428" cy="168" rx="20" ry="22" fill="#FFFFFF" stroke-width="3.5"/>
            <g data-rig="pupilR">
              <circle cx="427" cy="170" r="11" fill="#92400E" stroke="#1E293B" stroke-width="2.5"/>
              <circle cx="426" cy="170" r="6" fill="#1E293B" stroke="none"/>
              <circle cx="422" cy="165" r="3.8" fill="#FFFFFF" stroke="none"/>
            </g>
            <g data-rig="eyelidR">
              <ellipse cx="428" cy="168" rx="20.5" ry="22.5" fill="#F59E0B" stroke="#1E293B" stroke-width="3.5"/>
              <path d="M413 172 Q428 183 443 172" fill="none" stroke="#1E293B" stroke-width="3.5"/>
            </g>
          </g>

          <g data-rig="browL" style="display:none" fill="none" stroke="#1E293B" stroke-width="10" stroke-linecap="square" stroke-linejoin="miter">
            <path d="M330 143 L350 128 L375 153"/>
          </g>
          <g data-rig="browR" style="display:none" fill="none" stroke="#1E293B" stroke-width="10" stroke-linecap="square" stroke-linejoin="miter">
            <path d="M405 153 L430 128 L450 143"/>
          </g>

          <path d="M372 196 Q390 190 408 196 Q408 210 390 218 Q372 210 372 196 Z" fill="#FB7185" stroke-width="3.5"/>
          <ellipse cx="384" cy="200" rx="5" ry="2.5" fill="#FFFFFF" opacity="0.55" stroke="none"/>
          <g data-rig="nostrilGlow"></g>

          <g data-rig="mouthSleep">
            <path d="M376 232 Q390 242 404 232" fill="none" stroke="#1E293B" stroke-width="3.5"/>
          </g>
          <g data-rig="sleepBubble">
            <circle cx="408" cy="236" r="13" fill="#FFFBEB" opacity="0.65" stroke="#1E293B" stroke-width="2.8"/>
            <circle cx="404" cy="231" r="3.5" fill="#FFFFFF" opacity="0.85" stroke="none"/>
          </g>
          <g data-rig="mouthStir" style="display:none">
            <ellipse cx="390" cy="236" rx="11" ry="8" fill="#7F1D1D" stroke="#1E293B" stroke-width="3"/>
          </g>
          <g data-rig="mouthRoar" style="display:none">
            <ellipse cx="390" cy="240" rx="34" ry="26" fill="#7F1D1D" stroke="#1E293B" stroke-width="4"/>
            <ellipse cx="390" cy="256" rx="20" ry="9" fill="#FB7185" stroke="none"/>
            <polygon points="366,222 374,237 382,222" fill="#FFFFFF" stroke="#1E293B" stroke-width="2.5"/>
            <polygon points="398,222 406,237 414,222" fill="#FFFFFF" stroke="#1E293B" stroke-width="2.5"/>
          </g>
        </g>

        <g data-rig="roarFx" style="display:none" fill="none" stroke-linecap="round">
          <circle cx="390" cy="238" r="76" stroke="#FACC15" stroke-width="6" stroke-dasharray="18 14" opacity="0.9"/>
          <circle cx="390" cy="238" r="112" stroke="#FB923C" stroke-width="5" stroke-dasharray="22 18" opacity="0.72"/>
          <polygon points="236,194 252,186 246,204" fill="#FDE047" stroke="#1E293B" stroke-width="2.5"/>
          <polygon points="544,194 528,186 534,204" fill="#FDE047" stroke="#1E293B" stroke-width="2.5"/>
        </g>
      </svg>
    `;
  }

  function buildTigerSvg() {
    return `
      <svg id="svgBeastActive" class="beast-svg" data-beast="tiger" viewBox="0 0 760 460" role="img" aria-label="Kira the Tiger">
        <defs>
          <radialGradient id="tig-glow" cx="50%" cy="54%" r="50%">
            <stop offset="0%" stop-color="#34D399" stop-opacity="0.32"/>
            <stop offset="65%" stop-color="#10B981" stop-opacity="0.10"/>
            <stop offset="100%" stop-color="#065F46" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="tig-fur" x1="18%" y1="0%" x2="82%" y2="100%">
            <stop offset="0%" stop-color="#FDBA74"/>
            <stop offset="48%" stop-color="#FB923C"/>
            <stop offset="100%" stop-color="#EA580C"/>
          </linearGradient>
          <linearGradient id="tig-white" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="100%" stop-color="#F1F5F9"/>
          </linearGradient>
          <linearGradient id="tig-bamboo" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#34D399"/>
            <stop offset="100%" stop-color="#059669"/>
          </linearGradient>
          <linearGradient id="tig-stone" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#CBD5E1"/>
            <stop offset="100%" stop-color="#64748B"/>
          </linearGradient>
        </defs>

        <!-- Misty Bamboo Shrine Habitat -->
        <g data-rig="habitat" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="380" cy="240" rx="310" ry="180" fill="url(#tig-glow)"/>
          <rect x="92" y="64" width="18" height="310" rx="6" fill="url(#tig-bamboo)" stroke="#1E293B" stroke-width="3.5" opacity="0.82"/>
          <path d="M90 144 H112 M90 228 H112 M90 306 H112" stroke="#1E293B" stroke-width="3"/>
          <rect x="650" y="72" width="18" height="302" rx="6" fill="url(#tig-bamboo)" stroke="#1E293B" stroke-width="3.5" opacity="0.82"/>
          <path d="M648 152 H670 M648 236 H670 M648 312 H670" stroke="#1E293B" stroke-width="3"/>

          <!-- Swaying Bamboo Leaf Clusters -->
          <g data-rig="propB">
            <path d="M112 140 Q148 120 156 140 Q132 156 112 140 Z" fill="#10B981" stroke="#1E293B" stroke-width="2.5"/>
            <path d="M112 196 Q142 184 150 200 Q128 210 112 196 Z" fill="#34D399" stroke="#1E293B" stroke-width="2.5"/>
            <path d="M648 148 Q612 128 604 148 Q628 164 648 148 Z" fill="#10B981" stroke="#1E293B" stroke-width="2.5"/>
          </g>

          <!-- Swinging Warm Paper Lantern -->
          <g data-rig="propA">
            <line x1="600" y1="36" x2="600" y2="68" stroke="#1E293B" stroke-width="3"/>
            <ellipse cx="600" cy="94" rx="18" ry="22" fill="#FDE047" stroke="#1E293B" stroke-width="3"/>
            <line x1="588" y1="84" x2="612" y2="84" stroke="#EA580C" stroke-width="2"/>
            <line x1="588" y1="104" x2="612" y2="104" stroke="#EA580C" stroke-width="2"/>
            <line x1="600" y1="116" x2="600" y2="128" stroke="#EF4444" stroke-width="3"/>
          </g>

          <ellipse cx="380" cy="392" rx="268" ry="38" fill="#0F172A" opacity="0.22"/>
          <path d="M128 380 Q158 344 260 346 L510 346 Q612 344 636 380 Q606 408 380 408 Q154 408 128 380 Z" fill="url(#tig-stone)" stroke="#1E293B" stroke-width="4"/>
          <path d="M174 362 Q380 350 586 362" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.32"/>
        </g>

        <!-- 2-Joint Long Striped Swishing Tail -->
        <g data-rig="tail" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M250 326 C188 338 144 314 134 270" fill="none" stroke="#1E293B" stroke-width="24"/>
          <path d="M250 326 C188 338 144 314 134 270" fill="none" stroke="url(#tig-fur)" stroke-width="15"/>
          <path d="M144 300 L158 286" stroke="#1E293B" stroke-width="5"/>
          <g data-rig="tailTip">
            <path d="M134 270 C118 228 142 188 182 210" fill="none" stroke="#1E293B" stroke-width="22"/>
            <path d="M134 270 C118 228 142 188 182 210" fill="none" stroke="url(#tig-fur)" stroke-width="14"/>
            <path d="M122 246 L140 244 M142 206 L158 216" stroke="#1E293B" stroke-width="5"/>
            <circle cx="182" cy="214" r="10" fill="#FFFFFF" stroke="#1E293B" stroke-width="3.5"/>
          </g>
        </g>

        <g data-rig="wingL"></g>
        <g data-rig="wingR"></g>

        <!-- Cozy Body & White Tummy -->
        <g data-rig="chest" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="294" cy="322" rx="66" ry="52" fill="url(#tig-fur)"/>
          <ellipse cx="386" cy="296" rx="122" ry="82" fill="url(#tig-fur)"/>
          <ellipse cx="400" cy="312" rx="82" ry="56" fill="url(#tig-white)"/>
          <path d="M276 268 L308 284 M268 302 L302 308 M496 270 L466 286 M502 302 L470 310" stroke="#1E293B" stroke-width="6.5"/>
          <ellipse cx="326" cy="244" rx="34" ry="12" transform="rotate(-18 326 244)" fill="#FFFFFF" opacity="0.24" stroke="none"/>
        </g>

        <!-- Articulated White-Mitt Paws -->
        <g data-rig="paws" stroke="#1E293B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <g data-rig="pawL">
            <path d="M294 352 C294 328 352 328 356 354 L356 369 C338 375 308 375 294 367 Z" fill="url(#tig-white)"/>
            <path d="M312 369 L312 356 M334 370 L334 356" fill="none" stroke="#1E293B" stroke-width="3"/>
          </g>
          <g data-rig="pawR">
            <path d="M422 354 C426 328 482 328 484 354 L484 369 C466 375 436 375 422 367 Z" fill="url(#tig-white)"/>
            <path d="M442 370 L442 356 M464 369 L464 356" fill="none" stroke="#1E293B" stroke-width="3"/>
          </g>
        </g>

        <!-- Head Rig -->
        <g data-rig="head" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <g data-rig="earL">
            <path d="M300 132 C282 94 294 74 326 92 L340 120 Z" fill="url(#tig-fur)"/>
            <path d="M306 122 C298 102 304 92 322 102 Z" fill="#FDA4AF" stroke-width="3"/>
            <ellipse cx="298" cy="100" rx="5" ry="3.5" fill="#FFFFFF" stroke="none"/>
          </g>
          <g data-rig="earR">
            <path d="M480 132 C498 94 486 74 454 92 L440 120 Z" fill="url(#tig-fur)"/>
            <path d="M474 122 C482 102 476 92 458 102 Z" fill="#FDA4AF" stroke-width="3"/>
            <ellipse cx="482" cy="100" rx="5" ry="3.5" fill="#FFFFFF" stroke="none"/>
          </g>

          <ellipse cx="390" cy="184" rx="92" ry="74" fill="url(#tig-fur)"/>
          <path d="M294 188 Q272 204 292 222 Q284 240 318 242 Q350 246 364 220 Z" fill="url(#tig-white)"/>
          <path d="M486 188 Q508 204 488 222 Q496 240 462 242 Q430 246 416 220 Z" fill="url(#tig-white)"/>
          <ellipse cx="366" cy="218" rx="28" ry="21" fill="url(#tig-white)" stroke-width="3.5"/>
          <ellipse cx="414" cy="218" rx="28" ry="21" fill="url(#tig-white)" stroke-width="3.5"/>

          <!-- Forehead "Wang" King Stripes & Cheek Stripes -->
          <path d="M366 132 H414 M372 146 H408 M390 122 V156" stroke="#1E293B" stroke-width="5.5"/>
          <path d="M306 164 L328 172 M302 184 L322 186 M474 164 L452 172 M478 184 L458 186" stroke="#1E293B" stroke-width="5"/>

          <g data-rig="whiskerL">
            <path d="M342 214 L302 206 M342 222 L302 226" fill="none" stroke="#475569" stroke-width="2.8"/>
            <circle cx="356" cy="215" r="2.2" fill="#475569" stroke="none"/>
            <circle cx="364" cy="222" r="2.2" fill="#475569" stroke="none"/>
          </g>
          <g data-rig="whiskerR">
            <path d="M438 214 L478 206 M438 222 L478 226" fill="none" stroke="#475569" stroke-width="2.8"/>
            <circle cx="424" cy="215" r="2.2" fill="#475569" stroke="none"/>
            <circle cx="416" cy="222" r="2.2" fill="#475569" stroke="none"/>
          </g>

          <g>
            <ellipse cx="352" cy="172" rx="20" ry="22" fill="#FFFFFF" stroke-width="3.5"/>
            <g data-rig="pupilL">
              <circle cx="353" cy="174" r="11" fill="#10B981" stroke="#1E293B" stroke-width="2.5"/>
              <circle cx="354" cy="174" r="6" fill="#1E293B" stroke="none"/>
              <circle cx="349" cy="169" r="3.8" fill="#FFFFFF" stroke="none"/>
            </g>
            <g data-rig="eyelidL">
              <ellipse cx="352" cy="172" rx="20.5" ry="22.5" fill="#EA580C" stroke="#1E293B" stroke-width="3.5"/>
              <path d="M337 176 Q352 187 367 176" fill="none" stroke="#1E293B" stroke-width="3.5"/>
            </g>
          </g>

          <g>
            <ellipse cx="428" cy="172" rx="20" ry="22" fill="#FFFFFF" stroke-width="3.5"/>
            <g data-rig="pupilR">
              <circle cx="427" cy="174" r="11" fill="#10B981" stroke="#1E293B" stroke-width="2.5"/>
              <circle cx="426" cy="174" r="6" fill="#1E293B" stroke="none"/>
              <circle cx="422" cy="169" r="3.8" fill="#FFFFFF" stroke="none"/>
            </g>
            <g data-rig="eyelidR">
              <ellipse cx="428" cy="172" rx="20.5" ry="22.5" fill="#EA580C" stroke="#1E293B" stroke-width="3.5"/>
              <path d="M413 176 Q428 187 443 176" fill="none" stroke="#1E293B" stroke-width="3.5"/>
            </g>
          </g>

          <g data-rig="browL" style="display:none" fill="none" stroke="#1E293B" stroke-width="10" stroke-linecap="square" stroke-linejoin="miter">
            <path d="M330 147 L350 132 L375 157"/>
          </g>
          <g data-rig="browR" style="display:none" fill="none" stroke="#1E293B" stroke-width="10" stroke-linecap="square" stroke-linejoin="miter">
            <path d="M405 157 L430 132 L450 147"/>
          </g>

          <path d="M374 198 Q390 192 406 198 Q404 210 390 218 Q376 210 374 198 Z" fill="#FB7185" stroke-width="3.5"/>
          <g data-rig="nostrilGlow"></g>

          <g data-rig="mouthSleep">
            <path d="M374 230 Q390 240 406 230" fill="none" stroke="#1E293B" stroke-width="3.5"/>
          </g>
          <g data-rig="sleepBubble">
            <circle cx="408" cy="234" r="13" fill="#ECFEFF" opacity="0.65" stroke="#1E293B" stroke-width="2.8"/>
            <circle cx="404" cy="229" r="3.5" fill="#FFFFFF" opacity="0.85" stroke="none"/>
          </g>
          <g data-rig="mouthStir" style="display:none">
            <ellipse cx="390" cy="234" rx="11" ry="8" fill="#7F1D1D" stroke="#1E293B" stroke-width="3"/>
          </g>
          <g data-rig="mouthRoar" style="display:none">
            <ellipse cx="390" cy="238" rx="34" ry="25" fill="#7F1D1D" stroke="#1E293B" stroke-width="4"/>
            <ellipse cx="390" cy="254" rx="20" ry="8" fill="#FB7185" stroke="none"/>
            <polygon points="366,220 374,235 382,220" fill="#FFFFFF" stroke="#1E293B" stroke-width="2.5"/>
            <polygon points="398,220 406,235 414,220" fill="#FFFFFF" stroke="#1E293B" stroke-width="2.5"/>
          </g>
        </g>

        <g data-rig="roarFx" style="display:none" fill="none" stroke-linecap="round">
          <circle cx="390" cy="232" r="78" stroke="#34D399" stroke-width="6" stroke-dasharray="16 14"/>
          <circle cx="390" cy="232" r="116" stroke="#38BDF8" stroke-width="5" stroke-dasharray="22 18" opacity="0.8"/>
          <polygon points="244,174 260,164 256,184" fill="#34D399" stroke="#1E293B" stroke-width="2.5"/>
          <polygon points="536,174 520,164 524,184" fill="#34D399" stroke="#1E293B" stroke-width="2.5"/>
        </g>
      </svg>
    `;
  }

  function buildOwlSvg() {
    return `
      <svg id="svgBeastActive" class="beast-svg" data-beast="owl" viewBox="0 0 760 460" role="img" aria-label="Luna the Moon Owl">
        <defs>
          <radialGradient id="owl-glow" cx="50%" cy="52%" r="50%">
            <stop offset="0%" stop-color="#818CF8" stop-opacity="0.34"/>
            <stop offset="65%" stop-color="#4F46E5" stop-opacity="0.10"/>
            <stop offset="100%" stop-color="#312E81" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="owl-plumage" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stop-color="#A5B4FC"/>
            <stop offset="50%" stop-color="#6366F1"/>
            <stop offset="100%" stop-color="#3730A3"/>
          </linearGradient>
          <linearGradient id="owl-belly" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#FEFCE8"/>
            <stop offset="100%" stop-color="#FDE68A"/>
          </linearGradient>
          <linearGradient id="owl-wing" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#818CF8"/>
            <stop offset="100%" stop-color="#312E81"/>
          </linearGradient>
          <linearGradient id="owl-branch" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#78350F"/>
            <stop offset="50%" stop-color="#92400E"/>
            <stop offset="100%" stop-color="#451A03"/>
          </linearGradient>
        </defs>

        <!-- Moonlit Hollow Habitat -->
        <g data-rig="habitat" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="380" cy="240" rx="310" ry="180" fill="url(#owl-glow)"/>
          <circle cx="592" cy="96" r="34" fill="#FEF08A" stroke="#1E293B" stroke-width="3.5" opacity="0.9"/>
          <circle cx="580" cy="86" r="8" fill="#FDE047" opacity="0.7"/>
          <circle cx="604" cy="108" r="5" fill="#FDE047" opacity="0.7"/>
          <g data-rig="propA">
            <path d="M168 84 L173 94 L183 99 L173 104 L168 114 L163 104 L153 99 L163 94 Z" fill="#FDE047" opacity="0.9"/>
            <circle cx="235" cy="68" r="3.5" fill="#E0E7FF" opacity="0.85"/>
            <circle cx="510" cy="72" r="4" fill="#E0E7FF" opacity="0.85"/>
          </g>
          <!-- Oak Branch & Swaying Leaves -->
          <ellipse cx="380" cy="396" rx="260" ry="30" fill="#0F172A" opacity="0.22"/>
          <path d="M104 374 Q260 350 380 358 Q520 366 656 350 L664 382 Q520 398 380 390 Q240 384 108 402 Z" fill="url(#owl-branch)" stroke="#1E293B" stroke-width="4"/>
          <g data-rig="propB">
            <path d="M142 356 Q124 328 156 322 Q166 346 142 356 Z" fill="#10B981" stroke="#1E293B" stroke-width="3"/>
            <path d="M622 352 Q640 322 608 318 Q598 342 622 352 Z" fill="#10B981" stroke="#1E293B" stroke-width="3"/>
          </g>
        </g>

        <!-- 2-Joint Downward Tail Feathers (behind branch) -->
        <g data-rig="tail" stroke="#1E293B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M356 344 L344 396 Q380 408 416 396 L404 344 Z" fill="url(#owl-wing)"/>
          <g data-rig="tailTip">
            <path d="M346 388 L338 420 Q358 428 370 412 L380 426 L390 412 Q402 428 422 420 L414 388 Z" fill="url(#owl-plumage)"/>
            <path d="M360 394 L356 414 M380 396 L380 420 M400 394 L404 414" fill="none" stroke="#C7D2FE" stroke-width="2.5" opacity="0.75"/>
          </g>
        </g>

        <!-- 2-Joint Layered Owl Wings (folded naturally at sides) -->
        <g data-rig="wingL" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M304 228 C272 242 260 282 270 318 L306 328 C312 296 314 260 304 228 Z" fill="url(#owl-wing)"/>
          <g data-rig="wingTipL">
            <path d="M270 312 C262 336 270 358 292 362 C304 352 308 334 306 318 Z" fill="url(#owl-plumage)"/>
            <path d="M276 334 C288 332 298 324 302 312" fill="none" stroke="#C7D2FE" stroke-width="3" opacity="0.72"/>
          </g>
        </g>
        <g data-rig="wingR" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M456 228 C488 242 500 282 490 318 L454 328 C448 296 446 260 456 228 Z" fill="url(#owl-wing)"/>
          <g data-rig="wingTipR">
            <path d="M490 312 C498 336 490 358 468 362 C456 352 452 334 454 318 Z" fill="url(#owl-plumage)"/>
            <path d="M484 334 C472 332 462 324 458 312" fill="none" stroke="#C7D2FE" stroke-width="3" opacity="0.72"/>
          </g>
        </g>

        <!-- Upright Feathered Chest -->
        <g data-rig="chest" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M296 244 C284 300 302 366 380 370 C458 366 476 300 464 244 C450 212 310 212 296 244 Z" fill="url(#owl-plumage)"/>
          <ellipse cx="380" cy="304" rx="64" ry="56" fill="url(#owl-belly)"/>
          <path d="M344 282 Q358 294 372 282 M388 282 Q402 294 416 282" fill="none" stroke="#D97706" stroke-width="3"/>
          <path d="M338 310 Q354 322 370 310 M390 310 Q406 322 422 310" fill="none" stroke="#D97706" stroke-width="3"/>
          <path d="M354 336 Q380 348 406 336" fill="none" stroke="#D97706" stroke-width="3"/>
          <!-- Small Moon Crest Badge -->
          <path d="M376 258 A10 10 0 1 0 388 270 A8 8 0 1 1 376 258 Z" fill="#FDE047" stroke="#1E293B" stroke-width="2"/>
        </g>

        <!-- Perched Articulated Talons on Branch -->
        <g data-rig="paws" stroke="#1E293B" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
          <g data-rig="pawL">
            <ellipse cx="344" cy="364" rx="16" ry="9" fill="#F59E0B"/>
            <path d="M335 362 V372 M344 363 V374 M353 362 V372" stroke="#1E293B" stroke-width="3"/>
          </g>
          <g data-rig="pawR">
            <ellipse cx="416" cy="364" rx="16" ry="9" fill="#F59E0B"/>
            <path d="M407 362 V372 M416 363 V374 M425 362 V372" stroke="#1E293B" stroke-width="3"/>
          </g>
        </g>

        <!-- Owl Head Rig -->
        <g data-rig="head" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <g data-rig="earL">
            <path d="M318 134 Q286 102 276 82 Q306 92 334 124 Z" fill="url(#owl-wing)"/>
            <path d="M292 98 L314 122" stroke="#FDE047" stroke-width="3"/>
          </g>
          <g data-rig="earR">
            <path d="M442 134 Q474 102 484 82 Q454 92 426 124 Z" fill="url(#owl-wing)"/>
            <path d="M468 98 L446 122" stroke="#FDE047" stroke-width="3"/>
          </g>

          <ellipse cx="380" cy="182" rx="84" ry="68" fill="url(#owl-plumage)"/>
          <ellipse cx="348" cy="182" rx="40" ry="38" fill="#EEF2FF" stroke-width="3"/>
          <ellipse cx="412" cy="182" rx="40" ry="38" fill="#EEF2FF" stroke-width="3"/>
          <!-- Central Brow Feather Ridge -->
          <path d="M366 154 Q380 174 394 154" fill="none" stroke="#6366F1" stroke-width="4"/>

          <g>
            <circle cx="348" cy="180" r="24" fill="#FFFFFF" stroke-width="3.5"/>
            <g data-rig="pupilL">
              <circle cx="348" cy="180" r="13" fill="#F59E0B" stroke="#1E293B" stroke-width="2.5"/>
              <circle cx="348" cy="180" r="7" fill="#1E293B" stroke="none"/>
              <circle cx="343" cy="174" r="4.2" fill="#FFFFFF" stroke="none"/>
            </g>
            <g data-rig="eyelidL">
              <circle cx="348" cy="180" r="24.5" fill="#818CF8" stroke="#1E293B" stroke-width="3.5"/>
              <path d="M329 184 Q348 195 367 184" fill="none" stroke="#1E293B" stroke-width="3.5"/>
            </g>
          </g>
          <g>
            <circle cx="412" cy="180" r="24" fill="#FFFFFF" stroke-width="3.5"/>
            <g data-rig="pupilR">
              <circle cx="412" cy="180" r="13" fill="#F59E0B" stroke="#1E293B" stroke-width="2.5"/>
              <circle cx="412" cy="180" r="7" fill="#1E293B" stroke="none"/>
              <circle cx="407" cy="174" r="4.2" fill="#FFFFFF" stroke="none"/>
            </g>
            <g data-rig="eyelidR">
              <circle cx="412" cy="180" r="24.5" fill="#818CF8" stroke="#1E293B" stroke-width="3.5"/>
              <path d="M393 184 Q412 195 431 184" fill="none" stroke="#1E293B" stroke-width="3.5"/>
            </g>
          </g>

          <g data-rig="browL" style="display:none" fill="none" stroke="#1E293B" stroke-width="10" stroke-linecap="square" stroke-linejoin="miter">
            <path d="M322 146 L346 132 L370 158"/>
          </g>
          <g data-rig="browR" style="display:none" fill="none" stroke="#1E293B" stroke-width="10" stroke-linecap="square" stroke-linejoin="miter">
            <path d="M390 158 L414 132 L438 146"/>
          </g>

          <g data-rig="nostrilGlow">
            <ellipse cx="318" cy="206" rx="12" ry="7" fill="#FB7185" opacity="0.35" stroke="none"/>
            <ellipse cx="442" cy="206" rx="12" ry="7" fill="#FB7185" opacity="0.35" stroke="none"/>
          </g>

          <!-- Beak Mouth States -->
          <g data-rig="mouthSleep">
            <polygon points="366,196 394,196 380,222" fill="#FBBF24"/>
          </g>
          <g data-rig="sleepBubble">
            <circle cx="394" cy="222" r="12" fill="#E0E7FF" opacity="0.65" stroke="#1E293B" stroke-width="2.5"/>
            <circle cx="390" cy="218" r="3" fill="#FFFFFF" opacity="0.85" stroke="none"/>
          </g>
          <g data-rig="mouthStir" style="display:none">
            <polygon points="366,194 394,194 380,214" fill="#FBBF24"/>
            <ellipse cx="380" cy="218" rx="9" ry="6" fill="#7F1D1D" stroke="#1E293B" stroke-width="3"/>
          </g>
          <g data-rig="mouthRoar" style="display:none">
            <polygon points="364,192 396,192 380,214" fill="#FBBF24"/>
            <ellipse cx="380" cy="226" rx="22" ry="18" fill="#7F1D1D" stroke="#1E293B" stroke-width="4"/>
            <polygon points="366,232 394,232 380,248" fill="#F59E0B"/>
          </g>
        </g>

        <g data-rig="roarFx" style="display:none" fill="none" stroke-linecap="round">
          <circle cx="380" cy="214" r="88" stroke="#FDE047" stroke-width="6" stroke-dasharray="18 14"/>
          <circle cx="380" cy="214" r="126" stroke="#818CF8" stroke-width="5" stroke-dasharray="24 18" opacity="0.85"/>
        </g>
      </svg>
    `;
  }

  function buildFoxSvg() {
    return `
      <svg id="svgBeastActive" class="beast-svg" data-beast="fox" viewBox="0 0 760 460" role="img" aria-label="Pip the Star Fox">
        <defs>
          <radialGradient id="fox-glow" cx="50%" cy="54%" r="50%">
            <stop offset="0%" stop-color="#FB7185" stop-opacity="0.32"/>
            <stop offset="65%" stop-color="#F97316" stop-opacity="0.10"/>
            <stop offset="100%" stop-color="#9A3412" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="fox-fur" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stop-color="#FDBA74"/>
            <stop offset="50%" stop-color="#F97316"/>
            <stop offset="100%" stop-color="#C2410C"/>
          </linearGradient>
          <linearGradient id="fox-cream" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#FFFBEB"/>
            <stop offset="100%" stop-color="#FDE68A"/>
          </linearGradient>
          <linearGradient id="fox-hill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#6EE7B7"/>
            <stop offset="100%" stop-color="#059669"/>
          </linearGradient>
        </defs>

        <!-- Sakura Clearing Habitat -->
        <g data-rig="habitat" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="380" cy="240" rx="310" ry="180" fill="url(#fox-glow)"/>
          <!-- Floating Sakura Blossoms -->
          <g data-rig="propA">
            <circle cx="136" cy="112" r="14" fill="#FDA4AF" stroke="#1E293B" stroke-width="3" opacity="0.88"/>
            <circle cx="164" cy="96" r="10" fill="#FECDD3" stroke="#1E293B" stroke-width="2.5" opacity="0.88"/>
            <circle cx="614" cy="108" r="15" fill="#FDA4AF" stroke="#1E293B" stroke-width="3" opacity="0.88"/>
            <circle cx="586" cy="92" r="10" fill="#FECDD3" stroke="#1E293B" stroke-width="2.5" opacity="0.88"/>
          </g>
          <!-- Glowing Kitsune Foxfire Wisps -->
          <g data-rig="propB">
            <circle cx="196" cy="196" r="8" fill="#5EEAD4" stroke="#1E293B" stroke-width="2.5" opacity="0.8"/>
            <circle cx="194" cy="193" r="3" fill="#FFFFFF" stroke="none"/>
            <circle cx="566" cy="186" r="7" fill="#5EEAD4" stroke="#1E293B" stroke-width="2.5" opacity="0.8"/>
            <circle cx="564" cy="183" r="2.5" fill="#FFFFFF" stroke="none"/>
          </g>
          <ellipse cx="380" cy="392" rx="268" ry="38" fill="#0F172A" opacity="0.22"/>
          <path d="M124 382 Q156 344 260 346 L510 346 Q614 344 636 382 Q606 408 380 408 Q154 408 124 382 Z" fill="url(#fox-hill)" stroke="#1E293B" stroke-width="4"/>
          <path d="M180 362 Q380 350 580 362" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.35"/>
        </g>

        <!-- Big Fluffy 2-Joint Cream-Tipped Fox Tail -->
        <g data-rig="tail" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M294 334 C224 358 164 332 158 274 C182 260 242 276 296 302 Z" fill="url(#fox-fur)"/>
          <g data-rig="tailTip">
            <path d="M158 274 C138 228 156 172 198 166 C224 164 234 214 214 264 C194 278 174 282 158 274 Z" fill="url(#fox-fur)"/>
            <path d="M158 214 C168 182 184 168 198 166 C214 165 224 186 222 214 C206 204 192 218 180 206 C170 218 164 218 158 214 Z" fill="url(#fox-cream)" stroke="none"/>
            <path d="M158 274 C138 228 156 172 198 166 C224 164 234 214 214 264 C194 278 174 282 158 274 Z" fill="none"/>
          </g>
        </g>

        <!-- Subtle Flowing Kitsune Spirit Wisps (Mapped to wingL / wingR) -->
        <g data-rig="wingL" stroke="#1E293B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
          <path d="M324 264 Q276 244 252 272 Q284 278 320 284 Z" fill="#5EEAD4" opacity="0.82"/>
        </g>
        <g data-rig="wingR" stroke="#1E293B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
          <path d="M436 264 Q484 244 508 272 Q476 278 440 284 Z" fill="#5EEAD4" opacity="0.82"/>
        </g>

        <!-- Sleek Sitting Fox Body & Fluffy Cream Chest Bib -->
        <g data-rig="chest" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="330" cy="324" rx="54" ry="44" fill="url(#fox-fur)"/>
          <path d="M322 242 C304 286 308 356 380 364 C452 356 456 286 438 242 C418 214 342 214 322 242 Z" fill="url(#fox-fur)"/>
          <path d="M338 246 Q380 264 422 246 Q430 314 380 344 Q330 314 338 246 Z" fill="url(#fox-cream)"/>
          <path d="M352 302 Q380 318 408 302" fill="none" stroke="#F59E0B" stroke-width="2.5" opacity="0.5"/>
        </g>

        <!-- Articulated Dark-Stocking Front Paws -->
        <g data-rig="paws" stroke="#1E293B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <g data-rig="pawL">
            <path d="M338 352 C338 332 372 332 372 354 L372 368 C360 373 344 373 338 366 Z" fill="#334155"/>
            <path d="M349 362 V370 M361 362 V370" stroke="#1E293B" stroke-width="2.5"/>
          </g>
          <g data-rig="pawR">
            <path d="M388 354 C388 332 422 332 422 352 L422 366 C416 373 400 373 388 368 Z" fill="#334155"/>
            <path d="M399 362 V370 M411 362 V370" stroke="#1E293B" stroke-width="2.5"/>
          </g>
        </g>

        <!-- Fox Head Rig (Pointed Muzzle + Fluffy Cheek Tufts + Tall Ears) -->
        <g data-rig="head" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <g data-rig="earL">
            <path d="M316 150 L272 62 L356 120 Z" fill="url(#fox-fur)"/>
            <path d="M320 140 L286 80 L344 122 Z" fill="url(#fox-cream)" stroke-width="3"/>
            <path d="M286 88 L272 62 L298 78 Z" fill="#334155" stroke-width="2.5"/>
          </g>
          <g data-rig="earR">
            <path d="M444 150 L488 62 L404 120 Z" fill="url(#fox-fur)"/>
            <path d="M440 140 L474 80 L416 122 Z" fill="url(#fox-cream)" stroke-width="3"/>
            <path d="M474 88 L488 62 L462 78 Z" fill="#334155" stroke-width="2.5"/>
          </g>

          <path d="M300 176 Q380 112 460 176 L478 202 Q458 214 452 224 Q422 252 380 254 Q338 252 308 224 Q302 214 282 202 Z" fill="url(#fox-fur)"/>
          <path d="M288 202 Q334 192 380 216 Q426 192 472 202 Q448 250 380 252 Q312 250 288 202 Z" fill="url(#fox-cream)"/>

          <!-- Turquoise Star Markings -->
          <g data-rig="nostrilGlow">
            <polygon points="380,134 384,143 393,147 384,151 380,160 376,151 367,147 376,143" fill="#2DD4BF" stroke="#1E293B" stroke-width="2.5"/>
          </g>

          <g data-rig="whiskerL">
            <path d="M332 214 L298 206 M332 222 L298 226" fill="none" stroke="#9A3412" stroke-width="2.6"/>
          </g>
          <g data-rig="whiskerR">
            <path d="M428 214 L462 206 M428 222 L462 226" fill="none" stroke="#9A3412" stroke-width="2.6"/>
          </g>

          <g>
            <ellipse cx="344" cy="180" rx="17" ry="19" fill="#FFFFFF" stroke-width="3.5"/>
            <g data-rig="pupilL">
              <circle cx="345" cy="181" r="10" fill="#14B8A6" stroke="#1E293B" stroke-width="2.5"/>
              <circle cx="346" cy="181" r="5.5" fill="#1E293B" stroke="none"/>
              <circle cx="342" cy="176" r="3.5" fill="#FFFFFF" stroke="none"/>
            </g>
            <g data-rig="eyelidL">
              <ellipse cx="344" cy="180" rx="17.5" ry="19.5" fill="#EA580C" stroke="#1E293B" stroke-width="3.5"/>
              <path d="M330 184 Q344 193 358 184" fill="none" stroke="#1E293B" stroke-width="3.5"/>
            </g>
          </g>
          <g>
            <ellipse cx="416" cy="180" rx="17" ry="19" fill="#FFFFFF" stroke-width="3.5"/>
            <g data-rig="pupilR">
              <circle cx="415" cy="181" r="10" fill="#14B8A6" stroke="#1E293B" stroke-width="2.5"/>
              <circle cx="414" cy="181" r="5.5" fill="#1E293B" stroke="none"/>
              <circle cx="411" cy="176" r="3.5" fill="#FFFFFF" stroke="none"/>
            </g>
            <g data-rig="eyelidR">
              <ellipse cx="416" cy="180" rx="17.5" ry="19.5" fill="#EA580C" stroke="#1E293B" stroke-width="3.5"/>
              <path d="M402 184 Q416 193 430 184" fill="none" stroke="#1E293B" stroke-width="3.5"/>
            </g>
          </g>

          <g data-rig="browL" style="display:none" fill="none" stroke="#1E293B" stroke-width="10" stroke-linecap="square" stroke-linejoin="miter">
            <path d="M320 152 L342 138 L366 162"/>
          </g>
          <g data-rig="browR" style="display:none" fill="none" stroke="#1E293B" stroke-width="10" stroke-linecap="square" stroke-linejoin="miter">
            <path d="M394 162 L418 138 L440 152"/>
          </g>

          <ellipse cx="380" cy="208" rx="12" ry="8" fill="#1E293B"/>
          <ellipse cx="376" cy="205" rx="4" ry="2" fill="#FFFFFF" opacity="0.6" stroke="none"/>

          <g data-rig="mouthSleep">
            <path d="M366 226 Q380 236 394 226" fill="none" stroke="#1E293B" stroke-width="3.5"/>
          </g>
          <g data-rig="sleepBubble">
            <circle cx="396" cy="230" r="12" fill="#FFFBEB" opacity="0.65" stroke="#1E293B" stroke-width="2.5"/>
            <circle cx="392" cy="226" r="3" fill="#FFFFFF" opacity="0.85" stroke="none"/>
          </g>
          <g data-rig="mouthStir" style="display:none">
            <ellipse cx="380" cy="228" rx="9" ry="7" fill="#7F1D1D" stroke="#1E293B" stroke-width="3"/>
          </g>
          <g data-rig="mouthRoar" style="display:none">
            <ellipse cx="380" cy="232" rx="28" ry="21" fill="#7F1D1D" stroke="#1E293B" stroke-width="4"/>
            <ellipse cx="380" cy="244" rx="16" ry="7" fill="#FB7185" stroke="none"/>
            <polygon points="362,217 368,230 374,217" fill="#FFFFFF" stroke="#1E293B" stroke-width="2.5"/>
            <polygon points="386,217 392,230 398,217" fill="#FFFFFF" stroke="#1E293B" stroke-width="2.5"/>
          </g>
        </g>

        <g data-rig="roarFx" style="display:none" fill="none" stroke-linecap="round">
          <circle cx="380" cy="228" r="78" stroke="#2DD4BF" stroke-width="6" stroke-dasharray="16 14"/>
          <circle cx="380" cy="228" r="116" stroke="#FB7185" stroke-width="5" stroke-dasharray="22 18" opacity="0.85"/>
        </g>
      </svg>
    `;
  }

  function buildKrakenSvg() {
    return `
      <svg id="svgBeastActive" class="beast-svg" data-beast="kraken" viewBox="0 0 760 460" role="img" aria-label="Ollie the Kraken">
        <defs>
          <radialGradient id="krk-glow" cx="50%" cy="54%" r="50%">
            <stop offset="0%" stop-color="#2DD4BF" stop-opacity="0.34"/>
            <stop offset="65%" stop-color="#0EA5E9" stop-opacity="0.10"/>
            <stop offset="100%" stop-color="#0369A1" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="krk-body" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stop-color="#5EEAD4"/>
            <stop offset="52%" stop-color="#14B8A6"/>
            <stop offset="100%" stop-color="#0F766E"/>
          </linearGradient>
          <linearGradient id="krk-sand" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#FDE68A"/>
            <stop offset="100%" stop-color="#F59E0B"/>
          </linearGradient>
        </defs>

        <!-- Glowing Coral Lagoon Habitat -->
        <g data-rig="habitat" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="380" cy="240" rx="310" ry="180" fill="url(#krk-glow)"/>
          <!-- Coral branches -->
          <path d="M116 364 V276 M116 320 L86 292 M116 304 L144 280" fill="none" stroke="#FB7185" stroke-width="14"/>
          <path d="M116 364 V276 M116 320 L86 292 M116 304 L144 280" fill="none" stroke="#1E293B" stroke-width="3.5"/>
          <path d="M644 364 V284 M644 322 L614 294 M644 310 L670 286" fill="none" stroke="#A78BFA" stroke-width="14"/>
          <path d="M644 364 V284 M644 322 L614 294 M644 310 L670 286" fill="none" stroke="#1E293B" stroke-width="3.5"/>

          <!-- Swaying Kelp Fronds -->
          <g data-rig="propB">
            <path d="M150 364 Q142 328 158 296 Q172 264 156 236" fill="none" stroke="#10B981" stroke-width="10" opacity="0.82"/>
            <path d="M610 364 Q618 326 600 294 Q586 266 602 242" fill="none" stroke="#10B981" stroke-width="10" opacity="0.82"/>
          </g>

          <!-- Rising Ocean Bubbles -->
          <g data-rig="propA">
            <circle cx="192" cy="144" r="10" fill="rgba(255,255,255,0.45)" stroke="#38BDF8" stroke-width="2.5"/>
            <circle cx="576" cy="122" r="13" fill="rgba(255,255,255,0.45)" stroke="#38BDF8" stroke-width="2.5"/>
            <circle cx="548" cy="158" r="7" fill="rgba(255,255,255,0.45)" stroke="#38BDF8" stroke-width="2"/>
          </g>

          <ellipse cx="380" cy="392" rx="268" ry="38" fill="#0F172A" opacity="0.22"/>
          <path d="M126 382 Q156 346 260 348 L510 348 Q614 346 636 382 Q606 408 380 408 Q154 408 126 382 Z" fill="url(#krk-sand)" stroke="#1E293B" stroke-width="4"/>
          <path d="M174 364 Q380 352 586 364" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.4"/>
          <!-- Scallop Shell Detail -->
          <path d="M542 374 Q556 356 570 374 Z" fill="#FDA4AF" stroke="#1E293B" stroke-width="2.5"/>
        </g>

        <!-- Tentacle 1 (Far-Left 2-Joint Curling Arm) -->
        <g data-rig="tail" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M312 316 C246 334 188 326 164 286" fill="none" stroke="#1E293B" stroke-width="26"/>
          <path d="M312 316 C246 334 188 326 164 286" fill="none" stroke="url(#krk-body)" stroke-width="17"/>
          <circle cx="244" cy="322" r="4.2" fill="#FDE68A" stroke-width="2"/>
          <circle cx="206" cy="316" r="4.2" fill="#FDE68A" stroke-width="2"/>
          <g data-rig="tailTip">
            <path d="M164 286 C142 246 160 208 194 212 C214 216 212 242 190 242" fill="none" stroke="#1E293B" stroke-width="20"/>
            <path d="M164 286 C142 246 160 208 194 212 C214 216 212 242 190 242" fill="none" stroke="url(#krk-body)" stroke-width="12"/>
            <circle cx="164" cy="256" r="4" fill="#FDE68A" stroke-width="2"/>
            <circle cx="176" cy="228" r="3.8" fill="#FDE68A" stroke-width="2"/>
          </g>
        </g>

        <!-- Tentacles 2 & 7 (Upper-Left & Upper-Right 2-Joint Waving Arms) -->
        <g data-rig="wingL" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M320 294 C274 294 242 280 226 254" fill="none" stroke="#1E293B" stroke-width="24"/>
          <path d="M320 294 C274 294 242 280 226 254" fill="none" stroke="url(#krk-body)" stroke-width="15"/>
          <circle cx="268" cy="288" r="4" fill="#FDE68A" stroke-width="2"/>
          <g data-rig="wingTipL">
            <path d="M226 254 C202 224 214 192 240 198 C254 202 252 222 236 226" fill="none" stroke="#1E293B" stroke-width="18"/>
            <path d="M226 254 C202 224 214 192 240 198 C254 202 252 222 236 226" fill="none" stroke="url(#krk-body)" stroke-width="10"/>
            <circle cx="220" cy="224" r="3.8" fill="#FDE68A" stroke-width="2"/>
          </g>
        </g>
        <g data-rig="wingR" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M440 294 C486 294 518 280 534 254" fill="none" stroke="#1E293B" stroke-width="24"/>
          <path d="M440 294 C486 294 518 280 534 254" fill="none" stroke="url(#krk-body)" stroke-width="15"/>
          <circle cx="492" cy="288" r="4" fill="#FDE68A" stroke-width="2"/>
          <g data-rig="wingTipR">
            <path d="M534 254 C558 224 546 192 520 198 C506 202 508 222 524 226" fill="none" stroke="#1E293B" stroke-width="18"/>
            <path d="M534 254 C558 224 546 192 520 198 C506 202 508 222 524 226" fill="none" stroke="url(#krk-body)" stroke-width="10"/>
            <circle cx="540" cy="224" r="3.8" fill="#FDE68A" stroke-width="2"/>
          </g>
        </g>

        <!-- Octopus Mantle Base + Tentacle 8 (Far-Right Curling Arm) -->
        <g data-rig="chest" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <!-- Tentacle 8 (Far-Right) -->
          <path d="M448 316 C514 334 572 326 596 286 C618 246 600 208 566 212 C546 216 548 242 570 242" fill="none" stroke="#1E293B" stroke-width="24"/>
          <path d="M448 316 C514 334 572 326 596 286 C618 246 600 208 566 212 C546 216 548 242 570 242" fill="none" stroke="url(#krk-body)" stroke-width="15"/>
          <circle cx="516" cy="322" r="4.2" fill="#FDE68A" stroke-width="2"/>
          <circle cx="554" cy="316" r="4.2" fill="#FDE68A" stroke-width="2"/>
          <circle cx="592" cy="264" r="4" fill="#FDE68A" stroke-width="2"/>
          <!-- Compact Neck / Skirt Base -->
          <ellipse cx="380" cy="296" rx="74" ry="38" fill="url(#krk-body)"/>
          <ellipse cx="380" cy="306" rx="48" ry="22" fill="#CCFBF1" stroke-width="3"/>
        </g>

        <!-- Tentacles 3, 4, 5, 6 (Front Radiating Curling Arms) -->
        <g data-rig="paws" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <!-- Tentacle 3 (Mid-Left) -->
          <g data-rig="pawL">
            <path d="M332 316 C302 338 268 358 244 352 C226 346 228 326 248 328" fill="none" stroke="#1E293B" stroke-width="24"/>
            <path d="M332 316 C302 338 268 358 244 352 C226 346 228 326 248 328" fill="none" stroke="url(#krk-body)" stroke-width="15"/>
            <circle cx="294" cy="342" r="4.2" fill="#FDE68A" stroke-width="2"/>
            <circle cx="262" cy="350" r="4" fill="#FDE68A" stroke-width="2"/>
          </g>
          <!-- Tentacles 4 & 5 (Center-Left & Center-Right) -->
          <g data-rig="pawMid">
            <path d="M362 320 C356 348 336 372 316 372 C300 372 300 354 316 352" fill="none" stroke="#1E293B" stroke-width="22"/>
            <path d="M362 320 C356 348 336 372 316 372 C300 372 300 354 316 352" fill="none" stroke="url(#krk-body)" stroke-width="13"/>
            <circle cx="348" cy="352" r="4" fill="#FDE68A" stroke-width="2"/>
            <circle cx="326" cy="368" r="3.8" fill="#FDE68A" stroke-width="2"/>

            <path d="M398 320 C404 348 424 372 444 372 C460 372 460 354 444 352" fill="none" stroke="#1E293B" stroke-width="22"/>
            <path d="M398 320 C404 348 424 372 444 372 C460 372 460 354 444 352" fill="none" stroke="url(#krk-body)" stroke-width="13"/>
            <circle cx="412" cy="352" r="4" fill="#FDE68A" stroke-width="2"/>
            <circle cx="434" cy="368" r="3.8" fill="#FDE68A" stroke-width="2"/>
          </g>
          <!-- Tentacle 6 (Mid-Right) -->
          <g data-rig="pawR">
            <path d="M428 316 C458 338 492 358 516 352 C534 346 532 326 512 328" fill="none" stroke="#1E293B" stroke-width="24"/>
            <path d="M428 316 C458 338 492 358 516 352 C534 346 532 326 512 328" fill="none" stroke="url(#krk-body)" stroke-width="15"/>
            <circle cx="466" cy="342" r="4.2" fill="#FDE68A" stroke-width="2"/>
            <circle cx="498" cy="350" r="4" fill="#FDE68A" stroke-width="2"/>
          </g>
        </g>

        <!-- Kraken Dome Head Rig -->
        <g data-rig="head" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <g data-rig="earL">
            <path d="M286 170 C244 156 238 198 276 206 Z" fill="#FB7185"/>
          </g>
          <g data-rig="earR">
            <path d="M474 170 C516 156 522 198 484 206 Z" fill="#FB7185"/>
          </g>

          <path d="M276 218 C268 120 318 76 380 76 C442 76 492 120 484 218 C478 260 436 278 380 278 C324 278 282 260 276 218 Z" fill="url(#krk-body)"/>
          <ellipse cx="332" cy="126" rx="34" ry="12" transform="rotate(-24 332 126)" fill="#FFFFFF" opacity="0.32" stroke="none"/>

          <g data-rig="nostrilGlow">
            <circle cx="380" cy="124" r="10" fill="#FDE047" opacity="0.88" stroke="#1E293B" stroke-width="2.5"/>
            <circle cx="348" cy="138" r="6" fill="#FDE047" opacity="0.88" stroke="#1E293B" stroke-width="2"/>
            <circle cx="412" cy="138" r="6" fill="#FDE047" opacity="0.88" stroke="#1E293B" stroke-width="2"/>
          </g>

          <g>
            <ellipse cx="342" cy="192" rx="22" ry="24" fill="#FFFFFF" stroke-width="3.5"/>
            <g data-rig="pupilL">
              <circle cx="344" cy="194" r="12" fill="#F59E0B" stroke="#1E293B" stroke-width="2.5"/>
              <circle cx="345" cy="194" r="6.5" fill="#1E293B" stroke="none"/>
              <circle cx="340" cy="188" r="4" fill="#FFFFFF" stroke="none"/>
            </g>
            <g data-rig="eyelidL">
              <ellipse cx="342" cy="192" rx="22.5" ry="24.5" fill="#0D9488" stroke="#1E293B" stroke-width="3.5"/>
              <path d="M325 196 Q342 207 359 196" fill="none" stroke="#1E293B" stroke-width="3.5"/>
            </g>
          </g>
          <g>
            <ellipse cx="418" cy="192" rx="22" ry="24" fill="#FFFFFF" stroke-width="3.5"/>
            <g data-rig="pupilR">
              <circle cx="416" cy="194" r="12" fill="#F59E0B" stroke="#1E293B" stroke-width="2.5"/>
              <circle cx="415" cy="194" r="6.5" fill="#1E293B" stroke="none"/>
              <circle cx="411" cy="188" r="4" fill="#FFFFFF" stroke="none"/>
            </g>
            <g data-rig="eyelidR">
              <ellipse cx="418" cy="192" rx="22.5" ry="24.5" fill="#0D9488" stroke="#1E293B" stroke-width="3.5"/>
              <path d="M401 196 Q418 207 435 196" fill="none" stroke="#1E293B" stroke-width="3.5"/>
            </g>
          </g>

          <g data-rig="browL" style="display:none" fill="none" stroke="#1E293B" stroke-width="10" stroke-linecap="square" stroke-linejoin="miter">
            <path d="M318 164 L342 150 L366 174"/>
          </g>
          <g data-rig="browR" style="display:none" fill="none" stroke="#1E293B" stroke-width="10" stroke-linecap="square" stroke-linejoin="miter">
            <path d="M394 174 L418 150 L442 164"/>
          </g>

          <g data-rig="mouthSleep">
            <path d="M366 234 Q380 244 394 234" fill="none" stroke="#1E293B" stroke-width="3.5"/>
          </g>
          <g data-rig="sleepBubble">
            <circle cx="394" cy="236" r="12" fill="#CCFBF1" opacity="0.65" stroke="#1E293B" stroke-width="2.5"/>
            <circle cx="390" cy="232" r="3" fill="#FFFFFF" opacity="0.85" stroke="none"/>
          </g>
          <g data-rig="mouthStir" style="display:none">
            <circle cx="380" cy="236" r="9" fill="#FB7185" stroke="#1E293B" stroke-width="3"/>
          </g>
          <g data-rig="mouthRoar" style="display:none">
            <ellipse cx="380" cy="240" rx="28" ry="20" fill="#7F1D1D" stroke="#1E293B" stroke-width="4"/>
            <ellipse cx="380" cy="251" rx="16" ry="7" fill="#FB7185" stroke="none"/>
          </g>
        </g>

        <g data-rig="roarFx" style="display:none" fill="none" stroke-linecap="round">
          <circle cx="380" cy="230" r="80" stroke="#38BDF8" stroke-width="6" stroke-dasharray="16 14"/>
          <circle cx="380" cy="230" r="118" stroke="#5EEAD4" stroke-width="5" stroke-dasharray="22 18" opacity="0.85"/>
        </g>
      </svg>
    `;
  }

  function renderBeastSvg(charKey) {
    if (charKey === 'lion') return buildLionSvg();
    if (charKey === 'tiger') return buildTigerSvg();
    if (charKey === 'owl') return buildOwlSvg();
    if (charKey === 'fox') return buildFoxSvg();
    if (charKey === 'kraken') return buildKrakenSvg();
    return buildDragonSvg();
  }

  /* =========================================================================
     2. ARTICULATED BOSS MONSTERS (ROAR BATTLE) — viewBox="0 0 760 460"
     ========================================================================= */

  function buildBossCommonShared(prefix, auraColor, accentColor, variant = 0) {
    const isRank2 = variant === 1;
    return {
      arena: `
        <g data-rig="bossArenaBg" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="380" cy="242" rx="305" ry="178" fill="url(#${prefix}-aura)"/>
          <ellipse cx="380" cy="396" rx="236" ry="34" fill="#0F172A" opacity="0.28"/>
          <ellipse cx="380" cy="388" rx="196" ry="20" fill="none" stroke="${auraColor}" stroke-width="3" stroke-dasharray="16 12" opacity="0.65"/>
        </g>
        <g data-rig="bossAura">
          <circle cx="380" cy="224" r="158" fill="none" stroke="${accentColor}" stroke-width="${isRank2 ? 5 : 4}" stroke-dasharray="${isRank2 ? '28 14' : '24 18'}" opacity="0.48"/>
          <circle cx="380" cy="224" r="184" fill="none" stroke="${auraColor}" stroke-width="3" stroke-dasharray="10 22" opacity="0.35"/>
          ${isRank2 ? '<polygon points="380,46 394,74 422,82 396,94 380,120 364,94 338,82 366,74" fill="' + accentColor + '" opacity="0.22" stroke="none"/>' : ''}
        </g>
      `,
      hitGlow: `
        <g data-rig="bossHitGlow" style="display:none; opacity:0" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="380" cy="228" r="144" fill="#FEF08A" opacity="0.24"/>
          <circle cx="380" cy="228" r="118" fill="none" stroke="#FDE047" stroke-width="7" stroke-dasharray="24 16" opacity="0.88"/>
          <polygon points="380,68 400,148 476,108 426,184 514,202 428,238 494,306 408,274 380,356 352,274 266,306 332,238 246,202 334,184 284,108 360,148" fill="#FEF9C3" opacity="0.34"/>
        </g>
      `,
      shield: `
        <g data-rig="bossShield" style="display:none">
          <ellipse cx="380" cy="232" rx="188" ry="158" fill="rgba(56,189,248,0.12)" stroke="#38BDF8" stroke-width="4.5" stroke-dasharray="18 10"/>
          <ellipse cx="380" cy="232" rx="172" ry="144" fill="none" stroke="#BAE6FD" stroke-width="2" opacity="0.75"/>
        </g>
      `,
      cracks: `
        <g data-rig="bossCracks1" style="display:none" fill="none" stroke="#1E293B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M312 184 L332 204 L320 224 L338 238"/>
          <path d="M442 252 L424 270 L438 292"/>
          <rect x="444" y="216" width="34" height="14" rx="4" transform="rotate(-16 461 223)" fill="#FEF3C7" stroke="#1E293B" stroke-width="2.5"/>
        </g>
        <g data-rig="bossCracks2" style="display:none" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path d="M396 144 L382 172 L404 196 L388 220" stroke="#FACC15" stroke-width="5"/>
          <path d="M396 144 L382 172 L404 196 L388 220" stroke="#EF4444" stroke-width="2.5"/>
          <path d="M294 268 L320 282 L310 306 L334 320" stroke="#1E293B" stroke-width="4"/>
          <g data-rig="bossSweat">
            <path d="M492 146 C498 160 508 168 500 180 C492 188 482 182 484 170 Z" fill="#38BDF8" stroke="#1E293B" stroke-width="3"/>
          </g>
        </g>
      `,
      koStars: `
        <g data-rig="bossKoStars" style="display:none" stroke="#1E293B" stroke-width="2.5" stroke-linejoin="round">
          <polygon points="300,92 306,104 320,106 310,114 312,128 300,120 288,128 290,114 280,106 294,104" fill="#FACC15"/>
          <polygon points="380,68 386,80 400,82 390,90 392,104 380,96 368,104 370,90 360,82 374,80" fill="#FDE047"/>
          <polygon points="460,92 466,104 480,106 470,114 472,128 460,120 448,128 450,114 440,106 454,104" fill="#FACC15"/>
        </g>
      `
    };
  }

  function buildSlimeBoss(variant) {
    const isRoyal = variant === 1;
    const c1 = isRoyal ? '#F472B6' : '#4ADE80';
    const c2 = isRoyal ? '#DB2777' : '#16A34A';
    const crownFill = isRoyal ? '#FACC15' : '#CBD5E1';
    const gemFill = isRoyal ? '#38BDF8' : '#EF4444';
    const shared = buildBossCommonShared('bsl', isRoyal ? '#F43F5E' : '#22C55E', isRoyal ? '#FACC15' : '#A3E635', variant);
    return `
      <svg id="svgBossActive" class="boss-svg" data-archetype="slime" data-variant="${variant}" viewBox="0 0 760 460" role="img" aria-label="${isRoyal ? 'King Mega-Slime' : 'Grumble Blob'}">
        <defs>
          <radialGradient id="bsl-aura" cx="50%" cy="54%" r="50%">
            <stop offset="0%" stop-color="${c1}" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="${c2}" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="bsl-body" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stop-color="${c1}"/>
            <stop offset="100%" stop-color="${c2}"/>
          </linearGradient>
        </defs>
        ${shared.arena}
        ${shared.hitGlow}
        <g data-rig="bossBody" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <!-- 2-Joint Articulated Gooey Arms & Fists -->
          <g data-rig="bossArmL">
            <path d="M244 274 C224 264 210 264 202 272 L212 300 C226 306 238 302 248 296 Z" fill="url(#bsl-body)"/>
            <g data-rig="bossHandL">
              <circle cx="196" cy="282" r="22" fill="url(#bsl-body)"/>
              <ellipse cx="188" cy="274" rx="7" ry="4" fill="#FFFFFF" opacity="0.38" stroke="none"/>
            </g>
          </g>
          <g data-rig="bossArmR">
            <path d="M516 274 C536 264 550 264 558 272 L548 300 C534 306 522 302 512 296 Z" fill="url(#bsl-body)"/>
            <g data-rig="bossHandR">
              <circle cx="564" cy="282" r="22" fill="url(#bsl-body)"/>
              <ellipse cx="556" cy="274" rx="7" ry="4" fill="#FFFFFF" opacity="0.38" stroke="none"/>
            </g>
          </g>

          <!-- Wobbling Blob Dome & Rim Shading -->
          <path d="M226 356 C214 250 264 134 380 134 C496 134 546 250 534 356 C512 376 462 378 380 378 C298 378 248 376 226 356 Z" fill="url(#bsl-body)"/>
          <path d="M244 352 Q380 372 516 352" fill="none" stroke="#1E293B" stroke-width="8" opacity="0.16"/>
          <!-- Pulsing Internal Jelly Nucleus -->
          <g data-rig="bossCore">
            <circle cx="380" cy="322" r="26" fill="#FFFFFF" opacity="0.24" stroke="#FFFFFF" stroke-width="2.5"/>
            <circle cx="380" cy="322" r="12" fill="${gemFill}" opacity="0.45" stroke="none"/>
          </g>
          <!-- Floating Internal Jelly Bubbles -->
          <g data-rig="bossPropA">
            <circle cx="294" cy="306" r="14" fill="#FFFFFF" opacity="0.34" stroke="none"/>
            <circle cx="274" cy="264" r="7" fill="#FFFFFF" opacity="0.28" stroke="none"/>
          </g>
          <g data-rig="bossPropB">
            <circle cx="468" cy="296" r="18" fill="#FFFFFF" opacity="0.3" stroke="none"/>
            <circle cx="490" cy="252" r="8" fill="#FFFFFF" opacity="0.28" stroke="none"/>
          </g>
          <ellipse cx="322" cy="186" rx="44" ry="16" transform="rotate(-18 322 186)" fill="#FFFFFF" opacity="0.48" stroke="none"/>

          <g data-rig="bossHead">
            <!-- Secondary-lagged Royal Crown -->
            <g data-rig="bossCrown">
              <polygon points="326,144 338,98 364,124 380,86 396,124 422,98 434,144" fill="${crownFill}"/>
              <circle cx="380" cy="124" r="7" fill="${gemFill}" stroke-width="2.5"/>
              ${isRoyal ? '<circle cx="348" cy="128" r="5" fill="#F43F5E" stroke-width="2"/><circle cx="412" cy="128" r="5" fill="#F43F5E" stroke-width="2"/>' : ''}
            </g>

            <!-- Healthy Cheeky Face -->
            <g data-rig="bossFaceHealthy">
              <circle cx="334" cy="228" r="21" fill="#FFFFFF" stroke-width="3.5"/>
              <circle cx="338" cy="228" r="10" fill="#1E293B" stroke="none"/>
              <circle cx="333" cy="222" r="4" fill="#FFFFFF" stroke="none"/>
              <circle cx="426" cy="228" r="21" fill="#FFFFFF" stroke-width="3.5"/>
              <circle cx="422" cy="228" r="10" fill="#1E293B" stroke="none"/>
              <circle cx="417" cy="222" r="4" fill="#FFFFFF" stroke="none"/>
              <path d="M308 198 L356 212 M452 198 L404 212" stroke="#1E293B" stroke-width="6"/>
              <g data-rig="bossJaw">
                <path d="M326 276 Q380 306 434 276 Q424 316 380 318 Q336 316 326 276 Z" fill="#7F1D1D"/>
                <polygon points="348,282 356,298 364,284" fill="#FFFFFF" stroke-width="2.5"/>
                <polygon points="396,284 404,298 412,282" fill="#FFFFFF" stroke-width="2.5"/>
              </g>
            </g>

            <g data-rig="bossFaceHurt" style="display:none">
              <path d="M316 216 L348 228 L316 240 M444 216 L412 228 L444 240" fill="none" stroke="#1E293B" stroke-width="6"/>
              <path d="M342 292 Q360 274 380 290 Q400 274 418 292" fill="none" stroke="#1E293B" stroke-width="5.5"/>
            </g>

            <g data-rig="bossFaceKo" style="display:none">
              <path d="M318 226 C318 214 342 214 342 226 C342 238 324 238 324 226" fill="none" stroke="#1E293B" stroke-width="4.5"/>
              <path d="M418 226 C418 214 442 214 442 226 C442 238 424 238 424 226" fill="none" stroke="#1E293B" stroke-width="4.5"/>
              <ellipse cx="380" cy="290" rx="22" ry="14" fill="#7F1D1D"/>
              <ellipse cx="386" cy="300" rx="11" ry="7" fill="#FB7185" stroke-width="2.5"/>
            </g>
          </g>
        </g>
        ${shared.cracks}
        ${shared.shield}
        ${shared.koStars}
      </svg>
    `;
  }

  function buildGoblinBoss(variant) {
    const isWarlord = variant === 1;
    const skinTop = isWarlord ? '#C084FC' : '#A3E635';
    const skinBot = isWarlord ? '#7E22CE' : '#4D7C0F';
    const armorFill = isWarlord ? '#F59E0B' : '#F97316';
    const shared = buildBossCommonShared('bgb', isWarlord ? '#A855F7' : '#84CC16', '#F97316', variant);
    const weaponMarkup = isWarlord
      ? `<line x1="176" y1="262" x2="176" y2="162" stroke="#78350F" stroke-width="8"/>
         <path d="M176 174 L144 152 L144 198 Z" fill="#CBD5E1"/>
         <path d="M176 174 L208 152 L208 198 Z" fill="#CBD5E1"/>`
      : `<path d="M188 242 L158 176 L174 170 L202 238 Z" fill="#78350F"/>
         <circle cx="164" cy="174" r="14" fill="#94A3B8"/>
         <circle cx="156" cy="166" r="4" fill="#FEF08A" stroke="none"/>`;
    return `
      <svg id="svgBossActive" class="boss-svg" data-archetype="goblin" data-variant="${variant}" viewBox="0 0 760 460" role="img" aria-label="${isWarlord ? 'Warlord Snarl' : 'Rumble Imp'}">
        <defs>
          <radialGradient id="bgb-aura" cx="50%" cy="54%" r="50%">
            <stop offset="0%" stop-color="${skinTop}" stop-opacity="0.32"/>
            <stop offset="100%" stop-color="${skinBot}" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="bgb-skin" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stop-color="${skinTop}"/>
            <stop offset="100%" stop-color="${skinBot}"/>
          </linearGradient>
        </defs>
        ${shared.arena}
        ${shared.hitGlow}
        <g data-rig="bossBody" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <!-- 2-Joint Spiky Arms + Club/Battle Axe -->
          <g data-rig="bossArmL">
            <path d="M272 254 L218 232 L210 272 L264 294 Z" fill="url(#bgb-skin)"/>
            <g data-rig="bossHandL">
              ${weaponMarkup}
              <circle cx="196" cy="252" r="22" fill="url(#bgb-skin)"/>
            </g>
          </g>
          <g data-rig="bossArmR">
            <path d="M488 254 L542 232 L550 272 L496 294 Z" fill="url(#bgb-skin)"/>
            <g data-rig="bossHandR">
              <circle cx="564" cy="252" r="22" fill="url(#bgb-skin)"/>
              <polygon points="578,242 594,234 584,252" fill="#FEF08A" stroke-width="2.5"/>
            </g>
          </g>

          <!-- Squat Armored Torso & War Gem Core -->
          <ellipse cx="380" cy="296" rx="116" ry="78" fill="#475569"/>
          <path d="M280 264 L380 286 L480 264" fill="none" stroke="${armorFill}" stroke-width="10"/>
          <g data-rig="bossCore">
            <circle cx="380" cy="290" r="18" fill="${armorFill}"/>
            <circle cx="380" cy="290" r="8" fill="#FEF08A" stroke="none"/>
          </g>

          <g data-rig="bossHead">
            <!-- Long Pointy Twitching Ears -->
            <g data-rig="bossEarL">
              <path d="M286 184 L214 150 L272 214 Z" fill="url(#bgb-skin)"/>
            </g>
            <g data-rig="bossEarR">
              <path d="M474 184 L546 150 L488 214 Z" fill="url(#bgb-skin)"/>
            </g>
            <!-- War Crest / Mohawk -->
            <g data-rig="bossCrown">
              <polygon points="366,120 380,82 394,120" fill="${armorFill}"/>
              ${isWarlord ? '<polygon points="350,124 360,92 372,120" fill="#EF4444"/><polygon points="388,120 400,92 410,124" fill="#EF4444"/>' : ''}
            </g>
            <!-- Curved Horns -->
            <path d="M324 142 C308 100 284 96 286 122 C294 134 304 144 316 154 Z" fill="#FEF08A"/>
            <path d="M436 142 C452 100 476 96 474 122 C466 134 456 144 444 154 Z" fill="#FEF08A"/>
            <ellipse cx="380" cy="190" rx="92" ry="74" fill="url(#bgb-skin)"/>
            <ellipse cx="338" cy="144" rx="28" ry="10" fill="#FFFFFF" opacity="0.22" stroke="none"/>

            <g data-rig="bossFaceHealthy">
              <ellipse cx="340" cy="184" rx="22" ry="20" fill="#FEF08A" stroke-width="3.5"/>
              <circle cx="342" cy="184" r="9" fill="#DC2626" stroke="#1E293B" stroke-width="2"/>
              <circle cx="342" cy="184" r="4.5" fill="#1E293B" stroke="none"/>
              <ellipse cx="420" cy="184" rx="22" ry="20" fill="#FEF08A" stroke-width="3.5"/>
              <circle cx="418" cy="184" r="9" fill="#DC2626" stroke="#1E293B" stroke-width="2"/>
              <circle cx="418" cy="184" r="4.5" fill="#1E293B" stroke="none"/>
              <path d="M312 154 L362 172 M448 154 L398 172" stroke="#1E293B" stroke-width="6"/>
              <g data-rig="bossJaw">
                <path d="M318 228 Q380 256 442 228" fill="none" stroke="#1E293B" stroke-width="5"/>
                <polygon points="334,234 342,210 352,236" fill="#FFFFFF" stroke-width="3"/>
                <polygon points="408,236 418,210 426,234" fill="#FFFFFF" stroke-width="3"/>
              </g>
            </g>

            <g data-rig="bossFaceHurt" style="display:none">
              <path d="M318 174 L352 184 L318 194 M442 174 L408 184 L442 194" fill="none" stroke="#1E293B" stroke-width="6"/>
              <path d="M336 236 Q358 218 380 234 Q402 218 424 236" fill="none" stroke="#1E293B" stroke-width="5.5"/>
            </g>

            <g data-rig="bossFaceKo" style="display:none">
              <path d="M324 184 C324 170 350 170 350 184 C350 196 332 196 332 184" fill="none" stroke="#1E293B" stroke-width="4.5"/>
              <path d="M410 184 C410 170 436 170 436 184 C436 196 418 196 418 184" fill="none" stroke="#1E293B" stroke-width="4.5"/>
              <ellipse cx="380" cy="232" rx="22" ry="13" fill="#7F1D1D"/>
            </g>
          </g>
        </g>
        ${shared.cracks}
        ${shared.shield}
        ${shared.koStars}
      </svg>
    `;
  }

  function buildYetiBoss(variant) {
    const isTitan = variant === 1;
    const furTop = isTitan ? '#E0E7FF' : '#F8FAFC';
    const furBot = isTitan ? '#818CF8' : '#BAE6FD';
    const skinFill = isTitan ? '#4F46E5' : '#0284C7';
    const shared = buildBossCommonShared('byt', '#38BDF8', '#A5F3FC', variant);
    return `
      <svg id="svgBossActive" class="boss-svg" data-archetype="yeti" data-variant="${variant}" viewBox="0 0 760 460" role="img" aria-label="${isTitan ? 'Blizzard Titan' : 'Frost Stomper'}">
        <defs>
          <radialGradient id="byt-aura" cx="50%" cy="54%" r="50%">
            <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="#0369A1" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="byt-fur" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stop-color="${furTop}"/>
            <stop offset="100%" stop-color="${furBot}"/>
          </linearGradient>
        </defs>
        ${shared.arena}
        ${shared.hitGlow}
        <g data-rig="bossBody" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <!-- Floating Frost Shards -->
          <g data-rig="bossPropA">
            <polygon points="214,132 224,148 214,164 204,148" fill="#67E8F9"/>
          </g>
          <g data-rig="bossPropB">
            <polygon points="546,132 556,148 546,164 536,148" fill="#67E8F9"/>
          </g>

          <!-- 2-Joint Heavy Snowy Arms & Fists -->
          <g data-rig="bossArmL">
            <path d="M242 232 C196 238 182 276 190 314 L248 314 Z" fill="url(#byt-fur)"/>
            <g data-rig="bossHandL">
              <ellipse cx="216" cy="328" rx="34" ry="26" fill="${skinFill}"/>
              <path d="M198 346 L194 358 M216 350 L216 362 M234 346 L238 358" stroke="#FFFFFF" stroke-width="3"/>
            </g>
          </g>
          <g data-rig="bossArmR">
            <path d="M518 232 C564 238 578 276 570 314 L512 314 Z" fill="url(#byt-fur)"/>
            <g data-rig="bossHandR">
              <ellipse cx="544" cy="328" rx="34" ry="26" fill="${skinFill}"/>
              <path d="M526 346 L522 358 M544 350 L544 362 M562 346 L566 358" stroke="#FFFFFF" stroke-width="3"/>
            </g>
          </g>

          <!-- Shaggy Mountain Torso + Glacial Core -->
          <path d="M242 356 C228 242 268 144 380 144 C492 144 532 242 518 356 Q380 384 242 356 Z" fill="url(#byt-fur)"/>
          <polygon points="274,172 248,118 304,150" fill="#67E8F9"/>
          <polygon points="486,172 512,118 456,150" fill="#67E8F9"/>
          <g data-rig="bossCore">
            <polygon points="380,274 402,298 380,326 358,298" fill="#67E8F9"/>
            <polygon points="380,284 392,298 380,316 368,298" fill="#ECFEFF" stroke="none"/>
          </g>

          <g data-rig="bossHead">
            <g data-rig="bossCrown">
              <polygon points="364,142 380,104 396,142" fill="#67E8F9"/>
              ${isTitan ? '<polygon points="342,146 354,116 368,144" fill="#A5F3FC"/><polygon points="392,144 406,116 418,146" fill="#A5F3FC"/>' : ''}
            </g>
            <path d="M312 138 C286 102 292 78 322 96 L338 126 Z" fill="#FDE047"/>
            <path d="M448 138 C474 102 468 78 438 96 L422 126 Z" fill="#FDE047"/>
            <ellipse cx="380" cy="204" rx="82" ry="62" fill="${skinFill}"/>

            <g data-rig="bossFaceHealthy">
              <circle cx="344" cy="194" r="18" fill="#FFFFFF" stroke-width="3.5"/>
              <circle cx="348" cy="194" r="8" fill="#0F172A" stroke="none"/>
              <circle cx="416" cy="194" r="18" fill="#FFFFFF" stroke-width="3.5"/>
              <circle cx="412" cy="194" r="8" fill="#0F172A" stroke="none"/>
              <path d="M318 168 L368 182 M442 168 L392 182" stroke="#E0F2FE" stroke-width="6"/>
              <g data-rig="bossJaw">
                <path d="M332 238 Q380 258 428 238 Q420 264 380 266 Q340 264 332 238 Z" fill="#1E293B"/>
                <polygon points="348,241 356,226 364,244" fill="#FFFFFF" stroke-width="2.5"/>
                <polygon points="396,244 404,226 412,241" fill="#FFFFFF" stroke-width="2.5"/>
              </g>
            </g>

            <g data-rig="bossFaceHurt" style="display:none">
              <path d="M326 184 L358 194 L326 204 M434 184 L402 194 L434 204" fill="none" stroke="#FFFFFF" stroke-width="5.5"/>
              <path d="M346 244 Q362 228 380 242 Q398 228 414 244" fill="none" stroke="#E0F2FE" stroke-width="5.5"/>
            </g>

            <g data-rig="bossFaceKo" style="display:none">
              <path d="M328 194 C328 182 354 182 354 194 C354 204 336 204 336 194" fill="none" stroke="#FFFFFF" stroke-width="4.5"/>
              <path d="M406 194 C406 182 432 182 432 194 C432 204 414 204 414 194" fill="none" stroke="#FFFFFF" stroke-width="4.5"/>
              <ellipse cx="380" cy="244" rx="20" ry="12" fill="#0F172A"/>
            </g>
          </g>
        </g>
        ${shared.cracks}
        ${shared.shield}
        ${shared.koStars}
      </svg>
    `;
  }

  function buildGolemBoss(variant) {
    const isVolcano = variant === 1;
    const stoneTop = isVolcano ? '#44403C' : '#64748B';
    const stoneBot = isVolcano ? '#1C1917' : '#334155';
    const lavaGlow = isVolcano ? '#EF4444' : '#F97316';
    const shared = buildBossCommonShared('bgl', lavaGlow, '#FACC15', variant);
    return `
      <svg id="svgBossActive" class="boss-svg" data-archetype="golem" data-variant="${variant}" viewBox="0 0 760 460" role="img" aria-label="${isVolcano ? 'Volcano Colossus' : 'Cinder Crusher'}">
        <defs>
          <radialGradient id="bgl-aura" cx="50%" cy="54%" r="50%">
            <stop offset="0%" stop-color="${lavaGlow}" stop-opacity="0.35"/>
            <stop offset="100%" stop-color="#7C2D12" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="bgl-rock" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stop-color="${stoneTop}"/>
            <stop offset="100%" stop-color="${stoneBot}"/>
          </linearGradient>
        </defs>
        ${shared.arena}
        ${shared.hitGlow}
        <g data-rig="bossBody" stroke="#0F172A" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <!-- Orbiting Floating Cinder Boulders -->
          <g data-rig="bossPropA">
            <polygon points="196,144 214,140 220,164 200,174 186,160" fill="url(#bgl-rock)"/>
            <circle cx="204" cy="158" r="4" fill="${lavaGlow}" stroke="none"/>
          </g>
          <g data-rig="bossPropB">
            <polygon points="552,140 572,148 566,170 546,164" fill="url(#bgl-rock)"/>
            <circle cx="558" cy="156" r="4" fill="#FACC15" stroke="none"/>
          </g>

          <!-- 2-Joint Floating Magma Boulder Arms & Fists -->
          <g data-rig="bossArmL">
            <polygon points="220,218 258,210 264,250 226,258" fill="url(#bgl-rock)"/>
            <g data-rig="bossHandL">
              <polygon points="178,242 226,236 240,286 202,316 164,280" fill="url(#bgl-rock)"/>
              <path d="M190 258 L218 278 L200 294" fill="none" stroke="${lavaGlow}" stroke-width="5"/>
            </g>
          </g>
          <g data-rig="bossArmR">
            <polygon points="540,218 502,210 496,250 534,258" fill="url(#bgl-rock)"/>
            <g data-rig="bossHandR">
              <polygon points="582,242 534,236 520,286 558,316 596,280" fill="url(#bgl-rock)"/>
              <path d="M570 258 L542 278 L560 294" fill="none" stroke="${lavaGlow}" stroke-width="5"/>
            </g>
          </g>

          <!-- Monolithic Chest & Rotating Molten Core -->
          <polygon points="274,174 486,174 522,294 468,366 292,366 238,294" fill="url(#bgl-rock)"/>
          <path d="M312 246 L354 274 M448 246 L406 274 M380 322 V354" fill="none" stroke="${lavaGlow}" stroke-width="6"/>
          <g data-rig="bossCore">
            <circle cx="380" cy="288" r="34" fill="#FEF08A" stroke="${lavaGlow}" stroke-width="8"/>
            <polygon points="380,264 398,288 380,312 362,288" fill="${lavaGlow}" opacity="0.65" stroke="none"/>
          </g>

          <g data-rig="bossHead">
            <g data-rig="bossCrown">
              <polygon points="338,100 356,62 374,94" fill="${lavaGlow}"/>
              <polygon points="386,94 404,62 422,100" fill="${lavaGlow}"/>
            </g>
            <polygon points="312,110 380,82 448,110 462,216 380,238 298,216" fill="url(#bgl-rock)"/>

            <g data-rig="bossFaceHealthy">
              <polygon points="322,150 366,162 356,184 324,178" fill="#FEF08A" stroke-width="3"/>
              <polygon points="438,150 394,162 404,184 436,178" fill="#FEF08A" stroke-width="3"/>
              <g data-rig="bossJaw">
                <path d="M332 204 L356 218 L380 206 L404 218 L428 204" fill="none" stroke="${lavaGlow}" stroke-width="6"/>
              </g>
            </g>

            <g data-rig="bossFaceHurt" style="display:none">
              <path d="M324 156 L360 168 L324 180 M436 156 L400 168 L436 180" fill="none" stroke="#FDE047" stroke-width="5.5"/>
              <path d="M342 212 Q380 198 418 212" fill="none" stroke="#FACC15" stroke-width="5"/>
            </g>

            <g data-rig="bossFaceKo" style="display:none">
              <path d="M328 168 C328 156 356 156 356 168 C356 180 336 180 336 168" fill="none" stroke="#FEF08A" stroke-width="4.5"/>
              <path d="M404 168 C404 156 432 156 432 168 C432 180 412 180 412 168" fill="none" stroke="#FEF08A" stroke-width="4.5"/>
              <ellipse cx="380" cy="212" rx="18" ry="10" fill="#7C2D12"/>
            </g>
          </g>
        </g>
        ${shared.cracks}
        ${shared.shield}
        ${shared.koStars}
      </svg>
    `;
  }

  function buildMechaBoss(variant) {
    const isGold = variant === 1;
    const metalTop = isGold ? '#FACC15' : '#94A3B8';
    const metalBot = isGold ? '#D97706' : '#475569';
    const neonGlow = isGold ? '#EF4444' : '#38BDF8';
    const shared = buildBossCommonShared('bmc', neonGlow, '#FDE047', variant);
    return `
      <svg id="svgBossActive" class="boss-svg" data-archetype="mecha" data-variant="${variant}" viewBox="0 0 760 460" role="img" aria-label="Volt-Bot 9000">
        <defs>
          <radialGradient id="bmc-aura" cx="50%" cy="54%" r="50%">
            <stop offset="0%" stop-color="${neonGlow}" stop-opacity="0.32"/>
            <stop offset="100%" stop-color="${metalBot}" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="bmc-steel" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stop-color="${metalTop}"/>
            <stop offset="100%" stop-color="${metalBot}"/>
          </linearGradient>
        </defs>
        ${shared.arena}
        ${shared.hitGlow}
        <g data-rig="bossBody" stroke="#0F172A" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <!-- Shoulder Vent Spark Rings -->
          <g data-rig="bossPropA">
            <polygon points="246,198 256,214 236,214" fill="#FDE047" stroke-width="2.5"/>
          </g>
          <g data-rig="bossPropB">
            <polygon points="514,198 524,214 504,214" fill="#FDE047" stroke-width="2.5"/>
          </g>

          <!-- 2-Joint Hydraulic Piston Claw Arms -->
          <g data-rig="bossArmL">
            <rect x="206" y="236" width="58" height="36" rx="12" fill="url(#bmc-steel)"/>
            <g data-rig="bossHandL">
              <circle cx="194" cy="254" r="14" fill="#334155"/>
              <path d="M188 238 L156 220 L166 238 M188 270 L156 288 L166 270" fill="none" stroke="#0F172A" stroke-width="7"/>
            </g>
          </g>
          <g data-rig="bossArmR">
            <rect x="496" y="236" width="58" height="36" rx="12" fill="url(#bmc-steel)"/>
            <g data-rig="bossHandR">
              <circle cx="566" cy="254" r="14" fill="#334155"/>
              <path d="M572 238 L604 220 L594 238 M572 270 L604 288 L594 270" fill="none" stroke="#0F172A" stroke-width="7"/>
            </g>
          </g>

          <!-- Riveted Robot Chassis & Spinning 6-Tooth Chest Turbine Core -->
          <rect x="262" y="218" width="236" height="148" rx="34" fill="url(#bmc-steel)"/>
          <circle cx="282" cy="238" r="4" fill="#334155" stroke="none"/>
          <circle cx="478" cy="238" r="4" fill="#334155" stroke="none"/>
          <circle cx="380" cy="296" r="38" fill="#0F172A"/>
          <g data-rig="bossCore">
            <polygon points="380,256 388,266 406,262 406,280 420,296 406,312 406,330 388,326 380,336 372,326 354,330 354,312 340,296 354,280 354,262 372,266" fill="${neonGlow}" stroke="#0F172A" stroke-width="3"/>
            <circle cx="380" cy="296" r="14" fill="#FEF08A" stroke="#0F172A" stroke-width="2.5"/>
          </g>

          <g data-rig="bossHead">
            <!-- Dual Springy Lightning Antennae -->
            <g data-rig="bossEarL">
              <line x1="334" y1="112" x2="320" y2="74" stroke="#0F172A" stroke-width="6"/>
              <circle cx="318" cy="70" r="10" fill="${neonGlow}"/>
            </g>
            <g data-rig="bossEarR">
              <line x1="426" y1="112" x2="440" y2="74" stroke="#0F172A" stroke-width="6"/>
              <circle cx="442" cy="70" r="10" fill="${neonGlow}"/>
            </g>
            <!-- Top Beacon Siren -->
            <g data-rig="bossCrown">
              <path d="M364 110 C364 90 396 90 396 110 Z" fill="#EF4444"/>
            </g>

            <!-- Visor Box Head -->
            <rect x="286" y="110" width="188" height="114" rx="28" fill="url(#bmc-steel)"/>
            <rect x="308" y="136" width="144" height="58" rx="16" fill="#0F172A"/>

            <g data-rig="bossFaceHealthy">
              <circle cx="348" cy="164" r="14" fill="${neonGlow}"/>
              <circle cx="412" cy="164" r="14" fill="${neonGlow}"/>
              <g data-rig="bossVisor">
                <rect x="372" y="146" width="16" height="36" rx="6" fill="#FDE047" opacity="0.88" stroke="none"/>
              </g>
              <g data-rig="bossJaw">
                <path d="M332 206 H428" stroke="#0F172A" stroke-width="6"/>
                <path d="M350 202 V212 M380 202 V212 M410 202 V212" stroke="#0F172A" stroke-width="3"/>
              </g>
            </g>

            <g data-rig="bossFaceHurt" style="display:none">
              <path d="M334 154 L360 164 L334 174 M426 154 L400 164 L426 174" fill="none" stroke="#FACC15" stroke-width="5.5"/>
              <path d="M338 206 Q380 194 422 206" fill="none" stroke="#EF4444" stroke-width="5"/>
            </g>

            <g data-rig="bossFaceKo" style="display:none">
              <path d="M334 164 C334 152 360 152 360 164 C360 174 342 174 342 164" fill="none" stroke="${neonGlow}" stroke-width="4.5"/>
              <path d="M400 164 C400 152 426 152 426 164 C426 174 408 174 408 164" fill="none" stroke="${neonGlow}" stroke-width="4.5"/>
              <path d="M342 206 L360 200 L380 212 L400 200 L418 206" fill="none" stroke="#FACC15" stroke-width="4"/>
            </g>
          </g>
        </g>
        ${shared.cracks}
        ${shared.shield}
        ${shared.koStars}
      </svg>
    `;
  }

  function buildPhantomBoss(variant) {
    const isSpecter = variant === 1;
    const cloakTop = isSpecter ? '#F472B6' : '#8B5CF6';
    const cloakBot = isSpecter ? '#831843' : '#312E81';
    const eyeCol = isSpecter ? '#5EEAD4' : '#FDE047';
    const shared = buildBossCommonShared('bph', cloakTop, eyeCol, variant);
    return `
      <svg id="svgBossActive" class="boss-svg" data-archetype="phantom" data-variant="${variant}" viewBox="0 0 760 460" role="img" aria-label="Gloom Phantom">
        <defs>
          <radialGradient id="bph-aura" cx="50%" cy="54%" r="50%">
            <stop offset="0%" stop-color="${cloakTop}" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="${cloakBot}" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="bph-cloak" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stop-color="${cloakTop}"/>
            <stop offset="100%" stop-color="${cloakBot}"/>
          </linearGradient>
        </defs>
        ${shared.arena}
        ${shared.hitGlow}
        <g data-rig="bossBody" stroke="#0F172A" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <!-- Orbiting Spectral Fire Wisps -->
          <g data-rig="bossPropA">
            <path d="M192 156 C206 168 206 192 192 198 C178 192 178 168 192 156 Z" fill="${eyeCol}" opacity="0.88"/>
          </g>
          <g data-rig="bossPropB">
            <path d="M568 156 C582 168 582 192 568 198 C554 192 554 168 568 156 Z" fill="${eyeCol}" opacity="0.88"/>
          </g>

          <!-- Independently Undulating Lower Cloak Tails -->
          <g data-rig="bossTailL">
            <path d="M294 316 L264 374 L322 362 L352 326 Z" fill="url(#bph-cloak)"/>
          </g>
          <g data-rig="bossTailR">
            <path d="M466 316 L496 374 L438 362 L408 326 Z" fill="url(#bph-cloak)"/>
          </g>

          <!-- 2-Joint Floating Spectral Sleeve Claws -->
          <g data-rig="bossArmL">
            <path d="M276 236 C244 232 222 240 208 256 L228 274 C248 272 262 266 276 262 Z" fill="url(#bph-cloak)"/>
            <g data-rig="bossHandL">
              <path d="M214 252 C182 232 164 254 184 278 C196 292 214 282 222 268 Z" fill="${eyeCol}"/>
            </g>
          </g>
          <g data-rig="bossArmR">
            <path d="M484 236 C516 232 538 240 552 256 L532 274 C512 272 498 266 484 262 Z" fill="url(#bph-cloak)"/>
            <g data-rig="bossHandR">
              <path d="M546 252 C578 232 596 254 576 278 C564 292 546 282 538 268 Z" fill="${eyeCol}"/>
            </g>
          </g>

          <!-- Jagged Ethereal Shroud Body & Pulsing Soul Orb -->
          <path d="M276 344 L318 322 L380 358 L442 322 L484 344 L468 202 L292 202 Z" fill="url(#bph-cloak)"/>
          <g data-rig="bossCore">
            <circle cx="380" cy="278" r="24" fill="${eyeCol}" opacity="0.9"/>
            <circle cx="380" cy="278" r="10" fill="#FFFFFF" opacity="0.7" stroke="none"/>
          </g>

          <g data-rig="bossHead">
            <g data-rig="bossCrown">
              <polygon points="334,114 356,70 380,100 404,70 426,114" fill="#FACC15"/>
            </g>
            <path d="M276 206 C272 126 320 96 380 96 C440 96 488 126 484 206 C452 232 308 232 276 206 Z" fill="url(#bph-cloak)"/>
            <ellipse cx="380" cy="184" rx="74" ry="52" fill="#0F172A"/>

            <g data-rig="bossFaceHealthy">
              <polygon points="332,172 368,184 342,196" fill="${eyeCol}"/>
              <polygon points="428,172 392,184 418,196" fill="${eyeCol}"/>
              <g data-rig="bossJaw">
                <path d="M342 214 L360 222 L380 212 L400 222 L418 214" fill="none" stroke="#FFFFFF" stroke-width="4.5"/>
              </g>
            </g>

            <g data-rig="bossFaceHurt" style="display:none">
              <path d="M332 172 L364 184 L332 196 M428 172 L396 184 L428 196" fill="none" stroke="${eyeCol}" stroke-width="5.5"/>
              <path d="M346 218 Q380 202 414 218" fill="none" stroke="#FFFFFF" stroke-width="5"/>
            </g>

            <g data-rig="bossFaceKo" style="display:none">
              <path d="M334 184 C334 170 360 170 360 184 C360 196 342 196 342 184" fill="none" stroke="${eyeCol}" stroke-width="4.5"/>
              <path d="M400 184 C400 170 426 170 426 184 C426 196 408 196 408 184" fill="none" stroke="${eyeCol}" stroke-width="4.5"/>
              <ellipse cx="380" cy="216" rx="16" ry="10" fill="#FB7185"/>
            </g>
          </g>
        </g>
        ${shared.cracks}
        ${shared.shield}
        ${shared.koStars}
      </svg>
    `;
  }

  function buildShadowBoss(variant) {
    const isOverlord = variant === 1;
    const bodyTop = isOverlord ? '#A855F7' : '#6366F1';
    const bodyBot = isOverlord ? '#3B0764' : '#1E1B4B';
    const boltColor = isOverlord ? '#FDE047' : '#38BDF8';
    const shared = buildBossCommonShared('bsh', bodyTop, boltColor, variant);
    return `
      <svg id="svgBossActive" class="boss-svg" data-archetype="shadow" data-variant="${variant}" viewBox="0 0 760 460" role="img" aria-label="${isOverlord ? 'Supernova Overlord' : 'Storm Wyvern'}">
        <defs>
          <radialGradient id="bsh-aura" cx="50%" cy="54%" r="52%">
            <stop offset="0%" stop-color="${bodyTop}" stop-opacity="0.38"/>
            <stop offset="100%" stop-color="${bodyBot}" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="bsh-scale" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stop-color="${bodyTop}"/>
            <stop offset="100%" stop-color="${bodyBot}"/>
          </linearGradient>
        </defs>
        ${shared.arena}
        ${shared.hitGlow}
        <g data-rig="bossBody" stroke="#0F172A" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <!-- Orbiting Storm Shards -->
          <g data-rig="bossPropA">
            <polygon points="224,104 234,122 224,140 214,122" fill="${boltColor}"/>
          </g>
          <g data-rig="bossPropB">
            <polygon points="536,104 546,122 536,140 526,122" fill="${boltColor}"/>
          </g>

          <!-- 2-Joint Whipping Barbed Tail -->
          <g data-rig="bossTail">
            <path d="M312 334 C252 356 206 356 176 344" fill="none" stroke="#0F172A" stroke-width="22"/>
            <path d="M312 334 C252 356 206 356 176 344" fill="none" stroke="url(#bsh-scale)" stroke-width="13"/>
            <g data-rig="bossTailTip">
              <path d="M176 344 C142 332 126 300 138 272" fill="none" stroke="#0F172A" stroke-width="18"/>
              <path d="M176 344 C142 332 126 300 138 272" fill="none" stroke="url(#bsh-scale)" stroke-width="10"/>
              <polygon points="138,272 118,248 156,246" fill="${boltColor}"/>
            </g>
          </g>

          <!-- 2-Joint Outstretched Lightning Wings as Boss Arms -->
          <g data-rig="bossArmL">
            <path d="M294 226 L198 168 L194 258 L268 274 Z" fill="url(#bsh-scale)"/>
            <g data-rig="bossHandL">
              <path d="M198 168 L114 112 L148 214 L182 224 L196 258 Z" fill="url(#bsh-scale)"/>
              <path d="M138 140 L204 188" stroke="${boltColor}" stroke-width="4"/>
            </g>
          </g>
          <g data-rig="bossArmR">
            <path d="M466 226 L562 168 L566 258 L492 274 Z" fill="url(#bsh-scale)"/>
            <g data-rig="bossHandR">
              <path d="M562 168 L646 112 L612 214 L578 224 L564 258 Z" fill="url(#bsh-scale)"/>
              <path d="M622 140 L556 188" stroke="${boltColor}" stroke-width="4"/>
            </g>
          </g>

          <!-- Armored Wyvern Torso + Pulsing Plasma Core -->
          <ellipse cx="380" cy="292" rx="98" ry="82" fill="url(#bsh-scale)"/>
          <g data-rig="bossCore">
            <polygon points="380,236 416,288 380,342 344,288" fill="${boltColor}"/>
            <polygon points="380,256 398,288 380,320 362,288" fill="#FFFFFF" opacity="0.72" stroke="none"/>
          </g>

          <g data-rig="bossHead">
            <!-- Rotating Supernova Halo (Variant 1) / Storm Crest (Variant 0) -->
            <g data-rig="bossCrown">
              ${isOverlord
                ? '<circle cx="380" cy="158" r="96" fill="none" stroke="#FDE047" stroke-width="5" stroke-dasharray="16 14" opacity="0.82"/>'
                : '<polygon points="366,118 380,76 394,118" fill="' + boltColor + '"/>'}
            </g>
            <!-- Towering Lightning Horns -->
            <path d="M332 134 L276 58 L352 108 Z" fill="${boltColor}"/>
            <path d="M428 134 L484 58 L408 108 Z" fill="${boltColor}"/>
            <path d="M298 164 Q380 96 462 164 L444 228 Q380 250 316 228 Z" fill="url(#bsh-scale)"/>

            <g data-rig="bossFaceHealthy">
              <polygon points="322,168 366,182 354,196 326,188" fill="${boltColor}" stroke-width="3"/>
              <polygon points="438,168 394,182 406,196 434,188" fill="${boltColor}" stroke-width="3"/>
              <g data-rig="bossJaw">
                <path d="M332 214 Q380 240 428 214" fill="none" stroke="#FFFFFF" stroke-width="4"/>
                <polygon points="348,219 354,234 362,222" fill="#FFFFFF" stroke-width="2"/>
                <polygon points="398,222 406,234 412,219" fill="#FFFFFF" stroke-width="2"/>
              </g>
            </g>

            <g data-rig="bossFaceHurt" style="display:none">
              <path d="M324 172 L360 184 L324 196 M436 172 L400 184 L436 196" fill="none" stroke="${boltColor}" stroke-width="5.5"/>
              <path d="M342 222 Q380 206 418 222" fill="none" stroke="#FFFFFF" stroke-width="5"/>
            </g>

            <g data-rig="bossFaceKo" style="display:none">
              <path d="M328 182 C328 170 356 170 356 182 C356 194 336 194 336 182" fill="none" stroke="${boltColor}" stroke-width="4.5"/>
              <path d="M404 182 C404 170 432 170 432 182 C432 194 412 194 412 182" fill="none" stroke="${boltColor}" stroke-width="4.5"/>
              <ellipse cx="380" cy="222" rx="18" ry="11" fill="#0F172A"/>
            </g>
          </g>
        </g>
        ${shared.cracks}
        ${shared.shield}
        ${shared.koStars}
      </svg>
    `;
  }

  function renderBossSvg(archetype, variant = 0) {
    if (archetype === 'goblin') return buildGoblinBoss(variant);
    if (archetype === 'yeti') return buildYetiBoss(variant);
    if (archetype === 'golem') return buildGolemBoss(variant);
    if (archetype === 'mecha') return buildMechaBoss(variant);
    if (archetype === 'phantom') return buildPhantomBoss(variant);
    if (archetype === 'shadow') return buildShadowBoss(variant);
    return buildSlimeBoss(variant);
  }

  /* =========================================================================
     3. ANATOMICAL VIEW-BOX PIVOT TABLES (ZERO getBBox() REFLOWS)
     ========================================================================= */

  const BEAST_PIVOTS = {
    dragon: {
      chest: '380px 358px', head: '390px 236px', tail: '250px 326px', tailTip: '134px 276px',
      wingL: '276px 242px', wingTipL: '192px 190px', wingR: '478px 236px', wingTipR: '562px 186px',
      earL: '306px 168px', earR: '474px 166px', eyelidL: '352px 150px', eyelidR: '430px 150px',
      pupilL: '355px 176px', pupilR: '433px 176px', pawL: '322px 356px', pawR: '446px 356px',
      nostrilGlow: '480px 194px', sleepBubble: '476px 234px', roarFx: '494px 240px',
      propA: '380px 100px', propB: '380px 320px'
    },
    lion: {
      chest: '386px 356px', head: '390px 238px', tail: '250px 326px', tailTip: '134px 274px',
      earL: '304px 134px', earR: '476px 134px', eyelidL: '352px 146px', eyelidR: '428px 146px',
      pupilL: '353px 170px', pupilR: '427px 170px', pawL: '324px 356px', pawR: '454px 356px',
      mane: '390px 186px', whiskerL: '346px 218px', whiskerR: '434px 218px',
      sleepBubble: '404px 234px', roarFx: '390px 238px', propA: '598px 94px', propB: '380px 358px'
    },
    tiger: {
      chest: '386px 356px', head: '390px 236px', tail: '250px 326px', tailTip: '134px 270px',
      earL: '318px 124px', earR: '462px 124px', eyelidL: '352px 150px', eyelidR: '428px 150px',
      pupilL: '353px 174px', pupilR: '427px 174px', pawL: '324px 356px', pawR: '454px 356px',
      whiskerL: '340px 218px', whiskerR: '440px 218px',
      sleepBubble: '404px 232px', roarFx: '390px 232px', propA: '600px 36px', propB: '112px 148px'
    },
    owl: {
      chest: '380px 356px', head: '380px 236px', tail: '380px 346px', tailTip: '380px 390px',
      wingL: '304px 236px', wingTipL: '286px 316px', wingR: '456px 236px', wingTipR: '474px 316px',
      earL: '318px 134px', earR: '442px 134px', eyelidL: '348px 156px', eyelidR: '412px 156px',
      pupilL: '348px 180px', pupilR: '412px 180px', pawL: '344px 362px', pawR: '416px 362px',
      nostrilGlow: '380px 206px', sleepBubble: '392px 220px', roarFx: '380px 214px',
      propA: '380px 96px', propB: '380px 342px'
    },
    fox: {
      chest: '380px 352px', head: '380px 234px', tail: '294px 330px', tailTip: '164px 270px',
      wingL: '320px 274px', wingR: '440px 274px',
      earL: '326px 134px', earR: '434px 134px', eyelidL: '344px 161px', eyelidR: '416px 161px',
      pupilL: '345px 181px', pupilR: '415px 181px', pawL: '355px 356px', pawR: '405px 356px',
      whiskerL: '332px 218px', whiskerR: '428px 218px', nostrilGlow: '380px 147px',
      sleepBubble: '394px 228px', roarFx: '380px 228px', propA: '380px 110px', propB: '380px 190px'
    },
    kraken: {
      chest: '380px 312px', head: '380px 244px', tail: '312px 316px', tailTip: '164px 286px',
      wingL: '320px 294px', wingTipL: '226px 254px', wingR: '440px 294px', wingTipR: '534px 254px',
      earL: '286px 186px', earR: '474px 186px', eyelidL: '342px 168px', eyelidR: '418px 168px',
      pupilL: '344px 194px', pupilR: '416px 194px',
      pawL: '332px 316px', pawMid: '380px 320px', pawR: '428px 316px',
      nostrilGlow: '380px 132px', sleepBubble: '392px 236px', roarFx: '380px 230px',
      propA: '380px 142px', propB: '150px 358px'
    }
  };

  const BOSS_PIVOTS = {
    slime: {
      body: '380px 374px', head: '380px 248px', armL: '244px 282px', handL: '204px 282px',
      armR: '516px 282px', handR: '556px 282px', crown: '380px 142px', core: '380px 322px',
      jaw: '380px 278px', propA: '290px 290px', propB: '474px 284px'
    },
    goblin: {
      body: '380px 368px', head: '380px 240px', armL: '272px 256px', handL: '202px 252px',
      armR: '488px 256px', handR: '558px 252px', crown: '380px 120px', core: '380px 290px',
      earL: '288px 186px', earR: '472px 186px', jaw: '380px 228px'
    },
    yeti: {
      body: '380px 368px', head: '380px 240px', armL: '250px 236px', handL: '216px 322px',
      armR: '510px 236px', handR: '544px 322px', crown: '380px 136px', core: '380px 298px',
      jaw: '380px 240px', propA: '214px 148px', propB: '546px 148px'
    },
    golem: {
      body: '380px 300px', head: '380px 218px', armL: '256px 232px', handL: '204px 270px',
      armR: '504px 232px', handR: '556px 270px', crown: '380px 96px', core: '380px 288px',
      jaw: '380px 208px', propA: '204px 158px', propB: '556px 158px'
    },
    mecha: {
      body: '380px 350px', head: '380px 220px', armL: '264px 254px', handL: '194px 254px',
      armR: '496px 254px', handR: '566px 254px', crown: '380px 108px', core: '380px 296px',
      earL: '334px 112px', earR: '426px 112px', visor: '380px 164px', jaw: '380px 206px',
      propA: '246px 208px', propB: '514px 208px'
    },
    phantom: {
      body: '380px 280px', head: '380px 214px', armL: '276px 244px', handL: '204px 256px',
      armR: '484px 244px', handR: '556px 256px', crown: '380px 104px', core: '380px 278px',
      tailL: '314px 316px', tailR: '446px 316px', jaw: '380px 216px',
      propA: '192px 176px', propB: '568px 176px'
    },
    shadow: {
      body: '380px 298px', head: '380px 232px', armL: '294px 226px', handL: '198px 168px',
      armR: '466px 226px', handR: '562px 168px', crown: '380px 158px', core: '380px 288px',
      tail: '312px 334px', tailTip: '176px 344px', jaw: '380px 218px',
      propA: '224px 122px', propB: '536px 122px'
    }
  };

  /* =========================================================================
     4. 60FPS PROCEDURAL SKELETAL RIG UPDATERS
     ========================================================================= */

  function damp(current, target, lambda, dt) {
    return current + (target - current) * (1 - Math.exp(-lambda * dt));
  }

  function getBeastAnimState(svgEl, time, ratio, isSleep, isStir, isAwake, charKey) {
    const cache = getRigCache(svgEl);
    if (!cache) return null;
    if (!cache.anim) {
      const initBreathSpeed = isSleep ? 1.75 : isStir ? 5.2 : 11.5;
      const initTailSpeed = isSleep ? 1.6 : isStir ? 5.8 : 13.0;
      const initWingSpeed = isSleep ? (charKey === 'kraken' ? 2.2 : 1.8) : isStir ? 7.2 : 16.0;
      const initPawSpeed = isSleep ? (charKey === 'kraken' ? 2.4 : 1.75) : isStir ? 6.5 : 18.0;
      cache.anim = {
        lastTime: time,
        ratio: ratio,
        stirWeight: isStir ? 1 : 0,
        awakeWeight: isAwake ? 1 : 0,
        eyeClose: isSleep ? 1 : isStir ? 0.55 : 0.38,
        breathSpeed: initBreathSpeed,
        breathAmp: isSleep ? 0.034 : isStir ? 0.030 : 0.058,
        breathPhase: time * initBreathSpeed,
        tailSpeed: initTailSpeed,
        tailAmp: isSleep ? 4.5 : isStir ? 9.5 : 13,
        tailTipAmp: isSleep ? 8.5 : isStir ? 15 : 22,
        tailPhase: time * initTailSpeed,
        wingSpeed: initWingSpeed,
        wingBase: isSleep ? 0 : isStir ? -7 : -16,
        wingAmp: isSleep ? (charKey === 'kraken' ? 5 : 2.5) : isStir ? -6.5 : -13,
        wingTipAmp: isSleep ? 4.5 : isStir ? 10 : 18,
        wingScale: isAwake ? 1.08 : 1,
        wingPhase: time * initWingSpeed,
        pawSpeed: initPawSpeed,
        pawAmp: isSleep ? (charKey === 'kraken' ? 4.5 : 1.5) : isStir ? 5.5 : 8,
        pawPhase: time * initPawSpeed,
        whiskerSpeed: isSleep ? 2.8 : 11,
        whiskerAmp: isSleep ? 1.5 : 4.5,
        whiskerPhase: time * (isSleep ? 2.8 : 11),
        emberSpeed: isSleep ? 2.2 : 12,
        emberBase: isSleep ? 0.78 : 1.05,
        emberAmp: isSleep ? 0.2 : 0.25,
        emberPhase: time * (isSleep ? 2.2 : 12),
        headBobAmp: isSleep ? 2.8 : isStir ? -2.2 : -5.5,
        headTilt: 0,
        pupilDx: 0,
        pupilDy: 0
      };
    }
    return cache.anim;
  }

  function updateBeastRig(svgEl, params) {
    if (!svgEl) return;
    const {
      character = '',
      time = 0,
      vol = 0,
      threshold = 60,
      quietState = 'sleeping',
      wakeUpMeter = 0
    } = params || {};

    const charKey = (character && BEAST_PIVOTS[character])
      ? character
      : (svgEl.getAttribute && BEAST_PIVOTS[svgEl.getAttribute('data-beast')] ? svgEl.getAttribute('data-beast') : 'dragon');
    const P = BEAST_PIVOTS[charKey];

    const rawRatio = Math.min(1.6, vol / Math.max(10, threshold));
    const isSleep = quietState === 'sleeping';
    const isStir = quietState === 'stirring';
    const isAwake = quietState === 'awake';

    const anim = getBeastAnimState(svgEl, time, rawRatio, isSleep, isStir, isAwake, charKey);
    const dt = Math.max(0, Math.min(0.1, time - anim.lastTime));
    anim.lastTime = time;

    // Smoothly damp state weights & audio ratio
    anim.ratio = damp(anim.ratio, rawRatio, 12, dt);
    anim.stirWeight = damp(anim.stirWeight, isStir ? 1 : 0, 7, dt);
    anim.awakeWeight = damp(anim.awakeWeight, isAwake ? 1 : 0, 9, dt);
    const ratio = anim.ratio;

    // Smooth organic blink pulse during stirring (sine bell instead of hard step)
    const blinkCycle = time % 3.8;
    const blinkProgress = (isStir && blinkCycle > 3.55) ? (blinkCycle - 3.55) / 0.25 : 0;
    const blinkAmount = blinkProgress > 0 ? Math.sin(blinkProgress * Math.PI) : 0;

    let targetEyeClose = 1;
    if (isSleep) {
      targetEyeClose = Math.max(0.72, 1 - (wakeUpMeter / 100) * 0.28);
    } else if (isStir) {
      const baseOpen = Math.max(0.08, 0.55 - (wakeUpMeter / 100) * 0.45);
      targetEyeClose = baseOpen + (0.96 - baseOpen) * blinkAmount;
    } else if (isAwake) {
      targetEyeClose = 0.38;
    }
    anim.eyeClose = damp(anim.eyeClose, targetEyeClose, isStir && blinkAmount > 0 ? 28 : 10, dt);
    const eyeCloseAmount = anim.eyeClose;

    // Chest breathing & head bob with phase-lagged secondary motion (phase-continuous)
    const targetBreathSpeed = isSleep ? 1.75 : isStir ? 5.2 : 11.5;
    const targetBreathAmp = isSleep ? 0.034 : isStir ? 0.030 : 0.058;
    anim.breathSpeed = damp(anim.breathSpeed, targetBreathSpeed, 6, dt);
    anim.breathAmp = damp(anim.breathAmp, targetBreathAmp, 6, dt);
    anim.breathPhase += dt * anim.breathSpeed;

    const breathSin = Math.sin(anim.breathPhase);
    const breathLag = Math.sin(anim.breathPhase - 0.55);
    const chestScaleY = 1 + breathSin * anim.breathAmp;
    const chestScaleX = 1 - breathSin * (anim.breathAmp * 0.48);

    const stirTremorX = anim.stirWeight * Math.sin(time * 28) * (1.2 + (wakeUpMeter / 100) * 2.4);
    const awakeShakeX = anim.awakeWeight * Math.sin(time * 42) * 5.2;
    const awakeShakeY = anim.awakeWeight * Math.cos(time * 36) * 3.5;

    const targetHeadBobAmp = isSleep ? 2.8 : isStir ? -2.2 : -5.5;
    anim.headBobAmp = damp(anim.headBobAmp, targetHeadBobAmp, 7, dt);
    const headBobY = breathLag * anim.headBobAmp;

    const targetHeadTilt = isAwake
      ? Math.sin(time * 22) * 2.8
      : isStir
        ? Math.sin(time * 4.2) * 2.4
        : breathLag * 1.1;
    anim.headTilt = damp(anim.headTilt, targetHeadTilt, 10, dt);
    const headTiltDeg = anim.headTilt;

    setRigTransform(svgEl, 'chest', `scale(${chestScaleX.toFixed(4)}, ${chestScaleY.toFixed(4)})`, P.chest);
    setRigTransform(
      svgEl,
      'head',
      `translate(${(stirTremorX + awakeShakeX).toFixed(2)}px, ${(headBobY + awakeShakeY).toFixed(2)}px) rotate(${headTiltDeg.toFixed(2)}deg)`,
      P.head
    );

    // Eyelids hinge smoothly downward from top rim
    setRigTransform(svgEl, 'eyelidL', `scaleY(${eyeCloseAmount.toFixed(3)})`, P.eyelidL);
    setRigTransform(svgEl, 'eyelidR', `scaleY(${eyeCloseAmount.toFixed(3)})`, P.eyelidR);

    // Pupils track smoothly when open
    const targetPupilDx = isStir ? Math.sin(time * 3.4) * 3.5 : isAwake ? Math.sin(time * 18) * 2.0 : 0;
    const targetPupilDy = isStir ? Math.cos(time * 2.3) * 1.6 : isAwake ? 2.6 : 0;
    anim.pupilDx = damp(anim.pupilDx, targetPupilDx, 10, dt);
    anim.pupilDy = damp(anim.pupilDy, targetPupilDy, 10, dt);
    setRigTransform(svgEl, 'pupilL', `translate(${anim.pupilDx.toFixed(2)}px, ${anim.pupilDy.toFixed(2)}px)`, P.pupilL);
    setRigTransform(svgEl, 'pupilR', `translate(${anim.pupilDx.toFixed(2)}px, ${anim.pupilDy.toFixed(2)}px)`, P.pupilR);

    // 2-joint overlapping Tail sway (Base -> lagged TailTip, phase-continuous)
    anim.tailSpeed = damp(anim.tailSpeed, isSleep ? 1.6 : isStir ? 5.8 : 13.0, 6, dt);
    anim.tailAmp = damp(anim.tailAmp, isSleep ? 4.5 : isStir ? 9.5 : 13, 6, dt);
    anim.tailTipAmp = damp(anim.tailTipAmp, isSleep ? 8.5 : isStir ? 15 : 22, 6, dt);
    anim.tailPhase += dt * anim.tailSpeed;
    const tailDeg = anim.tailAmp * Math.sin(anim.tailPhase) + ratio * 4;
    const tailTipDeg = anim.tailTipAmp * Math.sin(anim.tailPhase - 0.9);
    setRigTransform(svgEl, 'tail', `rotate(${tailDeg.toFixed(2)}deg)`, P.tail);
    setRigTransform(svgEl, 'tailTip', `rotate(${tailTipDeg.toFixed(2)}deg)`, P.tailTip);

    // Sound-reactive Ear Perk + Quick Organic Ear Twitch
    const earTwitchPulse = (1 - anim.awakeWeight) * Math.pow(Math.max(0, Math.sin(time * 2.1)), 18) * 7.5;
    const earPerk = Math.min(15, ratio * 12) * (0.85 + anim.awakeWeight * 0.3) + earTwitchPulse;
    setRigTransform(svgEl, 'earL', `rotate(${(-earPerk).toFixed(2)}deg)`, P.earL);
    setRigTransform(svgEl, 'earR', `rotate(${(earPerk * 0.85).toFixed(2)}deg)`, P.earR);

    // 2-Joint Wings / Kraken Tentacles / Fox Ribbons (phase-continuous)
    const targetWingSpeed = isSleep ? (charKey === 'kraken' ? 2.2 : 1.8) : isStir ? 7.2 : 16.0;
    const targetWingBase = isSleep ? 0 : isStir ? -7 : -16;
    const targetWingAmp = isSleep ? (charKey === 'kraken' ? 5 : 2.5) : isStir ? -6.5 : -13;
    const targetWingTipAmp = isSleep ? 4.5 : isStir ? 10 : 18;
    anim.wingSpeed = damp(anim.wingSpeed, targetWingSpeed, 6, dt);
    anim.wingBase = damp(anim.wingBase, targetWingBase, 7, dt);
    anim.wingAmp = damp(anim.wingAmp, targetWingAmp, 7, dt);
    anim.wingTipAmp = damp(anim.wingTipAmp, targetWingTipAmp, 7, dt);
    anim.wingScale = damp(anim.wingScale, isAwake ? 1.08 : 1, 8, dt);
    anim.wingPhase += dt * anim.wingSpeed;

    const wingLift = anim.wingBase + anim.wingAmp * Math.sin(anim.wingPhase);
    const wingTipBend = anim.wingTipAmp * Math.sin(anim.wingPhase - 0.8);

    if (P.wingL) {
      setRigTransform(svgEl, 'wingL', `rotate(${wingLift.toFixed(2)}deg) scale(${anim.wingScale.toFixed(3)})`, P.wingL);
    }
    if (P.wingR) {
      setRigTransform(svgEl, 'wingR', `rotate(${(-wingLift).toFixed(2)}deg) scale(${anim.wingScale.toFixed(3)})`, P.wingR);
    }
    if (P.wingTipL) {
      setRigTransform(svgEl, 'wingTipL', `rotate(${wingTipBend.toFixed(2)}deg)`, P.wingTipL);
    }
    if (P.wingTipR) {
      setRigTransform(svgEl, 'wingTipR', `rotate(${(-wingTipBend).toFixed(2)}deg)`, P.wingTipR);
    }

    // Subtle Paw / Talon / Front Tentacle Flex (phase-continuous)
    const targetPawSpeed = isSleep ? (charKey === 'kraken' ? 2.4 : 1.75) : isStir ? 6.5 : 18.0;
    const targetPawAmp = isSleep ? (charKey === 'kraken' ? 4.5 : 1.5) : isStir ? 5.5 : 8;
    anim.pawSpeed = damp(anim.pawSpeed, targetPawSpeed, 6, dt);
    anim.pawAmp = damp(anim.pawAmp, targetPawAmp, 6, dt);
    anim.pawPhase += dt * anim.pawSpeed;
    const pawWave = anim.pawAmp * Math.sin(anim.pawPhase);
    if (P.pawL) setRigTransform(svgEl, 'pawL', `translateY(${(pawWave * 0.35).toFixed(2)}px) rotate(${pawWave.toFixed(2)}deg)`, P.pawL);
    if (P.pawR) setRigTransform(svgEl, 'pawR', `translateY(${(-pawWave * 0.35).toFixed(2)}px) rotate(${(-pawWave).toFixed(2)}deg)`, P.pawR);
    if (P.pawMid) setRigTransform(svgEl, 'pawMid', `translateY(${(Math.sin(anim.pawPhase - 0.7) * 3.2).toFixed(2)}px)`, P.pawMid);

    // Whisker Twitch (Lion, Tiger, Fox, phase-continuous)
    if (P.whiskerL) {
      anim.whiskerSpeed = damp(anim.whiskerSpeed, isSleep ? 2.8 : 11, 6, dt);
      anim.whiskerAmp = damp(anim.whiskerAmp, isSleep ? 1.5 : 4.5, 6, dt);
      anim.whiskerPhase += dt * anim.whiskerSpeed;
      const wDeg = anim.whiskerAmp * Math.sin(anim.whiskerPhase) + earTwitchPulse * 0.3;
      setRigTransform(svgEl, 'whiskerL', `rotate(${wDeg.toFixed(2)}deg)`, P.whiskerL);
      setRigTransform(svgEl, 'whiskerR', `rotate(${(-wDeg).toFixed(2)}deg)`, P.whiskerR);
    }

    // Lion Mane Puff
    if (P.mane) {
      const awakeMane = 1.07 + Math.sin(time * 24) * 0.032;
      const calmMane = 1 + Math.min(0.042, ratio * 0.036);
      const maneScale = calmMane + (awakeMane - calmMane) * anim.awakeWeight;
      setRigTransform(svgEl, 'mane', `scale(${maneScale.toFixed(3)})`, P.mane);
    }

    // Ember / Bioluminescent Glow (phase-continuous)
    if (P.nostrilGlow) {
      anim.emberSpeed = damp(anim.emberSpeed, isSleep ? 2.2 : 12, 6, dt);
      anim.emberBase = damp(anim.emberBase, isSleep ? 0.78 : 1.05, 6, dt);
      anim.emberAmp = damp(anim.emberAmp, isSleep ? 0.2 : 0.25, 6, dt);
      anim.emberPhase += dt * anim.emberSpeed;
      const emberScale = anim.emberBase + Math.sin(anim.emberPhase) * anim.emberAmp;
      setRigTransform(svgEl, 'nostrilGlow', `scale(${emberScale.toFixed(3)})`, P.nostrilGlow);
    }

    // Habitat Props (Lantern swing, Crystal glint, Rising bubbles, Floating sakura/fox wisps)
    if (P.propA) {
      if (charKey === 'tiger') {
        const swing = Math.sin(time * 1.45) * 4.5 + ratio * 1.8;
        setRigTransform(svgEl, 'propA', `rotate(${swing.toFixed(2)}deg)`, P.propA);
      } else if (charKey === 'kraken') {
        const lift = -((time * 14) % 24);
        setRigTransform(svgEl, 'propA', `translate(${(Math.sin(time * 2.2) * 5).toFixed(2)}px, ${lift.toFixed(2)}px)`, P.propA);
      } else {
        const propScale = 0.94 + Math.sin(time * 2.2) * 0.08;
        setRigTransform(svgEl, 'propA', `scale(${propScale.toFixed(3)}) translateY(${(Math.sin(time * 1.3) * 3).toFixed(2)}px)`, P.propA);
      }
    }
    if (P.propB) {
      if (charKey === 'tiger' || charKey === 'owl' || charKey === 'kraken' || charKey === 'lion') {
        const sway = Math.sin(time * 1.6) * 3.5;
        setRigTransform(svgEl, 'propB', `rotate(${sway.toFixed(2)}deg)`, P.propB);
      } else {
        const shimmer = 0.92 + Math.cos(time * 2.6) * 0.1;
        setRigTransform(svgEl, 'propB', `scale(${shimmer.toFixed(3)}) translateY(${(Math.cos(time * 1.8) * 4).toFixed(2)}px)`, P.propB);
      }
    }

    // Sleep Bubble rhythmic exhale
    setRigDisplay(svgEl, 'sleepBubble', isSleep);
    if (isSleep) {
      const bubbleScale = 0.62 + 0.42 * (0.5 + 0.5 * Math.sin(anim.breathPhase - 0.35));
      setRigTransform(svgEl, 'sleepBubble', `scale(${bubbleScale.toFixed(3)})`, P.sleepBubble);
    }

    // Mouth & Roar FX states
    setRigDisplay(svgEl, 'mouthSleep', isSleep);
    setRigDisplay(svgEl, 'mouthStir', isStir);
    setRigDisplay(svgEl, 'mouthRoar', isAwake);
    setRigDisplay(svgEl, 'browL', isAwake);
    setRigDisplay(svgEl, 'browR', isAwake);
    setRigDisplay(svgEl, 'roarFx', isAwake);

    if (isAwake) {
      const voiceBoost = 0.95 + Math.min(0.22, ratio * 0.14);
      setRigTransform(svgEl, 'mouthRoar', `scale(${(voiceBoost).toFixed(3)})`, P.head);
      const fireScaleX = 1 + Math.sin(time * 26) * 0.08 + Math.min(0.15, ratio * 0.08);
      const fireScaleY = 1 + Math.cos(time * 32) * 0.09;
      setRigTransform(svgEl, 'roarFx', `scale(${fireScaleX.toFixed(3)}, ${fireScaleY.toFixed(3)})`, P.roarFx);
    }
  }

  function updateBossRig(svgEl, params) {
    if (!svgEl) return;
    const {
      archetype = '',
      variant = 0,
      time = 0,
      vol = 0,
      hpPct = 100,
      isAttacking = false,
      isRegenerating = false,
      isDefeated = false,
      hitFlash = 0
    } = params || {};

    const archKey = (archetype && BOSS_PIVOTS[archetype])
      ? archetype
      : (svgEl.getAttribute && BOSS_PIVOTS[svgEl.getAttribute('data-archetype')] ? svgEl.getAttribute('data-archetype') : 'slime');
    const P = BOSS_PIVOTS[archKey];
    const rankVar = Number.isFinite(Number(variant)) ? Number(variant) : Number(svgEl.getAttribute?.('data-variant') || 0);

    // Damage phase fractures & overlays (preserved exact conditions)
    setRigDisplay(svgEl, 'bossCracks1', hpPct <= 66);
    setRigDisplay(svgEl, 'bossCracks2', hpPct <= 33);
    setRigDisplay(svgEl, 'bossShield', isRegenerating && !isDefeated);
    setRigDisplay(svgEl, 'bossKoStars', isDefeated);

    // Facial expressions
    setRigDisplay(svgEl, 'bossFaceHealthy', !isDefeated && !isAttacking);
    setRigDisplay(svgEl, 'bossFaceHurt', !isDefeated && isAttacking);
    setRigDisplay(svgEl, 'bossFaceKo', isDefeated);

    // Pure vector Hit Flash glow (ZERO blur/drop-shadow GPU filter!)
    const showHitGlow = !isDefeated && hitFlash > 0.04;
    setRigDisplay(svgEl, 'bossHitGlow', showHitGlow);
    if (showHitGlow) {
      const flashScale = (0.94 + hitFlash * 0.14).toFixed(3);
      setRigOpacity(svgEl, 'bossHitGlow', Math.min(0.95, hitFlash * 0.9).toFixed(2));
      setRigTransform(svgEl, 'bossHitGlow', `scale(${flashScale}) rotate(${((time * 40) % 360).toFixed(1)}deg)`, '380px 228px');
    }

    // Nervous Sweat Drop bob when Critical HP <= 33%
    if (hpPct <= 33 && !isDefeated) {
      setRigTransform(svgEl, 'bossSweat', `translateY(${(Math.sin(time * 9.5) * 4).toFixed(2)}px)`, '494px 164px');
    }

    if (isDefeated) {
      setSvgFilter(svgEl, 'saturate(0.72)');
      setRigTransform(svgEl, 'bossBody', 'translate(0px, 28px) scale(0.95, 0.84) rotate(-4deg)', P.body);
      setRigTransform(svgEl, 'bossHead', `rotate(${(-8 + Math.sin(time * 3.5) * 4).toFixed(2)}deg)`, P.head);
      setRigTransform(svgEl, 'bossArmL', 'rotate(-24deg) translate(0px, 16px)', P.armL);
      setRigTransform(svgEl, 'bossArmR', 'rotate(24deg) translate(0px, 16px)', P.armR);
      if (P.handL) setRigTransform(svgEl, 'bossHandL', 'rotate(-16deg)', P.handL);
      if (P.handR) setRigTransform(svgEl, 'bossHandR', 'rotate(16deg)', P.handR);
      if (P.crown) setRigTransform(svgEl, 'bossCrown', 'rotate(14deg) translate(6px, 4px)', P.crown);
      if (P.core) setRigTransform(svgEl, 'bossCore', 'scale(0.86)', P.core);
      if (P.tailL) setRigTransform(svgEl, 'bossTailL', 'scaleY(0.7)', P.tailL);
      if (P.tailR) setRigTransform(svgEl, 'bossTailR', 'scaleY(0.7)', P.tailR);
      if (P.tail) setRigTransform(svgEl, 'bossTail', 'rotate(10deg)', P.tail);
      if (P.tailTip) setRigTransform(svgEl, 'bossTailTip', 'rotate(14deg)', P.tailTip);
      setRigTransform(svgEl, 'bossKoStars', `translate(${(Math.sin(time * 4.5) * 14).toFixed(2)}px, ${(Math.cos(time * 4.5) * 4).toFixed(2)}px)`, '380px 98px');
      setRigTransform(svgEl, 'bossAura', 'scale(0.82)', '380px 224px');
      return;
    }

    setSvgFilter(svgEl, '');

    // Agitated tempo when Critical HP <= 33%
    const tempo = hpPct <= 33 ? 1.45 : 1.0;

    if (isAttacking) {
      const recoilX = Math.sin(time * 48) * 6.5;
      const recoilY = -4 + Math.cos(time * 38) * 3.5;
      const squashX = 1.04 + Math.sin(time * 28) * 0.025;
      const squashY = 0.93 + Math.cos(time * 28) * 0.025;
      setRigTransform(svgEl, 'bossBody', `translate(${recoilX.toFixed(2)}px, ${recoilY.toFixed(2)}px) scale(${squashX.toFixed(3)}, ${squashY.toFixed(3)})`, P.body);
      setRigTransform(svgEl, 'bossHead', `translate(${(-recoilX * 0.32).toFixed(2)}px, -5px) rotate(${(Math.sin(time * 32) * 3.6).toFixed(2)}deg)`, P.head);
      setRigTransform(svgEl, 'bossArmL', `rotate(${(18 + Math.sin(time * 24) * 9).toFixed(2)}deg)`, P.armL);
      setRigTransform(svgEl, 'bossArmR', `rotate(${(-18 - Math.sin(time * 24) * 9).toFixed(2)}deg)`, P.armR);
      if (P.handL) setRigTransform(svgEl, 'bossHandL', `rotate(${(16 + Math.sin(time * 24 - 0.7) * 12).toFixed(2)}deg)`, P.handL);
      if (P.handR) setRigTransform(svgEl, 'bossHandR', `rotate(${(-16 - Math.sin(time * 24 - 0.7) * 12).toFixed(2)}deg)`, P.handR);
      if (P.crown) setRigTransform(svgEl, 'bossCrown', `translateY(${(-4 + Math.sin(time * 28) * 3).toFixed(2)}px) rotate(${(-Math.sin(time * 24) * 6).toFixed(2)}deg)`, P.crown);
      if (P.core) {
        const coreRot = archKey === 'mecha' || archKey === 'golem' ? ` rotate(${((time * 220) % 360).toFixed(1)}deg)` : '';
        setRigTransform(svgEl, 'bossCore', `scale(${(1.08 + Math.sin(time * 26) * 0.08).toFixed(3)})${coreRot}`, P.core);
      }
      if (P.earL) {
        setRigTransform(svgEl, 'bossEarL', `rotate(${(-14 + Math.sin(time * 28) * 8).toFixed(2)}deg)`, P.earL);
        setRigTransform(svgEl, 'bossEarR', `rotate(${(14 - Math.sin(time * 28) * 8).toFixed(2)}deg)`, P.earR);
      }
      if (P.tail) {
        setRigTransform(svgEl, 'bossTail', `rotate(${(Math.sin(time * 16) * 14).toFixed(2)}deg)`, P.tail);
        setRigTransform(svgEl, 'bossTailTip', `rotate(${(Math.sin(time * 16 - 0.8) * 20).toFixed(2)}deg)`, P.tailTip);
      }
      if (P.tailL) {
        setRigTransform(svgEl, 'bossTailL', `rotate(${(Math.sin(time * 14) * 10).toFixed(2)}deg)`, P.tailL);
        setRigTransform(svgEl, 'bossTailR', `rotate(${(-Math.sin(time * 14) * 10).toFixed(2)}deg)`, P.tailR);
      }
      if (P.propA) {
        setRigTransform(svgEl, 'bossPropA', `translateY(${(Math.sin(time * 18) * 8).toFixed(2)}px) scale(1.12)`, P.propA);
        setRigTransform(svgEl, 'bossPropB', `translateY(${(-Math.sin(time * 18) * 8).toFixed(2)}px) scale(1.12)`, P.propB);
      }
      setRigTransform(svgEl, 'bossAura', `scale(${(1.06 + (vol / 100) * 0.08).toFixed(3)}) rotate(${((time * 48) % 360).toFixed(1)}deg)`, '380px 224px');
      return;
    }

    // Distinct Archetype Idle Choreographies (with Shield Regen Hover & Healthy Jaw/Prop Life)
    const regenFloat = isRegenerating ? -6 + Math.sin(time * 3.8) * 4 : 0;

    if (archKey === 'slime') {
      const wobble = Math.sin(time * 3.1 * tempo);
      const wobbleLag = Math.sin(time * 3.1 * tempo - 0.65);
      setRigTransform(svgEl, 'bossBody', `translateY(${regenFloat.toFixed(2)}px) scale(${(1 - wobble * 0.045).toFixed(3)}, ${(1 + wobble * 0.055).toFixed(3)})`, P.body);
      setRigTransform(svgEl, 'bossHead', `translateY(${(wobbleLag * 4.5).toFixed(2)}px)`, P.head);
      setRigTransform(svgEl, 'bossCrown', `translateY(${(Math.sin(time * 3.1 * tempo - 1.1) * 5).toFixed(2)}px) rotate(${(wobbleLag * 4).toFixed(2)}deg)`, P.crown);
      setRigTransform(svgEl, 'bossCore', `scale(${(1 + Math.sin(time * 2.4) * 0.1).toFixed(3)})`, P.core);
      setRigTransform(svgEl, 'bossJaw', `scaleY(${(1 + Math.sin(time * 3.8) * 0.08).toFixed(3)})`, P.jaw);
      setRigTransform(svgEl, 'bossPropA', `translateY(${(Math.sin(time * 2.2) * 8).toFixed(2)}px)`, P.propA);
      setRigTransform(svgEl, 'bossPropB', `translateY(${(Math.cos(time * 2.5) * 9).toFixed(2)}px)`, P.propB);
      setRigTransform(svgEl, 'bossArmL', `rotate(${(-6 + Math.sin(time * 3.1 * tempo) * 10).toFixed(2)}deg)`, P.armL);
      setRigTransform(svgEl, 'bossArmR', `rotate(${(6 - Math.sin(time * 3.1 * tempo) * 10).toFixed(2)}deg)`, P.armR);
      setRigTransform(svgEl, 'bossHandL', `rotate(${(Math.sin(time * 3.1 * tempo - 0.8) * 12).toFixed(2)}deg)`, P.handL);
      setRigTransform(svgEl, 'bossHandR', `rotate(${(-Math.sin(time * 3.1 * tempo - 0.8) * 12).toFixed(2)}deg)`, P.handR);
    } else if (archKey === 'goblin') {
      const bounce = Math.sin(time * 3.6 * tempo);
      const armSwing = Math.sin(time * 2.6 * tempo);
      setRigTransform(svgEl, 'bossBody', `translate(${(Math.sin(time * 1.8 * tempo) * 3).toFixed(2)}px, ${(regenFloat - Math.abs(bounce) * 4).toFixed(2)}px) scale(${(1 - bounce * 0.02).toFixed(3)}, ${(1 + bounce * 0.028).toFixed(3)})`, P.body);
      setRigTransform(svgEl, 'bossHead', `rotate(${(Math.sin(time * 2.2 * tempo) * 2.8).toFixed(2)}deg)`, P.head);
      setRigTransform(svgEl, 'bossEarL', `rotate(${(-Math.sin(time * 4.2) * 6).toFixed(2)}deg)`, P.earL);
      setRigTransform(svgEl, 'bossEarR', `rotate(${(Math.sin(time * 4.2) * 6).toFixed(2)}deg)`, P.earR);
      setRigTransform(svgEl, 'bossArmL', `rotate(${(-8 + armSwing * 11).toFixed(2)}deg)`, P.armL);
      setRigTransform(svgEl, 'bossHandL', `rotate(${(Math.sin(time * 2.6 * tempo - 0.7) * 14).toFixed(2)}deg)`, P.handL);
      setRigTransform(svgEl, 'bossArmR', `rotate(${(8 - armSwing * 9).toFixed(2)}deg)`, P.armR);
      setRigTransform(svgEl, 'bossHandR', `rotate(${(-Math.sin(time * 2.6 * tempo - 0.7) * 10).toFixed(2)}deg)`, P.handR);
      setRigTransform(svgEl, 'bossCore', `scale(${(1 + Math.sin(time * 4) * 0.08).toFixed(3)})`, P.core);
      setRigTransform(svgEl, 'bossJaw', `translateY(${(Math.sin(time * 5.2) * 1.8).toFixed(2)}px)`, P.jaw);
    } else if (archKey === 'yeti') {
      const lumber = Math.sin(time * 2.1 * tempo);
      setRigTransform(svgEl, 'bossBody', `translateY(${(regenFloat + Math.sin(time * 4.2 * tempo) * 3).toFixed(2)}px) rotate(${(lumber * 2.2).toFixed(2)}deg)`, P.body);
      setRigTransform(svgEl, 'bossHead', `rotate(${(-lumber * 1.8).toFixed(2)}deg) translateY(${(Math.sin(time * 4.2 * tempo - 0.5) * 2.5).toFixed(2)}px)`, P.head);
      setRigTransform(svgEl, 'bossArmL', `rotate(${(-6 + Math.sin(time * 2.8 * tempo) * 10).toFixed(2)}deg)`, P.armL);
      setRigTransform(svgEl, 'bossHandL', `rotate(${(Math.sin(time * 2.8 * tempo - 0.8) * 10).toFixed(2)}deg)`, P.handL);
      setRigTransform(svgEl, 'bossArmR', `rotate(${(6 + Math.sin(time * 2.8 * tempo) * 10).toFixed(2)}deg)`, P.armR);
      setRigTransform(svgEl, 'bossHandR', `rotate(${(-Math.sin(time * 2.8 * tempo - 0.8) * 10).toFixed(2)}deg)`, P.handR);
      setRigTransform(svgEl, 'bossPropA', `translateY(${(Math.sin(time * 2.4) * 7).toFixed(2)}px) rotate(${(time * 24 % 360).toFixed(1)}deg)`, P.propA);
      setRigTransform(svgEl, 'bossPropB', `translateY(${(Math.cos(time * 2.4) * 7).toFixed(2)}px) rotate(${(-time * 24 % 360).toFixed(1)}deg)`, P.propB);
      setRigTransform(svgEl, 'bossCore', `scale(${(1 + Math.sin(time * 3.2) * 0.08).toFixed(3)})`, P.core);
      setRigTransform(svgEl, 'bossJaw', `translateY(${(Math.sin(time * 2.6) * 1.5).toFixed(2)}px)`, P.jaw);
    } else if (archKey === 'golem') {
      const hover = Math.sin(time * 2.2 * tempo) * 6;
      setRigTransform(svgEl, 'bossBody', `translateY(${(regenFloat + hover).toFixed(2)}px)`, P.body);
      setRigTransform(svgEl, 'bossHead', `translateY(${(Math.sin(time * 2.2 * tempo - 0.7) * 3.5).toFixed(2)}px)`, P.head);
      setRigTransform(svgEl, 'bossArmL', `translateY(${(Math.cos(time * 2.5) * 6).toFixed(2)}px) rotate(${(-4 + Math.sin(time * 2.0) * 6).toFixed(2)}deg)`, P.armL);
      setRigTransform(svgEl, 'bossHandL', `translateY(${(Math.sin(time * 2.5 - 0.7) * 5).toFixed(2)}px)`, P.handL);
      setRigTransform(svgEl, 'bossArmR', `translateY(${(Math.cos(time * 2.5 + 0.8) * 6).toFixed(2)}px) rotate(${(4 - Math.sin(time * 2.0) * 6).toFixed(2)}deg)`, P.armR);
      setRigTransform(svgEl, 'bossHandR', `translateY(${(Math.sin(time * 2.5) * 5).toFixed(2)}px)`, P.handR);
      setRigTransform(svgEl, 'bossCore', `scale(${(1 + Math.sin(time * 4.5) * 0.08).toFixed(3)}) rotate(${((time * 42) % 360).toFixed(1)}deg)`, P.core);
      setRigTransform(svgEl, 'bossPropA', `translate(${(Math.cos(time * 2.4) * 5).toFixed(2)}px, ${(Math.sin(time * 2.4) * 8).toFixed(2)}px) rotate(${((time * 36) % 360).toFixed(1)}deg)`, P.propA);
      setRigTransform(svgEl, 'bossPropB', `translate(${(-Math.cos(time * 2.4) * 5).toFixed(2)}px, ${(Math.sin(time * 2.4 + 1.5) * 8).toFixed(2)}px) rotate(${((-time * 36) % 360).toFixed(1)}deg)`, P.propB);
    } else if (archKey === 'mecha') {
      const servoBob = Math.sin(time * 4.4 * tempo) * 2.8;
      setRigTransform(svgEl, 'bossBody', `translateY(${(regenFloat + servoBob).toFixed(2)}px)`, P.body);
      setRigTransform(svgEl, 'bossHead', `translateY(${(Math.sin(time * 4.4 * tempo - 0.5) * 2.4).toFixed(2)}px)`, P.head);
      setRigTransform(svgEl, 'bossCore', `rotate(${((time * 68 * tempo) % 360).toFixed(1)}deg)`, P.core);
      setRigTransform(svgEl, 'bossVisor', `translateX(${(Math.sin(time * 2.6 * tempo) * 44).toFixed(2)}px)`, P.visor);
      setRigTransform(svgEl, 'bossEarL', `rotate(${(Math.sin(time * 8) * 5).toFixed(2)}deg)`, P.earL);
      setRigTransform(svgEl, 'bossEarR', `rotate(${(-Math.sin(time * 8) * 5).toFixed(2)}deg)`, P.earR);
      setRigTransform(svgEl, 'bossCrown', `scale(${(0.95 + Math.sin(time * 9) * 0.12).toFixed(3)})`, P.crown);
      setRigTransform(svgEl, 'bossArmL', `rotate(${(-5 + Math.sin(time * 3.4) * 7).toFixed(2)}deg)`, P.armL);
      setRigTransform(svgEl, 'bossArmR', `rotate(${(5 - Math.sin(time * 3.4) * 7).toFixed(2)}deg)`, P.armR);
      setRigTransform(svgEl, 'bossHandL', `rotate(${(Math.sin(time * 4.8) * 8).toFixed(2)}deg)`, P.handL);
      setRigTransform(svgEl, 'bossHandR', `rotate(${(-Math.sin(time * 4.8) * 8).toFixed(2)}deg)`, P.handR);
      setRigTransform(svgEl, 'bossPropA', `scale(${(0.85 + Math.max(0, Math.sin(time * 7)) * 0.35).toFixed(3)})`, P.propA);
      setRigTransform(svgEl, 'bossPropB', `scale(${(0.85 + Math.max(0, Math.cos(time * 7)) * 0.35).toFixed(3)})`, P.propB);
    } else if (archKey === 'phantom') {
      const floatX = Math.sin(time * 1.45 * tempo) * 8;
      const floatY = regenFloat + Math.sin(time * 2.9 * tempo) * 6;
      setRigTransform(svgEl, 'bossBody', `translate(${floatX.toFixed(2)}px, ${floatY.toFixed(2)}px)`, P.body);
      setRigTransform(svgEl, 'bossHead', `translateY(${(Math.sin(time * 2.9 * tempo - 0.6) * 3).toFixed(2)}px)`, P.head);
      setRigTransform(svgEl, 'bossCrown', `translateY(${(-4 + Math.cos(time * 2.6) * 4).toFixed(2)}px) rotate(${(Math.sin(time * 1.45) * 3).toFixed(2)}deg)`, P.crown);
      setRigTransform(svgEl, 'bossTailL', `rotate(${(Math.sin(time * 3.4 * tempo) * 10).toFixed(2)}deg)`, P.tailL);
      setRigTransform(svgEl, 'bossTailR', `rotate(${(-Math.sin(time * 3.4 * tempo - 0.8) * 10).toFixed(2)}deg)`, P.tailR);
      setRigTransform(svgEl, 'bossCore', `scale(${(1 + Math.sin(time * 3.2) * 0.1).toFixed(3)})`, P.core);
      setRigTransform(svgEl, 'bossPropA', `translate(${(Math.sin(time * 2.2) * 8).toFixed(2)}px, ${(Math.cos(time * 2.6) * 10).toFixed(2)}px)`, P.propA);
      setRigTransform(svgEl, 'bossPropB', `translate(${(-Math.sin(time * 2.2) * 8).toFixed(2)}px, ${(Math.cos(time * 2.6 + 1) * 10).toFixed(2)}px)`, P.propB);
      setRigTransform(svgEl, 'bossArmL', `rotate(${(-6 + Math.sin(time * 2.5) * 10).toFixed(2)}deg)`, P.armL);
      setRigTransform(svgEl, 'bossHandL', `rotate(${(Math.sin(time * 2.5 - 0.8) * 14).toFixed(2)}deg)`, P.handL);
      setRigTransform(svgEl, 'bossArmR', `rotate(${(6 - Math.sin(time * 2.5) * 10).toFixed(2)}deg)`, P.armR);
      setRigTransform(svgEl, 'bossHandR', `rotate(${(-Math.sin(time * 2.5 - 0.8) * 14).toFixed(2)}deg)`, P.handR);
    } else if (archKey === 'shadow') {
      const hover = Math.sin(time * 2.6 * tempo) * 5;
      const flap = Math.sin(time * 3.2 * tempo) * 10;
      const flapTip = Math.sin(time * 3.2 * tempo - 0.85) * 14;
      setRigTransform(svgEl, 'bossBody', `translateY(${(regenFloat + hover).toFixed(2)}px)`, P.body);
      setRigTransform(svgEl, 'bossHead', `translateY(${(Math.sin(time * 2.6 * tempo - 0.6) * 3).toFixed(2)}px)`, P.head);
      setRigTransform(svgEl, 'bossArmL', `rotate(${(-8 + flap).toFixed(2)}deg)`, P.armL);
      setRigTransform(svgEl, 'bossHandL', `rotate(${flapTip.toFixed(2)}deg)`, P.handL);
      setRigTransform(svgEl, 'bossArmR', `rotate(${(8 - flap).toFixed(2)}deg)`, P.armR);
      setRigTransform(svgEl, 'bossHandR', `rotate(${(-flapTip).toFixed(2)}deg)`, P.handR);
      setRigTransform(svgEl, 'bossTail', `rotate(${(Math.sin(time * 2.8 * tempo) * 9).toFixed(2)}deg)`, P.tail);
      setRigTransform(svgEl, 'bossTailTip', `rotate(${(Math.sin(time * 2.8 * tempo - 0.8) * 15).toFixed(2)}deg)`, P.tailTip);
      setRigTransform(svgEl, 'bossCore', `scale(${(1 + Math.sin(time * 4.2) * 0.09).toFixed(3)})`, P.core);
      setRigTransform(svgEl, 'bossPropA', `translateY(${(Math.sin(time * 2.6) * 8).toFixed(2)}px) rotate(${((time * 45) % 360).toFixed(1)}deg)`, P.propA);
      setRigTransform(svgEl, 'bossPropB', `translateY(${(Math.cos(time * 2.6) * 8).toFixed(2)}px) rotate(${((-time * 45) % 360).toFixed(1)}deg)`, P.propB);
      if (rankVar === 1) {
        setRigTransform(svgEl, 'bossCrown', `rotate(${((time * 28) % 360).toFixed(1)}deg)`, P.crown);
      } else {
        setRigTransform(svgEl, 'bossCrown', `scale(${(1 + Math.sin(time * 4) * 0.05).toFixed(3)})`, '380px 104px');
      }
    }

    const idleScale = 0.98 + Math.sin(time * 2.6) * 0.03;
    setRigTransform(svgEl, 'bossAura', `scale(${idleScale.toFixed(3)}) rotate(${((time * 16) % 360).toFixed(1)}deg)`, '380px 224px');
  }

  global.RoarArt = {
    renderBeastSvg,
    renderBossSvg,
    updateBeastRig,
    updateBossRig
  };
})(window);
