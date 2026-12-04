/**
 * Roar & Snore — High-Craft Storybook Guardian Beasts & Articulated Boss Monsters
 * Pure SVG layer generator + 60fps procedural skeletal rig animation controllers.
 */
(function (global) {
  'use strict';

  function setRigDisplay(svgEl, rigName, visible) {
    const el = svgEl.querySelector(`[data-rig="${rigName}"]`);
    if (el) el.style.display = visible ? '' : 'none';
    return el;
  }

  function setRigTransform(svgEl, rigName, transformStr, originStr) {
    const el = svgEl.querySelector(`[data-rig="${rigName}"]`);
    if (!el) return null;
    if (originStr) el.style.transformOrigin = originStr;
    el.style.transform = transformStr;
    return el;
  }

  /* =========================================================================
     1. GUARDIAN BEASTS (QUIET BEAST MODE) — viewBox="0 0 760 460"
     ========================================================================= */

  function buildDragonSvg() {
    return `
      <svg id="svgBeastActive" class="beast-svg" viewBox="0 0 760 460" role="img" aria-label="Ember the Dragon">
        <defs>
          <radialGradient id="drg-glow" cx="50%" cy="54%" r="48%">
            <stop offset="0%" stop-color="#818CF8" stop-opacity="0.34"/>
            <stop offset="62%" stop-color="#4338CA" stop-opacity="0.10"/>
            <stop offset="100%" stop-color="#1E1B4B" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="drg-scales" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stop-color="#FB7185"/>
            <stop offset="48%" stop-color="#EF4444"/>
            <stop offset="100%" stop-color="#B91C1C"/>
          </linearGradient>
          <linearGradient id="drg-head-grad" x1="15%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stop-color="#FDA4AF"/>
            <stop offset="45%" stop-color="#F43F5E"/>
            <stop offset="100%" stop-color="#BE123C"/>
          </linearGradient>
          <linearGradient id="drg-belly" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#FEF3C7"/>
            <stop offset="100%" stop-color="#FCD34D"/>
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
            <stop offset="0%" stop-color="#C4B5FD"/>
            <stop offset="100%" stop-color="#6D28D9"/>
          </linearGradient>
          <linearGradient id="drg-fire-outer" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stop-color="#F97316"/>
            <stop offset="55%" stop-color="#EF4444"/>
            <stop offset="100%" stop-color="#DC2626" stop-opacity="0.15"/>
          </linearGradient>
          <linearGradient id="drg-fire-inner" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stop-color="#FEF9C3"/>
            <stop offset="65%" stop-color="#FDE047"/>
            <stop offset="100%" stop-color="#FB923C" stop-opacity="0.2"/>
          </linearGradient>
          <linearGradient id="drg-rock" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#475569"/>
            <stop offset="100%" stop-color="#1E293B"/>
          </linearGradient>
        </defs>

        <!-- Cozy Starlit Crystal Cavern Habitat -->
        <g data-rig="habitat" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="380" cy="240" rx="310" ry="180" fill="url(#drg-glow)"/>
          <!-- Distant crystals -->
          <polygon points="88,366 112,276 138,366" fill="url(#drg-crystal)" stroke="#1E293B" stroke-width="3.5" opacity="0.88"/>
          <polygon points="124,368 148,308 168,368" fill="#A78BFA" stroke="#1E293B" stroke-width="3" opacity="0.8"/>
          <polygon points="614,366 644,264 674,366" fill="url(#drg-crystal)" stroke="#1E293B" stroke-width="3.5" opacity="0.88"/>
          <polygon points="585,368 606,312 626,368" fill="#A78BFA" stroke="#1E293B" stroke-width="3" opacity="0.8"/>
          <!-- Twinkling cavern stars -->
          <circle cx="170" cy="96" r="4" fill="#FDE68A" opacity="0.75"/>
          <circle cx="595" cy="88" r="5" fill="#FDE68A" opacity="0.7"/>
          <circle cx="490" cy="64" r="3" fill="#DDD6FE" opacity="0.75"/>
          <path d="M230 78 L234 86 L242 90 L234 94 L230 102 L226 94 L218 90 L226 86 Z" fill="#FDE047" opacity="0.8"/>
          <!-- Mossy Cavern Cushion Rock -->
          <ellipse cx="380" cy="392" rx="268" ry="38" fill="#0F172A" opacity="0.24"/>
          <path d="M126 382 Q155 344 265 346 L505 346 Q615 344 636 382 Q608 408 380 408 Q152 408 126 382 Z" fill="url(#drg-rock)" stroke="#1E293B" stroke-width="4"/>
          <path d="M172 362 Q380 350 588 362" fill="none" stroke="#94A3B8" stroke-width="3" opacity="0.35"/>
        </g>

        <!-- Articulated Curled Tail -->
        <g data-rig="tail" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M250 326 C158 342 102 288 124 226 C138 188 180 184 190 214 C198 236 174 248 164 234" fill="none" stroke="#1E293B" stroke-width="26"/>
          <path d="M250 326 C158 342 102 288 124 226 C138 188 180 184 190 214 C198 236 174 248 164 234" fill="none" stroke="url(#drg-scales)" stroke-width="17"/>
          <!-- Tail spines -->
          <polygon points="122,272 101,264 118,250" fill="#F59E0B" stroke-width="3.5"/>
          <polygon points="144,202 136,180 158,190" fill="#F59E0B" stroke-width="3.5"/>
          <!-- Tail Spade -->
          <path d="M162 232 C142 216 142 190 166 184 C192 178 206 206 184 226 Z" fill="#FBBF24"/>
        </g>

        <!-- Left & Right Layered Bat Wings -->
        <g data-rig="wingL" stroke="#1E293B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M276 238 C210 156 130 152 108 214 C138 216 156 232 162 254 C190 246 210 260 220 278 C242 268 258 274 274 282 Z" fill="url(#drg-wing)"/>
          <path d="M272 242 C216 180 154 176 116 212" fill="none" stroke="#9A3412" stroke-width="3"/>
          <path d="M266 248 C222 218 188 220 164 252" fill="none" stroke="#9A3412" stroke-width="3"/>
          <!-- Wing thumb claw -->
          <path d="M108 214 L96 204 L112 204 Z" fill="#FEF08A" stroke-width="3"/>
        </g>

        <g data-rig="wingR" stroke="#1E293B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M478 232 C540 144 622 142 648 206 C618 208 600 226 594 248 C568 242 548 256 540 274 C518 266 498 272 482 280 Z" fill="url(#drg-wing)"/>
          <path d="M482 236 C536 172 600 168 640 204" fill="none" stroke="#9A3412" stroke-width="3"/>
          <path d="M488 242 C532 212 566 214 592 246" fill="none" stroke="#9A3412" stroke-width="3"/>
          <path d="M648 206 L660 196 L644 196 Z" fill="#FEF08A" stroke-width="3"/>
        </g>

        <!-- Cozy Belly & Chest Rig -->
        <g data-rig="chest" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <!-- Back haunch -->
          <ellipse cx="290" cy="322" rx="68" ry="52" fill="url(#drg-scales)"/>
          <!-- Torso -->
          <ellipse cx="380" cy="296" rx="124" ry="82" fill="url(#drg-scales)"/>
          <!-- Belly cream shield -->
          <ellipse cx="395" cy="306" rx="84" ry="62" fill="url(#drg-belly)"/>
          <!-- Belly plate lines -->
          <path d="M332 282 Q395 294 458 282" fill="none" stroke="#D97706" stroke-width="3"/>
          <path d="M320 310 Q395 324 466 310" fill="none" stroke="#D97706" stroke-width="3"/>
          <path d="M336 338 Q395 350 450 338" fill="none" stroke="#D97706" stroke-width="3"/>
          <!-- Specular highlight -->
          <ellipse cx="318" cy="246" rx="34" ry="12" transform="rotate(-18 318 246)" fill="#FFFFFF" opacity="0.22" stroke="none"/>
        </g>

        <!-- Tucked Front Paws Resting on Cavern Rock -->
        <g data-rig="paws" stroke="#1E293B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M294 352 C294 328 344 328 348 354 L348 368 C332 374 306 374 294 366 Z" fill="url(#drg-scales)"/>
          <path d="M306 368 C306 360 314 360 316 368 M326 370 C326 361 335 361 336 369" fill="none" stroke="#FEF08A" stroke-width="3.5"/>
          <path d="M418 354 C422 328 472 328 474 354 L474 368 C458 374 432 374 418 368 Z" fill="url(#drg-scales)"/>
          <path d="M432 369 C434 361 442 361 442 369 M452 368 C454 360 462 360 462 368" fill="none" stroke="#FEF08A" stroke-width="3.5"/>
        </g>

        <!-- Head Rig -->
        <g data-rig="head" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <!-- Cheek Ear Fins -->
          <g data-rig="earL">
            <path d="M306 168 L266 144 L276 184 Z" fill="url(#drg-wing)"/>
          </g>
          <g data-rig="earR">
            <path d="M474 166 L516 140 L504 182 Z" fill="url(#drg-wing)"/>
          </g>

          <!-- Swept Golden Horns -->
          <path d="M338 134 C324 88 292 74 274 88 C294 102 308 118 318 144 Z" fill="url(#drg-horn)"/>
          <path d="M442 134 C456 88 488 74 506 88 C486 102 472 118 462 144 Z" fill="url(#drg-horn)"/>

          <!-- Head Crest Spikes -->
          <polygon points="376,120 390,94 404,120" fill="#F59E0B" stroke-width="3.5"/>

          <!-- Cranium & Snout -->
          <ellipse cx="390" cy="186" rx="92" ry="70" fill="url(#drg-head-grad)"/>
          <ellipse cx="424" cy="212" rx="82" ry="44" fill="url(#drg-scales)"/>
          <!-- Soft warm jawline highlight -->
          <path d="M342 142 Q390 126 446 144" fill="none" stroke="#FFFFFF" stroke-width="5" opacity="0.28" stroke-linecap="round"/>

          <!-- Cheek Blushes -->
          <ellipse cx="332" cy="212" rx="18" ry="10" fill="#FB7185" opacity="0.45" stroke="none"/>
          <ellipse cx="466" cy="216" rx="18" ry="10" fill="#FB7185" opacity="0.45" stroke="none"/>

          <!-- Nostrils + Warm Ember Glow -->
          <g data-rig="nostrilGlow">
            <circle cx="468" cy="194" r="10" fill="#FDBA74" opacity="0.35" stroke="none"/>
            <circle cx="492" cy="194" r="10" fill="#FDBA74" opacity="0.35" stroke="none"/>
          </g>
          <ellipse cx="468" cy="194" rx="5.5" ry="7" fill="#7F1D1D" stroke-width="2.5"/>
          <ellipse cx="492" cy="194" rx="5.5" ry="7" fill="#7F1D1D" stroke-width="2.5"/>

          <!-- Expressive Oversized Eyes -->
          <!-- Left Eye -->
          <g>
            <ellipse cx="352" cy="174" rx="22" ry="24" fill="#FFFFFF" stroke-width="3.5"/>
            <g data-rig="pupilL">
              <circle cx="355" cy="176" r="12" fill="#F59E0B" stroke="#1E293B" stroke-width="2.5"/>
              <circle cx="356" cy="176" r="6.5" fill="#1E293B" stroke="none"/>
              <circle cx="351" cy="170" r="4" fill="#FFFFFF" stroke="none"/>
              <circle cx="360" cy="181" r="2" fill="#FFFFFF" stroke="none"/>
            </g>
            <!-- Smooth Closing Eyelid -->
            <g data-rig="eyelidL">
              <ellipse cx="352" cy="174" rx="22.5" ry="24.5" fill="#E11D48" stroke="#1E293B" stroke-width="3.5"/>
              <path d="M335 178 Q352 189 369 178" fill="none" stroke="#1E293B" stroke-width="3.5"/>
            </g>
          </g>

          <!-- Right Eye -->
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

          <!-- Mouth States -->
          <g data-rig="mouthSleep">
            <path d="M394 230 Q434 242 478 228" fill="none" stroke="#1E293B" stroke-width="4"/>
            <ellipse cx="448" cy="239" rx="7" ry="4" fill="#FB7185" stroke="#1E293B" stroke-width="2.5"/>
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

        <!-- Volumetric Roar Fire Cone (Hidden unless roaring) -->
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
      <svg id="svgBeastActive" class="beast-svg" viewBox="0 0 760 460" role="img" aria-label="Leo the Lion">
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
          <!-- Crescent moon & twilight clouds -->
          <path d="M598 76 A26 26 0 1 0 628 112 A20 20 0 1 1 598 76 Z" fill="#FDE047" stroke="#1E293B" stroke-width="3"/>
          <path d="M98 358 L98 258 M98 282 L68 256 M98 272 L134 252" fill="none" stroke="#92400E" stroke-width="6" opacity="0.45"/>
          <ellipse cx="98" cy="248" rx="58" ry="16" fill="#059669" stroke="#1E293B" stroke-width="3" opacity="0.55"/>
          <!-- Savanna Grass Tufts -->
          <path d="M622 372 L610 338 M632 372 L636 330 M642 372 L658 344" stroke="#65A30D" stroke-width="4.5"/>
          <ellipse cx="380" cy="392" rx="268" ry="38" fill="#0F172A" opacity="0.22"/>
          <!-- Sun-baked Pride Rock -->
          <path d="M128 380 Q158 344 260 346 L510 346 Q612 344 636 380 Q606 408 380 408 Q154 408 128 380 Z" fill="url(#lio-rock)" stroke="#1E293B" stroke-width="4"/>
          <path d="M174 362 Q380 350 586 362" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.3"/>
        </g>

        <!-- Swinging Tufted Tail -->
        <g data-rig="tail" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M250 326 C158 338 110 294 126 234 C136 198 168 190 180 210" fill="none" stroke="#1E293B" stroke-width="20"/>
          <path d="M250 326 C158 338 110 294 126 234 C136 198 168 190 180 210" fill="none" stroke="url(#lio-fur)" stroke-width="12"/>
          <path d="M174 218 C162 194 176 172 198 178 C216 184 214 214 190 222 Z" fill="url(#lio-mane)"/>
        </g>

        <!-- Plush Chest & Torso -->
        <g data-rig="chest" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="294" cy="322" rx="66" ry="52" fill="url(#lio-fur)"/>
          <ellipse cx="386" cy="296" rx="122" ry="82" fill="url(#lio-fur)"/>
          <ellipse cx="402" cy="312" rx="82" ry="56" fill="url(#lio-muzzle)"/>
          <ellipse cx="324" cy="244" rx="34" ry="12" transform="rotate(-18 324 244)" fill="#FFFFFF" opacity="0.28" stroke="none"/>
        </g>

        <!-- Tucked Fuzzy Paws -->
        <g data-rig="paws" stroke="#1E293B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M294 352 C294 328 352 328 356 354 L356 369 C338 375 308 375 294 367 Z" fill="url(#lio-fur)"/>
          <path d="M312 369 L312 356 M334 370 L334 356" fill="none" stroke="#1E293B" stroke-width="3"/>
          <path d="M422 354 C426 328 482 328 484 354 L484 369 C466 375 436 375 422 367 Z" fill="url(#lio-fur)"/>
          <path d="M442 370 L442 356 M464 369 L464 356" fill="none" stroke="#1E293B" stroke-width="3"/>
        </g>

        <!-- Head + Sculpted Fiery Mane -->
        <g data-rig="head" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <!-- Plush Mane Crown -->
          <g data-rig="mane">
            <path d="M390 68 C422 68 442 84 466 84 C494 84 510 108 526 128 C544 152 536 184 532 212 C528 242 512 268 484 282 C454 298 424 302 390 302 C356 302 326 298 296 282 C268 268 252 242 248 212 C244 184 236 152 254 128 C270 108 286 84 314 84 C338 84 358 68 390 68 Z" fill="url(#lio-mane)"/>
            <!-- Inner mane petal highlights -->
            <path d="M310 116 Q390 88 470 116" fill="none" stroke="#FDBA74" stroke-width="4" opacity="0.45"/>
          </g>

          <!-- Rounded Perking Ears -->
          <g data-rig="earL">
            <circle cx="304" cy="128" r="24" fill="url(#lio-fur)"/>
            <circle cx="304" cy="128" r="13" fill="#FDA4AF" stroke-width="3"/>
          </g>
          <g data-rig="earR">
            <circle cx="476" cy="128" r="24" fill="url(#lio-fur)"/>
            <circle cx="476" cy="128" r="13" fill="#FDA4AF" stroke-width="3"/>
          </g>

          <!-- Face Base -->
          <ellipse cx="390" cy="188" rx="84" ry="74" fill="url(#lio-fur)"/>

          <!-- Cream Muzzle & Chin -->
          <ellipse cx="366" cy="216" rx="28" ry="22" fill="url(#lio-muzzle)" stroke-width="3.5"/>
          <ellipse cx="414" cy="216" rx="28" ry="22" fill="url(#lio-muzzle)" stroke-width="3.5"/>

          <!-- Whiskers -->
          <path d="M342 214 L306 206 M342 222 L304 224 M438 214 L474 206 M438 222 L476 224" fill="none" stroke="#78350F" stroke-width="3"/>
          <circle cx="356" cy="214" r="2.2" fill="#78350F" stroke="none"/>
          <circle cx="364" cy="222" r="2.2" fill="#78350F" stroke="none"/>
          <circle cx="424" cy="214" r="2.2" fill="#78350F" stroke="none"/>
          <circle cx="416" cy="222" r="2.2" fill="#78350F" stroke="none"/>

          <!-- Glossy Eyes -->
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

          <!-- Cute Warm Triangular Nose -->
          <path d="M372 196 Q390 190 408 196 Q408 210 390 218 Q372 210 372 196 Z" fill="#FB7185" stroke-width="3.5"/>
          <ellipse cx="384" cy="200" rx="5" ry="2.5" fill="#FFFFFF" opacity="0.55" stroke="none"/>

          <!-- Subtle Nostril Ember Holder for uniform rig -->
          <g data-rig="nostrilGlow"></g>

          <!-- Mouth States -->
          <g data-rig="mouthSleep">
            <path d="M376 232 Q390 242 404 232" fill="none" stroke="#1E293B" stroke-width="3.5"/>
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

        <!-- Golden Mane Sonic Shockwaves when roaring -->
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
      <svg id="svgBeastActive" class="beast-svg" viewBox="0 0 760 460" role="img" aria-label="Kira the Tiger">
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
          <!-- Bamboo stalks -->
          <rect x="92" y="64" width="18" height="310" rx="6" fill="url(#tig-bamboo)" stroke="#1E293B" stroke-width="3.5" opacity="0.82"/>
          <path d="M90 144 H112 M90 228 H112 M90 306 H112" stroke="#1E293B" stroke-width="3"/>
          <path d="M112 140 Q148 120 156 140 Q132 156 112 140 Z" fill="#10B981" stroke="#1E293B" stroke-width="2.5"/>
          <rect x="650" y="72" width="18" height="302" rx="6" fill="url(#tig-bamboo)" stroke="#1E293B" stroke-width="3.5" opacity="0.82"/>
          <path d="M648 152 H670 M648 236 H670 M648 312 H670" stroke="#1E293B" stroke-width="3"/>
          <path d="M648 148 Q612 128 604 148 Q628 164 648 148 Z" fill="#10B981" stroke="#1E293B" stroke-width="2.5"/>
          <!-- Warm Paper Lantern -->
          <line x1="600" y1="36" x2="600" y2="70" stroke="#1E293B" stroke-width="3"/>
          <ellipse cx="600" cy="92" rx="18" ry="22" fill="#FDE047" stroke="#1E293B" stroke-width="3"/>
          <ellipse cx="380" cy="392" rx="268" ry="38" fill="#0F172A" opacity="0.22"/>
          <!-- Garden Moss Stone -->
          <path d="M128 380 Q158 344 260 346 L510 346 Q612 344 636 380 Q606 408 380 408 Q154 408 128 380 Z" fill="url(#tig-stone)" stroke="#1E293B" stroke-width="4"/>
          <path d="M174 362 Q380 350 586 362" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.32"/>
        </g>

        <!-- Long Striped Swishing Tail -->
        <g data-rig="tail" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M250 326 C158 338 102 292 122 230 C134 192 174 188 184 218" fill="none" stroke="#1E293B" stroke-width="24"/>
          <path d="M250 326 C158 338 102 292 122 230 C134 192 174 188 184 218" fill="none" stroke="url(#tig-fur)" stroke-width="15"/>
          <!-- Tail Stripes -->
          <path d="M132 298 L148 282 M116 254 L134 252 M136 206 L152 216" stroke="#1E293B" stroke-width="5"/>
          <circle cx="182" cy="216" r="10" fill="#FFFFFF" stroke="#1E293B" stroke-width="3.5"/>
        </g>

        <!-- Cozy Body & White Tummy -->
        <g data-rig="chest" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="294" cy="322" rx="66" ry="52" fill="url(#tig-fur)"/>
          <ellipse cx="386" cy="296" rx="122" ry="82" fill="url(#tig-fur)"/>
          <ellipse cx="400" cy="312" rx="82" ry="56" fill="url(#tig-white)"/>
          <!-- Side Tiger Stripes -->
          <path d="M276 268 L308 284 M268 302 L302 308 M496 270 L466 286 M502 302 L470 310" stroke="#1E293B" stroke-width="6.5"/>
          <ellipse cx="326" cy="244" rx="34" ry="12" transform="rotate(-18 326 244)" fill="#FFFFFF" opacity="0.24" stroke="none"/>
        </g>

        <!-- Tucked Paws -->
        <g data-rig="paws" stroke="#1E293B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M294 352 C294 328 352 328 356 354 L356 369 C338 375 308 375 294 367 Z" fill="url(#tig-white)"/>
          <path d="M312 369 L312 356 M334 370 L334 356" fill="none" stroke="#1E293B" stroke-width="3"/>
          <path d="M422 354 C426 328 482 328 484 354 L484 369 C466 375 436 375 422 367 Z" fill="url(#tig-white)"/>
          <path d="M442 370 L442 356 M464 369 L464 356" fill="none" stroke="#1E293B" stroke-width="3"/>
        </g>

        <!-- Head Rig -->
        <g data-rig="head" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <!-- Triangular Twitching Ears -->
          <g data-rig="earL">
            <path d="M300 132 C282 94 294 74 326 92 L340 120 Z" fill="url(#tig-fur)"/>
            <path d="M306 122 C298 102 304 92 322 102 Z" fill="#FDA4AF" stroke-width="3"/>
          </g>
          <g data-rig="earR">
            <path d="M480 132 C498 94 486 74 454 92 L440 120 Z" fill="url(#tig-fur)"/>
            <path d="M474 122 C482 102 476 92 458 102 Z" fill="#FDA4AF" stroke-width="3"/>
          </g>

          <!-- Head & Fluffy White Cheek Ruffs -->
          <ellipse cx="390" cy="184" rx="92" ry="74" fill="url(#tig-fur)"/>
          <path d="M294 188 Q272 204 292 222 Q284 240 318 242 Q350 246 364 220 Z" fill="url(#tig-white)"/>
          <path d="M486 188 Q508 204 488 222 Q496 240 462 242 Q430 246 416 220 Z" fill="url(#tig-white)"/>

          <!-- Forehead "Wang" King Stripes -->
          <path d="M366 132 H414 M372 146 H408 M390 122 V156" stroke="#1E293B" stroke-width="5.5"/>
          <path d="M306 164 L328 172 M302 184 L322 186 M474 164 L452 172 M478 184 L458 186" stroke="#1E293B" stroke-width="5"/>

          <!-- Jade Emerald Eyes -->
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

          <!-- Cute Pink Nose -->
          <path d="M374 198 Q390 192 406 198 Q404 210 390 218 Q376 210 374 198 Z" fill="#FB7185" stroke-width="3.5"/>
          <g data-rig="nostrilGlow"></g>

          <!-- Mouth States -->
          <g data-rig="mouthSleep">
            <path d="M374 230 Q390 240 406 230" fill="none" stroke="#1E293B" stroke-width="3.5"/>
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

        <!-- Tiger Sonic Shock Rings -->
        <g data-rig="roarFx" style="display:none" fill="none" stroke-linecap="round">
          <circle cx="390" cy="232" r="78" stroke="#34D399" stroke-width="6" stroke-dasharray="16 14"/>
          <circle cx="390" cy="232" r="116" stroke="#38BDF8" stroke-width="5" stroke-dasharray="22 18" opacity="0.8"/>
          <polygon points="244,174 260,164 256,184" fill="#34D399" stroke="#1E293B" stroke-width="2.5"/>
          <polygon points="536,174 520,164 524,184" fill="#34D399" stroke="#1E293B" stroke-width="2.5"/>
        </g>
      </svg>
    `;
  }

  function renderBeastSvg(charKey) {
    if (charKey === 'lion') return buildLionSvg();
    if (charKey === 'tiger') return buildTigerSvg();
    return buildDragonSvg();
  }

  /* =========================================================================
     2. ARTICULATED BOSS MONSTERS (ROAR BATTLE) — viewBox="0 0 760 460"
     ========================================================================= */

  function buildBossCommonShared(prefix, auraColor, accentColor) {
    return {
      arena: `
        <g data-rig="bossArenaBg" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="380" cy="242" rx="305" ry="178" fill="url(#${prefix}-aura)"/>
          <ellipse cx="380" cy="396" rx="236" ry="34" fill="#0F172A" opacity="0.28"/>
          <ellipse cx="380" cy="388" rx="196" ry="20" fill="none" stroke="${auraColor}" stroke-width="3" stroke-dasharray="16 12" opacity="0.65"/>
        </g>
        <g data-rig="bossAura">
          <circle cx="380" cy="224" r="158" fill="none" stroke="${accentColor}" stroke-width="4" stroke-dasharray="24 18" opacity="0.45"/>
          <circle cx="380" cy="224" r="184" fill="none" stroke="${auraColor}" stroke-width="3" stroke-dasharray="10 22" opacity="0.32"/>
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
          <!-- Scuff bandage -->
          <rect x="444" y="216" width="34" height="14" rx="4" transform="rotate(-16 461 223)" fill="#FEF3C7" stroke="#1E293B" stroke-width="2.5"/>
        </g>
        <g data-rig="bossCracks2" style="display:none" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <path d="M396 144 L382 172 L404 196 L388 220" stroke="#FACC15" stroke-width="5"/>
          <path d="M396 144 L382 172 L404 196 L388 220" stroke="#EF4444" stroke-width="2.5"/>
          <path d="M294 268 L320 282 L310 306 L334 320" stroke="#1E293B" stroke-width="4"/>
          <!-- Comic sweat drop -->
          <path d="M492 146 C498 160 508 168 500 180 C492 188 482 182 484 170 Z" fill="#38BDF8" stroke="#1E293B" stroke-width="3"/>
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
    const crownFill = isRoyal ? '#FACC15' : '#94A3B8';
    const shared = buildBossCommonShared('bsl', isRoyal ? '#F43F5E' : '#22C55E', isRoyal ? '#FACC15' : '#A3E635');
    return `
      <svg id="svgBossActive" class="boss-svg" viewBox="0 0 760 460" role="img" aria-label="${isRoyal ? 'King Mega-Slime' : 'Grumble Blob'}">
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
        <g data-rig="bossBody" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <!-- Gooey Arms -->
          <g data-rig="bossArmL">
            <path d="M240 272 C194 252 174 274 188 300 C200 322 230 314 246 300 Z" fill="url(#bsl-body)"/>
          </g>
          <g data-rig="bossArmR">
            <path d="M520 272 C566 252 586 274 572 300 C560 322 530 314 514 300 Z" fill="url(#bsl-body)"/>
          </g>
          <!-- Wobbling Blob Dome -->
          <path d="M226 356 C214 250 264 134 380 134 C496 134 546 250 534 356 C512 376 462 378 380 378 C298 378 248 376 226 356 Z" fill="url(#bsl-body)"/>
          <!-- Floating Internal Jelly Bubbles -->
          <circle cx="294" cy="306" r="14" fill="#FFFFFF" opacity="0.28" stroke="none"/>
          <circle cx="468" cy="296" r="18" fill="#FFFFFF" opacity="0.24" stroke="none"/>
          <ellipse cx="322" cy="186" rx="44" ry="16" transform="rotate(-18 322 186)" fill="#FFFFFF" opacity="0.45" stroke="none"/>

          <g data-rig="bossHead">
            <!-- Mini Crown / Royal Crown -->
            <polygon points="326,144 338,100 364,124 380,88 396,124 422,100 434,144" fill="${crownFill}"/>
            <circle cx="380" cy="124" r="7" fill="#EF4444" stroke-width="2.5"/>

            <!-- Healthy Cheeky Face -->
            <g data-rig="bossFaceHealthy">
              <circle cx="334" cy="228" r="21" fill="#FFFFFF" stroke-width="3.5"/>
              <circle cx="338" cy="228" r="10" fill="#1E293B" stroke="none"/>
              <circle cx="333" cy="222" r="4" fill="#FFFFFF" stroke="none"/>
              <circle cx="426" cy="228" r="21" fill="#FFFFFF" stroke-width="3.5"/>
              <circle cx="422" cy="228" r="10" fill="#1E293B" stroke="none"/>
              <circle cx="417" cy="222" r="4" fill="#FFFFFF" stroke="none"/>
              <!-- Angry eyebrows -->
              <path d="M308 198 L356 212 M452 198 L404 212" stroke="#1E293B" stroke-width="6"/>
              <!-- Jagged toothy grin -->
              <path d="M326 276 Q380 306 434 276 Q424 316 380 318 Q336 316 326 276 Z" fill="#7F1D1D"/>
              <polygon points="348,282 356,298 364,284" fill="#FFFFFF" stroke-width="2.5"/>
              <polygon points="396,284 404,298 412,282" fill="#FFFFFF" stroke-width="2.5"/>
            </g>

            <!-- Hurt Flinching Face -->
            <g data-rig="bossFaceHurt" style="display:none">
              <path d="M316 216 L348 228 L316 240 M444 216 L412 228 L444 240" fill="none" stroke="#1E293B" stroke-width="6"/>
              <path d="M342 292 Q360 274 380 290 Q400 274 418 292" fill="none" stroke="#1E293B" stroke-width="5.5"/>
            </g>

            <!-- K.O. Dizzy Face -->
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
    const shared = buildBossCommonShared('bgb', isWarlord ? '#A855F7' : '#84CC16', '#F97316');
    return `
      <svg id="svgBossActive" class="boss-svg" viewBox="0 0 760 460" role="img" aria-label="${isWarlord ? 'Warlord Snarl' : 'Rumble Imp'}">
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
        <g data-rig="bossBody" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <!-- Spiky Arms -->
          <g data-rig="bossArmL">
            <path d="M266 254 L204 222 C184 226 178 248 192 268 L254 294 Z" fill="url(#bgb-skin)"/>
            <circle cx="196" cy="248" r="22" fill="url(#bgb-skin)"/>
          </g>
          <g data-rig="bossArmR">
            <path d="M494 254 L556 222 C576 226 582 248 568 268 L506 294 Z" fill="url(#bgb-skin)"/>
            <circle cx="564" cy="248" r="22" fill="url(#bgb-skin)"/>
          </g>

          <!-- Squat Armored Torso -->
          <ellipse cx="380" cy="296" rx="116" ry="78" fill="#475569"/>
          <path d="M280 264 L380 286 L480 264" fill="none" stroke="${armorFill}" stroke-width="10"/>
          <circle cx="380" cy="288" r="18" fill="${armorFill}"/>

          <g data-rig="bossHead">
            <!-- Long Pointy Goblin Ears -->
            <path d="M286 184 L214 150 L272 214 Z" fill="url(#bgb-skin)"/>
            <path d="M474 184 L546 150 L488 214 Z" fill="url(#bgb-skin)"/>
            <!-- Curved Horns -->
            <path d="M324 142 C308 100 284 96 286 122 C294 134 304 144 316 154 Z" fill="#FEF08A"/>
            <path d="M436 142 C452 100 476 96 474 122 C466 134 456 144 444 154 Z" fill="#FEF08A"/>
            <!-- Head -->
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
              <!-- Wide Smirk + Upward Tusks -->
              <path d="M318 228 Q380 256 442 228" fill="none" stroke="#1E293B" stroke-width="5"/>
              <polygon points="334,234 342,210 352,236" fill="#FFFFFF" stroke-width="3"/>
              <polygon points="408,236 418,210 426,234" fill="#FFFFFF" stroke-width="3"/>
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
    const shared = buildBossCommonShared('byt', '#38BDF8', '#A5F3FC');
    return `
      <svg id="svgBossActive" class="boss-svg" viewBox="0 0 760 460" role="img" aria-label="${isTitan ? 'Blizzard Titan' : 'Frost Stomper'}">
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
        <g data-rig="bossBody" stroke="#1E293B" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <!-- Huge Snowy Fists -->
          <g data-rig="bossArmL">
            <path d="M242 232 C188 238 172 288 188 332 L248 332 Z" fill="url(#byt-fur)"/>
            <ellipse cx="216" cy="330" rx="34" ry="26" fill="${skinFill}"/>
          </g>
          <g data-rig="bossArmR">
            <path d="M518 232 C572 238 588 288 572 332 L512 332 Z" fill="url(#byt-fur)"/>
            <ellipse cx="544" cy="330" rx="34" ry="26" fill="${skinFill}"/>
          </g>

          <!-- Shaggy Mountain Torso + Ice Crystal Shoulders -->
          <path d="M242 356 C228 242 268 144 380 144 C492 144 532 242 518 356 Q380 384 242 356 Z" fill="url(#byt-fur)"/>
          <polygon points="274,172 248,118 304,150" fill="#67E8F9"/>
          <polygon points="486,172 512,118 456,150" fill="#67E8F9"/>

          <g data-rig="bossHead">
            <!-- Yeti Curved Horns -->
            <path d="M312 138 C286 102 292 78 322 96 L338 126 Z" fill="#FDE047"/>
            <path d="M448 138 C474 102 468 78 438 96 L422 126 Z" fill="#FDE047"/>
            <!-- Blue Face Plate -->
            <ellipse cx="380" cy="204" rx="82" ry="62" fill="${skinFill}"/>

            <g data-rig="bossFaceHealthy">
              <circle cx="344" cy="194" r="18" fill="#FFFFFF" stroke-width="3.5"/>
              <circle cx="348" cy="194" r="8" fill="#0F172A" stroke="none"/>
              <circle cx="416" cy="194" r="18" fill="#FFFFFF" stroke-width="3.5"/>
              <circle cx="412" cy="194" r="8" fill="#0F172A" stroke="none"/>
              <path d="M318 168 L368 182 M442 168 L392 182" stroke="#E0F2FE" stroke-width="6"/>
              <path d="M332 238 Q380 258 428 238 Q420 264 380 266 Q340 264 332 238 Z" fill="#1E293B"/>
              <polygon points="348,241 356,226 364,244" fill="#FFFFFF" stroke-width="2.5"/>
              <polygon points="396,244 404,226 412,241" fill="#FFFFFF" stroke-width="2.5"/>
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
    const shared = buildBossCommonShared('bgl', lavaGlow, '#FACC15');
    return `
      <svg id="svgBossActive" class="boss-svg" viewBox="0 0 760 460" role="img" aria-label="${isVolcano ? 'Volcano Colossus' : 'Cinder Crusher'}">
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
        <g data-rig="bossBody" stroke="#0F172A" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <!-- Floating Magma Boulder Fists -->
          <g data-rig="bossArmL">
            <polygon points="184,224 238,210 252,272 208,314 166,274" fill="url(#bgl-rock)"/>
            <path d="M196 248 L224 270 L204 288" fill="none" stroke="${lavaGlow}" stroke-width="5"/>
          </g>
          <g data-rig="bossArmR">
            <polygon points="576,224 522,210 508,272 552,314 594,274" fill="url(#bgl-rock)"/>
            <path d="M564 248 L536 270 L556 288" fill="none" stroke="${lavaGlow}" stroke-width="5"/>
          </g>

          <!-- Monolithic Chest & Glowing Magma Core -->
          <polygon points="274,174 486,174 522,294 468,366 292,366 238,294" fill="url(#bgl-rock)"/>
          <circle cx="380" cy="288" r="34" fill="#FEF08A" stroke="${lavaGlow}" stroke-width="8"/>
          <path d="M312 246 L354 274 M448 246 L406 274 M380 322 V354" fill="none" stroke="${lavaGlow}" stroke-width="6"/>

          <g data-rig="bossHead">
            <!-- Craggy Crown Head -->
            <polygon points="312,110 380,82 448,110 462,216 380,238 298,216" fill="url(#bgl-rock)"/>
            <polygon points="338,100 356,64 374,94" fill="${lavaGlow}"/>
            <polygon points="386,94 404,64 422,100" fill="${lavaGlow}"/>

            <g data-rig="bossFaceHealthy">
              <polygon points="322,150 366,162 356,184 324,178" fill="#FEF08A" stroke-width="3"/>
              <polygon points="438,150 394,162 404,184 436,178" fill="#FEF08A" stroke-width="3"/>
              <path d="M332 204 L356 218 L380 206 L404 218 L428 204" fill="none" stroke="${lavaGlow}" stroke-width="6"/>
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

  function buildShadowBoss(variant) {
    const isOverlord = variant === 1;
    const bodyTop = isOverlord ? '#A855F7' : '#6366F1';
    const bodyBot = isOverlord ? '#3B0764' : '#1E1B4B';
    const boltColor = isOverlord ? '#FDE047' : '#38BDF8';
    const shared = buildBossCommonShared('bsh', bodyTop, boltColor);
    return `
      <svg id="svgBossActive" class="boss-svg" viewBox="0 0 760 460" role="img" aria-label="${isOverlord ? 'Supernova Overlord' : 'Storm Wyvern'}">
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
        <g data-rig="bossBody" stroke="#0F172A" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
          <!-- Outstretched Shadow Lightning Wings as Boss Arms -->
          <g data-rig="bossArmL">
            <path d="M294 222 L116 112 L148 214 L182 222 L200 264 L264 274 Z" fill="url(#bsh-scale)"/>
            <path d="M138 140 L260 232" stroke="${boltColor}" stroke-width="4"/>
          </g>
          <g data-rig="bossArmR">
            <path d="M466 222 L644 112 L612 214 L578 222 L560 264 L496 274 Z" fill="url(#bsh-scale)"/>
            <path d="M622 140 L500 232" stroke="${boltColor}" stroke-width="4"/>
          </g>

          <!-- Armored Wyvern Torso + Plasma Core -->
          <ellipse cx="380" cy="292" rx="98" ry="82" fill="url(#bsh-scale)"/>
          <polygon points="380,236 416,288 380,342 344,288" fill="${boltColor}"/>
          <polygon points="380,256 398,288 380,320 362,288" fill="#FFFFFF" opacity="0.65" stroke="none"/>

          <g data-rig="bossHead">
            <!-- Towering Lightning Horns -->
            <path d="M332 134 L276 58 L352 108 Z" fill="${boltColor}"/>
            <path d="M428 134 L484 58 L408 108 Z" fill="${boltColor}"/>
            <!-- Crown Head -->
            <path d="M298 164 Q380 96 462 164 L444 228 Q380 250 316 228 Z" fill="url(#bsh-scale)"/>

            <g data-rig="bossFaceHealthy">
              <polygon points="322,168 366,182 354,196 326,188" fill="${boltColor}" stroke-width="3"/>
              <polygon points="438,168 394,182 406,196 434,188" fill="${boltColor}" stroke-width="3"/>
              <path d="M332 214 Q380 240 428 214" fill="none" stroke="#FFFFFF" stroke-width="4"/>
              <polygon points="348,219 354,234 362,222" fill="#FFFFFF" stroke-width="2"/>
              <polygon points="398,222 406,234 412,219" fill="#FFFFFF" stroke-width="2"/>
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
    if (archetype === 'shadow') return buildShadowBoss(variant);
    return buildSlimeBoss(variant);
  }

  /* =========================================================================
     3. 60FPS PROCEDURAL SKELETAL RIG UPDATERS
     ========================================================================= */

  function updateBeastRig(svgEl, params) {
    if (!svgEl) return;
    const {
      time = 0,
      vol = 0,
      threshold = 60,
      quietState = 'sleeping',
      wakeUpMeter = 0
    } = params || {};

    const ratio = Math.min(1.6, vol / Math.max(10, threshold));
    const isSleep = quietState === 'sleeping';
    const isStir = quietState === 'stirring';
    const isAwake = quietState === 'awake';

    // Organic blink pulse during stirring
    const blinkCycle = time % 3.8;
    const isBlinking = isStir && blinkCycle > 3.62;

    let eyeCloseAmount = 1;
    if (isSleep) {
      eyeCloseAmount = Math.max(0.72, 1 - (wakeUpMeter / 100) * 0.28);
    } else if (isStir) {
      eyeCloseAmount = isBlinking ? 0.95 : Math.max(0.08, 0.55 - (wakeUpMeter / 100) * 0.45);
    } else if (isAwake) {
      eyeCloseAmount = 0.42;
    }

    // Chest breathing & head bob
    const breathSpeed = isSleep ? 1.8 : isStir ? 5.2 : 11.5;
    const breathAmp = isSleep ? 0.032 : isStir ? 0.028 : 0.055;
    const breathSin = Math.sin(time * breathSpeed);
    const chestScaleY = 1 + breathSin * breathAmp;
    const chestScaleX = 1 - breathSin * (breathAmp * 0.45);

    const stirTremorX = isStir ? Math.sin(time * 28) * (1.2 + (wakeUpMeter / 100) * 2.2) : 0;
    const awakeShakeX = isAwake ? Math.sin(time * 42) * 5.2 : 0;
    const awakeShakeY = isAwake ? Math.cos(time * 36) * 3.5 : 0;
    const headBobY = breathSin * (isSleep ? 2.5 : isStir ? -2 : -5);

    setRigTransform(svgEl, 'chest', `scale(${chestScaleX.toFixed(4)}, ${chestScaleY.toFixed(4)})`, '50% 85%');
    setRigTransform(
      svgEl,
      'head',
      `translate(${(stirTremorX + awakeShakeX).toFixed(2)}px, ${(headBobY + awakeShakeY).toFixed(2)}px) rotate(${(isAwake ? Math.sin(time * 22) * 2.4 : breathSin * 0.8).toFixed(2)}deg)`,
      '50% 78%'
    );

    // Eyelids scale smoothly vertically from top hinge
    setRigTransform(svgEl, 'eyelidL', `scaleY(${eyeCloseAmount.toFixed(3)})`, '50% 10%');
    setRigTransform(svgEl, 'eyelidR', `scaleY(${eyeCloseAmount.toFixed(3)})`, '50% 10%');

    // Pupils track gently when open
    const pupilDx = isStir ? Math.sin(time * 3.4) * 3.2 : isAwake ? Math.sin(time * 18) * 1.8 : 0;
    const pupilDy = isStir ? Math.cos(time * 2.3) * 1.4 : isAwake ? 3 : 0;
    setRigTransform(svgEl, 'pupilL', `translate(${pupilDx.toFixed(2)}px, ${pupilDy.toFixed(2)}px)`, '50% 50%');
    setRigTransform(svgEl, 'pupilR', `translate(${pupilDx.toFixed(2)}px, ${pupilDy.toFixed(2)}px)`, '50% 50%');

    // Tail sway proportional to sound ratio
    const tailSpeed = isSleep ? 1.6 : isStir ? 5.8 : 13.0;
    const tailDeg = (isSleep ? 4 : 10) * Math.sin(time * tailSpeed) + ratio * 4;
    setRigTransform(svgEl, 'tail', `rotate(${tailDeg.toFixed(2)}deg)`, '85% 85%');

    // Sound-reactive ear perk (plus wing spread on Dragon)
    const earPerk = Math.min(14, ratio * 12) * (isAwake ? 1.15 : 0.85);
    setRigTransform(svgEl, 'earL', `rotate(${(-earPerk).toFixed(2)}deg)`, '85% 85%');
    setRigTransform(svgEl, 'earR', `rotate(${earPerk.toFixed(2)}deg)`, '15% 85%');

    const wingLift = isSleep
      ? 2 * Math.sin(time * 1.8)
      : isStir
        ? -6 - Math.sin(time * 7) * 5
        : -16 - Math.sin(time * 16) * 12;
    setRigTransform(svgEl, 'wingL', `rotate(${wingLift.toFixed(2)}deg) scale(${isAwake ? '1.08' : '1'})`, '92% 72%');
    setRigTransform(svgEl, 'wingR', `rotate(${(-wingLift).toFixed(2)}deg) scale(${isAwake ? '1.08' : '1'})`, '8% 72%');

    // Lion mane reactive puff
    const maneScale = isAwake ? 1.07 + Math.sin(time * 24) * 0.03 : 1 + Math.min(0.04, ratio * 0.035);
    setRigTransform(svgEl, 'mane', `scale(${maneScale.toFixed(3)})`, '50% 50%');

    // Nostril ember pulse
    const emberScale = isSleep ? 0.75 + Math.sin(time * 2.2) * 0.2 : 1.05 + Math.sin(time * 12) * 0.25;
    setRigTransform(svgEl, 'nostrilGlow', `scale(${emberScale.toFixed(3)})`, '50% 50%');

    // Mouth & Roar FX states
    setRigDisplay(svgEl, 'mouthSleep', isSleep);
    setRigDisplay(svgEl, 'mouthStir', isStir);
    setRigDisplay(svgEl, 'mouthRoar', isAwake);
    setRigDisplay(svgEl, 'browL', isAwake);
    setRigDisplay(svgEl, 'browR', isAwake);
    setRigDisplay(svgEl, 'roarFx', isAwake);
    if (isAwake) {
      const fireScaleX = 1 + Math.sin(time * 26) * 0.08;
      const fireScaleY = 1 + Math.cos(time * 32) * 0.09;
      setRigTransform(svgEl, 'roarFx', `scale(${fireScaleX.toFixed(3)}, ${fireScaleY.toFixed(3)})`, '10% 50%');
    }
  }

  function updateBossRig(svgEl, params) {
    if (!svgEl) return;
    const {
      time = 0,
      vol = 0,
      hpPct = 100,
      isAttacking = false,
      isRegenerating = false,
      isDefeated = false,
      hitFlash = 0
    } = params || {};

    // Damage phase fractures
    setRigDisplay(svgEl, 'bossCracks1', hpPct <= 66);
    setRigDisplay(svgEl, 'bossCracks2', hpPct <= 33);
    setRigDisplay(svgEl, 'bossShield', isRegenerating && !isDefeated);
    setRigDisplay(svgEl, 'bossKoStars', isDefeated);

    // Facial expressions
    setRigDisplay(svgEl, 'bossFaceHealthy', !isDefeated && !isAttacking);
    setRigDisplay(svgEl, 'bossFaceHurt', !isDefeated && isAttacking);
    setRigDisplay(svgEl, 'bossFaceKo', isDefeated);

    if (isDefeated) {
      svgEl.style.filter = 'saturate(0.72)';
      setRigTransform(svgEl, 'bossBody', 'translate(0px, 28px) scale(0.95, 0.84) rotate(-4deg)', '50% 90%');
      setRigTransform(svgEl, 'bossHead', `rotate(${(-8 + Math.sin(time * 3.5) * 4).toFixed(2)}deg)`, '50% 75%');
      setRigTransform(svgEl, 'bossArmL', 'rotate(-24deg) translate(0px, 16px)', '80% 40%');
      setRigTransform(svgEl, 'bossArmR', 'rotate(24deg) translate(0px, 16px)', '20% 40%');
      setRigTransform(svgEl, 'bossKoStars', `translate(${(Math.sin(time * 4.5) * 14).toFixed(2)}px, ${(Math.cos(time * 4.5) * 4).toFixed(2)}px)`, '50% 50%');
      setRigTransform(svgEl, 'bossAura', 'scale(0.82)', '50% 50%');
      return;
    }

    const boost = hitFlash > 0.05 ? `brightness(${(1 + hitFlash * 0.48).toFixed(2)}) drop-shadow(0 0 18px rgba(250,204,21,${(hitFlash * 0.7).toFixed(2)}))` : '';
    svgEl.style.filter = boost;

    if (isAttacking) {
      const recoilX = Math.sin(time * 48) * 6.5;
      const recoilY = -4 + Math.cos(time * 38) * 3.5;
      const squashX = 1.04 + Math.sin(time * 28) * 0.025;
      const squashY = 0.93 + Math.cos(time * 28) * 0.025;
      setRigTransform(svgEl, 'bossBody', `translate(${recoilX.toFixed(2)}px, ${recoilY.toFixed(2)}px) scale(${squashX.toFixed(3)}, ${squashY.toFixed(3)})`, '50% 88%');
      setRigTransform(svgEl, 'bossHead', `translate(${(-recoilX * 0.3).toFixed(2)}px, -5px) rotate(${(Math.sin(time * 32) * 3.2).toFixed(2)}deg)`, '50% 75%');
      setRigTransform(svgEl, 'bossArmL', `rotate(${(18 + Math.sin(time * 22) * 8).toFixed(2)}deg)`, '80% 45%');
      setRigTransform(svgEl, 'bossArmR', `rotate(${(-18 - Math.sin(time * 22) * 8).toFixed(2)}deg)`, '20% 45%');
      setRigTransform(svgEl, 'bossAura', `scale(${(1.06 + (vol / 100) * 0.08).toFixed(3)}) rotate(${((time * 45) % 360).toFixed(1)}deg)`, '50% 50%');
    } else {
      const idleBounce = Math.sin(time * 2.8);
      const scaleY = 1 + idleBounce * 0.032;
      const scaleX = 1 - idleBounce * 0.018;
      setRigTransform(svgEl, 'bossBody', `translate(0px, ${(idleBounce * -4).toFixed(2)}px) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`, '50% 88%');
      setRigTransform(svgEl, 'bossHead', `translate(0px, ${(idleBounce * 2.5).toFixed(2)}px)`, '50% 75%');
      setRigTransform(svgEl, 'bossArmL', `rotate(${(-6 + Math.sin(time * 3.2) * 8).toFixed(2)}deg)`, '80% 45%');
      setRigTransform(svgEl, 'bossArmR', `rotate(${(6 - Math.sin(time * 3.2) * 8).toFixed(2)}deg)`, '20% 45%');
      setRigTransform(svgEl, 'bossAura', `scale(${(0.98 + idleBounce * 0.03).toFixed(3)}) rotate(${((time * 16) % 360).toFixed(1)}deg)`, '50% 50%');
    }
  }

  global.RoarArt = {
    renderBeastSvg,
    renderBossSvg,
    updateBeastRig,
    updateBossRig
  };
})(window);
