import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  asphaltRough: THREE.CanvasTexture;
  dirtMap: THREE.CanvasTexture;
  dirtNormal: THREE.CanvasTexture;
  sandMap: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  facadeGlassMap: THREE.CanvasTexture;
  facadeGlassRough: THREE.CanvasTexture;
  facadeStuccoMap: THREE.CanvasTexture;
  facadeBrickMap: THREE.CanvasTexture;
  woodDeckMap: THREE.CanvasTexture;
  rockMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, anisotropy);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Seeded PRNG for deterministic realistic wear/imperfections
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const all: THREE.CanvasTexture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    all.push(t);
    return t;
  };

  // --- WORN ASPHALT (albedo, normal, roughness) ---
  const [asphC, asphCtx] = makeCanvas(512);
  const [asphNC, asphNCtx] = makeCanvas(512);
  const [asphRC, asphRCtx] = makeCanvas(512);
  const rndA = mulberry32(101);
  asphCtx.fillStyle = '#33363b';
  asphCtx.fillRect(0, 0, 512, 512);
  asphNCtx.fillStyle = 'rgb(128,128,255)';
  asphNCtx.fillRect(0, 0, 512, 512);
  asphRCtx.fillStyle = 'rgb(205,205,205)';
  asphRCtx.fillRect(0, 0, 512, 512);

  // Aggregate mineral grain
  for (let i = 0; i < 12000; i++) {
    const x = rndA() * 512;
    const y = rndA() * 512;
    const v = 38 + Math.floor(rndA() * 44);
    const sz = 1 + rndA() * 2.2;
    asphCtx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    asphCtx.fillRect(x, y, sz, sz);
    const nx = 112 + Math.floor(rndA() * 32);
    const ny = 112 + Math.floor(rndA() * 32);
    asphNCtx.fillStyle = `rgb(${nx},${ny},245)`;
    asphNCtx.fillRect(x, y, sz, sz);
    const rv = 170 + Math.floor(rndA() * 70);
    asphRCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    asphRCtx.fillRect(x, y, sz + 1, sz + 1);
  }
  // Subtle tire wear tracks (slightly smoother & darker)
  asphCtx.fillStyle = 'rgba(18,20,24,0.22)';
  asphCtx.fillRect(92, 0, 72, 512);
  asphCtx.fillRect(348, 0, 72, 512);
  asphRCtx.fillStyle = 'rgba(120,120,120,0.38)';
  asphRCtx.fillRect(92, 0, 72, 512);
  asphRCtx.fillRect(348, 0, 72, 512);
  // Subtle patches & cracks
  asphCtx.strokeStyle = 'rgba(14,15,18,0.45)';
  asphCtx.lineWidth = 1.5;
  for (let c = 0; c < 6; c++) {
    let cx = rndA() * 512;
    let cy = rndA() * 512;
    asphCtx.beginPath();
    asphCtx.moveTo(cx, cy);
    for (let s = 0; s < 7; s++) {
      cx += (rndA() - 0.5) * 34;
      cy += rndA() * 28;
      asphCtx.lineTo(cx, cy);
    }
    asphCtx.stroke();
  }
  // Double amber center line + dashed white edge lines (weathered)
  asphCtx.fillStyle = 'rgba(225,176,68,0.88)';
  asphCtx.fillRect(247, 0, 6, 512);
  asphCtx.fillRect(259, 0, 6, 512);
  asphCtx.fillStyle = 'rgba(235,235,228,0.72)';
  asphCtx.fillRect(24, 0, 7, 512);
  asphCtx.fillRect(481, 0, 7, 512);
  // Faint wear over paint
  for (let i = 0; i < 650; i++) {
    const x = 240 + rndA() * 32;
    const y = rndA() * 512;
    asphCtx.fillStyle = 'rgba(50,53,58,0.35)';
    asphCtx.fillRect(x, y, 3, 2);
  }

  // --- COASTAL REDDISH DIRT TRAIL ---
  const [dirtC, dirtCtx] = makeCanvas(256);
  const [dirtNC, dirtNCtx] = makeCanvas(256);
  const rndD = mulberry32(202);
  dirtCtx.fillStyle = '#8b6345';
  dirtCtx.fillRect(0, 0, 256, 256);
  dirtNCtx.fillStyle = 'rgb(128,128,255)';
  dirtNCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4800; i++) {
    const x = rndD() * 256;
    const y = rndD() * 256;
    const s = 1 + rndD() * 4;
    const warm = rndD();
    dirtCtx.fillStyle =
      warm > 0.65
        ? `rgba(164,124,88,${0.3 + rndD() * 0.3})`
        : warm > 0.3
          ? `rgba(112,78,52,${0.3 + rndD() * 0.3})`
          : `rgba(82,64,46,${0.25 + rndD() * 0.25})`;
    dirtCtx.fillRect(x, y, s, s);
    dirtNCtx.fillStyle = `rgb(${105 + Math.floor(rndD() * 46)},${105 + Math.floor(rndD() * 46)},240)`;
    dirtNCtx.fillRect(x, y, s, s);
  }
  // Subtle wheel ruts
  dirtCtx.fillStyle = 'rgba(65,44,28,0.28)';
  dirtCtx.fillRect(46, 0, 28, 256);
  dirtCtx.fillRect(182, 0, 28, 256);

  // --- COASTAL SAND ---
  const [sandC, sandCtx] = makeCanvas(256);
  const rndS = mulberry32(303);
  sandCtx.fillStyle = '#d4be96';
  sandCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) {
    const x = rndS() * 256;
    const y = rndS() * 256;
    const r = 195 + Math.floor(rndS() * 42);
    const g = 172 + Math.floor(rndS() * 38);
    const b = 132 + Math.floor(rndS() * 32);
    sandCtx.fillStyle = `rgb(${r},${g},${b})`;
    sandCtx.fillRect(x, y, 2, 2);
  }

  // --- COASTAL GRASS / CHAPARRAL ---
  const [grassC, grassCtx] = makeCanvas(256);
  const rndG = mulberry32(404);
  grassCtx.fillStyle = '#5e6e44';
  grassCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const x = rndG() * 256;
    const y = rndG() * 256;
    const pick = rndG();
    grassCtx.fillStyle =
      pick > 0.72
        ? '#77804d'
        : pick > 0.4
          ? '#4e5d38'
          : pick > 0.15
            ? '#887b52'
            : '#3f4b2d';
    grassCtx.fillRect(x, y, 2 + rndG() * 3, 2 + rndG() * 3);
  }

  // --- WEATHERED ARCHITECTURAL CONCRETE ---
  const [concC, concCtx] = makeCanvas(256);
  const rndC = mulberry32(505);
  concCtx.fillStyle = '#c4c1b8';
  concCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const v = 165 + Math.floor(rndC() * 46);
    concCtx.fillStyle = `rgba(${v},${v - 2},${v - 6},0.45)`;
    concCtx.fillRect(rndC() * 256, rndC() * 256, 2, 2);
  }
  concCtx.strokeStyle = 'rgba(92,88,80,0.22)';
  concCtx.lineWidth = 2;
  for (let y = 0; y < 256; y += 64) {
    concCtx.beginPath();
    concCtx.moveTo(0, y);
    concCtx.lineTo(256, y);
    concCtx.stroke();
  }
  for (let x = 0; x < 256; x += 64) {
    concCtx.beginPath();
    concCtx.moveTo(x, 0);
    concCtx.lineTo(x, 256);
    concCtx.stroke();
  }

  // --- MODERN GLASS SKYSCRAPER FACADE (albedo + roughness) ---
  const [fgC, fgCtx] = makeCanvas(512);
  const [fgRC, fgRCtx] = makeCanvas(512);
  const rndF = mulberry32(606);
  fgCtx.fillStyle = '#1f2b38';
  fgCtx.fillRect(0, 0, 512, 512);
  fgRCtx.fillStyle = '#1d1d1d';
  fgRCtx.fillRect(0, 0, 512, 512);

  const cols = 8;
  const rows = 16;
  const cw = 512 / cols;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = rndF();
      // Subtle tint variation across panes (reflects sky/interior)
      if (lit > 0.78) {
        fgCtx.fillStyle = `rgb(${210 + Math.floor(rndF() * 35)},${185 + Math.floor(rndF() * 25)},${132 + Math.floor(rndF() * 25)})`;
      } else if (lit > 0.45) {
        fgCtx.fillStyle = `rgb(${58 + Math.floor(rndF() * 28)},${86 + Math.floor(rndF() * 32)},${108 + Math.floor(rndF() * 34)})`;
      } else {
        fgCtx.fillStyle = `rgb(${32 + Math.floor(rndF() * 20)},${48 + Math.floor(rndF() * 24)},${66 + Math.floor(rndF() * 24)})`;
      }
      fgCtx.fillRect(c * cw + 3, r * rh + 3, cw - 6, rh - 6);
      // Slight interior blind variation
      if (rndF() > 0.6) {
        fgCtx.fillStyle = 'rgba(20,28,38,0.35)';
        fgCtx.fillRect(c * cw + 3, r * rh + 3, cw - 6, (rh - 6) * (0.25 + rndF() * 0.4));
      }
      // Mullion frame roughness higher than glass
      fgRCtx.fillStyle = '#121212';
      fgRCtx.fillRect(c * cw + 3, r * rh + 3, cw - 6, rh - 6);
      fgRCtx.fillStyle = '#b5b5b5';
      fgRCtx.fillRect(c * cw, r * rh, cw, 3);
      fgRCtx.fillRect(c * cw, r * rh, 3, rh);
    }
    // Floor slab band
    fgCtx.fillStyle = '#8b9298';
    fgCtx.fillRect(0, r * rh, 512, 5);
    fgRCtx.fillStyle = '#c8c8c8';
    fgRCtx.fillRect(0, r * rh, 512, 5);
  }

  // --- MEDITERRANEAN / COASTAL STUCCO WITH WINDOWS ---
  const [stC, stCtx] = makeCanvas(512);
  const rndSt = mulberry32(707);
  stCtx.fillStyle = '#dfd5c3';
  stCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4500; i++) {
    const shade = 200 + Math.floor(rndSt() * 34);
    stCtx.fillStyle = `rgba(${shade},${shade - 10},${shade - 26},0.35)`;
    stCtx.fillRect(rndSt() * 512, rndSt() * 512, 3, 2);
  }
  for (let r = 0; r < 6; r++) {
    // Cornice line
    stCtx.fillStyle = 'rgba(130,115,98,0.32)';
    stCtx.fillRect(0, r * 85, 512, 4);
    for (let c = 0; c < 5; c++) {
      const wx = 18 + c * 98;
      const wy = r * 85 + 20;
      stCtx.fillStyle = '#534c43';
      stCtx.fillRect(wx - 3, wy - 3, 56, 52);
      stCtx.fillStyle = rndSt() > 0.72 ? '#e3c992' : '#2d4152';
      stCtx.fillRect(wx, wy, 50, 46);
      stCtx.fillStyle = '#c9bfae';
      stCtx.fillRect(wx + 24, wy, 2, 46);
      stCtx.fillRect(wx - 4, wy + 46, 58, 6);
    }
  }

  // --- COMMERCIAL BRICK & STOREFRONT ---
  const [brC, brCtx] = makeCanvas(256);
  const rndBr = mulberry32(808);
  brCtx.fillStyle = '#9c664e';
  brCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 32; r++) {
    const off = (r % 2) * 16;
    for (let c = -1; c < 9; c++) {
      const v = Math.floor((rndBr() - 0.5) * 32);
      brCtx.fillStyle = `rgb(${152 + v},${96 + Math.floor(v * 0.7)},${72 + Math.floor(v * 0.5)})`;
      brCtx.fillRect(c * 32 + off + 1, r * 8 + 1, 30, 6);
    }
  }
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      brCtx.fillStyle = '#243340';
      brCtx.fillRect(16 + c * 82, 18 + r * 82, 54, 46);
      brCtx.fillStyle = '#d8d2c6';
      brCtx.fillRect(14 + c * 82, 64, 58, 5);
    }
  }

  // --- BOARDWALK / PIER WOOD ---
  const [wdC, wdCtx] = makeCanvas(256);
  const rndW = mulberry32(909);
  wdCtx.fillStyle = '#7e6147';
  wdCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 16; p++) {
    const v = Math.floor((rndW() - 0.5) * 28);
    wdCtx.fillStyle = `rgb(${128 + v},${98 + v},${72 + Math.floor(v * 0.8)})`;
    wdCtx.fillRect(0, p * 16 + 1, 256, 14);
    wdCtx.fillStyle = 'rgba(42,30,18,0.45)';
    wdCtx.fillRect(0, p * 16, 256, 1.5);
  }

  // --- COASTAL CLIFF ROCK ---
  const [rkC, rkCtx] = makeCanvas(256);
  const rndR = mulberry32(1010);
  rkCtx.fillStyle = '#7c7063';
  rkCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) {
    const v = Math.floor((rndR() - 0.5) * 32);
    rkCtx.fillStyle = `rgba(${120 + v},${106 + v},${92 + v},0.6)`;
    rkCtx.fillRect(0, y, 256, 6 + rndR() * 6);
  }
  for (let i = 0; i < 3000; i++) {
    const v = 78 + Math.floor(rndR() * 88);
    rkCtx.fillStyle = `rgba(${v},${v - 8},${v - 16},0.4)`;
    rkCtx.fillRect(rndR() * 256, rndR() * 256, 3, 2);
  }

  // --- SOFT RADIAL CONTACT SHADOW ---
  const [csC, csCtx] = makeCanvas(128);
  const grad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);

  const asphaltMap = reg(configureTex(asphC, true, maxAniso, 1, 4));
  const asphaltNormal = reg(configureTex(asphNC, false, maxAniso, 1, 4));
  const asphaltRough = reg(configureTex(asphRC, false, maxAniso, 1, 4));
  const dirtMap = reg(configureTex(dirtC, true, maxAniso, 1, 4));
  const dirtNormal = reg(configureTex(dirtNC, false, maxAniso, 1, 4));
  const sandMap = reg(configureTex(sandC, true, maxAniso, 12, 12));
  const grassMap = reg(configureTex(grassC, true, maxAniso, 16, 16));
  const concreteMap = reg(configureTex(concC, true, maxAniso, 2, 2));
  const facadeGlassMap = reg(configureTex(fgC, true, maxAniso, 1, 1));
  const facadeGlassRough = reg(configureTex(fgRC, false, maxAniso, 1, 1));
  const facadeStuccoMap = reg(configureTex(stC, true, maxAniso, 1, 1));
  const facadeBrickMap = reg(configureTex(brC, true, maxAniso, 1, 1));
  const woodDeckMap = reg(configureTex(wdC, true, maxAniso, 2, 2));
  const rockMap = reg(configureTex(rkC, true, maxAniso, 2, 2));
  const contactShadow = reg(configureTex(csC, true, 1, 1, 1));
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  return {
    asphaltMap,
    asphaltNormal,
    asphaltRough,
    dirtMap,
    dirtNormal,
    sandMap,
    grassMap,
    concreteMap,
    facadeGlassMap,
    facadeGlassRough,
    facadeStuccoMap,
    facadeBrickMap,
    woodDeckMap,
    rockMap,
    contactShadow,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
