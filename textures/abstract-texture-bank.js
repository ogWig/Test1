/* =========================================================================
 * Abstract Inc. — Villa & Benchmark Hero Texture Bank (Three.js r128+)
 * -------------------------------------------------------------------------
 * 100% procedural Canvas 2D textures. Zero external URLs.
 * PoT sizing, cached shared materials, grayscale half-res bump maps,
 * throttled animated canvases (no mipmaps), HD/OPT tiering & dispose().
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
    const pot = (n, minSize) => Math.pow(2, Math.round(Math.log2(Math.max(minSize || 64, Math.round(n * texScale)))));

    const textures = new Map(), materials = new Map(), animated = [];
    let estimatedBytes = 0;

    function registerTex(key, canvas, cfg) {
      if (textures.has(key)) return textures.get(key);
      const o = Object.assign(
        { repeatX: 1, repeatY: 1, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, sRGB: true, mipmaps: true, anisotropy: maxAniso },
        cfg || {}
      );
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = o.wrapS;
      tex.wrapT = o.wrapT;
      tex.repeat.set(o.repeatX, o.repeatY);
      tex.generateMipmaps = !!o.mipmaps;
      tex.minFilter = o.mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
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
          : `rgba(255,252,245,${(rand() * lightA).toFixed(3)})`;
        ctx.fillRect(x, y, r, r);
      }
    }

    // --- ARCHITECTURE & GROUNDS ---
    function buildGrass() {
      const s = pot(256, 128), c = makeCanvas(s, s), ctx = c.getContext('2d'), rand = mulberry32(11);
      ctx.fillStyle = '#486b3c'; ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(130,175,92,0.12)' : 'rgba(26,48,22,0.12)';
        ctx.fillRect(i * (s / 4), 0, s / 4, s);
      }
      noiseDots(ctx, s, s, rand, Math.round(s * s * 0.065), 0.16, 0.12, 1.8);
      return registerTex('grass', c, { repeatX: 14, repeatY: 12 });
    }

    function buildConcreteArch() {
      const s = pot(256, 128), c = makeCanvas(s, s), ctx = c.getContext('2d'), rand = mulberry32(33);
      ctx.fillStyle = '#e6e1d8'; ctx.fillRect(0, 0, s, s);
      noiseDots(ctx, s, s, rand, Math.round(s * s * 0.03), 0.06, 0.06, 1.4);
      ctx.strokeStyle = 'rgba(110,104,95,0.22)'; ctx.lineWidth = Math.max(1, s / 180);
      ctx.strokeRect(0, 0, s, s * 0.5);
      ctx.strokeRect(0, s * 0.5, s, s * 0.5);
      return registerTex('concreteArch', c);
    }

    function buildStoneNatural() {
      const s = pot(256, 128), bs = pot(128, 64);
      const c = makeCanvas(s, s), bc = makeCanvas(bs, bs);
      const ctx = c.getContext('2d'), bctx = bc.getContext('2d'), rand = mulberry32(77);
      ctx.fillStyle = '#6c665d'; ctx.fillRect(0, 0, s, s);
      bctx.fillStyle = '#303030'; bctx.fillRect(0, 0, bs, bs);
      const rows = 10, rh = s / rows, brh = bs / rows;
      for (let r = 0; r < rows; r++) {
        let x = 0;
        while (x < s) {
          const w = (0.22 + rand() * 0.28) * s;
          const base = 135 + Math.round((rand() - 0.5) * 42);
          const warm = Math.round((rand() - 0.3) * 14);
          ctx.fillStyle = `rgb(${base + warm}, ${base + Math.round(warm * 0.6)}, ${base - 8})`;
          ctx.fillRect(x + 1, r * rh + 1, Math.min(w, s - x) - 2, rh - 2);
          const bv = 130 + Math.round(rand() * 90);
          bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
          bctx.fillRect((x / s) * bs + 0.5, r * brh + 0.5, (Math.min(w, s - x) / s) * bs - 1, brh - 1);
          x += w;
        }
      }
      noiseDots(ctx, s, s, rand, Math.round(s * s * 0.03), 0.14, 0.1, 1.3);
      return {
        map: registerTex('stoneMap', c, { repeatX: 1.5, repeatY: 2.5 }),
        bump: registerTex('stoneBump', bc, { sRGB: false, repeatX: 1.5, repeatY: 2.5 }),
      };
    }

    function buildBriseWood() {
      const s = pot(256, 128), bs = pot(128, 64);
      const c = makeCanvas(s, s), bc = makeCanvas(bs, bs);
      const ctx = c.getContext('2d'), bctx = bc.getContext('2d'), rand = mulberry32(99);
      ctx.fillStyle = '#1b1a18'; ctx.fillRect(0, 0, s, s);
      bctx.fillStyle = '#181818'; bctx.fillRect(0, 0, bs, bs);
      const slats = 14, pitch = s / slats, sw = pitch * 0.58;
      for (let i = 0; i < slats; i++) {
        const j = Math.round((rand() - 0.5) * 18);
        const x = i * pitch + (pitch - sw) * 0.5;
        const g = ctx.createLinearGradient(x, 0, x + sw, 0);
        g.addColorStop(0, `rgb(${155 + j}, ${106 + j}, ${64 + j})`);
        g.addColorStop(0.5, `rgb(${194 + j}, ${138 + j}, ${86 + j})`);
        g.addColorStop(1, `rgb(${140 + j}, ${94 + j}, ${56 + j})`);
        ctx.fillStyle = g; ctx.fillRect(x, 0, sw, s);
        bctx.fillStyle = '#efefef'; bctx.fillRect((x / s) * bs, 0, (sw / s) * bs, bs);
      }
      return {
        map: registerTex('briseMap', c, { repeatX: 2.2, repeatY: 1 }),
        bump: registerTex('briseBump', bc, { sRGB: false, repeatX: 2.2, repeatY: 1 }),
      };
    }

    function buildDeckWood() {
      const s = pot(256, 128), c = makeCanvas(s, s), ctx = c.getContext('2d'), rand = mulberry32(44);
      ctx.fillStyle = '#332216'; ctx.fillRect(0, 0, s, s);
      const planks = 8, ph = s / planks;
      for (let i = 0; i < planks; i++) {
        const j = Math.round((rand() - 0.5) * 16);
        ctx.fillStyle = `rgb(${164 + j}, ${116 + j}, ${74 + j})`;
        ctx.fillRect(0, i * ph + 1.5, s, ph - 3);
      }
      return registerTex('deckWood', c, { repeatX: 3, repeatY: 2 });
    }

    function buildInteriorFloor() {
      const s = pot(256, 128), c = makeCanvas(s, s), ctx = c.getContext('2d'), rand = mulberry32(55);
      ctx.fillStyle = '#d8cbb8'; ctx.fillRect(0, 0, s, s);
      const grid = 2, st = s / grid;
      for (let y = 0; y < grid; y++) for (let x = 0; x < grid; x++) {
        const j = Math.round((rand() - 0.5) * 8);
        ctx.fillStyle = `rgb(${216 + j}, ${203 + j}, ${184 + j})`;
        ctx.fillRect(x * st + 1, y * st + 1, st - 2, st - 2);
      }
      noiseDots(ctx, s, s, rand, Math.round(s * s * 0.02), 0.05, 0.06, 1.3);
      return registerTex('interiorFloor', c, { repeatX: 5, repeatY: 3 });
    }

    function buildAsphalt() {
      const s = pot(256, 128), c = makeCanvas(s, s), ctx = c.getContext('2d'), rand = mulberry32(66);
      ctx.fillStyle = '#282b31'; ctx.fillRect(0, 0, s, s);
      noiseDots(ctx, s, s, rand, Math.round(s * s * 0.08), 0.22, 0.12, 1.2);
      return registerTex('asphalt', c, { repeatX: 5, repeatY: 3 });
    }

    function buildPoolWater() {
      const s = pot(256, 128), c = makeCanvas(s, s), ctx = c.getContext('2d');
      const draw = (now) => {
        const t = now * 0.0016;
        const g = ctx.createLinearGradient(0, 0, s, s);
        g.addColorStop(0, '#0ea5c6'); g.addColorStop(0.5, '#06b6d4'); g.addColorStop(1, '#0284c7');
        ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = 'rgba(224,242,254,0.34)'; ctx.lineWidth = Math.max(2, s / 64);
        for (let i = 0; i < 6; i++) {
          const y0 = ((i + 0.5) / 6) * s; ctx.beginPath();
          for (let x = 0; x <= s; x += s / 16) {
            const wy = y0 + Math.sin(x * 0.05 + t * 1.8 + i * 1.2) * (s * 0.032) + Math.cos(t + i) * 3;
            if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
          }
          ctx.stroke();
        }
      };
      draw(0);
      const tex = registerTex('poolWater', c, { mipmaps: false, repeatX: 2, repeatY: 1 });
      animated.push({ key: 'poolWater', intervalMs: 95, lastRun: 0, texture: tex, update(now) { draw(now); tex.needsUpdate = true; } });
      return tex;
    }

    function buildWaterfallFlow() {
      const w = pot(128, 64), h = pot(128, 64), c = makeCanvas(w, h), ctx = c.getContext('2d');
      const draw = (now) => {
        const shift = (now * 0.09) % h;
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, 'rgba(224,247,255,0.85)');
        g.addColorStop(0.5, 'rgba(56,189,248,0.58)');
        g.addColorStop(1, 'rgba(240,249,255,0.9)');
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        for (let i = 0; i < 10; i++) {
          const sx = (i / 10) * w + 3;
          const sy = (i * 29 + shift) % h;
          ctx.fillRect(sx, sy, Math.max(2, w / 28), h * 0.28);
          ctx.fillRect(sx, sy - h, Math.max(2, w / 28), h * 0.28);
        }
      };
      draw(0);
      const tex = registerTex('waterfallFlow', c, { mipmaps: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, repeatX: 2, repeatY: 1 });
      animated.push({ key: 'waterfallFlow', intervalMs: 75, lastRun: 0, texture: tex, update(now) { draw(now); tex.needsUpdate = true; } });
      return tex;
    }

    function buildFacadeSign() {
      const w = pot(1024, 512), h = pot(256, 128), c = makeCanvas(w, h), ctx = c.getContext('2d');
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(20, 22, 26, 0.92)';
      ctx.fillRect(w * 0.04, h * 0.14, w * 0.92, h * 0.72);
      ctx.strokeStyle = 'rgba(218, 174, 98, 0.85)';
      ctx.lineWidth = Math.max(3, h * 0.025);
      ctx.strokeRect(w * 0.04, h * 0.14, w * 0.92, h * 0.72);
      // Warm backlit halo
      ctx.shadowColor = 'rgba(255, 204, 128, 0.95)';
      ctx.shadowBlur = h * 0.14;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff8ea';
      ctx.font = `800 ${Math.round(h * 0.36)}px "Inter", system-ui, sans-serif`;
      ctx.fillText('ABSTRACT INC.', w * 0.5, h * 0.49);
      ctx.shadowBlur = 0;
      return registerTex('signFacade', c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    }

    // --- BENCHMARK ART-TOY CHARACTER PBR TEXTURES ---
    function buildSkinWarm() {
      const s = pot(128, 64), c = makeCanvas(s, s), ctx = c.getContext('2d'), rand = mulberry32(301);
      const g = ctx.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, '#7a4b2a'); g.addColorStop(0.5, '#6b3f22'); g.addColorStop(1, '#5b341b');
      ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
      // Soft matte blush/subtone warmth
      const bl = ctx.createRadialGradient(s * 0.5, s * 0.48, 2, s * 0.5, s * 0.48, s * 0.45);
      bl.addColorStop(0, 'rgba(186,104,68,0.16)'); bl.addColorStop(1, 'rgba(186,104,68,0)');
      ctx.fillStyle = bl; ctx.fillRect(0, 0, s, s);
      noiseDots(ctx, s, s, rand, Math.round(s * s * 0.02), 0.04, 0.04, 1);
      return registerTex('skinWarm', c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    }

    function buildEyeExpressive() {
      const s = pot(128, 64), c = makeCanvas(s, s), ctx = c.getContext('2d');
      ctx.fillStyle = '#f8f5f0'; ctx.fillRect(0, 0, s, s);
      // Soft top eyelid shadow
      const sh = ctx.createLinearGradient(0, 0, 0, s * 0.42);
      sh.addColorStop(0, 'rgba(30,20,14,0.28)'); sh.addColorStop(1, 'rgba(30,20,14,0)');
      ctx.fillStyle = sh; ctx.fillRect(0, 0, s, s * 0.42);
      const cx = s * 0.5, cy = s * 0.52;
      // Rich dark brown iris
      const ig = ctx.createRadialGradient(cx, cy, s * 0.06, cx, cy, s * 0.34);
      ig.addColorStop(0, '#140c08'); ig.addColorStop(0.55, '#3b2010'); ig.addColorStop(1, '#1a0e08');
      ctx.fillStyle = ig; ctx.beginPath(); ctx.arc(cx, cy, s * 0.32, 0, Math.PI * 2); ctx.fill();
      // Pupil
      ctx.fillStyle = '#090605'; ctx.beginPath(); ctx.arc(cx, cy, s * 0.16, 0, Math.PI * 2); ctx.fill();
      // Double Pixar-style specular catchlight
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(cx - s * 0.11, cy - s * 0.12, s * 0.075, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + s * 0.1, cy + s * 0.09, s * 0.036, 0, Math.PI * 2); ctx.fill();
      return registerTex('eyeExpressive', c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    }

    function buildBlackFleece() {
      const s = pot(128, 64), c = makeCanvas(s, s), bc = makeCanvas(s, s);
      const ctx = c.getContext('2d'), bctx = bc.getContext('2d'), rand = mulberry32(411);
      ctx.fillStyle = '#17171a'; ctx.fillRect(0, 0, s, s);
      bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, s, s);
      noiseDots(ctx, s, s, rand, Math.round(s * s * 0.08), 0.18, 0.08, 1.3);
      noiseDots(bctx, s, s, rand, Math.round(s * s * 0.12), 0.28, 0.28, 1.2);
      return {
        map: registerTex('blackFleeceMap', c, { repeatX: 2, repeatY: 2 }),
        bump: registerTex('blackFleeceBump', bc, { sRGB: false, repeatX: 2, repeatY: 2 }),
      };
    }

    // Crisp "1Of1" Old-English/Gothic front print in purple -> lilac -> pink gradient
    function buildHoodie1Of1() {
      const s = pot(256, 128), c = makeCanvas(s, s), bc = makeCanvas(pot(128, 64), pot(128, 64));
      const ctx = c.getContext('2d'), bctx = bc.getContext('2d'), rand = mulberry32(512);
      ctx.fillStyle = '#161619'; ctx.fillRect(0, 0, s, s);
      noiseDots(ctx, s, s, rand, Math.round(s * s * 0.06), 0.14, 0.07, 1.2);

      bctx.fillStyle = '#787878'; bctx.fillRect(0, 0, bc.width, bc.height);

      // Gothic lettering "1Of1" with purple -> lilac -> pink vertical gradient
      const text = '1Of1';
      ctx.save();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.round(s * 0.29)}px "Old English Text MT", "UnifrakturMaguntia", "Georgia", "Times New Roman", serif`;
      const grad = ctx.createLinearGradient(0, s * 0.28, 0, s * 0.62);
      grad.addColorStop(0, '#7c3aed');
      grad.addColorStop(0.5, '#c084fc');
      grad.addColorStop(1, '#f472b6');

      // Thin white/silver outer stroke
      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = Math.max(2.5, s * 0.018);
      ctx.strokeText(text, s * 0.5, s * 0.44);
      ctx.fillStyle = grad;
      ctx.fillText(text, s * 0.5, s * 0.44);

      // Tiny gothic diamond accents flanking the print
      ctx.fillStyle = '#e9d5ff';
      ctx.beginPath(); ctx.arc(s * 0.2, s * 0.44, s * 0.012, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(s * 0.8, s * 0.44, s * 0.012, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Subtle silk-screen ink bump
      bctx.save();
      bctx.textAlign = 'center'; bctx.textBaseline = 'middle';
      bctx.font = `900 ${Math.round(bc.width * 0.29)}px "Old English Text MT", "Georgia", serif`;
      bctx.fillStyle = '#e5e5e5';
      bctx.fillText(text, bc.width * 0.5, bc.height * 0.44);
      bctx.restore();

      return {
        map: registerTex('hoodie1Of1Map', c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }),
        bump: registerTex('hoodie1Of1Bump', bc, { sRGB: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }),
      };
    }

    function buildDenimBaggy() {
      const s = pot(256, 128), bs = pot(128, 64);
      const c = makeCanvas(s, s), bc = makeCanvas(bs, bs);
      const ctx = c.getContext('2d'), bctx = bc.getContext('2d'), rand = mulberry32(613);
      ctx.fillStyle = '#25262b'; ctx.fillRect(0, 0, s, s);
      // Washed charcoal fade center
      const wv = ctx.createLinearGradient(0, 0, s, 0);
      wv.addColorStop(0, 'rgba(18,18,22,0.55)');
      wv.addColorStop(0.5, 'rgba(105,108,118,0.22)');
      wv.addColorStop(1, 'rgba(18,18,22,0.55)');
      ctx.fillStyle = wv; ctx.fillRect(0, 0, s, s);
      // Twill diagonal weave
      for (let i = -s; i < s * 2; i += 4) {
        ctx.strokeStyle = 'rgba(255,255,255,0.03)';
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + s, s); ctx.stroke();
      }
      // Subtle seam stitching
      ctx.strokeStyle = 'rgba(170,172,180,0.28)';
      ctx.setLineDash([4, 4]); ctx.lineWidth = Math.max(1, s / 160);
      ctx.beginPath(); ctx.moveTo(s * 0.12, 0); ctx.lineTo(s * 0.12, s); ctx.moveTo(s * 0.88, 0); ctx.lineTo(s * 0.88, s); ctx.stroke();
      ctx.setLineDash([]);
      noiseDots(ctx, s, s, rand, Math.round(s * s * 0.05), 0.16, 0.1, 1.3);

      bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, bs, bs);
      noiseDots(bctx, bs, bs, rand, Math.round(bs * bs * 0.12), 0.25, 0.25, 1.2);
      return {
        map: registerTex('denimMap', c, { repeatX: 1, repeatY: 1 }),
        bump: registerTex('denimBump', bc, { sRGB: false, repeatX: 1, repeatY: 1 }),
      };
    }

    function buildSuedePurple() {
      const s = pot(128, 64), c = makeCanvas(s, s), bc = makeCanvas(s, s);
      const ctx = c.getContext('2d'), bctx = bc.getContext('2d'), rand = mulberry32(714);
      ctx.fillStyle = '#4c2875'; ctx.fillRect(0, 0, s, s);
      noiseDots(ctx, s, s, rand, Math.round(s * s * 0.14), 0.22, 0.18, 1.3);
      bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, s, s);
      noiseDots(bctx, s, s, rand, Math.round(s * s * 0.18), 0.35, 0.35, 1.2);
      return {
        map: registerTex('suedePurpleMap', c),
        bump: registerTex('suedePurpleBump', bc, { sRGB: false }),
      };
    }

    function buildRubberSole() {
      const s = pot(128, 64), c = makeCanvas(s, s), bc = makeCanvas(s, s);
      const ctx = c.getContext('2d'), bctx = bc.getContext('2d'), rand = mulberry32(815);
      ctx.fillStyle = '#141417'; ctx.fillRect(0, 0, s, s);
      bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 6) {
        ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fillRect(0, y, s, 2);
        bctx.fillStyle = '#b4b4b4'; bctx.fillRect(0, y, s, 2);
      }
      noiseDots(ctx, s, s, rand, Math.round(s * s * 0.04), 0.12, 0.06, 1.1);
      return {
        map: registerTex('rubberMap', c),
        bump: registerTex('rubberBump', bc, { sRGB: false }),
      };
    }

    function buildBeanieBand() {
      const w = pot(256, 128), h = pot(64, 64), c = makeCanvas(w, h), ctx = c.getContext('2d');
      ctx.fillStyle = '#151518'; ctx.fillRect(0, 0, w, h);
      // Stitched horizontal seam
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, h * 0.25); ctx.lineTo(w, h * 0.25); ctx.stroke(); ctx.setLineDash([]);
      // Minimalist white front typography "ABSTRACT"
      ctx.fillStyle = '#f8fafc'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `800 ${Math.round(h * 0.28)}px "Inter", system-ui, sans-serif`;
      ctx.fillText('ABSTRACT', w * 0.5, h * 0.62);
      return registerTex('beanieBand', c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
    }

    function buildWatchDial() {
      const s = 64, c = makeCanvas(s, s), ctx = c.getContext('2d');
      ctx.fillStyle = '#0f2547'; ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(32, 32, 28, 0, Math.PI * 2); ctx.stroke();
      // Gold open-heart / tourbillon cutout at bottom
      ctx.fillStyle = '#d4a359'; ctx.beginPath(); ctx.arc(32, 43, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.arc(32, 43, 2.5, 0, Math.PI * 2); ctx.fill();
      // Hands
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(32, 32); ctx.lineTo(32, 16); ctx.moveTo(32, 32); ctx.lineTo(44, 28); ctx.stroke();
      return registerTex('watchDial', c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, mipmaps: false });
    }

    function buildSmokePuff() {
      const s = 64, c = makeCanvas(s, s), ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      g.addColorStop(0, 'rgba(235,238,244,0.65)');
      g.addColorStop(0.5, 'rgba(215,220,228,0.28)');
      g.addColorStop(1, 'rgba(200,205,215,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
      return registerTex('smokePuff', c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, mipmaps: false });
    }

    function buildContactShadow() {
      const s = 64, c = makeCanvas(s, s), ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 30);
      g.addColorStop(0, 'rgba(12,10,8,0.48)'); g.addColorStop(0.55, 'rgba(12,10,8,0.18)'); g.addColorStop(1, 'rgba(12,10,8,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
      return registerTex('contactShadow', c, { wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, mipmaps: false });
    }

    // Build all textures
    buildGrass();
    buildConcreteArch();
    const stone = buildStoneNatural();
    const brise = buildBriseWood();
    buildDeckWood();
    buildInteriorFloor();
    buildAsphalt();
    buildPoolWater();
    buildWaterfallFlow();
    buildFacadeSign();
    buildSkinWarm();
    buildEyeExpressive();
    const fleece = buildBlackFleece();
    const hoodie = buildHoodie1Of1();
    const denim = buildDenimBaggy();
    const suede = buildSuedePurple();
    const rubber = buildRubberSole();
    buildBeanieBand();
    buildWatchDial();
    buildSmokePuff();
    buildContactShadow();

    function getMaterial(key, factory) {
      if (materials.has(key)) return materials.get(key);
      const m = factory();
      materials.set(key, m);
      return m;
    }

    const shared = {
      grassMat: getMaterial('grass', () => new THREE.MeshStandardMaterial({ map: textures.get('grass'), roughness: 0.96 })),
      concreteSlabMat: getMaterial('concreteSlab', () => new THREE.MeshStandardMaterial({ map: cloneRepeat('concreteArch', 4, 3), roughness: 0.78, metalness: 0.04 })),
      stoneMat: getMaterial('stone', () => new THREE.MeshStandardMaterial({ map: stone.map, bumpMap: stone.bump, bumpScale: 0.08, roughness: 0.88 })),
      briseMat: getMaterial('brise', () => new THREE.MeshStandardMaterial({ map: brise.map, bumpMap: brise.bump, bumpScale: 0.09, roughness: 0.62 })),
      deckMat: getMaterial('deck', () => new THREE.MeshStandardMaterial({ map: textures.get('deckWood'), roughness: 0.68 })),
      interiorFloorMat: getMaterial('interiorFloor', () => new THREE.MeshStandardMaterial({ map: textures.get('interiorFloor'), roughness: 0.42, metalness: 0.05 })),
      asphaltMat: getMaterial('asphalt', () => new THREE.MeshStandardMaterial({ map: textures.get('asphalt'), roughness: 0.92 })),
      poolWaterMat: getMaterial('poolWater', () => new THREE.MeshStandardMaterial({ map: textures.get('poolWater'), emissive: new THREE.Color('#06b6d4'), emissiveMap: textures.get('poolWater'), emissiveIntensity: 0.22, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.88 })),
      waterfallMat: getMaterial('waterfall', () => new THREE.MeshStandardMaterial({ map: textures.get('waterfallFlow'), emissive: new THREE.Color('#7dd3fc'), emissiveMap: textures.get('waterfallFlow'), emissiveIntensity: 0.35, roughness: 0.1, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false })),
      facadeSignMat: getMaterial('facadeSign', () => new THREE.MeshStandardMaterial({ map: textures.get('signFacade'), emissive: new THREE.Color('#ffcf87'), emissiveMap: textures.get('signFacade'), emissiveIntensity: 0.42, roughness: 0.35, metalness: 0.3, transparent: true, depthWrite: false })),
      glassArchMat: getMaterial('glassArch', () => new THREE.MeshPhysicalMaterial({ color: 0xbce3f7, roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide })),
      balustradeGlassMat: getMaterial('balustradeGlass', () => new THREE.MeshStandardMaterial({ color: 0xd4eefc, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.34, depthWrite: false })),
      darkFrameMat: getMaterial('darkFrame', () => new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.4, metalness: 0.72 })),
      whiteLoungeMat: getMaterial('whiteLounge', () => new THREE.MeshStandardMaterial({ color: 0xf6f3ee, roughness: 0.65 })),
      brassMat: getMaterial('brass', () => new THREE.MeshStandardMaterial({ color: 0xd4a359, roughness: 0.26, metalness: 0.88 })),
      silverMat: getMaterial('silver', () => new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.92 })),
      palmTrunkMat: getMaterial('palmTrunk', () => new THREE.MeshStandardMaterial({ color: 0x6b533b, roughness: 0.92 })),
      foliageDarkMat: getMaterial('foliageDark', () => new THREE.MeshStandardMaterial({ color: 0x2d5a32, roughness: 0.9 })),
      foliageMidMat: getMaterial('foliageMid', () => new THREE.MeshStandardMaterial({ color: 0x41743f, roughness: 0.88 })),
      foliageBrightMat: getMaterial('foliageBright', () => new THREE.MeshStandardMaterial({ color: 0x62964f, roughness: 0.86 })),
      // Character Benchmark Materials
      skinWarmMat: getMaterial('skinWarm', () => new THREE.MeshStandardMaterial({ map: textures.get('skinWarm'), roughness: 0.72, metalness: 0.02 })),
      eyeMat: getMaterial('eye', () => new THREE.MeshStandardMaterial({ map: textures.get('eyeExpressive'), roughness: 0.12, metalness: 0.05 })),
      hairBraidMat: getMaterial('hairBraid', () => new THREE.MeshStandardMaterial({ color: 0x141211, roughness: 0.56, metalness: 0.08 })),
      beanieMat: getMaterial('beanie', () => new THREE.MeshStandardMaterial({ map: fleece.map, bumpMap: fleece.bump, bumpScale: 0.015, color: 0x1b1c20, roughness: 0.84 })),
      beanieBandMat: getMaterial('beanieBand', () => new THREE.MeshStandardMaterial({ map: textures.get('beanieBand'), roughness: 0.82 })),
      hoodieMat: getMaterial('hoodie', () => new THREE.MeshStandardMaterial({ map: fleece.map, bumpMap: fleece.bump, bumpScale: 0.022, roughness: 0.9 })),
      hoodieFrontMat: getMaterial('hoodieFront', () => new THREE.MeshStandardMaterial({ map: hoodie.map, bumpMap: hoodie.bump, bumpScale: 0.032, roughness: 0.86 })),
      denimMat: getMaterial('denim', () => new THREE.MeshStandardMaterial({ map: denim.map, bumpMap: denim.bump, bumpScale: 0.028, roughness: 0.92 })),
      suedePurpleMat: getMaterial('suedePurple', () => new THREE.MeshStandardMaterial({ map: suede.map, bumpMap: suede.bump, bumpScale: 0.035, roughness: 0.95 })),
      rubberMat: getMaterial('rubber', () => new THREE.MeshStandardMaterial({ map: rubber.map, bumpMap: rubber.bump, bumpScale: 0.02, roughness: 0.9 })),
      watchDialMat: getMaterial('watchDial', () => new THREE.MeshStandardMaterial({ map: textures.get('watchDial'), roughness: 0.18, metalness: 0.45 })),
      smokeMat: getMaterial('smoke', () => new THREE.SpriteMaterial({ map: textures.get('smokePuff'), transparent: true, opacity: 0.5, depthWrite: false })),
      contactShadowMat: getMaterial('contactShadow', () => new THREE.MeshBasicMaterial({ map: textures.get('contactShadow'), transparent: true, depthWrite: false })),
    };

    function update(nowMs) {
      for (let i = 0; i < animated.length; i++) {
        const e = animated[i];
        if (nowMs - e.lastRun >= e.intervalMs) { e.lastRun = nowMs; e.update(nowMs); }
      }
    }

    function setNightMode(isNight) {
      shared.poolWaterMat.emissiveIntensity = isNight ? 1.0 : 0.22;
      shared.waterfallMat.emissiveIntensity = isNight ? 0.9 : 0.35;
      shared.facadeSignMat.emissiveIntensity = isNight ? 1.05 : 0.42;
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

    return { textures, materials: shared, getMaterial, update, setNightMode, getStats, dispose };
  }

  root.createAbstractTextureBank = createAbstractTextureBank;
})(typeof window !== 'undefined' ? window : globalThis);
