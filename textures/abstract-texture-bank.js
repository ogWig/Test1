/* =========================================================================
 * Abstract Inc. — Optimized Procedural Texture Bank (Three.js r128+)
 * -------------------------------------------------------------------------
 * Zero external assets. Designed for smooth runtime performance inside
 * central_de_agentes.html or any web painel site:
 *
 *  - Deterministic seeded PRNG (stable visuals across reloads)
 *  - Strict Power-of-Two (PoT) dimensions for WebGL1/2 mipmaps & RepeatWrapping
 *  - Single-instance cache (shared textures & materials, zero duplicate VRAM)
 *  - Lightweight roughness/bump maps (grayscale, smaller resolution than color)
 *  - Dynamic LED / ON AIR canvases skip mipmaps & update at throttled 8–12 Hz
 *  - Capped anisotropy (max 4x) balancing oblique sharpness & GPU bandwidth
 *  - Full dispose() cleanup & live VRAM estimator (getStats())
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
    const opts = Object.assign(
      {
        quality: 'auto', // 'low' | 'high' | 'auto'
        maxAnisotropy: 4,
      },
      options || {}
    );

    const isLowTier =
      opts.quality === 'low' ||
      (opts.quality === 'auto' &&
        (window.innerWidth < 768 ||
          (navigator.deviceMemory && navigator.deviceMemory <= 4)));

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
    const animated = []; // { key, update(now), intervalMs, lastRun, texture }
    let estimatedBytes = 0;

    function estimateTextureBytes(canvas, mipmaps) {
      const base = canvas.width * canvas.height * 4;
      return mipmaps ? Math.round(base * 1.333) : base;
    }

    function registerTex(key, canvas, cfg) {
      if (textures.has(key)) return textures.get(key);
      const o = Object.assign(
        {
          repeatX: 1,
          repeatY: 1,
          wrapS: THREE.RepeatWrapping,
          wrapT: THREE.RepeatWrapping,
          sRGB: true,
          mipmaps: true,
          anisotropy: maxAniso,
          minFilter: null,
          magFilter: THREE.LinearFilter,
        },
        cfg || {}
      );

      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = o.wrapS;
      tex.wrapT = o.wrapT;
      tex.repeat.set(o.repeatX, o.repeatY);
      tex.generateMipmaps = !!o.mipmaps;
      tex.minFilter = o.minFilter || (o.mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter);
      tex.magFilter = o.magFilter;
      tex.anisotropy = o.mipmaps ? o.anisotropy : 1;
      if (o.sRGB && THREE.sRGBEncoding !== undefined) {
        tex.encoding = THREE.sRGBEncoding;
      }
      tex.needsUpdate = true;

      textures.set(key, tex);
      estimatedBytes += estimateTextureBytes(canvas, o.mipmaps);
      return tex;
    }

    function cloneRepeat(baseKey, repeatX, repeatY) {
      const cacheKey = `${baseKey}__r_${repeatX}x${repeatY}`;
      if (textures.has(cacheKey)) return textures.get(cacheKey);
      const base = textures.get(baseKey);
      if (!base) return null;
      const cloned = base.clone();
      cloned.repeat.set(repeatX, repeatY);
      cloned.wrapS = THREE.RepeatWrapping;
      cloned.wrapT = THREE.RepeatWrapping;
      cloned.needsUpdate = true;
      // Shares underlying image buffer with base texture -> zero extra VRAM
      textures.set(cacheKey, cloned);
      return cloned;
    }

    function drawNoiseDots(ctx, w, h, rand, count, darkAlpha, lightAlpha, maxR) {
      const rMax = maxR || 1.6;
      for (let i = 0; i < count; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = 0.5 + rand() * rMax;
        if (rand() > 0.5) {
          ctx.fillStyle = `rgba(0,0,0,${(rand() * darkAlpha).toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(255,250,240,${(rand() * lightAlpha).toFixed(3)})`;
        }
        ctx.fillRect(x, y, r, r);
      }
    }

    // -------------------------------------------------------------------
    // 1. CAMPUS BASE — Architectural exterior concrete pavers
    // -------------------------------------------------------------------
    function buildCampusBase() {
      const s = pot(256, 128);
      const c = makeCanvas(s, s);
      const ctx = c.getContext('2d');
      const rand = mulberry32(101);

      ctx.fillStyle = '#c8c3ba';
      ctx.fillRect(0, 0, s, s);

      const grid = 4;
      const step = s / grid;
      for (let gy = 0; gy < grid; gy++) {
        for (let gx = 0; gx < grid; gx++) {
          const shade = Math.round((rand() - 0.5) * 14);
          ctx.fillStyle = `rgb(${200 + shade}, ${195 + shade}, ${186 + shade})`;
          ctx.fillRect(gx * step + 1, gy * step + 1, step - 2, step - 2);
        }
      }

      drawNoiseDots(ctx, s, s, rand, Math.round(s * s * 0.03), 0.09, 0.08, 1.4);

      ctx.strokeStyle = 'rgba(70,66,60,0.22)';
      ctx.lineWidth = Math.max(1, s / 160);
      for (let i = 0; i <= grid; i++) {
        const p = i * step;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, s);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(s, p);
        ctx.stroke();
      }

      return registerTex('campusBase', c, { sRGB: true, repeatX: 12, repeatY: 8 });
    }

    // -------------------------------------------------------------------
    // 2. CORRIDOR TERRAZZO — Warm Stanley-Parable limestone terrazzo
    // -------------------------------------------------------------------
    function buildCorridorTerrazzo() {
      const s = pot(256, 128);
      const c = makeCanvas(s, s);
      const ctx = c.getContext('2d');
      const rand = mulberry32(202);

      ctx.fillStyle = '#e7dfd2';
      ctx.fillRect(0, 0, s, s);

      // Subtle warm tile grid (2x2 large slabs)
      const step = s / 2;
      for (let gy = 0; gy < 2; gy++) {
        for (let gx = 0; gx < 2; gx++) {
          const d = Math.round((rand() - 0.5) * 7);
          ctx.fillStyle = `rgb(${231 + d}, ${223 + d}, ${210 + d})`;
          ctx.fillRect(gx * step, gy * step, step, step);
        }
      }

      // Terrazzo mineral chips
      const chipPalette = ['#c9b99f', '#a79a8a', '#f6f1e7', '#d8a96e', '#7c766d'];
      const chipCount = Math.round(s * 1.4);
      for (let i = 0; i < chipCount; i++) {
        ctx.fillStyle = chipPalette[Math.floor(rand() * chipPalette.length)];
        ctx.globalAlpha = 0.25 + rand() * 0.35;
        const x = rand() * s;
        const y = rand() * s;
        const w = 1.5 + rand() * (s / 64);
        const h = 1.2 + rand() * (s / 72);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rand() * Math.PI);
        ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      // Brass/grout expansion seams
      ctx.strokeStyle = 'rgba(130,115,96,0.28)';
      ctx.lineWidth = Math.max(1, s / 180);
      ctx.beginPath();
      ctx.moveTo(step, 0);
      ctx.lineTo(step, s);
      ctx.moveTo(0, step);
      ctx.lineTo(s, step);
      ctx.stroke();

      return registerTex('corridorTerrazzo', c, { sRGB: true, repeatX: 11, repeatY: 7 });
    }

    // -------------------------------------------------------------------
    // 3. PLAZA EMBLEM — Hero circular centerpiece ("ABSTRACT INC.")
    // -------------------------------------------------------------------
    function buildPlazaEmblem() {
      const s = pot(512, 256);
      const c = makeCanvas(s, s);
      const ctx = c.getContext('2d');
      const cx = s * 0.5;
      const cy = s * 0.5;
      const rand = mulberry32(303);

      // Transparent outside circle so it blends over terrazzo seamlessly
      ctx.clearRect(0, 0, s, s);

      // Soft ambient drop ring
      const outer = ctx.createRadialGradient(cx, cy, s * 0.38, cx, cy, s * 0.49);
      outer.addColorStop(0, 'rgba(30,24,18,0.18)');
      outer.addColorStop(1, 'rgba(30,24,18,0)');
      ctx.fillStyle = outer;
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.49, 0, Math.PI * 2);
      ctx.fill();

      // Main travertine/slate medallion
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.44, 0, Math.PI * 2);
      ctx.clip();

      const bg = ctx.createRadialGradient(cx, cy * 0.85, s * 0.04, cx, cy, s * 0.46);
      bg.addColorStop(0, '#2e2b27');
      bg.addColorStop(1, '#1a1816');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, s, s);

      // Subtle vinyl record grooves
      ctx.strokeStyle = 'rgba(255,240,210,0.06)';
      ctx.lineWidth = Math.max(1, s / 420);
      for (let r = s * 0.16; r < s * 0.42; r += s * 0.016) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Subtle architectural noise
      drawNoiseDots(ctx, s, s, rand, Math.round(s * 2), 0.08, 0.05, 1.3);
      ctx.restore();

      // Brushed brass rings
      ctx.strokeStyle = '#d4a359';
      ctx.lineWidth = s * 0.016;
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.435, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(212,163,89,0.55)';
      ctx.lineWidth = s * 0.006;
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.365, 0, Math.PI * 2);
      ctx.stroke();

      // Cardinal ticks
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r1 = i % 3 === 0 ? s * 0.37 : s * 0.39;
        const r2 = s * 0.415;
        ctx.strokeStyle = i % 3 === 0 ? '#f0c980' : 'rgba(240,201,128,0.45)';
        ctx.lineWidth = i % 3 === 0 ? s * 0.009 : s * 0.004;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.stroke();
      }

      // Center brass badge with audio waveform
      ctx.fillStyle = '#d4a359';
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.125, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1b1917';
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.105, 0, Math.PI * 2);
      ctx.fill();

      const bars = [0.22, 0.55, 0.85, 0.45, 0.95, 0.62, 0.3];
      ctx.fillStyle = '#f0c980';
      const bw = s * 0.015;
      const gap = s * 0.008;
      const totalW = bars.length * bw + (bars.length - 1) * gap;
      bars.forEach((hNorm, idx) => {
        const bh = s * 0.11 * hNorm;
        const bx = cx - totalW * 0.5 + idx * (bw + gap);
        ctx.fillRect(bx, cy - bh * 0.5, bw, bh);
      });

      // Typography
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f8f3e8';
      ctx.font = `800 ${Math.round(s * 0.072)}px "Inter", "Segoe UI", system-ui, sans-serif`;
      ctx.fillText('ABSTRACT', cx, cy - s * 0.225);

      ctx.fillStyle = '#d4a359';
      ctx.font = `700 ${Math.round(s * 0.036)}px "Inter", "Segoe UI", system-ui, sans-serif`;
      ctx.fillText('INC. • CENTRAL 3D', cx, cy + s * 0.225);

      return registerTex('plazaEmblem', c, {
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        sRGB: true,
      });
    }

    // -------------------------------------------------------------------
    // 4. WOOD PLANKS (Warm Oak & Dark Walnut Studio) + shared bump/roughness
    // -------------------------------------------------------------------
    function buildWoodPair(keyPrefix, baseRgb, grainRgb, seed, repeatX, repeatY) {
      const s = pot(256, 128);
      const bs = pot(128, 64);
      const c = makeCanvas(s, s);
      const bc = makeCanvas(bs, bs);
      const ctx = c.getContext('2d');
      const bctx = bc.getContext('2d');
      const rand = mulberry32(seed);

      const rows = 8;
      const rowH = s / rows;
      const bRowH = bs / rows;

      bctx.fillStyle = '#9a9a9a';
      bctx.fillRect(0, 0, bs, bs);

      for (let r = 0; r < rows; r++) {
        const offset = (r % 2 === 0 ? 0.15 : 0.55) * s;
        const splits = [0, offset, s];
        for (let seg = 0; seg < splits.length - 1; seg++) {
          const x0 = splits[seg];
          const w = splits[seg + 1] - x0;
          const jitter = Math.round((rand() - 0.5) * 18);
          ctx.fillStyle = `rgb(${baseRgb[0] + jitter}, ${baseRgb[1] + jitter}, ${baseRgb[2] + jitter})`;
          ctx.fillRect(x0, r * rowH, w, rowH);

          const roughShade = 135 + Math.round((rand() - 0.5) * 40);
          bctx.fillStyle = `rgb(${roughShade},${roughShade},${roughShade})`;
          bctx.fillRect((x0 / s) * bs, r * bRowH, (w / s) * bs, bRowH);

          // Wood grain waves
          ctx.strokeStyle = `rgba(${grainRgb[0]}, ${grainRgb[1]}, ${grainRgb[2]}, ${(0.14 + rand() * 0.12).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.8, s / 220);
          const lines = 4 + Math.floor(rand() * 4);
          for (let l = 0; l < lines; l++) {
            const ly = r * rowH + (l + 0.5) * (rowH / lines);
            ctx.beginPath();
            ctx.moveTo(x0, ly);
            ctx.bezierCurveTo(
              x0 + w * 0.33,
              ly + (rand() - 0.5) * (rowH * 0.28),
              x0 + w * 0.66,
              ly + (rand() - 0.5) * (rowH * 0.28),
              x0 + w,
              ly + (rand() - 0.5) * (rowH * 0.1)
            );
            ctx.stroke();
          }

          // Vertical seam
          ctx.strokeStyle = 'rgba(20,12,6,0.34)';
          ctx.lineWidth = Math.max(1, s / 200);
          ctx.strokeRect(x0 + 0.5, r * rowH + 0.5, w - 1, rowH - 1);

          bctx.strokeStyle = '#383838';
          bctx.lineWidth = 1;
          bctx.strokeRect((x0 / s) * bs, r * bRowH, (w / s) * bs, bRowH);
        }
      }

      const map = registerTex(`${keyPrefix}Map`, c, { sRGB: true, repeatX: repeatX || 1, repeatY: repeatY || 1 });
      const bump = registerTex(`${keyPrefix}Bump`, bc, { sRGB: false, repeatX: repeatX || 1, repeatY: repeatY || 1 });
      return { map, bump };
    }

    // -------------------------------------------------------------------
    // 5. RAISED TECH FLOOR (Beats / Dados)
    // -------------------------------------------------------------------
    function buildRaisedFloorTech() {
      const s = pot(256, 128);
      const c = makeCanvas(s, s);
      const bc = makeCanvas(pot(128, 64), pot(128, 64));
      const ctx = c.getContext('2d');
      const bctx = bc.getContext('2d');
      const rand = mulberry32(505);

      ctx.fillStyle = '#252a33';
      ctx.fillRect(0, 0, s, s);
      bctx.fillStyle = '#a0a0a0';
      bctx.fillRect(0, 0, bc.width, bc.height);

      const grid = 4;
      const step = s / grid;
      for (let gy = 0; gy < grid; gy++) {
        for (let gx = 0; gx < grid; gx++) {
          const d = Math.round((rand() - 0.5) * 8);
          ctx.fillStyle = `rgb(${40 + d}, ${46 + d}, ${56 + d})`;
          ctx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4);

          // Micro perforation dots on alternate tiles
          if ((gx + gy) % 2 === 0) {
            ctx.fillStyle = 'rgba(12,15,20,0.45)';
            const cols = 4;
            const pad = step * 0.2;
            const span = step - pad * 2;
            for (let py = 0; py < cols; py++) {
              for (let px = 0; px < cols; px++) {
                ctx.fillRect(
                  gx * step + pad + (px / (cols - 1)) * span - 1,
                  gy * step + pad + (py / (cols - 1)) * span - 1,
                  2,
                  2
                );
              }
            }
          }

          ctx.strokeStyle = 'rgba(56,189,248,0.12)';
          ctx.lineWidth = Math.max(1, s / 256);
          ctx.strokeRect(gx * step + 1, gy * step + 1, step - 2, step - 2);
        }
      }

      // Seam in bump
      bctx.strokeStyle = '#303030';
      bctx.lineWidth = 2;
      for (let i = 0; i <= grid; i++) {
        const p = (i / grid) * bc.width;
        bctx.beginPath();
        bctx.moveTo(p, 0);
        bctx.lineTo(p, bc.height);
        bctx.moveTo(0, p);
        bctx.lineTo(bc.width, p);
        bctx.stroke();
      }

      return {
        map: registerTex('techFloorMap', c, { sRGB: true, repeatX: 2, repeatY: 2 }),
        bump: registerTex('techFloorBump', bc, { sRGB: false, repeatX: 2, repeatY: 2 }),
      };
    }

    // -------------------------------------------------------------------
    // 6. GALLERY MICROCEMENT
    // -------------------------------------------------------------------
    function buildGalleryConcrete() {
      const s = pot(256, 128);
      const c = makeCanvas(s, s);
      const ctx = c.getContext('2d');
      const rand = mulberry32(606);

      ctx.fillStyle = '#ddd8cf';
      ctx.fillRect(0, 0, s, s);

      for (let i = 0; i < 40; i++) {
        const x = rand() * s;
        const y = rand() * s;
        const r = s * (0.1 + rand() * 0.22);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        const tone = rand() > 0.5 ? '255,252,246' : '165,157,145';
        g.addColorStop(0, `rgba(${tone},0.09)`);
        g.addColorStop(1, `rgba(${tone},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }

      drawNoiseDots(ctx, s, s, rand, Math.round(s * s * 0.025), 0.05, 0.05, 1.4);
      return registerTex('galleryConcrete', c, { sRGB: true, repeatX: 2.5, repeatY: 2 });
    }

    // -------------------------------------------------------------------
    // 7. INTERIOR WARM PLASTER WALL + BASEBOARD
    // -------------------------------------------------------------------
    function buildWallPlaster() {
      const s = pot(256, 128);
      const c = makeCanvas(s, s);
      const bc = makeCanvas(pot(128, 64), pot(128, 64));
      const ctx = c.getContext('2d');
      const bctx = bc.getContext('2d');
      const rand = mulberry32(707);

      const grad = ctx.createLinearGradient(0, 0, 0, s);
      grad.addColorStop(0, '#f3ede1');
      grad.addColorStop(0.84, '#ebe2d2');
      grad.addColorStop(1, '#dfd5c3');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, s, s);

      // Subtle architectural panel seams
      ctx.strokeStyle = 'rgba(155,142,122,0.16)';
      ctx.lineWidth = Math.max(1, s / 220);
      ctx.beginPath();
      ctx.moveTo(s * 0.5, 0);
      ctx.lineTo(s * 0.5, s);
      ctx.stroke();

      // Baseboard trim
      ctx.fillStyle = '#3b352f';
      ctx.fillRect(0, s * 0.91, s, s * 0.09);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(0, s * 0.91, s, Math.max(1, s * 0.01));

      drawNoiseDots(ctx, s, s * 0.9, rand, Math.round(s * s * 0.02), 0.04, 0.04, 1.3);

      bctx.fillStyle = '#808080';
      bctx.fillRect(0, 0, bc.width, bc.height);
      drawNoiseDots(bctx, bc.width, bc.height, rand, Math.round(bc.width * bc.height * 0.05), 0.14, 0.14, 1.5);

      return {
        map: registerTex('wallPlasterMap', c, { sRGB: true }),
        bump: registerTex('wallPlasterBump', bc, { sRGB: false }),
      };
    }

    // -------------------------------------------------------------------
    // 8. ACOUSTIC FOAM PYRAMIDS (Cabine REC / Mixagem)
    // -------------------------------------------------------------------
    function buildAcousticFoam() {
      const s = pot(256, 128);
      const c = makeCanvas(s, s);
      const bc = makeCanvas(pot(128, 64), pot(128, 64));
      const ctx = c.getContext('2d');
      const bctx = bc.getContext('2d');

      const cells = 8;
      const step = s / cells;
      const bstep = bc.width / cells;

      for (let y = 0; y < cells; y++) {
        for (let x = 0; x < cells; x++) {
          const x0 = x * step;
          const y0 = y * step;
          const cx = x0 + step * 0.5;
          const cy = y0 + step * 0.5;

          // Pyramid faces
          const faces = [
            { pts: [[x0, y0], [x0 + step, y0], [cx, cy]], col: '#3a3d42', bcol: '#d2d2d2' },
            { pts: [[x0 + step, y0], [x0 + step, y0 + step], [cx, cy]], col: '#2b2d31', bcol: '#8f8f8f' },
            { pts: [[x0 + step, y0 + step], [x0, y0 + step], [cx, cy]], col: '#1f2125', bcol: '#4a4a4a' },
            { pts: [[x0, y0 + step], [x0, y0], [cx, cy]], col: '#32353a', bcol: '#adadad' },
          ];
          faces.forEach((f) => {
            ctx.fillStyle = f.col;
            ctx.beginPath();
            ctx.moveTo(f.pts[0][0], f.pts[0][1]);
            ctx.lineTo(f.pts[1][0], f.pts[1][1]);
            ctx.lineTo(f.pts[2][0], f.pts[2][1]);
            ctx.closePath();
            ctx.fill();

            bctx.fillStyle = f.bcol;
            bctx.beginPath();
            bctx.moveTo((f.pts[0][0] / s) * bc.width, (f.pts[0][1] / s) * bc.height);
            bctx.lineTo((f.pts[1][0] / s) * bc.width, (f.pts[1][1] / s) * bc.height);
            bctx.lineTo((f.pts[2][0] / s) * bc.width, (f.pts[2][1] / s) * bc.height);
            bctx.closePath();
            bctx.fill();
          });
        }
      }
      // Slight framing groove between panels
      ctx.strokeStyle = 'rgba(10,10,12,0.55)';
      ctx.lineWidth = Math.max(1.5, s / 110);
      ctx.strokeRect(0, 0, s, s);
      bctx.strokeStyle = '#101010';
      bctx.lineWidth = 2;
      bctx.strokeRect(0, 0, bc.width, bc.height);

      void bstep;
      return {
        map: registerTex('acousticFoamMap', c, { sRGB: true, repeatX: 2, repeatY: 1 }),
        bump: registerTex('acousticFoamBump', bc, { sRGB: false, repeatX: 2, repeatY: 1 }),
      };
    }

    // -------------------------------------------------------------------
    // 9. WOOD SLAT ACOUSTIC WALL (Modern Studio Hero Wall)
    // -------------------------------------------------------------------
    function buildWoodSlatWall() {
      const s = pot(256, 128);
      const c = makeCanvas(s, s);
      const bc = makeCanvas(pot(128, 64), pot(128, 64));
      const ctx = c.getContext('2d');
      const bctx = bc.getContext('2d');
      const rand = mulberry32(909);

      // Dark acoustic felt backing
      ctx.fillStyle = '#1c1d21';
      ctx.fillRect(0, 0, s, s);
      bctx.fillStyle = '#202020';
      bctx.fillRect(0, 0, bc.width, bc.height);

      const slats = 16;
      const pitch = s / slats;
      const slatW = pitch * 0.62;
      const bPitch = bc.width / slats;
      const bSlatW = bPitch * 0.62;

      for (let i = 0; i < slats; i++) {
        const x = i * pitch + (pitch - slatW) * 0.5;
        const jitter = Math.round((rand() - 0.5) * 20);
        const g = ctx.createLinearGradient(x, 0, x + slatW, 0);
        g.addColorStop(0, `rgb(${155 + jitter}, ${106 + jitter}, ${66 + jitter})`);
        g.addColorStop(0.5, `rgb(${182 + jitter}, ${128 + jitter}, ${82 + jitter})`);
        g.addColorStop(1, `rgb(${135 + jitter}, ${90 + jitter}, ${54 + jitter})`);
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, slatW, s);

        bctx.fillStyle = '#e5e5e5';
        bctx.fillRect(i * bPitch + (bPitch - bSlatW) * 0.5, 0, bSlatW, bc.height);
      }

      return {
        map: registerTex('woodSlatMap', c, { sRGB: true, repeatX: 2, repeatY: 1 }),
        bump: registerTex('woodSlatBump', bc, { sRGB: false, repeatX: 2, repeatY: 1 }),
      };
    }

    // -------------------------------------------------------------------
    // 10. EXTERIOR FACADE CLADDING & VERTICAL GLAZED WINDOWS
    // -------------------------------------------------------------------
    function buildFacadeCladding() {
      const s = pot(256, 128);
      const c = makeCanvas(s, s);
      const ctx = c.getContext('2d');
      const rand = mulberry32(1010);

      ctx.fillStyle = '#22252b';
      ctx.fillRect(0, 0, s, s);

      const cols = 4;
      const rows = 4;
      const cw = s / cols;
      const ch = s / rows;
      for (let r = 0; r < rows; r++) {
        for (let cl = 0; cl < cols; cl++) {
          const d = Math.round((rand() - 0.5) * 9);
          ctx.fillStyle = `rgb(${36 + d}, ${40 + d}, ${47 + d})`;
          ctx.fillRect(cl * cw + 1, r * ch + 1, cw - 2, ch - 2);
        }
      }
      drawNoiseDots(ctx, s, s, rand, Math.round(s * s * 0.025), 0.08, 0.04, 1.2);

      // Clean anodized panel reveals
      ctx.strokeStyle = 'rgba(10,12,16,0.55)';
      ctx.lineWidth = Math.max(1.2, s / 160);
      for (let i = 0; i <= cols; i++) {
        ctx.beginPath();
        ctx.moveTo(i * cw, 0);
        ctx.lineTo(i * cw, s);
        ctx.stroke();
      }
      for (let j = 0; j <= rows; j++) {
        ctx.beginPath();
        ctx.moveTo(0, j * ch);
        ctx.lineTo(s, j * ch);
        ctx.stroke();
      }

      return registerTex('facadeCladding', c, { sRGB: true });
    }

    function buildFacadeWindow() {
      const w = pot(128, 64);
      const h = pot(256, 128);
      const c = makeCanvas(w, h);
      const ec = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      const ectx = ec.getContext('2d');

      const sky = ctx.createLinearGradient(0, 0, w, h);
      sky.addColorStop(0, '#5d7c99');
      sky.addColorStop(0.5, '#35495e');
      sky.addColorStop(1, '#242e3b');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Diagonal glass reflection sheen
      ctx.fillStyle = 'rgba(255,250,235,0.16)';
      ctx.beginPath();
      ctx.moveTo(w * 0.1, 0);
      ctx.lineTo(w * 0.42, 0);
      ctx.lineTo(w * 0.05, h);
      ctx.lineTo(0, h * 0.72);
      ctx.closePath();
      ctx.fill();

      // Emissive warm interior glow for Night mode
      const warm = ectx.createLinearGradient(0, h * 0.2, 0, h);
      warm.addColorStop(0, '#3a2b1c');
      warm.addColorStop(0.6, '#d99a4e');
      warm.addColorStop(1, '#f4c67a');
      ectx.fillStyle = warm;
      ectx.fillRect(w * 0.08, h * 0.06, w * 0.84, h * 0.88);

      // Window mullions on both maps
      ctx.strokeStyle = '#181b20';
      ctx.lineWidth = Math.max(4, w * 0.09);
      ctx.strokeRect(0, 0, w, h);
      ctx.lineWidth = Math.max(2, w * 0.045);
      ctx.beginPath();
      ctx.moveTo(0, h * 0.36);
      ctx.lineTo(w, h * 0.36);
      ctx.moveTo(0, h * 0.68);
      ctx.lineTo(w, h * 0.68);
      ctx.stroke();

      ectx.strokeStyle = '#000000';
      ectx.lineWidth = Math.max(4, w * 0.09);
      ectx.strokeRect(0, 0, w, h);
      ectx.lineWidth = Math.max(2, w * 0.045);
      ectx.beginPath();
      ectx.moveTo(0, h * 0.36);
      ectx.lineTo(w, h * 0.36);
      ectx.moveTo(0, h * 0.68);
      ectx.lineTo(w, h * 0.68);
      ectx.stroke();

      return {
        map: registerTex('facadeWindowMap', c, {
          wrapS: THREE.ClampToEdgeWrapping,
          wrapT: THREE.ClampToEdgeWrapping,
          sRGB: true,
        }),
        emissiveMap: registerTex('facadeWindowEmissive', ec, {
          wrapS: THREE.ClampToEdgeWrapping,
          wrapT: THREE.ClampToEdgeWrapping,
          sRGB: true,
        }),
      };
    }

    // -------------------------------------------------------------------
    // 11. SKYLIGHT GLASS (Praça Central Roof)
    // -------------------------------------------------------------------
    function buildSkylightGlass() {
      const s = pot(256, 128);
      const c = makeCanvas(s, s);
      const ctx = c.getContext('2d');

      ctx.fillStyle = '#8cb6d6';
      ctx.fillRect(0, 0, s, s);

      const g = ctx.createLinearGradient(0, 0, s, s);
      g.addColorStop(0, 'rgba(255,255,255,0.28)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.03)');
      g.addColorStop(1, 'rgba(200,230,255,0.22)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);

      ctx.strokeStyle = '#262b33';
      ctx.lineWidth = Math.max(3, s / 40);
      const grid = 4;
      const step = s / grid;
      for (let i = 0; i <= grid; i++) {
        ctx.beginPath();
        ctx.moveTo(i * step, 0);
        ctx.lineTo(i * step, s);
        ctx.moveTo(0, i * step);
        ctx.lineTo(s, i * step);
        ctx.stroke();
      }
      return registerTex('skylightGlass', c, { sRGB: true, repeatX: 3, repeatY: 2 });
    }

    // -------------------------------------------------------------------
    // 12. EXPANSION LOT HATCH + SIGNAGE
    // -------------------------------------------------------------------
    function buildExpansionHatch() {
      const s = pot(256, 128);
      const c = makeCanvas(s, s);
      const ctx = c.getContext('2d');

      ctx.fillStyle = '#d3cdc2';
      ctx.fillRect(0, 0, s, s);

      ctx.strokeStyle = 'rgba(92,86,78,0.22)';
      ctx.lineWidth = Math.max(3, s / 36);
      const step = s / 6;
      for (let i = -s; i < s * 2; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + s, s);
        ctx.stroke();
      }
      return registerTex('expansionHatch', c, { sRGB: true, repeatX: 1.6, repeatY: 1.4 });
    }

    function buildExpansionLabel(letter) {
      const key = `expLabel_${letter}`;
      if (textures.has(key)) return textures.get(key);
      const w = pot(256, 128);
      const h = pot(128, 64);
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');

      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(65,58,50,0.65)';
      ctx.lineWidth = Math.max(3, h / 28);
      ctx.setLineDash([w * 0.05, w * 0.03]);
      ctx.strokeRect(w * 0.06, h * 0.14, w * 0.88, h * 0.72);
      ctx.setLineDash([]);

      ctx.fillStyle = '#3b352e';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${Math.round(h * 0.25)}px "Inter", "Segoe UI", system-ui, sans-serif`;
      ctx.fillText(`+ EXPANSÃO ${letter}`, w * 0.5, h * 0.46);

      ctx.fillStyle = '#6f6559';
      ctx.font = `600 ${Math.round(h * 0.14)}px "Inter", "Segoe UI", system-ui, sans-serif`;
      ctx.fillText('LOTE RESERVADO', w * 0.5, h * 0.68);

      return registerTex(key, c, {
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        sRGB: true,
      });
    }

    // -------------------------------------------------------------------
    // 13. SIGNAGE: HERO FACADE, ON AIR & ROOM PLATES
    // -------------------------------------------------------------------
    function buildFacadeSign() {
      const w = pot(1024, 512);
      const h = pot(256, 128);
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');

      // Dark anodized signboard
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#181a1f');
      bg.addColorStop(1, '#101216');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Gold perimeter frame
      ctx.strokeStyle = '#d4a359';
      ctx.lineWidth = Math.max(4, h * 0.045);
      ctx.strokeRect(w * 0.018, h * 0.07, w * 0.964, h * 0.86);

      // Soft brass glow behind title
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.46, h * 0.1, w * 0.5, h * 0.46, w * 0.45);
      glow.addColorStop(0, 'rgba(212,163,89,0.22)');
      glow.addColorStop(1, 'rgba(212,163,89,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#faf5ea';
      ctx.font = `900 ${Math.round(h * 0.34)}px "Inter", "Segoe UI", system-ui, sans-serif`;
      ctx.fillText('ABSTRACT INC.', w * 0.5, h * 0.42);

      ctx.fillStyle = '#e5b669';
      ctx.font = `700 ${Math.round(h * 0.14)}px "Inter", "Segoe UI", system-ui, sans-serif`;
      ctx.fillText('•  MUSIC & CREATIVE LAB  •', w * 0.5, h * 0.72);

      return registerTex('signFacade', c, {
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        sRGB: true,
      });
    }

    function buildOnAirSign() {
      const w = pot(256, 128);
      const h = pot(64, 64);
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');

      const draw = (pulse) => {
        ctx.fillStyle = '#1d0d0d';
        ctx.fillRect(0, 0, w, h);

        const alpha = 0.78 + pulse * 0.22;
        const g = ctx.createLinearGradient(0, 0, w, 0);
        g.addColorStop(0, `rgba(185,28,28,${alpha})`);
        g.addColorStop(0.5, `rgba(239,68,68,${alpha})`);
        g.addColorStop(1, `rgba(185,28,28,${alpha})`);
        ctx.fillStyle = g;
        ctx.fillRect(w * 0.04, h * 0.1, w * 0.92, h * 0.8);

        ctx.strokeStyle = '#fca5a5';
        ctx.lineWidth = Math.max(2, h * 0.06);
        ctx.strokeRect(w * 0.04, h * 0.1, w * 0.92, h * 0.8);

        ctx.fillStyle = '#fff5f5';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `900 ${Math.round(h * 0.48)}px "Inter", "Segoe UI", system-ui, sans-serif`;
        ctx.fillText('ON AIR', w * 0.5, h * 0.52);
      };

      draw(1);
      const tex = registerTex('signOnAir', c, {
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        mipmaps: false,
        sRGB: true,
      });

      animated.push({
        key: 'signOnAir',
        intervalMs: 140,
        lastRun: 0,
        texture: tex,
        update(now) {
          const pulse = 0.5 + 0.5 * Math.sin(now * 0.0045);
          draw(pulse);
          tex.needsUpdate = true;
        },
      });
      return tex;
    }

    function buildRoomPlate(id, title, accentHex) {
      const key = `roomPlate_${id}`;
      if (textures.has(key)) return textures.get(key);
      const w = pot(256, 128);
      const h = pot(64, 64);
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');

      ctx.fillStyle = '#1f1d1a';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = accentHex || '#d4a359';
      ctx.fillRect(0, 0, w * 0.055, h);

      ctx.strokeStyle = 'rgba(255,245,225,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, w - 2, h - 2);

      ctx.fillStyle = '#f8f2e7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${Math.round(h * 0.36)}px "Inter", "Segoe UI", system-ui, sans-serif`;
      ctx.fillText(title.toUpperCase(), w * 0.52, h * 0.52);

      return registerTex(key, c, {
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        sRGB: true,
      });
    }

    // -------------------------------------------------------------------
    // 14. FURNITURE, EQUIPMENT & ANIMATED LED CANVASES
    // -------------------------------------------------------------------
    function buildFabricSofa() {
      const s = pot(128, 64);
      const c = makeCanvas(s, s);
      const ctx = c.getContext('2d');
      const rand = mulberry32(1414);

      ctx.fillStyle = '#c97b5d';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 3) {
        ctx.fillStyle = y % 6 === 0 ? 'rgba(255,235,220,0.08)' : 'rgba(60,25,12,0.08)';
        ctx.fillRect(0, y, s, 1.5);
      }
      for (let x = 0; x < s; x += 3) {
        ctx.fillStyle = x % 6 === 0 ? 'rgba(255,235,220,0.05)' : 'rgba(60,25,12,0.06)';
        ctx.fillRect(x, 0, 1.5, s);
      }
      drawNoiseDots(ctx, s, s, rand, Math.round(s * s * 0.04), 0.08, 0.08, 1);
      return registerTex('fabricSofa', c, { sRGB: true, repeatX: 2, repeatY: 1 });
    }

    function buildLoungeRug() {
      const s = pot(256, 128);
      const c = makeCanvas(s, s);
      const ctx = c.getContext('2d');

      ctx.fillStyle = '#efe6d5';
      ctx.fillRect(0, 0, s, s);

      ctx.strokeStyle = '#332e29';
      ctx.lineWidth = s * 0.025;
      ctx.strokeRect(s * 0.06, s * 0.06, s * 0.88, s * 0.88);

      // Mid-century geometric blocks
      ctx.fillStyle = '#c97b5d';
      ctx.beginPath();
      ctx.arc(s * 0.3, s * 0.45, s * 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#d4a359';
      ctx.fillRect(s * 0.52, s * 0.22, s * 0.28, s * 0.56);

      ctx.fillStyle = '#384b47';
      ctx.fillRect(s * 0.16, s * 0.64, s * 0.44, s * 0.14);

      return registerTex('loungeRug', c, {
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        sRGB: true,
      });
    }

    function buildSynthKeys() {
      const w = pot(256, 128);
      const h = pot(64, 64);
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');

      ctx.fillStyle = '#18181b';
      ctx.fillRect(0, 0, w, h);

      const whites = 14;
      const kw = (w * 0.82) / whites;
      const startX = w * 0.14;
      for (let i = 0; i < whites; i++) {
        ctx.fillStyle = '#f8f8f5';
        ctx.fillRect(startX + i * kw + 1, h * 0.18, kw - 2, h * 0.72);
      }
      const pattern = [1, 1, 0, 1, 1, 1, 0];
      for (let i = 0; i < whites - 1; i++) {
        if (pattern[i % 7]) {
          ctx.fillStyle = '#111216';
          ctx.fillRect(startX + (i + 0.68) * kw, h * 0.18, kw * 0.64, h * 0.42);
        }
      }
      // Pitch/mod wheels + pads left side
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(w * 0.03, h * 0.24, w * 0.04, h * 0.22);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(w * 0.03, h * 0.54, w * 0.04, h * 0.22);

      return registerTex('synthKeys', c, {
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        sRGB: true,
      });
    }

    function buildMpcPads() {
      const s = pot(128, 64);
      const c = makeCanvas(s, s);
      const ctx = c.getContext('2d');

      ctx.fillStyle = '#202226';
      ctx.fillRect(0, 0, s, s);

      // Small top screen
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(s * 0.1, s * 0.08, s * 0.42, s * 0.18);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(s * 0.13, s * 0.14, s * 0.24, s * 0.04);

      const padColors = ['#ef4444', '#f59e0b', '#22c55e', '#38bdf8'];
      const pSize = s * 0.15;
      const gap = s * 0.035;
      for (let r = 0; r < 4; r++) {
        for (let cl = 0; cl < 4; cl++) {
          ctx.fillStyle = '#474c55';
          ctx.fillRect(s * 0.12 + cl * (pSize + gap), s * 0.32 + r * (pSize * 0.85 + gap * 0.7), pSize, pSize * 0.85);
          ctx.strokeStyle = padColors[(r + cl) % 4];
          ctx.lineWidth = 1.5;
          ctx.strokeRect(s * 0.12 + cl * (pSize + gap), s * 0.32 + r * (pSize * 0.85 + gap * 0.7), pSize, pSize * 0.85);
        }
      }

      return registerTex('mpcPads', c, {
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        sRGB: true,
      });
    }

    function buildDawScreen() {
      const w = pot(256, 128);
      const h = pot(128, 64);
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      const rand = mulberry32(1717);

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);

      // Top bar
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, w, h * 0.14);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(w * 0.04, h * 0.04, w * 0.08, h * 0.06);

      const colors = ['#f59e0b', '#38bdf8', '#a855f7', '#22c55e', '#f43f5e'];
      for (let t = 0; t < 5; t++) {
        const y = h * 0.2 + t * h * 0.14;
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(w * 0.04, y, w * 0.92, h * 0.1);
        ctx.fillStyle = colors[t];
        const segs = 3 + Math.floor(rand() * 3);
        for (let k = 0; k < segs; k++) {
          const sx = w * 0.06 + (k / segs) * w * 0.82 + rand() * w * 0.05;
          const sw = w * (0.1 + rand() * 0.16);
          ctx.globalAlpha = 0.82;
          ctx.fillRect(sx, y + 2, Math.min(sw, w * 0.95 - sx), h * 0.075);
        }
        ctx.globalAlpha = 1;
      }

      // Playhead
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(w * 0.44, h * 0.14, 2, h * 0.82);

      return registerTex('dawScreen', c, {
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        sRGB: true,
      });
    }

    function buildLaptopScreen() {
      const s = pot(128, 64);
      const c = makeCanvas(s, s);
      const ctx = c.getContext('2d');

      ctx.fillStyle = '#18181b';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#27272a';
      ctx.fillRect(s * 0.08, s * 0.1, s * 0.84, s * 0.2);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(s * 0.12, s * 0.16, s * 0.36, s * 0.07);
      ctx.fillStyle = '#a1a1aa';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(s * 0.12, s * 0.42 + i * s * 0.12, s * (0.55 + (i % 2) * 0.18), s * 0.05);
      }
      return registerTex('laptopScreen', c, {
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        sRGB: true,
      });
    }

    // Animated Mixer LEDs (throttled ~10 Hz, NO mipmaps for cheap upload)
    function buildMixerLeds() {
      const w = pot(256, 128);
      const h = pot(64, 64);
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      const cols = 16;
      const cw = w / cols;

      const draw = (now) => {
        ctx.fillStyle = '#141518';
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < cols; i++) {
          const level = 0.22 + 0.72 * Math.abs(Math.sin(now * 0.004 + i * 0.77) * Math.cos(now * 0.0023 + i * 0.41));
          const bars = 6;
          for (let b = 0; b < bars; b++) {
            const lit = b / bars < level;
            const bx = i * cw + cw * 0.22;
            const by = h - (b + 1) * (h * 0.13) - h * 0.06;
            if (lit) {
              ctx.fillStyle = b >= 5 ? '#ef4444' : b >= 3 ? '#f59e0b' : '#22c55e';
            } else {
              ctx.fillStyle = '#262930';
            }
            ctx.fillRect(bx, by, cw * 0.56, h * 0.09);
          }
        }
      };

      draw(0);
      const tex = registerTex('mixerLeds', c, {
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        mipmaps: false,
        sRGB: true,
      });

      animated.push({
        key: 'mixerLeds',
        intervalMs: 100, // 10 Hz cap
        lastRun: 0,
        texture: tex,
        update(now) {
          draw(now);
          tex.needsUpdate = true;
        },
      });
      return tex;
    }

    // Animated Server Rack LEDs (throttled ~8 Hz, NO mipmaps)
    function buildServerLeds() {
      const w = pot(128, 64);
      const h = pot(256, 128);
      const c = makeCanvas(w, h);
      const ctx = c.getContext('2d');
      const rand = mulberry32(1919);
      const slots = 8;
      const sh = h / slots;
      const seeds = Array.from({ length: slots * 4 }, () => rand() * Math.PI * 2);

      const draw = (now) => {
        ctx.fillStyle = '#12151a';
        ctx.fillRect(0, 0, w, h);

        for (let sIdx = 0; sIdx < slots; sIdx++) {
          const y = sIdx * sh + 3;
          ctx.fillStyle = '#1e242e';
          ctx.fillRect(4, y, w - 8, sh - 6);
          // Vent slots
          ctx.fillStyle = '#0c0f13';
          ctx.fillRect(10, y + sh * 0.25, w * 0.45, sh * 0.42);
          // Blinking LEDs
          for (let l = 0; l < 4; l++) {
            const on = Math.sin(now * 0.005 + seeds[sIdx * 4 + l] + l * 1.1) > -0.15;
            ctx.fillStyle = !on ? '#1f2937' : l === 3 ? '#38bdf8' : l === 2 ? '#f59e0b' : '#22c55e';
            ctx.fillRect(w * 0.62 + l * (w * 0.085), y + sh * 0.32, Math.max(3, w * 0.05), Math.max(3, sh * 0.28));
          }
        }
      };

      draw(0);
      const tex = registerTex('serverLeds', c, {
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        mipmaps: false,
        sRGB: true,
      });

      animated.push({
        key: 'serverLeds',
        intervalMs: 125, // 8 Hz cap
        lastRun: 0,
        texture: tex,
        update(now) {
          draw(now);
          tex.needsUpdate = true;
        },
      });
      return tex;
    }

    // -------------------------------------------------------------------
    // 15. CHARACTER SHARED TEXTURES (cloth weave, graffiti tee, AO blob)
    // -------------------------------------------------------------------
    function buildClothWeaveBump() {
      const s = pot(64, 64);
      const c = makeCanvas(s, s);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) {
        ctx.fillStyle = y % 4 === 0 ? '#969696' : '#6c6c6c';
        ctx.fillRect(0, y, s, 1);
      }
      for (let x = 0; x < s; x += 2) {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x, 0, 1, s);
      }
      return registerTex('clothWeaveBump', c, { sRGB: false });
    }

    function buildGraffitiTee() {
      const s = pot(128, 64);
      const c = makeCanvas(s, s);
      const ctx = c.getContext('2d');
      const rand = mulberry32(2026);
      ctx.fillStyle = '#f8f7f3';
      ctx.fillRect(0, 0, s, s);
      const colors = ['#ec4899', '#06b6d4', '#facc15', '#8b5cf6', '#22c55e', '#f97316'];
      for (let i = 0; i < 36; i++) {
        ctx.fillStyle = colors[i % colors.length];
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.arc(rand() * s, rand() * s, 2 + rand() * (s * 0.085), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return registerTex('graffitiTee', c, { sRGB: true });
    }

    function buildContactShadow() {
      const s = 64;
      const c = makeCanvas(s, s);
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(s * 0.5, s * 0.5, s * 0.05, s * 0.5, s * 0.5, s * 0.48);
      g.addColorStop(0, 'rgba(18,14,10,0.42)');
      g.addColorStop(0.55, 'rgba(18,14,10,0.16)');
      g.addColorStop(1, 'rgba(18,14,10,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      return registerTex('contactShadow', c, {
        wrapS: THREE.ClampToEdgeWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        mipmaps: false,
        sRGB: true,
      });
    }

    // -------------------------------------------------------------------
    // PREBUILD SHARED TEXTURES & MATERIALS
    // -------------------------------------------------------------------
    buildCampusBase();
    buildCorridorTerrazzo();
    buildPlazaEmblem();
    const warmWood = buildWoodPair('warmWood', [176, 128, 82], [95, 58, 28], 404, 2, 2);
    const darkWood = buildWoodPair('darkWood', [96, 68, 48], [42, 26, 16], 405, 2.4, 2);
    const techFloor = buildRaisedFloorTech();
    buildGalleryConcrete();
    const wallPlaster = buildWallPlaster();
    const acousticFoam = buildAcousticFoam();
    const woodSlat = buildWoodSlatWall();
    buildFacadeCladding();
    const facadeWindow = buildFacadeWindow();
    buildSkylightGlass();
    buildExpansionHatch();
    buildFacadeSign();
    buildOnAirSign();
    buildFabricSofa();
    buildLoungeRug();
    buildSynthKeys();
    buildMpcPads();
    buildDawScreen();
    buildLaptopScreen();
    buildMixerLeds();
    buildServerLeds();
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
      campusBaseMat: getMaterial('campusBase', () =>
        new THREE.MeshStandardMaterial({
          map: textures.get('campusBase'),
          roughness: 0.92,
          metalness: 0.02,
        })
      ),
      corridorMat: getMaterial('corridor', () =>
        new THREE.MeshStandardMaterial({
          map: textures.get('corridorTerrazzo'),
          roughness: 0.62,
          metalness: 0.04,
        })
      ),
      plazaEmblemMat: getMaterial('plazaEmblem', () =>
        new THREE.MeshStandardMaterial({
          map: textures.get('plazaEmblem'),
          transparent: true,
          roughness: 0.45,
          metalness: 0.28,
          depthWrite: false,
        })
      ),
      warmWoodMat: getMaterial('warmWood', () =>
        new THREE.MeshStandardMaterial({
          map: warmWood.map,
          bumpMap: warmWood.bump,
          bumpScale: 0.03,
          roughness: 0.58,
          metalness: 0.05,
        })
      ),
      darkWoodMat: getMaterial('darkWood', () =>
        new THREE.MeshStandardMaterial({
          map: darkWood.map,
          bumpMap: darkWood.bump,
          bumpScale: 0.035,
          roughness: 0.52,
          metalness: 0.06,
        })
      ),
      techFloorMat: getMaterial('techFloor', () =>
        new THREE.MeshStandardMaterial({
          map: techFloor.map,
          bumpMap: techFloor.bump,
          bumpScale: 0.04,
          roughness: 0.48,
          metalness: 0.35,
        })
      ),
      galleryFloorMat: getMaterial('galleryFloor', () =>
        new THREE.MeshStandardMaterial({
          map: textures.get('galleryConcrete'),
          roughness: 0.72,
          metalness: 0.03,
        })
      ),
      wallPlasterMat: getMaterial('wallPlaster', () =>
        new THREE.MeshStandardMaterial({
          map: wallPlaster.map,
          bumpMap: wallPlaster.bump,
          bumpScale: 0.02,
          roughness: 0.88,
          metalness: 0.01,
        })
      ),
      acousticFoamMat: getMaterial('acousticFoam', () =>
        new THREE.MeshStandardMaterial({
          map: acousticFoam.map,
          bumpMap: acousticFoam.bump,
          bumpScale: 0.12,
          roughness: 0.96,
          metalness: 0.0,
        })
      ),
      woodSlatMat: getMaterial('woodSlat', () =>
        new THREE.MeshStandardMaterial({
          map: woodSlat.map,
          bumpMap: woodSlat.bump,
          bumpScale: 0.08,
          roughness: 0.65,
          metalness: 0.04,
        })
      ),
      facadeWallMat: getMaterial('facadeWall', () =>
        new THREE.MeshStandardMaterial({
          map: cloneRepeat('facadeCladding', 6, 1.5),
          roughness: 0.64,
          metalness: 0.32,
          transparent: true,
          opacity: 0,
        })
      ),
      facadeRoofMat: getMaterial('facadeRoof', () =>
        new THREE.MeshStandardMaterial({
          map: cloneRepeat('facadeCladding', 8, 5),
          roughness: 0.78,
          metalness: 0.18,
          transparent: true,
          opacity: 0,
        })
      ),
      facadeWindowMat: getMaterial('facadeWindow', () =>
        new THREE.MeshStandardMaterial({
          map: facadeWindow.map,
          emissive: new THREE.Color('#ffbe6b'),
          emissiveMap: facadeWindow.emissiveMap,
          emissiveIntensity: 0.15,
          roughness: 0.18,
          metalness: 0.6,
          transparent: true,
          opacity: 0,
        })
      ),
      skylightMat: getMaterial('skylight', () =>
        new THREE.MeshStandardMaterial({
          map: textures.get('skylightGlass'),
          roughness: 0.16,
          metalness: 0.25,
          transparent: true,
          opacity: 0,
        })
      ),
      facadeSignMat: getMaterial('facadeSign', () =>
        new THREE.MeshStandardMaterial({
          map: textures.get('signFacade'),
          emissive: new THREE.Color('#d4a359'),
          emissiveMap: textures.get('signFacade'),
          emissiveIntensity: 0.32,
          roughness: 0.38,
          metalness: 0.35,
          transparent: true,
          opacity: 0,
        })
      ),
      expansionHatchMat: getMaterial('expansionHatch', () =>
        new THREE.MeshStandardMaterial({
          map: textures.get('expansionHatch'),
          roughness: 0.9,
          metalness: 0.02,
        })
      ),
      onAirMat: getMaterial('onAir', () =>
        new THREE.MeshStandardMaterial({
          map: textures.get('signOnAir'),
          emissive: new THREE.Color('#ef4444'),
          emissiveMap: textures.get('signOnAir'),
          emissiveIntensity: 0.9,
          roughness: 0.3,
        })
      ),
      sofaMat: getMaterial('sofa', () =>
        new THREE.MeshStandardMaterial({
          map: textures.get('fabricSofa'),
          bumpMap: textures.get('clothWeaveBump'),
          bumpScale: 0.025,
          roughness: 0.9,
        })
      ),
      rugMat: getMaterial('rug', () =>
        new THREE.MeshStandardMaterial({
          map: textures.get('loungeRug'),
          bumpMap: cloneRepeat('clothWeaveBump', 4, 4),
          bumpScale: 0.02,
          roughness: 0.94,
        })
      ),
      synthKeysMat: getMaterial('synthKeys', () =>
        new THREE.MeshStandardMaterial({
          map: textures.get('synthKeys'),
          roughness: 0.32,
          metalness: 0.08,
        })
      ),
      mpcPadsMat: getMaterial('mpcPads', () =>
        new THREE.MeshStandardMaterial({
          map: textures.get('mpcPads'),
          emissive: new THREE.Color('#1d4ed8'),
          emissiveMap: textures.get('mpcPads'),
          emissiveIntensity: 0.25,
          roughness: 0.4,
        })
      ),
      dawScreenMat: getMaterial('dawScreen', () =>
        new THREE.MeshStandardMaterial({
          map: textures.get('dawScreen'),
          emissive: new THREE.Color('#ffffff'),
          emissiveMap: textures.get('dawScreen'),
          emissiveIntensity: 0.65,
          roughness: 0.2,
        })
      ),
      laptopScreenMat: getMaterial('laptopScreen', () =>
        new THREE.MeshStandardMaterial({
          map: textures.get('laptopScreen'),
          emissive: new THREE.Color('#ffffff'),
          emissiveMap: textures.get('laptopScreen'),
          emissiveIntensity: 0.55,
          roughness: 0.2,
        })
      ),
      mixerLedsMat: getMaterial('mixerLeds', () =>
        new THREE.MeshStandardMaterial({
          map: textures.get('mixerLeds'),
          emissive: new THREE.Color('#ffffff'),
          emissiveMap: textures.get('mixerLeds'),
          emissiveIntensity: 0.85,
          roughness: 0.35,
        })
      ),
      serverLedsMat: getMaterial('serverLeds', () =>
        new THREE.MeshStandardMaterial({
          map: textures.get('serverLeds'),
          emissive: new THREE.Color('#ffffff'),
          emissiveMap: textures.get('serverLeds'),
          emissiveIntensity: 0.72,
          roughness: 0.35,
          metalness: 0.4,
        })
      ),
      graffitiTeeMat: getMaterial('graffitiTee', () =>
        new THREE.MeshStandardMaterial({
          map: textures.get('graffitiTee'),
          bumpMap: textures.get('clothWeaveBump'),
          bumpScale: 0.02,
          roughness: 0.82,
        })
      ),
      contactShadowMat: getMaterial('contactShadow', () =>
        new THREE.MeshBasicMaterial({
          map: textures.get('contactShadow'),
          transparent: true,
          depthWrite: false,
        })
      ),
      metalDarkMat: getMaterial('metalDark', () =>
        new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.42, metalness: 0.72 })
      ),
      brassMat: getMaterial('brass', () =>
        new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.32, metalness: 0.82 })
      ),
      clothWeaveBump: textures.get('clothWeaveBump'),
      warmWoodPair: warmWood,
      darkWoodPair: darkWood,
      techFloorPair: techFloor,
      woodSlatPair: woodSlat,
      acousticFoamPair: acousticFoam,
    };

    function getExpansionLabelMat(letter) {
      return getMaterial(`expLabelMat_${letter}`, () =>
        new THREE.MeshBasicMaterial({
          map: buildExpansionLabel(letter),
          transparent: true,
          depthWrite: false,
        })
      );
    }

    function getRoomPlateMat(id, title, accentHex) {
      return getMaterial(`roomPlateMat_${id}`, () =>
        new THREE.MeshStandardMaterial({
          map: buildRoomPlate(id, title, accentHex),
          roughness: 0.4,
          metalness: 0.18,
          emissive: new THREE.Color(accentHex || '#d4a359'),
          emissiveIntensity: 0.08,
        })
      );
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
      shared.facadeWindowMat.emissiveIntensity = isNight ? 1.15 : 0.14;
      shared.facadeSignMat.emissiveIntensity = isNight ? 0.95 : 0.32;
      shared.onAirMat.emissiveIntensity = isNight ? 1.25 : 0.88;
      shared.dawScreenMat.emissiveIntensity = isNight ? 0.95 : 0.62;
      shared.serverLedsMat.emissiveIntensity = isNight ? 1.0 : 0.7;
      shared.mixerLedsMat.emissiveIntensity = isNight ? 1.1 : 0.82;
    }

    function getStats() {
      let uniqueCanvasTextures = 0;
      textures.forEach((t, k) => {
        if (!k.includes('__r_')) uniqueCanvasTextures++;
      });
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

    return {
      textures,
      materials: shared,
      getMaterial,
      getExpansionLabelMat,
      getRoomPlateMat,
      update,
      setNightMode,
      getStats,
      dispose,
    };
  }

  root.createAbstractTextureBank = createAbstractTextureBank;
})(typeof window !== 'undefined' ? window : globalThis);
