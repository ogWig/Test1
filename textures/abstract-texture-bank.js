/* =========================================================================
 * Abstract Inc. — Mansion Edition Procedural Texture Bank (Three.js r128+)
 * -------------------------------------------------------------------------
 * Zero external assets. PoT dimensions, shared material/texture cache,
 * grayscale half-res bump maps, throttled animated canvases (no mipmaps),
 * auto HD/OPT tiering, capped anisotropy (max 4x), and full dispose().
 * ========================================================================= */
(function (root) {
  'use strict';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function createAbstractTextureBank(THREE, renderer, options) {
    const opts = Object.assign({ quality: 'auto', maxAnisotropy: 4 }, options || {});
    const isLowTier =
      opts.quality === 'low' ||
      (opts.quality === 'auto' &&
        (window.innerWidth < 768 || (navigator.deviceMemory && navigator.deviceMemory <= 4)));

    const maxAniso = renderer && renderer.capabilities
      ? Math.min(renderer.capabilities.getMaxAnisotropy() || 1, isLowTier ? 2 : opts.maxAnisotropy)
      : 1;

    const texScale = isLowTier ? 0.5 : 1;
    const pot = (n, minSize) => {
      const target = Math.max(minSize || 64, Math.round(n * texScale));
      return Math.pow(2, Math.round(Math.log2(target)));
    };

    const textures = new Map();
    const materials = new Map();
    const animated = [];
    let estimatedBytes = 0;

    function registerTex(key, canvas, cfg) {
      if (textures.has(key)) return textures.get(key);
      const o = Object.assign(
        {
          repeatX: 1, repeatY: 1,
          wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
          sRGB: true, mipmaps: true, anisotropy: maxAniso, magFilter: THREE.LinearFilter,
        },
        cfg || {}
      );
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = o.wrapS;
      tex.wrapT = o.wrapT;
      tex.repeat.set(o.repeatX, o.repeatY);
      tex.generateMipmaps = !!o.mipmaps;
      tex.minFilter = o.mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
      tex.magFilter = o.magFilter;
      tex.anisotropy = o.mipmaps ? o.anisotropy : 1;
      if (o.sRGB && THREE.sRGBEncoding !== undefined) tex.encoding = THREE.sRGBEncoding;
      tex.needsUpdate = true;
      textures.set(key, tex);
      estimatedBytes += o.mipmaps ? Math.round(canvas.width * canvas.height * 4 * 1.333) : canvas.width * canvas.height * 4;
      return tex;
    }

    function cloneRepeat(baseKey, rx, ry) {
      const k = `${baseKey}__r_${rx}x${ry}`;
      if (textures.has(k)) return textures.get(k);
      const base = textures.get(baseKey);
      if (!base) return null;
      const cloned = base.clone();
      cloned.repeat.set(rx, ry);
      cloned.wrapS = THREE.RepeatWrapping;
      cloned.wrapT = THREE.RepeatWrapping;
      cloned.needsUpdate = true;
      textures.set(k, cloned);
      return cloned;
    }

    function noiseDots(ctx, w, h, rand, count, darkA, lightA, maxR) {
      const rm = maxR || 1.5;
      for (let i = 0; i < count; i++) {
        const x = rand() * w, y = rand() * h, r = 0.5 + rand() * rm;
        ctx.fillStyle = rand() > 0.5
          ? `rgba(0,0,0,${(rand() * darkA).toFixed(3)})`
          : `rgba(255,252,244,${(rand() * lightA).toFixed(3)})`;
        ctx.fillRect(x, y, r, r);
      }
    }

    // --- EXTERIOR: Lawn, Asphalt, Exposed Concrete, Deck Wood, Pool ---
    function buildGrassGarden() {
      const s = pot(256, 128), c = makeCanvas(s, s), ctx = c.getContext('2d'), rand = mulberry32(11);
      ctx.fillStyle = '#4e6f42'; ctx.fillRect(0, 0, s, s);
      // Subtle mowed stripes
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(130,175,95,0.14)' : 'rgba(30,52,26,0.12)';
        ctx.fillRect(i * (s / 4), 0, s / 4, s);
      }
      noiseDots(ctx, s, s, rand, Math.round(s * s * 0.06), 0.14, 0.12, 1.8);
      return registerTex('grassGarden', c, { repeatX: 12, repeatY: 10 });
    }

    function buildAsphaltGarage() {
      const s = pot(256, 128), c = makeCanvas(s, s), ctx = c.getContext('2d'), rand = mulberry32(22);
      ctx.fillStyle = '#2d3138'; ctx.fillRect(0, 0, s, s);
      noiseDots(ctx, s, s, rand, Math.round(s * s * 0.08), 0.22, 0.12, 1.3);
      return registerTex('asphaltGarage', c, { repeatX: 4, repeatY: 3 });
    }

    function buildConcreteArch() {
      const s = pot(256, 128), c = makeCanvas(s, s), ctx = c.getContext('2d'), rand = mulberry32(33);
      ctx.fillStyle = '#d4cec4'; ctx.fillRect(0, 0, s, s);
      const cols = 2, rows = 4, cw = s / cols, ch = s / rows;
      for (let r = 0; r < rows; r++) {
        for (let cl = 0; cl < cols; cl++) {
          const d = Math.round((rand() - 0.5) * 10);
          ctx.fillStyle = `rgb(${212 + d}, ${206 + d}, ${196 + d})`;
          ctx.fillRect(cl * cw + 1, r * ch + 1, cw - 2, ch - 2);
          // Architectural tie-rod holes
          ctx.fillStyle = 'rgba(70,66,60,0.34)';
          const hy = r * ch + ch * 0.5;
          ctx.beginPath(); ctx.arc(cl * cw + cw * 0.2, hy, Math.max(1.3, s / 140), 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(cl * cw + cw * 0.8, hy, Math.max(1.3, s / 140), 0, Math.PI * 2); ctx.fill();
        }
      }
      noiseDots(ctx, s, s, rand, Math.round(s * s * 0.03), 0.08, 0.06, 1.4);
      ctx.strokeStyle = 'rgba(75,70,64,0.28)'; ctx.lineWidth = Math.max(1, s / 180);
      for (let i = 0; i <= cols; i++) { ctx.beginPath(); ctx.moveTo(i * cw, 0); ctx.lineTo(i * cw, s); ctx.stroke(); }
      for (let j = 0; j <= rows; j++) { ctx.beginPath(); ctx.moveTo(0, j * ch); ctx.lineTo(s, j * ch); ctx.stroke(); }
      return registerTex('concreteArch', c, { sRGB: true });
    }

    function buildDeckWood() {
      const s = pot(256, 128), c = makeCanvas(s, s), ctx = c.getContext('2d'), rand = mulberry32(44);
      ctx.fillStyle = '#3b2616'; ctx.fillRect(0, 0, s, s);
      const planks = 8, ph = s / planks;
      for (let i = 0; i < planks; i++) {
        const j = Math.round((rand() - 0.5) * 16);
        ctx.fillStyle = `rgb(${156 + j}, ${106 + j}, ${66 + j})`;
        ctx.fillRect(0, i * ph + 1.5, s, ph - 3);
        ctx.strokeStyle = 'rgba(65,38,18,0.16)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, i * ph + ph * 0.45); ctx.lineTo(s, i * ph + ph * 0.52); ctx.stroke();
      }
      return registerTex('deckWood', c, { repeatX: 3, repeatY: 2 });
    }

    function buildPoolWater() {
      const s = pot(256, 128), c = makeCanvas(s, s), ctx = c.getContext('2d');
      const draw = (now) => {
        const t = now * 0.0014;
        const g = ctx.createLinearGradient(0, 0, s, s);
        g.addColorStop(0, '#0ea5b7'); g.addColorStop(0.5, '#0891b2'); g.addColorStop(1, '#0284c7');
        ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = 'rgba(207,250,254,0.28)'; ctx.lineWidth = Math.max(2, s / 70);
        for (let i = 0; i < 6; i++) {
          const y0 = ((i + 0.5) / 6) * s;
          ctx.beginPath();
          for (let x = 0; x <= s; x += s / 16) {
            const wy = y0 + Math.sin(x * 0.045 + t * 1.6 + i * 1.3) * (s * 0.032) + Math.cos(t + i) * 3;
            if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
          }
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        for (let k = 0; k < 10; k++) {
          const cx = ((k * 37 + t * 18) % s);
          const cy = ((k * 53 + Math.sin(t + k) * 14 + s) % s);
          ctx.beginPath(); ctx.arc(cx, cy, s * 0.02 + Math.sin(t * 2 + k) * 2, 0, Math.PI * 2); ctx.fill();
        }
      };
      draw(0);
      const tex = registerTex('poolWater', c, { mipmaps: false, repeatX: 2, repeatY: 1 });
      animated.push({ key: 'poolWater', intervalMs: 110, lastRun: 0, texture: tex, update(now) { draw(now); tex.needsUpdate = true; } });
      return tex;
    }

    // --- INTERIOR FLOORS: Terrazzo, Marble, Warm/Dark Wood, Tech, Gallery ---
    function buildTerrazzo() {
      const s = pot(256, 128), c = makeCanvas(s, s), ctx = c.getContext('2d'), rand = mulberry32(202);
      ctx.fillStyle = '#ece5d9'; ctx.fillRect(0, 0, s, s);
      const chips = ['#cfc0a7', '#a69887', '#faf6ee', '#d8a667', '#6c6861'];
      for (let i = 0; i < Math.round(s * 1.3); i++) {
        ctx.fillStyle = chips[Math.floor(rand() * chips.length)];
        ctx.globalAlpha = 0.25 + rand() * 0.35;
        ctx.save(); ctx.translate(rand() * s, rand() * s); ctx.rotate(rand() * Math.PI);
        const w = 1.5 + rand() * (s / 64), h = 1.2 + rand() * (s / 72);
        ctx.fillRect(-w * 0.5, -h * 0.5, w, h); ctx.restore();
      }
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(130,115,96,0.22)'; ctx.lineWidth = Math.max(1, s / 180);
      ctx.beginPath(); ctx.moveTo(s * 0.5, 0); ctx.lineTo(s * 0.5, s); ctx.moveTo(0, s * 0.5); ctx.lineTo(s, s * 0.5); ctx.stroke();
      return registerTex('terrazzo', c, { repeatX: 6, repeatY: 4 });
    }

    function buildWoodPair(prefix, baseRgb, grainRgb, seed, rx, ry) {
      const s = pot(256, 128), bs = pot(128, 64);
      const c = makeCanvas(s, s), bc = makeCanvas(bs, bs);
      const ctx = c.getContext('2d'), bctx = bc.getContext('2d'), rand = mulberry32(seed);
      const rows = 8, rh = s / rows, brh = bs / rows;
      bctx.fillStyle = '#9a9a9a'; bctx.fillRect(0, 0, bs, bs);
      for (let r = 0; r < rows; r++) {
        const splits = [0, (r % 2 === 0 ? 0.18 : 0.56) * s, s];
        for (let seg = 0; seg < 2; seg++) {
          const x0 = splits[seg], w = splits[seg + 1] - x0;
          const j = Math.round((rand() - 0.5) * 16);
          ctx.fillStyle = `rgb(${baseRgb[0] + j}, ${baseRgb[1] + j}, ${baseRgb[2] + j})`;
          ctx.fillRect(x0, r * rh, w, rh);
          ctx.strokeStyle = `rgba(${grainRgb[0]},${grainRgb[1]},${grainRgb[2]},0.22)`; ctx.lineWidth = Math.max(0.8, s / 220);
          for (let l = 0; l < 4; l++) {
            const ly = r * rh + (l + 0.5) * (rh / 4);
            ctx.beginPath(); ctx.moveTo(x0, ly);
            ctx.bezierCurveTo(x0 + w * 0.3, ly + (rand() - 0.5) * 6, x0 + w * 0.7, ly + (rand() - 0.5) * 6, x0 + w, ly);
            ctx.stroke();
          }
          ctx.strokeStyle = 'rgba(20,12,6,0.3)'; ctx.strokeRect(x0 + 0.5, r * rh + 0.5, w - 1, rh - 1);
          const bsShade = 130 + Math.round((rand() - 0.5) * 35);
          bctx.fillStyle = `rgb(${bsShade},${bsShade},${bsShade})`;
          bctx.fillRect((x0 / s) * bs, r * brh, (w / s) * bs, brh);
          bctx.strokeStyle = '#383838'; bctx.strokeRect((x0 / s) * bs, r * brh, (w / s) * bs, brh);
        }
      }
      return {
        map: registerTex(`${prefix}Map`, c, { repeatX: rx, repeatY: ry }),
        bump: registerTex(`${prefix}Bump`, bc, { sRGB: false, repeatX: rx, repeatY: ry }),
      };
    }

    function buildTechFloor() {
      const s = pot(256, 128), c = makeCanvas(s, s), ctx = c.getContext('2d');
      ctx.fillStyle = '#202630'; ctx.fillRect(0, 0, s, s);
      const grid = 4, step = s / grid;
      for (let gy = 0; gy < grid; gy++) {
        for (let gx = 0; gx < grid; gx++) {
          ctx.fillStyle = (gx + gy) % 2 === 0 ? '#2b3340' : '#262d38';
          ctx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4);
          ctx.strokeStyle = 'rgba(56,189,248,0.16)'; ctx.strokeRect(gx * step + 1, gy * step + 1, step - 2, step - 2);
        }
      }
      return registerTex('techFloor', c, { repeatX: 2, repeatY: 2 });
    }

    // --- WALLS: Acoustic Foam, Wood Slats, Plaza Emblem ---
    function buildAcousticFoam() {
      const s = pot(256, 128), bs = pot(128, 64);
      const c = makeCanvas(s, s), bc = makeCanvas(bs, bs);
      const ctx = c.getContext('2d'), bctx = bc.getContext('2d');
      const cells = 8, step = s / cells;
      for (let y = 0; y < cells; y++) {
        for (let x = 0; x < cells; x++) {
          const x0 = x * step, y0 = y * step, cx = x0 + step * 0.5, cy = y0 + step * 0.5;
          const faces = [
            [[[x0, y0], [x0 + step, y0], [cx, cy]], '#3b3e45', '#d5d5d5'],
            [[[x0 + step, y0], [x0 + step, y0 + step], [cx, cy]], '#2c2f36', '#909090'],
            [[[x0 + step, y0 + step], [x0, y0 + step], [cx, cy]], '#1f2227', '#4a4a4a'],
            [[[x0, y0 + step], [x0, y0], [cx, cy]], '#33363d', '#aeaeae'],
          ];
          faces.forEach(([pts, col, bcol]) => {
            ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[2][0], pts[2][1]); ctx.closePath(); ctx.fill();
            bctx.fillStyle = bcol; bctx.beginPath(); bctx.moveTo((pts[0][0] / s) * bs, (pts[0][1] / s) * bs); bctx.lineTo((pts[1][0] / s) * bs, (pts[1][1] / s) * bs); bctx.lineTo((pts[2][0] / s) * bs, (pts[2][1] / s) * bs); bctx.closePath(); bctx.fill();
          });
        }
      }
      return {
        map: registerTex('acousticFoamMap', c, { repeatX: 2.5, repeatY: 1 }),
        bump: registerTex('acousticFoamBump', bc, { sRGB: false, repeatX: 2.5, repeatY: 1 }),
      };
    }

    function buildWoodSlat() {
      const s = pot(256, 128), bs = pot(128, 64);
      const c = makeCanvas(s, s), bc = makeCanvas(bs, bs);
      const ctx = c.getContext('2d'), bctx = bc.getContext('2d'), rand = mulberry32(909);
      ctx.fillStyle = '#181a1f'; ctx.fillRect(0, 0, s, s);
      bctx.fillStyle = '#202020'; bctx.fillRect(0, 0, bs, bs);
      const slats = 16, pitch = s / slats, sw = pitch * 0.62;
      for (let i = 0; i < slats; i++) {
        const j = Math.round((rand() - 0.5) * 18);
        ctx.fillStyle = `rgb(${172 + j}, ${118 + j}, ${74 + j})`;
        ctx.fillRect(i * pitch + (pitch - sw) * 0.5, 0, sw, s);
        bctx.fillStyle = '#e5e5e5';
        bctx.fillRect((i / slats) * bs + ((bs / slats) * 0.19), 0, (bs / slats) * 0.62, bs);
      }
      return {
        map: registerTex('woodSlatMap', c, { repeatX: 2.5, repeatY: 1 }),
        bump: registerTex('woodSlatBump', bc, { sRGB: false, repeatX: 2.5, repeatY: 1 }),
      };
    }

    function buildPlazaEmblem() {
      const s = pot(512, 256), c = makeCanvas(s, s), ctx = c.getContext('2d');
      const cx = s * 0.5, cy = s * 0.5;
      ctx.clearRect(0, 0, s, s);
      ctx.fillStyle = '#1c1a17'; ctx.beginPath(); ctx.arc(cx, cy, s * 0.44, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d4a359'; ctx.lineWidth = s * 0.018;
      ctx.beginPath(); ctx.arc(cx, cy, s * 0.43, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(212,163,89,0.35)'; ctx.lineWidth = s * 0.005;
      for (let r = s * 0.18; r < s * 0.4; r += s * 0.025) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = '#d4a359'; ctx.beginPath(); ctx.arc(cx, cy, s * 0.11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1c1a17'; ctx.beginPath(); ctx.arc(cx, cy, s * 0.09, 0, Math.PI * 2); ctx.fill();
      const bars = [0.28, 0.65, 0.92, 0.5, 0.98, 0.6, 0.3];
      ctx.fillStyle = '#f3cd86';
      bars.forEach((h, i) => {
        const bw = s * 0.013, bh = s * 0.1 * h;
        ctx.fillRect(cx - s * 0.072 + i * (bw + s * 0.007), cy - bh * 0.5, bw, bh);
      });
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#faf5ea'; ctx.font = `900 ${Math.round(s * 0.078)}px "Inter", system-ui, sans-serif`;
      ctx.fillText('ABSTRACT', cx, cy - s * 0.23);
      ctx.fillStyle = '#e5b669'; ctx.font = `700 ${Math.round(s * 0.036)}px "Inter", system-ui, sans-serif`;
      ctx.fillText('INC. • MANSION HQ', cx, cy + s * 0.23);
      return registerTex('plazaEmblem', c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    }

    // --- SIGNAGE & SCREENS ---
    function buildFacadeSign() {
      const w = pot(1024, 512), h = pot(256, 128), c = makeCanvas(w, h), ctx = c.getContext('2d');
      ctx.fillStyle = '#121418'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#d4a359'; ctx.lineWidth = Math.max(4, h * 0.04);
      ctx.strokeRect(w * 0.018, h * 0.07, w * 0.964, h * 0.86);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#faf5ea'; ctx.font = `900 ${Math.round(h * 0.36)}px "Inter", system-ui, sans-serif`;
      ctx.fillText('ABSTRACT INC.', w * 0.5, h * 0.42);
      ctx.fillStyle = '#e5b669'; ctx.font = `700 ${Math.round(h * 0.14)}px "Inter", system-ui, sans-serif`;
      ctx.fillText('•  MUSIC, ART & AI STUDIO  •', w * 0.5, h * 0.72);
      return registerTex('signFacade', c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    }

    function buildOnAirSign() {
      const w = pot(256, 128), h = pot(64, 64), c = makeCanvas(w, h), ctx = c.getContext('2d');
      const draw = (p) => {
        ctx.fillStyle = '#1a0a0a'; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = `rgba(220,38,38,${0.76 + p * 0.24})`; ctx.fillRect(w * 0.05, h * 0.12, w * 0.9, h * 0.76);
        ctx.strokeStyle = '#fecaca'; ctx.lineWidth = 3; ctx.strokeRect(w * 0.05, h * 0.12, w * 0.9, h * 0.76);
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `900 ${Math.round(h * 0.48)}px "Inter", system-ui, sans-serif`;
        ctx.fillText('ON AIR', w * 0.5, h * 0.52);
      };
      draw(1);
      const tex = registerTex('signOnAir', c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, mipmaps: false });
      animated.push({ key: 'signOnAir', intervalMs: 140, lastRun: 0, texture: tex, update(now) { draw(0.5 + 0.5 * Math.sin(now * 0.0045)); tex.needsUpdate = true; } });
      return tex;
    }

    function buildMixerLeds() {
      const w = pot(256, 128), h = pot(64, 64), c = makeCanvas(w, h), ctx = c.getContext('2d');
      const draw = (now) => {
        ctx.fillStyle = '#121316'; ctx.fillRect(0, 0, w, h);
        const cols = 16, cw = w / cols;
        for (let i = 0; i < cols; i++) {
          const lvl = 0.2 + 0.75 * Math.abs(Math.sin(now * 0.0042 + i * 0.7) * Math.cos(now * 0.002 + i * 0.4));
          for (let b = 0; b < 6; b++) {
            ctx.fillStyle = b / 6 < lvl ? (b >= 5 ? '#ef4444' : b >= 3 ? '#f59e0b' : '#22c55e') : '#24272e';
            ctx.fillRect(i * cw + cw * 0.22, h - (b + 1) * h * 0.13 - h * 0.06, cw * 0.56, h * 0.09);
          }
        }
      };
      draw(0);
      const tex = registerTex('mixerLeds', c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, mipmaps: false });
      animated.push({ key: 'mixerLeds', intervalMs: 100, lastRun: 0, texture: tex, update(now) { draw(now); tex.needsUpdate = true; } });
      return tex;
    }

    function buildFlStudioScreen() {
      const w = pot(256, 128), h = pot(128, 64), c = makeCanvas(w, h), ctx = c.getContext('2d'), rand = mulberry32(71);
      ctx.fillStyle = '#1d2229'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#2d343e'; ctx.fillRect(0, 0, w, h * 0.14);
      ctx.fillStyle = '#f97316'; ctx.fillRect(w * 0.03, h * 0.04, w * 0.12, h * 0.06); // FL orange accent
      const trackCols = ['#22c55e', '#f59e0b', '#38bdf8', '#a855f7', '#fb7185', '#facc15'];
      for (let t = 0; t < 6; t++) {
        const y = h * 0.18 + t * h * 0.13;
        ctx.fillStyle = '#252b34'; ctx.fillRect(w * 0.03, y, w * 0.94, h * 0.1);
        ctx.fillStyle = trackCols[t];
        for (let k = 0; k < 4; k++) {
          if (rand() > 0.25) ctx.fillRect(w * 0.18 + k * w * 0.19, y + 2, w * (0.1 + rand() * 0.07), h * 0.075);
        }
      }
      return registerTex('flStudioScreen', c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    }

    function buildSheetScreen() {
      const w = pot(256, 128), h = pot(128, 64), c = makeCanvas(w, h), ctx = c.getContext('2d');
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#10b981'; ctx.fillRect(0, 0, w, h * 0.14);
      ctx.strokeStyle = 'rgba(148,163,184,0.35)'; ctx.lineWidth = 1;
      for (let r = 1; r < 6; r++) { ctx.beginPath(); ctx.moveTo(0, r * (h / 6)); ctx.lineTo(w * 0.65, r * (h / 6)); ctx.stroke(); }
      for (let cl = 1; cl < 4; cl++) { ctx.beginPath(); ctx.moveTo(cl * (w * 0.65 / 4), h * 0.14); ctx.lineTo(cl * (w * 0.65 / 4), h); ctx.stroke(); }
      // Mini bar chart on right
      const bars = [0.4, 0.72, 0.55, 0.88, 0.66];
      bars.forEach((v, i) => {
        ctx.fillStyle = i % 2 === 0 ? '#34d399' : '#38bdf8';
        const bh = h * 0.62 * v;
        ctx.fillRect(w * 0.7 + i * w * 0.055, h * 0.86 - bh, w * 0.036, bh);
      });
      return registerTex('sheetScreen', c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    }

    function buildAiRadarScreen() {
      const w = pot(256, 128), h = pot(128, 64), c = makeCanvas(w, h), ctx = c.getContext('2d');
      ctx.fillStyle = '#0b1020'; ctx.fillRect(0, 0, w, h);
      const cx = w * 0.32, cy = h * 0.5;
      ctx.strokeStyle = 'rgba(56,189,248,0.45)'; ctx.lineWidth = 1.5;
      [0.14, 0.27, 0.4].forEach((r) => { ctx.beginPath(); ctx.arc(cx, cy, h * r, 0, Math.PI * 2); ctx.stroke(); });
      ctx.fillStyle = '#38bdf8'; [[0.1, 0.1], [-0.15, 0.08], [0.05, -0.18]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.arc(cx + dx * h, cy + dy * h, 4, 0, Math.PI * 2); ctx.fill(); });
      ctx.fillStyle = '#a855f7';
      for (let i = 0; i < 4; i++) ctx.fillRect(w * 0.6, h * 0.2 + i * h * 0.16, w * (0.28 - (i % 2) * 0.08), h * 0.08);
      return registerTex('aiRadarScreen', c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    }

    function buildArtCanvas() {
      const s = pot(256, 128), c = makeCanvas(s, s), ctx = c.getContext('2d'), rand = mulberry32(2027);
      const bg = ctx.createLinearGradient(0, 0, s, s);
      bg.addColorStop(0, '#1e1b4b'); bg.addColorStop(0.5, '#be185d'); bg.addColorStop(1, '#f59e0b');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, s, s);
      const cols = ['#38bdf8', '#fde047', '#f43f5e', '#10b981', '#faf5ea'];
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = cols[i % cols.length]; ctx.globalAlpha = 0.65;
        ctx.beginPath(); ctx.arc(rand() * s, rand() * s, s * (0.04 + rand() * 0.11), 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.strokeStyle = '#fff'; ctx.lineWidth = s * 0.015;
      ctx.beginPath(); ctx.moveTo(s * 0.18, s * 0.78); ctx.bezierCurveTo(s * 0.35, s * 0.2, s * 0.65, s * 0.85, s * 0.84, s * 0.22); ctx.stroke();
      return registerTex('artCanvas', c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    }

    function buildLoungeRug() {
      const s = pot(256, 128), c = makeCanvas(s, s), ctx = c.getContext('2d');
      ctx.fillStyle = '#efe5d3'; ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#2d2823'; ctx.lineWidth = s * 0.024; ctx.strokeRect(s * 0.06, s * 0.06, s * 0.88, s * 0.88);
      ctx.fillStyle = '#c97b5d'; ctx.beginPath(); ctx.arc(s * 0.32, s * 0.48, s * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d4a359'; ctx.fillRect(s * 0.54, s * 0.22, s * 0.28, s * 0.56);
      ctx.fillStyle = '#334e48'; ctx.fillRect(s * 0.16, s * 0.66, s * 0.42, s * 0.14);
      return registerTex('loungeRug', c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    }

    function buildRoomPlate(id, title, accentHex) {
      const key = `roomPlate_${id}`;
      if (textures.has(key)) return textures.get(key);
      const w = pot(256, 128), h = pot(64, 64), c = makeCanvas(w, h), ctx = c.getContext('2d');
      ctx.fillStyle = '#181614'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = accentHex || '#d4a359'; ctx.fillRect(0, 0, w * 0.055, h);
      ctx.strokeStyle = 'rgba(255,245,225,0.22)'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, w - 2, h - 2);
      ctx.fillStyle = '#faf5ea'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `800 ${Math.round(h * 0.32)}px "Inter", system-ui, sans-serif`;
      ctx.fillText(title.toUpperCase(), w * 0.52, h * 0.52);
      return registerTex(key, c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    }

    function buildClothWeaveBump() {
      const s = pot(64, 64), c = makeCanvas(s, s), ctx = c.getContext('2d');
      ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) { ctx.fillStyle = y % 4 === 0 ? '#989898' : '#686868'; ctx.fillRect(0, y, s, 1); }
      return registerTex('clothWeaveBump', c, { sRGB: false });
    }

    function buildGraffitiTee() {
      const s = pot(128, 64), c = makeCanvas(s, s), ctx = c.getContext('2d'), rand = mulberry32(2026);
      ctx.fillStyle = '#f8f7f3'; ctx.fillRect(0, 0, s, s);
      const colors = ['#ec4899', '#06b6d4', '#facc15', '#8b5cf6', '#22c55e', '#f97316'];
      for (let i = 0; i < 32; i++) {
        ctx.fillStyle = colors[i % colors.length]; ctx.globalAlpha = 0.78;
        ctx.beginPath(); ctx.arc(rand() * s, rand() * s, 2 + rand() * (s * 0.085), 0, Math.PI * 2); ctx.fill();
      }
      return registerTex('graffitiTee', c);
    }

    function buildContactShadow() {
      const s = 64, c = makeCanvas(s, s), ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
      g.addColorStop(0, 'rgba(15,12,8,0.45)'); g.addColorStop(0.55, 'rgba(15,12,8,0.16)'); g.addColorStop(1, 'rgba(15,12,8,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
      return registerTex('contactShadow', c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, mipmaps: false });
    }

    // Build shared assets
    buildGrassGarden();
    buildAsphaltGarage();
    buildConcreteArch();
    buildDeckWood();
    buildPoolWater();
    buildTerrazzo();
    const warmWood = buildWoodPair('warmWood', [178, 126, 78], [96, 58, 28], 404, 2.2, 2);
    const darkWood = buildWoodPair('darkWood', [88, 62, 44], [38, 24, 14], 405, 2.5, 2);
    buildTechFloor();
    const acousticFoam = buildAcousticFoam();
    const woodSlat = buildWoodSlat();
    buildPlazaEmblem();
    buildFacadeSign();
    buildOnAirSign();
    buildMixerLeds();
    buildFlStudioScreen();
    buildSheetScreen();
    buildAiRadarScreen();
    buildArtCanvas();
    buildLoungeRug();
    buildClothWeaveBump();
    buildGraffitiTee();
    buildContactShadow();

    function getMaterial(key, factory) {
      if (materials.has(key)) return materials.get(key);
      const m = factory();
      materials.set(key, m);
      return m;
    }

    const shared = {
      grassMat: getMaterial('grass', () => new THREE.MeshStandardMaterial({ map: textures.get('grassGarden'), roughness: 0.96, metalness: 0 })),
      asphaltMat: getMaterial('asphalt', () => new THREE.MeshStandardMaterial({ map: textures.get('asphaltGarage'), roughness: 0.92, metalness: 0.04 })),
      concreteSlabMat: getMaterial('concreteSlab', () => new THREE.MeshStandardMaterial({ map: cloneRepeat('concreteArch', 4, 2), roughness: 0.84, metalness: 0.05 })),
      concreteWallMat: getMaterial('concreteWall', () => new THREE.MeshStandardMaterial({ map: cloneRepeat('concreteArch', 3, 1.5), roughness: 0.82, metalness: 0.04 })),
      deckWoodMat: getMaterial('deckWood', () => new THREE.MeshStandardMaterial({ map: textures.get('deckWood'), roughness: 0.72, metalness: 0.04 })),
      poolWaterMat: getMaterial('poolWater', () => new THREE.MeshStandardMaterial({ map: textures.get('poolWater'), emissive: new THREE.Color('#06b6d4'), emissiveMap: textures.get('poolWater'), emissiveIntensity: 0.16, roughness: 0.1, metalness: 0.25, transparent: true, opacity: 0.88 })),
      terrazzoMat: getMaterial('terrazzo', () => new THREE.MeshStandardMaterial({ map: textures.get('terrazzo'), roughness: 0.52, metalness: 0.05 })),
      warmWoodMat: getMaterial('warmWood', () => new THREE.MeshStandardMaterial({ map: warmWood.map, bumpMap: warmWood.bump, bumpScale: 0.03, roughness: 0.56, metalness: 0.05 })),
      darkWoodMat: getMaterial('darkWood', () => new THREE.MeshStandardMaterial({ map: darkWood.map, bumpMap: darkWood.bump, bumpScale: 0.035, roughness: 0.5, metalness: 0.06 })),
      techFloorMat: getMaterial('techFloor', () => new THREE.MeshStandardMaterial({ map: textures.get('techFloor'), roughness: 0.45, metalness: 0.32 })),
      acousticFoamMat: getMaterial('acousticFoam', () => new THREE.MeshStandardMaterial({ map: acousticFoam.map, bumpMap: acousticFoam.bump, bumpScale: 0.12, roughness: 0.96 })),
      woodSlatMat: getMaterial('woodSlat', () => new THREE.MeshStandardMaterial({ map: woodSlat.map, bumpMap: woodSlat.bump, bumpScale: 0.08, roughness: 0.62 })),
      plazaEmblemMat: getMaterial('plazaEmblem', () => new THREE.MeshStandardMaterial({ map: textures.get('plazaEmblem'), transparent: true, roughness: 0.4, metalness: 0.28, depthWrite: false })),
      facadeSignMat: getMaterial('facadeSign', () => new THREE.MeshStandardMaterial({ map: textures.get('signFacade'), emissive: new THREE.Color('#d4a359'), emissiveMap: textures.get('signFacade'), emissiveIntensity: 0.32, roughness: 0.36, metalness: 0.4, transparent: true, opacity: 0 })),
      facadeShellMat: getMaterial('facadeShell', () => new THREE.MeshStandardMaterial({ map: cloneRepeat('concreteArch', 6, 2), roughness: 0.78, metalness: 0.08, transparent: true, opacity: 0 })),
      facadeGlassMat: getMaterial('facadeGlass', () => new THREE.MeshStandardMaterial({ color: 0x8ec5e8, roughness: 0.1, metalness: 0.55, transparent: true, opacity: 0 })),
      pavilionGlassMat: getMaterial('pavilionGlass', () => new THREE.MeshStandardMaterial({ color: 0xbde0f5, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.28, depthWrite: false })),
      boothGlassMat: getMaterial('boothGlass', () => new THREE.MeshStandardMaterial({ color: 0xa5d8ff, roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.26, depthWrite: false })),
      onAirMat: getMaterial('onAir', () => new THREE.MeshStandardMaterial({ map: textures.get('signOnAir'), emissive: new THREE.Color('#ef4444'), emissiveMap: textures.get('signOnAir'), emissiveIntensity: 0.9, roughness: 0.3 })),
      mixerLedsMat: getMaterial('mixerLeds', () => new THREE.MeshStandardMaterial({ map: textures.get('mixerLeds'), emissive: new THREE.Color('#ffffff'), emissiveMap: textures.get('mixerLeds'), emissiveIntensity: 0.85, roughness: 0.35 })),
      flStudioMat: getMaterial('flStudio', () => new THREE.MeshStandardMaterial({ map: textures.get('flStudioScreen'), emissive: new THREE.Color('#ffffff'), emissiveMap: textures.get('flStudioScreen'), emissiveIntensity: 0.7, roughness: 0.2 })),
      sheetScreenMat: getMaterial('sheetScreen', () => new THREE.MeshStandardMaterial({ map: textures.get('sheetScreen'), emissive: new THREE.Color('#ffffff'), emissiveMap: textures.get('sheetScreen'), emissiveIntensity: 0.62, roughness: 0.2 })),
      aiRadarMat: getMaterial('aiRadar', () => new THREE.MeshStandardMaterial({ map: textures.get('aiRadarScreen'), emissive: new THREE.Color('#ffffff'), emissiveMap: textures.get('aiRadarScreen'), emissiveIntensity: 0.78, roughness: 0.2 })),
      artCanvasMat: getMaterial('artCanvas', () => new THREE.MeshStandardMaterial({ map: textures.get('artCanvas'), roughness: 0.55 })),
      rugMat: getMaterial('rug', () => new THREE.MeshStandardMaterial({ map: textures.get('loungeRug'), bumpMap: cloneRepeat('clothWeaveBump', 4, 4), bumpScale: 0.02, roughness: 0.94 })),
      sofaMat: getMaterial('sofa', () => new THREE.MeshStandardMaterial({ color: 0xc2704e, bumpMap: textures.get('clothWeaveBump'), bumpScale: 0.028, roughness: 0.9 })),
      graffitiTeeMat: getMaterial('graffitiTee', () => new THREE.MeshStandardMaterial({ map: textures.get('graffitiTee'), bumpMap: textures.get('clothWeaveBump'), bumpScale: 0.02, roughness: 0.82 })),
      contactShadowMat: getMaterial('contactShadow', () => new THREE.MeshBasicMaterial({ map: textures.get('contactShadow'), transparent: true, depthWrite: false })),
      metalDarkMat: getMaterial('metalDark', () => new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.38, metalness: 0.78 })),
      brassMat: getMaterial('brass', () => new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.3, metalness: 0.85 })),
      whitePlasterMat: getMaterial('whitePlaster', () => new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.88, metalness: 0.01 })),
      stonePathMat: getMaterial('stonePath', () => new THREE.MeshStandardMaterial({ color: 0xd8d1c5, roughness: 0.86, metalness: 0.02 })),
      foliageMat: getMaterial('foliage', () => new THREE.MeshStandardMaterial({ color: 0x3f6f44, roughness: 0.92 })),
      foliageLightMat: getMaterial('foliageLight', () => new THREE.MeshStandardMaterial({ color: 0x5c8c4f, roughness: 0.9 })),
      trunkMat: getMaterial('trunk', () => new THREE.MeshStandardMaterial({ color: 0x5d432e, roughness: 0.92 })),
      clothWeaveBump: textures.get('clothWeaveBump'),
    };

    function getRoomPlateMat(id, title, accentHex) {
      return getMaterial(`roomPlateMat_${id}`, () => new THREE.MeshStandardMaterial({ map: buildRoomPlate(id, title, accentHex), roughness: 0.4, metalness: 0.15, emissive: new THREE.Color(accentHex || '#d4a359'), emissiveIntensity: 0.08 }));
    }

    function update(nowMs) {
      for (let i = 0; i < animated.length; i++) {
        const entry = animated[i];
        if (nowMs - entry.lastRun >= entry.intervalMs) {
          entry.lastRun = nowMs;
          entry.update(nowMs);
        }
      }
    }

    function setNightMode(isNight) {
      shared.poolWaterMat.emissiveIntensity = isNight ? 0.9 : 0.16;
      shared.facadeSignMat.emissiveIntensity = isNight ? 0.95 : 0.32;
      shared.onAirMat.emissiveIntensity = isNight ? 1.3 : 0.88;
      shared.flStudioMat.emissiveIntensity = isNight ? 0.95 : 0.65;
      shared.mixerLedsMat.emissiveIntensity = isNight ? 1.15 : 0.82;
      shared.aiRadarMat.emissiveIntensity = isNight ? 1.1 : 0.72;
      shared.sheetScreenMat.emissiveIntensity = isNight ? 0.88 : 0.58;
    }

    function getStats() {
      let uniqueCanvasTextures = 0;
      textures.forEach((t, k) => { if (!k.includes('__r_')) uniqueCanvasTextures++; });
      return {
        tier: isLowTier ? 'low' : 'high',
        maxAnisotropy: maxAniso,
        uniqueCanvasTextures,
        totalTextureRefs: textures.size,
        sharedMaterials: materials.size,
        animatedTextures: animated.length,
        estimatedVramMB: Number((estimatedBytes / (1024 * 1024)).toFixed(2)),
      };
    }

    function dispose() {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
      textures.clear();
      materials.clear();
      animated.length = 0;
      estimatedBytes = 0;
    }

    return { textures, materials: shared, getMaterial, getRoomPlateMat, update, setNightMode, getStats, dispose };
  }

  root.createAbstractTextureBank = createAbstractTextureBank;
})(typeof window !== 'undefined' ? window : globalThis);
