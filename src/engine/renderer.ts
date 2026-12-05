import { isCivilizedSpecies, ResourceType, Terrain, treeKindForTerrain, WORLD_AGES } from './types';
import type { Actor, Building, Cloud, GodToolId } from './types';
import type { PlanetWorld } from './world';

export const TILE_PX = 6;
/** Zoom (screen px per tile) from which plants & resources are drawn as detailed sprites. */
export const DETAIL_ZOOM = 15;

const TERRAIN_RGB: Record<number, [number, number, number]> = {
  [Terrain.DeepWater]: [18, 64, 114],
  [Terrain.ShallowWater]: [44, 128, 178],
  [Terrain.Sand]: [234, 212, 150],
  [Terrain.Grass]: [102, 174, 78],
  [Terrain.ForestFloor]: [62, 130, 62],
  [Terrain.Savanna]: [186, 172, 86],
  [Terrain.Hills]: [126, 128, 118],
  [Terrain.Mountain]: [90, 94, 102],
  [Terrain.Snow]: [238, 246, 252],
  [Terrain.Lava]: [250, 96, 32],
  [Terrain.Ash]: [66, 62, 60],
  [Terrain.FarmField]: [162, 140, 72],
  [Terrain.Desert]: [236, 196, 124],
  [Terrain.Tundra]: [152, 166, 146],
  [Terrain.Enchanted]: [78, 208, 152],
  [Terrain.Corrupted]: [66, 58, 86],
  [Terrain.Infernal]: [128, 46, 36],
  [Terrain.Mushroom]: [82, 158, 124],
  [Terrain.Swamp]: [72, 112, 74],
  [Terrain.Jungle]: [42, 138, 56],
  [Terrain.Ice]: [192, 234, 252],
};

const FLOWER_COLORS: Array<[number, number, number]> = [
  [244, 232, 110],
  [247, 160, 196],
  [252, 252, 252],
  [186, 160, 244],
];

const OAK_PALETTES = [
  ['#2c6638', '#3d8748', '#5fae5c'],
  ['#346d32', '#4a8c3c', '#70b45a'],
  ['#295c3d', '#3a7c50', '#5aa26a'],
];

function hash2(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable');
  return [c, ctx];
}

export interface CameraState {
  x: number; // world tile X at screen center
  y: number; // world tile Y at screen center
  zoom: number; // screen pixels per world tile
}

export interface RenderOptions {
  selectedActorId: number | null;
  hoverTile: { x: number; y: number } | null;
  activeTool: GodToolId;
  brushRadius: number;
  showKingdomBorders: boolean;
  showClouds: boolean;
  maxVisibleActors: number;
  suppressBrush?: boolean;
}

interface CloudSprite {
  body: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
  wT: number; // width in tiles
  hT: number; // height in tiles
}

const CLOUD_RES = 10; // sprite pixels per tile

export class PlanetRenderer {
  private readonly tilePx: number;
  private groundCanvas: HTMLCanvasElement;
  private groundCtx: CanvasRenderingContext2D;
  private groundImg: ImageData;
  private floraCanvas: HTMLCanvasElement;
  private floraCtx: CanvasRenderingContext2D;
  private minimapCache: HTMLCanvasElement;
  private minimapCacheCtx: CanvasRenderingContext2D;
  private minimapDirty = true;
  private bordersShown: boolean | null = null;
  private cloudSprites = new Map<number, CloudSprite>();
  private rowActors: Actor[][] = [];
  private rowBuildings: Building[][] = [];
  private frame = 0;
  public lastDrawnActors = 0;
  public lastInViewActors = 0;

  constructor(world: PlanetWorld) {
    this.tilePx = world.width > 680 ? 3 : world.width > 450 ? 4 : TILE_PX;
    const W = world.width * this.tilePx;
    const H = world.height * this.tilePx;
    [this.groundCanvas, this.groundCtx] = makeCanvas(W, H);
    [this.floraCanvas, this.floraCtx] = makeCanvas(W, H);
    [this.minimapCache, this.minimapCacheCtx] = makeCanvas(192, 120);
    this.groundCtx.imageSmoothingEnabled = false;
    this.floraCtx.imageSmoothingEnabled = false;
    this.minimapCacheCtx.imageSmoothingEnabled = true;
    this.groundImg = this.groundCtx.createImageData(W, H);
    for (let r = 0; r < world.height; r++) {
      this.rowActors.push([]);
      this.rowBuildings.push([]);
    }
  }

  // ---------------- Terrain cache ----------------
  private writeGroundTile(world: PlanetWorld, tx: number, ty: number, showBorders: boolean) {
    const tp = this.tilePx;
    const w = world.width;
    const h = world.height;
    const outW = w * tp;
    const data = this.groundImg.data;
    const i = ty * w + tx;
    const t = world.terrain[i];
    const base = TERRAIN_RGB[t] ?? [90, 150, 80];
    const e = world.elevation[i];
    const land = world.isLand(t);

    let shade: number;
    if (land) {
      shade = (e - 0.55) * 30;
      if (tx > 0 && ty > 0) {
        const en = world.elevation[i - w - 1];
        shade += Math.max(-26, Math.min(26, (e - en) * 260)); // hill-shading from the north-west
      }
    } else {
      shade = (e - 0.36) * 70; // deeper water is darker
    }

    const kid = showBorders ? world.territory[i] : 0;
    const kingdom = kid > 0 ? world.kingdoms.get(kid) : undefined;
    const borderTop = kid > 0 && (ty === 0 || world.territory[i - w] !== kid);
    const borderBot = kid > 0 && (ty === h - 1 || world.territory[i + w] !== kid);
    const borderLeft = kid > 0 && (tx === 0 || world.territory[i - 1] !== kid);
    const borderRight = kid > 0 && (tx === w - 1 || world.territory[i + 1] !== kid);

    const coastFoam =
      t === Terrain.ShallowWater &&
      ((tx > 0 && world.isLand(world.terrain[i - 1])) ||
        (tx < w - 1 && world.isLand(world.terrain[i + 1])) ||
        (ty > 0 && world.isLand(world.terrain[i - w])) ||
        (ty < h - 1 && world.isLand(world.terrain[i + w])));

    // 2.5D WorldBox-style cliff rim when south neighbor is lower (shoreline, hills, mountains)
    const southIdx = ty < h - 1 ? i + w : -1;
    const southIsWater = southIdx >= 0 && land && !world.isLand(world.terrain[southIdx]);
    const southCliff =
      southIdx >= 0 &&
      land &&
      (southIsWater ||
        (t === Terrain.Mountain && world.terrain[southIdx] !== Terrain.Mountain && world.terrain[southIdx] !== Terrain.Snow) ||
        (t === Terrain.Hills && world.elevation[southIdx] < e - 0.08));

    const ht = hash2(tx, ty);
    const hasFlower = (t === Terrain.Grass && ht % 5 === 0) || (t === Terrain.Savanna && ht % 13 === 0);
    const flowerX = (ht >>> 4) % tp;
    const flowerY = (ht >>> 8) % tp;
    const flowerColor = FLOWER_COLORS[(ht >>> 12) % FLOWER_COLORS.length];

    for (let py = 0; py < tp; py++) {
      for (let px = 0; px < tp; px++) {
        const noise = (hash2(tx * tp + px, ty * tp + py) % 13) - 6;
        let r = base[0] + shade + noise;
        let g = base[1] + shade + noise;
        let b = base[2] + shade + noise;

        if (southCliff && py === tp - 1) {
          const drop = southIsWater ? 34 : 26;
          r -= drop;
          g -= drop;
          b -= drop * 0.8;
        } else if (land && ty > 0 && !world.isLand(world.terrain[i - w]) && py === 0) {
          // Subtle warm sunlit north shoreline highlight
          r += 16;
          g += 14;
          b += 10;
        }

        if (t === Terrain.Grass || t === Terrain.ForestFloor || t === Terrain.Savanna) {
          if ((hash2(px + tx * 31, py + ty * 17) & 15) === 0) {
            r -= 16;
            g -= 10;
            b -= 14;
          }
        } else if (t === Terrain.Desert) {
          if ((px + py * 2 + tx * 3) % 6 === 0) {
            r += 14;
            g += 12;
            b += 8;
          }
        } else if (t === Terrain.Snow || t === Terrain.Tundra) {
          if (noise > 4) {
            r += 12;
            g += 14;
            b += 18;
          }
        } else if (!land && t !== Terrain.Lava) {
          if ((px + tx * 2 + ty * 3) % 9 === 0 && py % 3 === 0) {
            r += 12;
            g += 16;
            b += 18;
          }
        }

        if (coastFoam && (px + py + tx) % 4 === 0) {
          r += 54;
          g += 58;
          b += 50;
        }
        if (t === Terrain.FarmField && py % 2 === 0) {
          r += 18;
          g += 14;
        }
        if (hasFlower && px === flowerX && py === flowerY) {
          r = flowerColor[0];
          g = flowerColor[1];
          b = flowerColor[2];
        }

        if (kingdom) {
          const isEdgePx =
            (borderTop && py === 0) ||
            (borderBot && py === tp - 1) ||
            (borderLeft && px === 0) ||
            (borderRight && px === tp - 1);
          if (isEdgePx) {
            r = r * 0.2 + kingdom.rgb[0] * 0.8;
            g = g * 0.2 + kingdom.rgb[1] * 0.8;
            b = b * 0.2 + kingdom.rgb[2] * 0.8;
          } else {
            r = r * 0.87 + kingdom.rgb[0] * 0.13;
            g = g * 0.87 + kingdom.rgb[1] * 0.13;
            b = b * 0.87 + kingdom.rgb[2] * 0.13;
          }
        }

        const p = ((ty * tp + py) * outW + (tx * tp + px)) * 4;
        data[p] = r < 0 ? 0 : r > 255 ? 255 : r;
        data[p + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
        data[p + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
        data[p + 3] = 255;
      }
    }
  }

  /** Small overview resource sprites baked into the flora cache. */
  private drawSmallResource(world: PlanetWorld, tx: number, ty: number) {
    const i = ty * world.width + tx;
    const res = world.resources[i];
    if (res === ResourceType.None) return;
    const ctx = this.floraCtx;
    const tp = this.tilePx;
    const s = tp / 6;
    const sx = tx * tp;
    const sy = ty * tp;
    const f = (x: number, y: number, w: number, h: number, c: string) => {
      ctx.fillStyle = c;
      ctx.fillRect(sx + x * s, sy + y * s, Math.max(1, w * s), Math.max(1, h * s));
    };

    if (res === ResourceType.Tree) {
      const kind = treeKindForTerrain(world.terrain[i]);
      if (kind === 'pine') {
        f(2, 5, 2, 1, '#4d3320');
        f(2, 0, 2, 1, '#2f6a45');
        f(1, 1, 4, 2, '#24533a');
        f(0, 3, 6, 2, '#24533a');
        f(1, 3, 2, 1, '#33704c');
      } else if (kind === 'palm') {
        f(3, 2, 1, 4, '#8a6239');
        f(1, 1, 5, 1, '#3d8d45');
        f(2, 0, 3, 1, '#4fa553');
      } else if (kind === 'cactus') {
        f(2, 1, 2, 5, '#4c9a4f');
        f(0, 2, 1, 2, '#4c9a4f');
        f(5, 1, 1, 2, '#4c9a4f');
      } else if (kind === 'enchanted') {
        f(2, 4, 2, 2, '#6b5c4c');
        f(0, 1, 6, 3, '#38c99b');
        f(1, 0, 4, 2, '#7af5c4');
        f(2, 1, 2, 1, '#ffe680');
      } else if (kind === 'corrupted') {
        f(2, 2, 2, 4, '#362e3d');
        f(0, 1, 6, 2, '#4a3f57');
      } else if (kind === 'mushroom') {
        f(2, 3, 2, 3, '#e8dfc8');
        f(0, 1, 6, 2, '#d94848');
        f(1, 1, 1, 1, '#ffffff');
        f(4, 2, 1, 1, '#ffffff');
      } else if (kind === 'infernal') {
        f(2, 4, 2, 2, '#292222');
        f(0, 1, 6, 3, '#c94024');
        f(1, 0, 4, 2, '#ff8a3d');
      } else if (kind === 'jungle') {
        f(2, 4, 2, 2, '#4f3520');
        f(0, 0, 6, 4, '#1e6e36');
        f(1, 0, 4, 2, '#359c4d');
      } else {
        const pal = OAK_PALETTES[hash2(tx, ty) % OAK_PALETTES.length];
        f(2, 4, 2, 2, '#4a321f');
        f(0, 1, 6, 3, pal[0]);
        f(1, 0, 4, 2, pal[1]);
        f(1, 1, 1, 1, pal[2]);
      }
    } else if (res === ResourceType.Berry) {
      f(1, 2, 4, 3, '#326e3b');
      f(1, 2, 1, 1, '#e84855');
      f(3, 3, 1, 1, '#e84855');
    } else if (res === ResourceType.Wheat) {
      f(1, 1, 1, 4, '#e6c24c');
      f(3, 2, 1, 3, '#e6c24c');
      f(4, 1, 1, 4, '#d9b13c');
    } else if (res === ResourceType.Stone) {
      f(1, 2, 4, 3, '#8e9499');
      f(2, 2, 2, 1, '#b8bfc4');
    } else if (res === ResourceType.Iron) {
      f(1, 2, 4, 3, '#6c7278');
      f(2, 2, 2, 2, '#d98a5f');
    } else if (res === ResourceType.Gold) {
      f(1, 2, 4, 3, '#6e6a63');
      f(2, 2, 2, 2, '#ffd24c');
    } else if (res === ResourceType.AstralOre) {
      f(1, 2, 4, 3, '#3c4f66');
      f(2, 1, 2, 3, '#66f7ff');
    }
  }

  private fullRebuild(world: PlanetWorld, showBorders: boolean) {
    for (let ty = 0; ty < world.height; ty++) {
      for (let tx = 0; tx < world.width; tx++) this.writeGroundTile(world, tx, ty, showBorders);
    }
    this.groundCtx.putImageData(this.groundImg, 0, 0);
    this.floraCtx.clearRect(0, 0, this.floraCanvas.width, this.floraCanvas.height);
    this.floraCtx.drawImage(this.groundCanvas, 0, 0);
    for (let ty = 0; ty < world.height; ty++) {
      for (let tx = 0; tx < world.width; tx++) this.drawSmallResource(world, tx, ty);
    }
  }

  public sync(world: PlanetWorld, showBorders: boolean) {
    const list = world.dirtyList;
    if (world.fullRedraw || this.bordersShown !== showBorders || list.length > 2500) {
      this.fullRebuild(world, showBorders);
      this.bordersShown = showBorders;
      world.fullRedraw = false;
      for (let k = 0; k < list.length; k++) world.dirtyFlags[list[k]] = 0;
      list.length = 0;
      return;
    }
    if (list.length === 0) return;
    const tp = this.tilePx;
    const w = world.width;
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      world.dirtyFlags[i] = 0;
      const tx = i % w;
      const ty = (i - tx) / w;
      this.writeGroundTile(world, tx, ty, showBorders);
      this.groundCtx.putImageData(this.groundImg, 0, 0, tx * tp, ty * tp, tp, tp);
    }
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      const tx = i % w;
      const ty = (i - tx) / w;
      const sx = tx * tp;
      const sy = ty * tp;
      this.floraCtx.drawImage(this.groundCanvas, sx, sy, tp, tp, sx, sy, tp, tp);
      this.drawSmallResource(world, tx, ty);
    }
    list.length = 0;
  }

  // ---------------- Clouds ----------------
  private getCloudSprite(c: Cloud): CloudSprite {
    const cached = this.cloudSprites.get(c.id);
    if (cached) return cached;

    const wT = c.radius * 3.4 + 2;
    const hT = c.radius * 2.0 + 2;
    const W = wT * CLOUD_RES;
    const H = hT * CLOUD_RES;
    const [body, bctx] = makeCanvas(W, H);
    const [shadow, sctx] = makeCanvas(W, H);
    const cx = W / 2;
    const cy = H / 2;
    const puffs = [...c.puffs].sort((a, b) => a.dy - b.dy);

    const palette =
      c.kind === 'acid'
        ? { base: '#3d692c', mid: '#639e3c', top: '#a8e05f' }
        : c.kind === 'storm'
        ? { base: '#3f4652', mid: '#5f6774', top: '#8b939f' }
        : c.kind === 'rain'
        ? { base: '#a9b5c3', mid: '#cdd6e0', top: '#f1f5f9' }
        : { base: '#c9d4e0', mid: '#eef3f8', top: '#ffffff' };

    bctx.filter = 'blur(1.2px)';
    // Underside / base shading
    for (const p of puffs) {
      bctx.fillStyle = palette.base;
      bctx.beginPath();
      bctx.arc(cx + p.dx * CLOUD_RES, cy + (p.dy + p.r * 0.22) * CLOUD_RES, p.r * CLOUD_RES, 0, Math.PI * 2);
      bctx.fill();
    }
    // Lit puffs with radial gradient (light from top-left)
    for (const p of puffs) {
      const px = cx + p.dx * CLOUD_RES;
      const py = cy + p.dy * CLOUD_RES;
      const r = p.r * CLOUD_RES;
      const g = bctx.createRadialGradient(px - r * 0.35, py - r * 0.45, r * 0.1, px, py, r);
      g.addColorStop(0, palette.top);
      g.addColorStop(0.65, palette.mid);
      g.addColorStop(1, palette.base);
      bctx.fillStyle = g;
      bctx.beginPath();
      bctx.arc(px, py, r * 0.92, 0, Math.PI * 2);
      bctx.fill();
    }

    sctx.filter = 'blur(5px)';
    sctx.fillStyle = '#000';
    for (const p of puffs) {
      sctx.beginPath();
      sctx.arc(cx + p.dx * CLOUD_RES, cy + p.dy * CLOUD_RES, p.r * CLOUD_RES, 0, Math.PI * 2);
      sctx.fill();
    }

    const sprite = { body, shadow, wT, hT };
    this.cloudSprites.set(c.id, sprite);
    return sprite;
  }

  // ---------------- Main render ----------------
  public render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    world: PlanetWorld,
    cam: CameraState,
    opts: RenderOptions
  ) {
    this.frame++;
    this.sync(world, opts.showKingdomBorders);

    const z = cam.zoom;
    const u = z / 8;
    let shakeX = 0;
    let shakeY = 0;
    if (world.shakeIntensity > 0.25) {
      shakeX = (Math.random() - 0.5) * world.shakeIntensity * 2;
      shakeY = (Math.random() - 0.5) * world.shakeIntensity * 2;
      world.shakeIntensity *= 0.86;
    } else if (world.shakeIntensity > 0) {
      world.shakeIntensity = 0;
    }
    const offX = viewW / 2 - cam.x * z + shakeX;
    const offY = viewH / 2 - cam.y * z + shakeY;
    const tick = world.tickCount;

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#081320';
    ctx.fillRect(0, 0, viewW, viewH);

    const tx0 = Math.max(0, Math.floor(-offX / z) - 1);
    const ty0 = Math.max(0, Math.floor(-offY / z) - 1);
    const tx1 = Math.min(world.width - 1, Math.ceil((viewW - offX) / z) + 1);
    const ty1 = Math.min(world.height - 1, Math.ceil((viewH - offY) / z) + 2);
    const detail = z >= DETAIL_ZOOM;

    if (tx1 >= tx0 && ty1 >= ty0) {
      const tp = this.tilePx;
      const src = detail ? this.groundCanvas : this.floraCanvas;
      const cols = tx1 - tx0 + 1;
      const rows = ty1 - ty0 + 1;
      ctx.drawImage(src, tx0 * tp, ty0 * tp, cols * tp, rows * tp, offX + tx0 * z, offY + ty0 * z, cols * z, rows * z);

      // Subtle animated water wave shimmer (only visible viewport, strided for 60 FPS)
      const w = world.width;
      if (z >= 5) {
        const stride = z >= 14 ? 2 : 3;
        const waveStep = Math.floor(this.frame / 14);
        ctx.fillStyle = 'rgba(215, 245, 255, 0.22)';
        const startX = tx0 - (tx0 % stride);
        const startY = ty0 - (ty0 % stride);
        for (let ty = startY; ty <= ty1; ty += stride) {
          for (let tx = startX; tx <= tx1; tx += stride) {
            if (tx < 0 || ty < 0) continue;
            const t = world.terrain[ty * w + tx];
            if (t !== Terrain.ShallowWater && t !== Terrain.DeepWater) continue;
            if (((tx * 7 + ty * 13 + waveStep) & 7) === 0) {
              const drift = Math.sin(this.frame * 0.045 + tx + ty) * z * 0.22;
              ctx.fillRect(offX + tx * z + drift, offY + (ty + 0.45) * z, Math.max(2, z * 0.55), Math.max(1, z * 0.14));
            }
          }
        }
      }

      // Fire & lava shimmer — O(k) over activeHazards instead of scanning 810k tiles!
      if (world.activeHazards.size > 0) {
        for (const i of world.activeHazards) {
          const tx = i % w;
          const ty = (i - tx) / w;
          if (tx < tx0 || tx > tx1 || ty < ty0 || ty > ty1) continue;
          const bx = offX + tx * z;
          const by = offY + ty * z;
          if (world.fireTimer[i] > 0) {
            const flick = (tick + i) % 6 < 3 ? 0 : 1;
            ctx.fillStyle = '#ff5a1f';
            ctx.fillRect(bx + 1.2 * u, by + (3 + flick * 0.5) * u, 5.6 * u, 4.6 * u);
            ctx.fillStyle = '#ff9a2b';
            ctx.fillRect(bx + 2.2 * u, by + (1.6 + flick) * u, 3.6 * u, 4.4 * u);
            ctx.fillStyle = '#ffe066';
            ctx.fillRect(bx + 3.1 * u, by + (3 + flick) * u, 1.8 * u, 2.4 * u);
          } else if (world.terrain[i] === Terrain.Lava && (i + Math.floor(tick / 8)) % 5 === 0) {
            ctx.fillStyle = (tick >> 3) % 2 === 0 ? '#ffbe44' : '#ff7b29';
            ctx.fillRect(bx + 2.5 * u, by + 2.5 * u, 3 * u, 3 * u);
          }
        }
      }

      // Bucket entities by row with deterministic screen-space actor budget for 60 FPS!
      for (let r = ty0; r <= ty1; r++) {
        this.rowActors[r].length = 0;
        this.rowBuildings[r].length = 0;
      }

      const priority: Actor[] = [];
      const regular: Actor[] = [];
      for (let k = 0; k < world.actors.length; k++) {
        const a = world.actors[k];
        if (a.x < tx0 - 2 || a.x > tx1 + 2 || a.y < ty0 - 1 || a.y > ty1 + 3) continue;
        if (
          a.id === opts.selectedActorId ||
          a.isFavorite ||
          a.role === 'king' ||
          a.species === 'dragon' ||
          a.species === 'ufo' ||
          a.onBoat ||
          a.task === 'fighting'
        ) {
          priority.push(a);
        } else {
          regular.push(a);
        }
      }

      const totalInView = priority.length + regular.length;
      this.lastInViewActors = totalInView;
      const cap = opts.maxVisibleActors > 0 ? opts.maxVisibleActors : Infinity;

      let drawn = 0;
      for (let k = 0; k < priority.length; k++) {
        const a = priority[k];
        const r = Math.max(ty0, Math.min(ty1, Math.floor(a.y)));
        this.rowActors[r].push(a);
        drawn++;
      }

      const remaining = Math.max(0, cap - drawn);
      if (regular.length <= remaining) {
        for (let k = 0; k < regular.length; k++) {
          const a = regular[k];
          const r = Math.max(ty0, Math.min(ty1, Math.floor(a.y)));
          this.rowActors[r].push(a);
          drawn++;
        }
      } else if (remaining > 0) {
        // Deterministic hash-bucket sampling by actor.id so actors never flicker between frames!
        const keepRatio = remaining / regular.length;
        const threshold = Math.floor(keepRatio * 1000);
        for (let k = 0; k < regular.length && drawn < cap; k++) {
          const a = regular[k];
          if (((a.id * 2654435761) >>> 0) % 1000 < threshold) {
            const r = Math.max(ty0, Math.min(ty1, Math.floor(a.y)));
            this.rowActors[r].push(a);
            drawn++;
          }
        }
      }
      this.lastDrawnActors = drawn;

      for (const b of world.buildings) {
        if (b.tx < tx0 - 2 || b.tx > tx1 + 2 || b.ty < ty0 || b.ty > ty1 + 2) continue;
        const r = Math.max(ty0, Math.min(ty1, b.ty));
        this.rowBuildings[r].push(b);
      }

      for (let ty = ty0; ty <= ty1; ty++) {
        if (detail) {
          for (let tx = tx0; tx <= tx1; tx++) {
            const i = ty * w + tx;
            if (world.resources[i] !== ResourceType.None) {
              this.drawDetailedResource(ctx, world, tx, ty, i, offX + tx * z, offY + ty * z, u, tick);
            }
          }
        }
        for (const b of this.rowBuildings[ty]) this.drawBuilding(ctx, b, world, offX + b.tx * z, offY + b.ty * z, u, tick);
        for (const a of this.rowActors[ty]) {
          this.drawActor(ctx, a, world, offX + a.x * z, offY + a.y * z, z, u, tick, a.id === opts.selectedActorId);
        }
      }
    }

    // Projectiles with glowing motion trail
    for (const p of world.projectiles) {
      const px = offX + p.x * z;
      const py = offY + p.y * z;
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      const s = Math.max(2, z * 0.28);
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = Math.max(1.2, s * 0.7);
      ctx.beginPath();
      ctx.moveTo(px - (dx / dist) * z * 1.1, py - (dy / dist) * z * 1.1);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px - s * 0.4, py - s * 0.4, s * 0.8, s * 0.8);
      ctx.fillStyle = p.color;
      ctx.fillRect(px - s / 2, py - s / 2, s, s);
    }

    // Tornadoes
    for (const t of world.tornadoes) {
      const tx = offX + t.x * z;
      const ty = offY + t.y * z;
      if (tx < -80 || ty < -120 || tx > viewW + 80 || ty > viewH + 80) continue;
      const r = t.radius * z;
      for (let ring = 0; ring < 7; ring++) {
        const frac = ring / 6;
        const wob = Math.sin(tick * 0.35 + ring * 1.1) * r * 0.16;
        const rr = r * (0.25 + frac * 0.75);
        ctx.strokeStyle = `rgba(215, 226, 236, ${(0.55 - frac * 0.15).toFixed(2)})`;
        ctx.lineWidth = Math.max(1.5, z * 0.25);
        ctx.beginPath();
        ctx.ellipse(tx + wob, ty - frac * r * 1.8, rr, rr * 0.35, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Particles
    const pScale = Math.max(0.8, z / 6);
    for (const p of world.particles) {
      const px = offX + p.x * z;
      const py = offY + p.y * z;
      if (px < -120 || py < -260 || px > viewW + 120 || py > viewH + 120) continue;
      const alpha = Math.max(0.1, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      if (p.kind === 'bolt') {
        ctx.strokeStyle = '#e6f9ff';
        ctx.lineWidth = Math.max(2, z * 0.22);
        const hgt = Math.max(90, z * 14);
        ctx.beginPath();
        ctx.moveTo(px - z * 0.8, py - hgt);
        ctx.lineTo(px + z * 0.6, py - hgt * 0.62);
        ctx.lineTo(px - z * 0.4, py - hgt * 0.3);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.fillStyle = 'rgba(220, 245, 255, 0.35)';
        ctx.beginPath();
        ctx.arc(px, py, z * 1.4, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'laser' && p.tx !== undefined && p.ty !== undefined) {
        const ltx = offX + p.tx * z;
        const lty = offY + p.ty * z;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(2, z * 0.26);
        ctx.beginPath();
        ctx.moveTo(px, py - z * 2);
        ctx.lineTo(ltx, lty);
        ctx.stroke();
        ctx.fillStyle = 'rgba(120, 255, 180, 0.45)';
        ctx.beginPath();
        ctx.arc(ltx, lty, z * 1.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'nuke') {
        const expand = 1 - alpha;
        const rad = (0.3 + expand * 0.9) * p.size * z;
        ctx.fillStyle = '#fff5b0';
        ctx.beginPath();
        ctx.arc(px, py - rad * 0.55, rad * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff7b29';
        ctx.fillRect(px - rad * 0.14, py - rad * 0.55, rad * 0.28, rad * 0.58);
        ctx.strokeStyle = '#ffd666';
        ctx.lineWidth = Math.max(2, z * 0.3);
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, z * 0.2);
        ctx.beginPath();
        ctx.arc(px, py, (1 - alpha) * p.size * z, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'heart') {
        const s = Math.max(1.5, z * 0.22);
        ctx.fillStyle = '#ff6b96';
        ctx.fillRect(px - 2 * s, py - 2 * s, 2 * s, 2 * s);
        ctx.fillRect(px + s, py - 2 * s, 2 * s, 2 * s);
        ctx.fillRect(px - s, py, 3 * s, 2 * s);
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(px, py, p.size * pScale * 0.6, p.size * pScale * 0.6);
      }
    }
    ctx.globalAlpha = 1;

    // Clouds: shadows -> rain -> bodies
    if (opts.showClouds) this.drawClouds(ctx, world, offX, offY, z, viewW, viewH);

    // World Age & Day/Night atmospheric tint + warm settlement glow at night
    const mapLeft = Math.max(0, offX);
    const mapTop = Math.max(0, offY);
    const mapW = Math.min(viewW, world.width * z);
    const mapH = Math.min(viewH, world.height * z);
    const ageTint = WORLD_AGES[world.worldAge]?.tint;
    if (ageTint) {
      ctx.fillStyle = ageTint;
      ctx.fillRect(mapLeft, mapTop, mapW, mapH);
    }
    const night = Math.max(0, Math.sin((world.dayProgress - 0.55) * Math.PI * 2) * 0.24);
    if (night > 0.01) {
      ctx.fillStyle = `rgba(10, 22, 48, ${night.toFixed(3)})`;
      ctx.fillRect(mapLeft, mapTop, mapW, mapH);

      if (night > 0.04 && z >= 3) {
        const prevComp = ctx.globalCompositeOperation;
        ctx.globalCompositeOperation = 'lighter';
        const glowAlpha = Math.min(0.32, night * 1.35);
        for (const b of world.buildings) {
          if (b.tx < tx0 - 2 || b.tx > tx1 + 2 || b.ty < ty0 - 2 || b.ty > ty1 + 2) continue;
          if (b.type === 'mine' || b.type === 'farm') continue;
          const gx = offX + (b.tx + 0.5) * z;
          const gy = offY + (b.ty + 0.5) * z;
          const gr = (b.type === 'hall' ? 2.8 : b.type === 'campfire' || b.type === 'forge' ? 2.2 : 1.6) * z;
          const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
          grad.addColorStop(0, `rgba(255, 198, 92, ${glowAlpha.toFixed(3)})`);
          grad.addColorStop(1, 'rgba(255, 160, 48, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(gx, gy, gr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalCompositeOperation = prevComp;
      }
    }

    // Brush preview (hidden while Ctrl-panning or in non-brush tools)
    if (
      !opts.suppressBrush &&
      opts.hoverTile &&
      opts.activeTool !== 'inspect' &&
      opts.activeTool !== 'world_peace' &&
      opts.activeTool !== 'infinity_coin'
    ) {
      const hx = offX + (opts.hoverTile.x + 0.5) * z;
      const hy = offY + (opts.hoverTile.y + 0.5) * z;
      const single =
        opts.activeTool === 'spawn_champion' ||
        opts.activeTool === 'spawn_dragon' ||
        opts.activeTool === 'spawn_ufo' ||
        opts.activeTool === 'spark_war' ||
        opts.activeTool === 'rebellion_spark';
      ctx.strokeStyle = opts.activeTool === 'magnet' ? 'rgba(120, 220, 255, 0.92)' : 'rgba(255, 214, 102, 0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hx, hy, Math.max(4, (single ? 1 : opts.brushRadius + 0.4) * z), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Labels (screen space)
    this.drawLabels(ctx, world, offX, offY, z, viewW, viewH, opts);
  }

  private drawClouds(ctx: CanvasRenderingContext2D, world: PlanetWorld, offX: number, offY: number, z: number, viewW: number, viewH: number) {
    const zoomFade = Math.max(0.2, Math.min(1, 1.15 - (z - 10) / 38));
    const shadowDX = 2.5 * z;
    const shadowDY = 4 * z;
    ctx.imageSmoothingEnabled = true;

    const visible: Array<{ c: Cloud; s: CloudSprite; cx: number; cy: number; dw: number; dh: number; fade: number }> = [];
    for (const c of world.clouds) {
      const fade = Math.max(0, Math.min(1, (c.maxLife - c.life) / 160, c.life / 220));
      if (fade <= 0.01) continue;
      const s = this.getCloudSprite(c);
      const cx = offX + c.x * z;
      const cy = offY + c.y * z;
      const dw = s.wT * z;
      const dh = s.hT * z;
      if (cx + dw / 2 + shadowDX < 0 || cx - dw / 2 > viewW || cy + dh / 2 + shadowDY < 0 || cy - dh / 2 > viewH) continue;
      visible.push({ c, s, cx, cy, dw, dh, fade });
    }

    for (const v of visible) {
      ctx.globalAlpha = (v.c.kind === 'storm' ? 0.3 : 0.2) * v.fade;
      ctx.drawImage(v.s.shadow, v.cx - v.dw / 2 + shadowDX, v.cy - v.dh / 2 + shadowDY, v.dw, v.dh);
    }

    // Rain streaks falling onto the ground under the cloud
    ctx.lineCap = 'round';
    for (const v of visible) {
      if (v.c.kind === 'fair') continue;
      const n = Math.min(80, Math.round(v.c.radius * (v.c.kind === 'storm' ? 6 : 4) * v.fade));
      const len = Math.max(5, z * 0.9);
      ctx.strokeStyle = v.c.kind === 'storm' ? 'rgba(170, 195, 235, 0.55)' : 'rgba(195, 220, 255, 0.45)';
      ctx.lineWidth = Math.max(1, z * 0.07);
      ctx.globalAlpha = 1;
      ctx.beginPath();
      for (let k = 0; k < n; k++) {
        const ang = Math.random() * Math.PI * 2;
        const rr = Math.sqrt(Math.random());
        const gx = v.cx + shadowDX * 0.6 + Math.cos(ang) * rr * v.c.radius * 1.15 * z;
        const gy = v.cy + shadowDY * 0.6 + Math.sin(ang) * rr * v.c.radius * 0.5 * z;
        ctx.moveTo(gx + len * 0.35, gy - len);
        ctx.lineTo(gx, gy);
      }
      ctx.stroke();
    }

    for (const v of visible) {
      const base = v.c.kind === 'storm' ? 0.96 : 0.9;
      ctx.globalAlpha = base * v.fade * zoomFade;
      ctx.drawImage(v.s.body, v.cx - v.dw / 2, v.cy - v.dh / 2, v.dw, v.dh);
    }
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;

    // Drop sprites of vanished clouds occasionally
    if (this.frame % 120 === 0) {
      const alive = new Set(world.clouds.map((c) => c.id));
      for (const id of this.cloudSprites.keys()) if (!alive.has(id)) this.cloudSprites.delete(id);
    }
  }

  private drawLabels(
    ctx: CanvasRenderingContext2D,
    world: PlanetWorld,
    offX: number,
    offY: number,
    z: number,
    viewW: number,
    viewH: number,
    opts: RenderOptions
  ) {
    ctx.save();
    ctx.textAlign = 'center';

    if (opts.showKingdomBorders && z < 34) {
      // Draw active war fronts and alliance routes between capitals
      if (z < 20) {
        ctx.save();
        world.kingdoms.forEach((k) => {
          Object.entries(k.relations).forEach(([oidStr, rel]) => {
            const oid = Number(oidStr);
            if (oid <= k.id) return;
            const other = world.kingdoms.get(oid);
            if (!other) return;
            if (rel !== 'war' && rel !== 'alliance') return;

            const x1 = offX + k.capitalX * z;
            const y1 = offY + k.capitalY * z;
            const x2 = offX + other.capitalX * z;
            const y2 = offY + other.capitalY * z;

            ctx.beginPath();
            ctx.setLineDash(rel === 'war' ? [7, 5] : [4, 6]);
            ctx.lineDashOffset = rel === 'war' ? -(this.frame * 0.6) : 0;
            ctx.strokeStyle = rel === 'war' ? 'rgba(239, 100, 76, 0.72)' : 'rgba(106, 209, 138, 0.42)';
            ctx.lineWidth = rel === 'war' ? 2 : 1.2;
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();

            if (rel === 'war') {
              const mx = (x1 + x2) / 2;
              const my = (y1 + y2) / 2;
              ctx.setLineDash([]);
              ctx.fillStyle = 'rgba(28, 14, 14, 0.85)';
              ctx.beginPath();
              ctx.arc(mx, my, 10, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#ef644c';
              ctx.lineWidth = 1.2;
              ctx.stroke();
              ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
              ctx.fillStyle = '#ffd666';
              ctx.fillText('⚔', mx, my + 3.5);
            }
          });
        });
        ctx.restore();
      }

      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      world.kingdoms.forEach((k) => {
        const sx = offX + k.capitalX * z;
        const sy = offY + k.capitalY * z - Math.max(26, z * 2.4);
        if (sx < -80 || sx > viewW + 80 || sy < -40 || sy > viewH + 40) return;
        const atWar = Object.entries(k.relations).some(([oid, r]) => r === 'war' && world.kingdoms.has(Number(oid)));
        const label = `${atWar ? '⚔ ' : ''}${k.name} · ${k.population}`;
        const bw = ctx.measureText(label).width + 26;
        ctx.fillStyle = atWar ? 'rgba(34, 16, 18, 0.9)' : 'rgba(15, 22, 32, 0.84)';
        ctx.beginPath();
        ctx.roundRect(sx - bw / 2, sy - 11, bw, 22, 6);
        ctx.fill();
        ctx.strokeStyle = atWar ? 'rgba(239, 100, 76, 0.65)' : 'rgba(255, 245, 225, 0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = k.color;
        ctx.beginPath();
        ctx.arc(sx - bw / 2 + 10, sy, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f4efe4';
        ctx.fillText(label, sx + 5, sy + 4);
      });
    }

    // Individual names when zoomed in (always for favourites, kings & selected)
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    let budget = 160;
    for (const a of world.actors) {
      const isSel = a.id === opts.selectedActorId;
      const important = isSel || a.isFavorite || a.role === 'king' || a.species === 'dragon';
      if (!(isSel || (important && z >= 10) || (a.species === 'human' && z >= 24))) continue;
      const sx = offX + a.x * z;
      const sy = offY + a.y * z - (a.species === 'dragon' ? 3.4 : 1.25) * z - 8;
      if (sx < -50 || sx > viewW + 50 || sy < -20 || sy > viewH + 20) continue;
      if (budget-- <= 0) break;
      const text = a.role === 'king' ? `♛ ${a.name}` : a.isFavorite ? `★ ${a.name}` : a.name;
      const tw = ctx.measureText(text).width + 10;
      ctx.fillStyle = isSel ? 'rgba(240, 180, 76, 0.92)' : 'rgba(12, 18, 28, 0.72)';
      ctx.beginPath();
      ctx.roundRect(sx - tw / 2, sy - 9, tw, 16, 4);
      ctx.fill();
      ctx.fillStyle = isSel ? '#141a22' : '#f4efe4';
      ctx.fillText(text, sx, sy + 3);

      if (isSel) {
        const bw = 34;
        const pct = Math.max(0, Math.min(1, a.hp / a.maxHp));
        ctx.fillStyle = 'rgba(12, 18, 28, 0.8)';
        ctx.fillRect(sx - bw / 2, sy + 9, bw, 4);
        ctx.fillStyle = pct > 0.5 ? '#5fce8a' : pct > 0.25 ? '#f0b44c' : '#e86852';
        ctx.fillRect(sx - bw / 2, sy + 9, bw * pct, 4);
      }
    }
    ctx.restore();
  }

  // ---------------- Detailed plants & resources ----------------
  private drawDetailedResource(
    ctx: CanvasRenderingContext2D,
    world: PlanetWorld,
    tx: number,
    ty: number,
    i: number,
    bx: number,
    by: number,
    u: number,
    tick: number
  ) {
    const res = world.resources[i];
    const t = world.terrain[i];
    const hv = hash2(tx, ty);
    const jx = ((hv & 3) - 1.5) * 0.35;
    const shadow = (cx: number, cy: number, rx: number, ry: number) => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    if (res === ResourceType.Tree) {
      const kind = treeKindForTerrain(t);
      const amount = world.resourceAmount[i];
      const s = 0.78 + Math.min(6, amount) * 0.06 + ((hv >>> 4) & 3) * 0.03;
      const uu = u * s;
      const ox = bx + 4 * u - 4 * uu + jx * u;
      const oy = by + 8 * u - 8 * uu;
      const R = (x: number, y: number, w: number, h: number, c: string) => {
        ctx.fillStyle = c;
        ctx.fillRect(ox + x * uu, oy + y * uu, w * uu, h * uu);
      };
      shadow(bx + 4 * u + jx * u, by + 7.4 * u, 2.9 * uu, 0.9 * uu);

      if (kind === 'pine') {
        const snowy = t === Terrain.Snow || t === Terrain.Tundra;
        R(3.6, 6, 0.8, 2, '#4d3320');
        R(0.8, 4.4, 6.4, 1.9, '#22503a');
        R(1.4, 2.8, 5.2, 1.9, '#24533a');
        R(2.2, 1.3, 3.6, 1.8, '#285c40');
        R(3, 0, 2, 1.6, '#2c6444');
        R(0.8, 4.4, 2.8, 1.2, '#33704c');
        R(1.4, 2.8, 2.2, 1.1, '#33704c');
        R(2.2, 1.3, 1.6, 1, '#3a7a52');
        if (snowy) {
          R(3, 0, 2, 0.5, '#f4f8fb');
          R(2.2, 1.3, 3.6, 0.45, '#eef4f8');
          R(1.4, 2.8, 5.2, 0.45, '#eef4f8');
          R(0.8, 4.4, 6.4, 0.45, '#e6eef4');
        }
      } else if (kind === 'palm') {
        R(4, 3, 1, 1.6, '#8a6239');
        R(4.4, 4.5, 1, 1.6, '#7d5732');
        R(4.8, 6, 1, 2, '#8a6239');
        R(1, 1.6, 3.4, 0.9, '#3d8d45');
        R(5.2, 1.6, 3, 0.9, '#3d8d45');
        R(2.6, 0.6, 3.6, 0.9, '#4fa553');
        R(1, 2.4, 1, 1, '#3d8d45');
        R(7.2, 2.4, 1, 1, '#3d8d45');
        R(4.2, 2.3, 0.8, 0.8, '#6b4423');
        R(5, 2.5, 0.8, 0.8, '#5c3a1e');
      } else if (kind === 'cactus') {
        R(3.3, 1.5, 1.6, 6.5, '#4c9a4f');
        R(3.5, 1.8, 0.5, 6, '#6cc070');
        R(1.6, 3.2, 0.9, 2.4, '#4c9a4f');
        R(1.6, 5, 1.8, 0.9, '#4c9a4f');
        R(5.8, 2.4, 0.9, 2.2, '#4c9a4f');
        R(4.9, 4.2, 1.8, 0.9, '#4c9a4f');
        if (hv % 4 === 0) R(3.6, 1, 1, 0.7, '#f07c9c');
      } else if (kind === 'enchanted') {
        R(3.4, 4.4, 1.2, 3.4, '#8f7d6a');
        R(0.6, 1.6, 6.8, 3.2, '#2ec296');
        R(1.4, 0.4, 5.2, 2.2, '#6df2c4');
        R(2.2, 1.2, 1.2, 1, '#fff099');
        R(4.8, 2.4, 1, 0.9, '#99f6ff');
      } else if (kind === 'corrupted') {
        R(3.4, 3, 1.2, 4.8, '#362e3d');
        R(1.4, 2.2, 2.2, 0.9, '#443a4f');
        R(4.4, 1.6, 2.2, 0.9, '#443a4f');
        R(2.2, 1, 1, 1.4, '#52465e');
        R(5.4, 0.8, 1, 1.2, '#52465e');
      } else if (kind === 'mushroom') {
        R(3, 4.2, 2, 3.6, '#ece4d0');
        R(3.4, 4.4, 0.6, 3.2, '#ffffff');
        R(0.6, 2, 6.8, 2.6, '#d94545');
        R(1.6, 1, 4.8, 1.4, '#eb5b5b');
        R(1.6, 2.4, 1, 1, '#ffffff');
        R(4.8, 2.2, 1.1, 1, '#ffffff');
        R(3.4, 1.4, 0.9, 0.9, '#ffffff');
      } else if (kind === 'infernal') {
        R(3.4, 4.5, 1.2, 3.2, '#2b2323');
        R(0.8, 1.8, 6.4, 2.8, '#b83820');
        R(1.6, 0.6, 4.8, 2, '#f06a29');
        R(2.8, 1.2, 2, 1, '#ffd24c');
      } else if (kind === 'jungle') {
        R(3.3, 4, 1.4, 3.8, '#543822');
        R(0.2, 1.6, 7.6, 2.8, '#1b6332');
        R(0.8, 0.4, 6.4, 2.2, '#2d8a45');
        R(2, 0.8, 2.6, 1.1, '#4db05b');
      } else {
        const pal = OAK_PALETTES[hv % OAK_PALETTES.length];
        R(3.5, 4.5, 1, 3, '#5a3b22');
        R(4, 4.5, 0.5, 3, '#4a301b');
        R(0.5, 2, 7, 2.4, pal[0]);
        R(1, 1.2, 6, 3.6, pal[0]);
        R(1.8, 0.2, 4.4, 2, pal[1]);
        R(1.2, 1.6, 2.6, 1.4, pal[1]);
        R(2.3, 0.6, 1.6, 1, pal[2]);
        R(1.6, 2, 1, 0.8, pal[2]);
        if (world.terrain[i] === Terrain.ForestFloor && hv % 7 === 0) {
          R(5.2, 2.4, 0.7, 0.7, '#e84855'); // forest fruit
        }
      }
      return;
    }

    const R = (x: number, y: number, w: number, h: number, c: string) => {
      ctx.fillStyle = c;
      ctx.fillRect(bx + (x + jx) * u, by + y * u, w * u, h * u);
    };

    switch (res) {
      case ResourceType.Berry: {
        shadow(bx + 4 * u, by + 7 * u, 3 * u, 0.8 * u);
        R(1, 3.5, 6, 3.5, '#2f6e3a');
        R(1.6, 2.8, 4.8, 1.6, '#3f8a4a');
        R(2.2, 3.2, 1.4, 0.8, '#58a25c');
        R(2, 4, 1, 1, '#e2444f');
        R(4.5, 3.4, 1, 1, '#e2444f');
        R(5, 5.2, 1, 1, '#c93441');
        R(3, 5.6, 1, 1, '#e2444f');
        R(2.2, 4.1, 0.4, 0.4, '#ffb3b8');
        R(4.7, 3.5, 0.4, 0.4, '#ffb3b8');
        break;
      }
      case ResourceType.Wheat: {
        for (let k = 0; k < 5; k++) {
          const sway = Math.sin(tick * 0.05 + tx * 0.7 + k) * 0.4;
          R(1 + k * 1.4 + sway * 0.5, 3, 0.4, 5, '#c9a640');
          R(0.8 + k * 1.4 + sway, 1.4, 0.9, 1.9, '#ecc75a');
        }
        break;
      }
      case ResourceType.Stone:
      case ResourceType.Iron:
      case ResourceType.Gold: {
        shadow(bx + 4 * u, by + 7.2 * u, 3.2 * u, 0.8 * u);
        const baseC = res === ResourceType.Stone ? '#8c939a' : res === ResourceType.Iron ? '#6b7077' : '#77726a';
        const topC = res === ResourceType.Stone ? '#a8b0b6' : res === ResourceType.Iron ? '#868b92' : '#928c82';
        R(1.2, 4, 5.6, 3, baseC);
        R(2, 3.2, 3.6, 1.2, topC);
        R(5, 4.6, 2, 2.4, baseC);
        R(2.4, 3.4, 1.4, 0.5, '#cfd6db');
        if (res === ResourceType.Iron) {
          R(2.4, 4.4, 1.2, 1, '#d9895a');
          R(4.4, 5.3, 1, 0.8, '#c4744a');
          R(5.6, 4.9, 0.8, 0.7, '#d9895a');
        } else if (res === ResourceType.Gold) {
          const glint = (tick + tx * 13) % 50 < 6;
          R(2.4, 4.4, 1.2, 1, glint ? '#fff3b0' : '#ffd34d');
          R(4.4, 5.3, 1, 0.8, '#f2c13a');
          R(5.6, 4.9, 0.8, 0.7, '#ffd34d');
        }
        break;
      }
      case ResourceType.AstralOre: {
        const pulse = 0.14 + Math.sin(tick * 0.08 + tx) * 0.06;
        ctx.fillStyle = `rgba(102, 247, 255, ${pulse.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(bx + 4 * u, by + 5 * u, 4 * u, 0, Math.PI * 2);
        ctx.fill();
        R(1.2, 5.6, 5.6, 1.6, '#3c4f66');
        R(2.6, 2, 1.4, 4.4, '#5fe8ff');
        R(4.2, 3, 1.2, 3.4, '#9af3ff');
        R(1.6, 4, 1, 2.2, '#3fc0e0');
        R(2.8, 2.2, 0.4, 2, '#e6fdff');
        break;
      }
    }
  }

  // ---------------- Buildings ----------------
  private drawBuilding(ctx: CanvasRenderingContext2D, b: Building, world: PlanetWorld, bx: number, by: number, u: number, tick: number) {
    const k = world.kingdoms.get(b.kingdomId)?.color ?? '#d9a74a';
    const R = (x: number, y: number, w: number, h: number, c: string) => {
      ctx.fillStyle = c;
      ctx.fillRect(bx + x * u, by + y * u, w * u, h * u);
    };
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(bx + 4 * u, by + 7.6 * u, (b.type === 'hall' ? 7 : 4.2) * u, 1.1 * u, 0, 0, Math.PI * 2);
    ctx.fill();

    switch (b.type) {
      case 'campfire': {
        const f = (tick >> 2) % 2;
        R(1.5, 6, 5, 1.2, '#5c3b23');
        R(2.2, 5.4, 3.6, 0.8, '#6e4a2c');
        R(2.8, 3.2 + f * 0.4, 2.4, 2.6, '#ff7b29');
        R(3.3, 2.2 + f * 0.6, 1.4, 2, '#ffd24c');
        R(0.6, 5.6, 1, 1, '#8a8f96');
        R(6.4, 5.6, 1, 1, '#8a8f96');
        break;
      }
      case 'hut': {
        R(1, 3.6, 6, 4, '#8a5d3a');
        R(1, 3.6, 6, 0.5, '#6e4a2c');
        R(3.4, 5, 1.4, 2.6, '#3b2616');
        R(0, 2.6, 8, 1.4, '#c99b53');
        R(1, 1.5, 6, 1.3, '#d9ae64');
        R(2.5, 0.6, 3, 1.1, '#e3bd74');
        R(3.6, -1.2, 0.4, 1.9, '#5c3b23');
        R(4, -1.2, 1.4, 0.9, k);
        break;
      }
      case 'house': {
        R(0.8, 3.2, 6.4, 4.6, '#c3c7cc');
        R(0.8, 6.8, 6.4, 1, '#a3a8ae');
        R(1.8, 4.4, 1.2, 1.2, '#ffd98a');
        R(5, 4.4, 1.2, 1.2, '#ffd98a');
        R(3.4, 5.4, 1.2, 2.4, '#5a3b22');
        R(0, 1.8, 8, 1.6, k);
        R(1, 0.8, 6, 1.2, k);
        R(1, 0.8, 6, 0.4, 'rgba(255,255,255,0.25)');
        R(5.6, -0.4, 1, 1.6, '#7a7f86');
        break;
      }
      case 'hall': {
        R(-2, 1.2, 12, 6.6, '#d7dbe0');
        R(-2, 6.8, 12, 1, '#b3b8be');
        for (let c = 0; c < 4; c++) R(-1.2 + c * 2.8, 2.4, 1, 4.6, '#b8bcc2');
        R(3.2, 4.4, 1.6, 3.4, '#5a3b22');
        R(-3, -0.6, 14, 1.8, k);
        R(-1.6, -1.8, 11.2, 1.4, k);
        R(0.4, -2.8, 7.2, 1.2, k);
        R(3.6, -5, 0.4, 2.4, '#5c3b23');
        R(4, -5, 2, 1.2, '#ffd24c');
        break;
      }
      case 'farm': {
        R(2.4, 2, 3.2, 5.8, '#a77a4f');
        R(2.4, 2, 3.2, 0.6, '#8a6240');
        R(3.4, 5.6, 1.2, 2.2, '#3b2616');
        R(2, 1.2, 4, 1, '#7a5233');
        ctx.save();
        ctx.translate(bx + 4 * u, by + 2 * u);
        ctx.rotate(tick * 0.04);
        ctx.fillStyle = '#efe9dc';
        for (let blade = 0; blade < 4; blade++) {
          ctx.rotate(Math.PI / 2);
          ctx.fillRect(-0.4 * u, 0, 0.8 * u, 4 * u);
          ctx.fillRect(0.4 * u, 1 * u, 0.9 * u, 3 * u);
        }
        ctx.restore();
        break;
      }
      case 'mine': {
        R(0, 2.4, 8, 5.4, '#6a7077');
        R(1, 1.2, 6, 1.6, '#7d848b');
        R(2.6, 4, 2.8, 3.8, '#15191e');
        R(2.3, 3.6, 3.4, 0.6, '#8a5d3a');
        R(2.3, 3.6, 0.6, 4.2, '#8a5d3a');
        R(5.1, 3.6, 0.6, 4.2, '#8a5d3a');
        R(6, 6.4, 2, 1.2, '#5a3b22');
        R(6.2, 6, 1.6, 0.6, '#9aa0a8');
        break;
      }
      case 'forge': {
        R(0.6, 3, 6.8, 4.8, '#4f545b');
        R(0.6, 3, 6.8, 0.6, '#3c4046');
        R(5, 0, 1.4, 3.2, '#3c4046');
        R(2, 5, 2.4, 1.6, (tick >> 2) % 2 ? '#ff6a2b' : '#ffa040');
        R(1, 6.8, 2, 0.8, '#2b2e33');
        const puff = (tick * 0.05) % 3;
        ctx.fillStyle = 'rgba(180, 180, 180, 0.35)';
        ctx.beginPath();
        ctx.arc(bx + 5.7 * u, by + (-0.5 - puff) * u, (0.6 + puff * 0.35) * u, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'watchtower': {
        R(1.6, 0, 4.8, 7.8, '#9aa0a8');
        R(1.6, 2, 4.8, 0.3, '#868c94');
        R(1.6, 4.4, 4.8, 0.3, '#868c94');
        R(3.4, 5.2, 1.2, 2.6, '#3b2616');
        R(3.6, 1.6, 0.8, 1.2, '#1c2026');
        R(0.8, -1.4, 6.4, 1.6, '#b5bbc2');
        R(0.8, -2.2, 1.2, 0.8, '#b5bbc2');
        R(3.4, -2.2, 1.2, 0.8, '#b5bbc2');
        R(6, -2.2, 1.2, 0.8, '#b5bbc2');
        R(3.7, -4.6, 0.4, 2.4, '#5c3b23');
        R(4.1, -4.6, 1.8, 1, k);
        break;
      }
      case 'dock': {
        R(-1, 3, 10, 2.4, '#8c5e38');
        for (let p = 0; p < 5; p++) R(-1 + p * 2, 3, 0.2, 2.4, '#6e4a2c');
        R(-0.8, 5.4, 0.6, 2, '#5c3b23');
        R(7.8, 5.4, 0.6, 2, '#5c3b23');
        R(2, 6.2, 4.4, 1.2, '#6b4226');
        R(4, 3.6, 0.4, 2.8, '#5c3b23');
        R(4.4, 3.8, 1.8, 2, '#f5f2eb');
        R(4.4, 3.8, 1.8, 0.5, k);
        break;
      }
    }

    if (b.hp < b.maxHp * 0.6) {
      ctx.fillStyle = 'rgba(40, 40, 40, 0.35)';
      ctx.fillRect(bx + 1 * u, by + 2 * u, 6 * u, 5 * u);
    }
  }

  // ---------------- Creatures ----------------
  private drawActor(
    ctx: CanvasRenderingContext2D,
    a: Actor,
    world: PlanetWorld,
    sx: number,
    sy: number,
    z: number,
    u: number,
    tick: number,
    selected: boolean
  ) {
    if (selected || a.isFavorite) {
      ctx.strokeStyle = selected ? '#ffffff' : '#ffd666';
      ctx.lineWidth = selected ? 1.6 : 1;
      ctx.beginPath();
      ctx.ellipse(sx, sy, Math.max(4, 3 * u), Math.max(2, 1.3 * u), 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Overview LOD: tiny pixel markers
    if (z < 9) {
      const s = Math.max(1.6, z * 0.42);
      let c = '#c7b293';
      if (isCivilizedSpecies(a.species)) {
        c = a.kingdomId > 0 ? world.kingdoms.get(a.kingdomId)?.color ?? '#c7b293' : a.species === 'orc' ? '#72a852' : '#e9dcc4';
        if (a.onBoat) c = '#f5f2eb';
      } else if (a.species === 'sheep') c = '#f2f0e8';
      else if (a.species === 'deer') c = '#b07a45';
      else if (a.species === 'wolf') c = '#7a808a';
      else if (a.species === 'bear') c = '#6b4a2f';
      else if (a.species === 'fish') c = 'rgba(255, 170, 90, 0.7)';
      else if (a.species === 'zombie') c = '#88c440';
      else if (a.species === 'skeleton') c = '#e8e8e0';
      else if (a.species === 'demon') c = '#ff442b';
      else if (a.species === 'mage') c = '#8ceeff';
      else if (a.species === 'dragon') c = '#e8452f';
      else if (a.species === 'ufo') c = '#66ffaa';
      const sz =
        a.species === 'dragon' || a.species === 'ufo'
          ? s * 2.4
          : a.species === 'bear' || a.species === 'demon'
          ? s * 1.35
          : a.species === 'fish'
          ? s * 0.7
          : s;
      ctx.fillStyle = c;
      ctx.fillRect(sx - sz / 2, sy - sz, sz, sz);
      return;
    }

    const f = a.vx < -0.001 ? -1 : 1;
    const moving = Math.abs(a.vx) + Math.abs(a.vy) > 0.01;
    const phase = Math.floor((tick + a.id * 7) / 6) % 2;
    let uu = u;
    const R = (gx: number, gy: number, gw: number, gh: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(sx + (f > 0 ? gx : -gx - gw) * uu, sy + gy * uu, gw * uu, gh * uu);
    };
    const shadow = (rx: number, ry: number, dy = 0) => {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + dy * uu, rx * uu, ry * uu, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    switch (a.species) {
      case 'sheep': {
        shadow(2.4, 0.7);
        const leg = moving && phase ? 0.4 : 0;
        R(-1.6, -1, 0.6, 1 - leg, '#3b3530');
        R(1, -1, 0.6, 1 - (moving && !phase ? 0.4 : 0), '#3b3530');
        R(-2.2, -3.4, 4.4, 2.6, '#ece9df');
        R(-1.8, -3.9, 3.6, 0.9, '#ffffff');
        R(-2.4, -2.8, 0.6, 1.4, '#f6f3ea');
        R(2, -3.6, 1.4, 1.5, '#3b3530');
        R(2.8, -3.2, 0.3, 0.3, '#ffffff');
        return;
      }
      case 'deer': {
        shadow(2.6, 0.7);
        const l1 = moving && phase ? 0.5 : 0;
        const l2 = moving && !phase ? 0.5 : 0;
        R(-2, -1.9, 0.45, 1.9 - l1, '#6b4426');
        R(-1, -1.9, 0.45, 1.9 - l2, '#6b4426');
        R(0.7, -1.9, 0.45, 1.9 - l2, '#6b4426');
        R(1.5, -1.9, 0.45, 1.9 - l1, '#6b4426');
        R(-2.4, -3.8, 4.4, 2, '#a86f3e');
        R(-2, -2.2, 3.6, 0.5, '#d9b38a');
        R(1.4, -5.2, 1, 2, '#a86f3e');
        R(1.8, -5.9, 1.8, 1.2, '#a86f3e');
        R(3.2, -5.5, 0.5, 0.5, '#2a1d14');
        R(-2.9, -3.8, 0.7, 0.7, '#f5efe4');
        if (a.sex === 'M') {
          R(1.9, -7.4, 0.3, 1.5, '#e3d2b4');
          R(1.3, -7.2, 0.9, 0.3, '#e3d2b4');
          R(2.7, -7.6, 0.3, 1.7, '#e3d2b4');
          R(2.7, -7.6, 1, 0.3, '#e3d2b4');
        }
        return;
      }
      case 'wolf': {
        shadow(2.6, 0.7);
        const l1 = moving && phase ? 0.4 : 0;
        R(-2, -1.5, 0.6, 1.5 - l1, '#4c5158');
        R(1.2, -1.5, 0.6, 1.5 - (moving && !phase ? 0.4 : 0), '#4c5158');
        R(-2.4, -3.2, 4.2, 1.9, '#6c727c');
        R(-2.2, -3.6, 3.6, 0.6, '#545a63');
        R(1.6, -4, 1.6, 1.5, '#6c727c');
        R(3, -3.4, 0.9, 0.6, '#585e67');
        R(1.8, -4.6, 0.5, 0.7, '#545a63');
        R(2.6, -3.7, 0.4, 0.3, '#ffd24c');
        R(-3.7, -3.6, 1.4, 0.6, '#6c727c');
        return;
      }
      case 'bear': {
        uu = u * 1.15;
        shadow(3.4, 0.9);
        const l1 = moving && phase ? 0.4 : 0;
        R(-2.6, -1.5, 1.2, 1.5 - l1, '#523822');
        R(1.2, -1.5, 1.2, 1.5 - (moving && !phase ? 0.4 : 0), '#523822');
        R(-3, -4.6, 5.6, 3.4, '#6b4a2f');
        R(-2.6, -5, 4.2, 0.8, '#7d5838');
        R(2.2, -5, 2.2, 2.1, '#6b4a2f');
        R(2.4, -5.6, 0.7, 0.7, '#523822');
        R(3.6, -5.6, 0.7, 0.7, '#523822');
        R(4.2, -4.2, 0.7, 0.9, '#c9a27a');
        R(3.4, -4.6, 0.4, 0.4, '#1b1410');
        return;
      }
      case 'fish': {
        const wig = Math.sin(tick * 0.3 + a.id) * 0.4;
        const col = a.id % 3 === 0 ? '#6fb6ff' : a.id % 3 === 1 ? '#ffa65a' : '#f2d05c';
        ctx.globalAlpha = 0.9;
        R(-1.2, -0.7, 2.4, 1.3, col);
        R(-2.1, -0.9 + wig, 0.9, 1.7, col);
        R(0.7, -0.5, 0.35, 0.35, '#1b1b1b');
        R(-0.6, -0.9, 1.2, 0.3, 'rgba(255,255,255,0.5)');
        ctx.globalAlpha = 1;
        return;
      }
      case 'ufo': {
        uu = u * 1.6;
        shadow(3.4, 1, 0.4);
        const lift = -4.2 + Math.sin(tick * 0.1 + a.id) * 0.4;
        const Rl = (gx: number, gy: number, gw: number, gh: number, c: string) => R(gx, gy + lift, gw, gh, c);
        Rl(-3.6, -1.4, 7.2, 1.6, '#7b8794');
        Rl(-2.8, -2, 5.6, 0.8, '#a6b2bf');
        Rl(-1.6, -3.4, 3.2, 1.6, '#66f7ff');
        Rl(-0.8, -3.1, 1.2, 0.6, '#d9fdff');
        const blink = Math.floor(tick / 6) % 2 === 0;
        Rl(-2.8, -0.8, 0.8, 0.6, blink ? '#66ff99' : '#ffd666');
        Rl(0, -0.8, 0.8, 0.6, blink ? '#ffd666' : '#66ff99');
        Rl(2, -0.8, 0.8, 0.6, blink ? '#66ff99' : '#ffd666');
        return;
      }
      case 'dragon': {
        uu = u * 2.1;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 0.4 * uu, 4 * uu, 1 * uu, 0, 0, Math.PI * 2);
        ctx.fill();
        const lift = -3 + Math.sin(tick * 0.08 + a.id) * 0.4;
        const wingUp = Math.floor(tick / 7) % 2 === 0;
        const Rl = (gx: number, gy: number, gw: number, gh: number, c: string) => R(gx, gy + lift, gw, gh, c);
        Rl(-6, -3.4, 3, 0.8, '#b02b22');
        Rl(-7, -3.8, 1.2, 0.8, '#ff773d');
        Rl(-3, -4, 6, 2.6, '#c9342a');
        Rl(-2.6, -1.8, 5, 0.8, '#ff8a4a');
        Rl(3, -5.6, 1.4, 2.2, '#c9342a');
        Rl(3.6, -6.4, 2.6, 1.6, '#c9342a');
        Rl(5.4, -5.8, 1, 0.6, '#ff8a4a');
        Rl(4.8, -6.1, 0.5, 0.4, '#ffd666');
        Rl(4, -7.2, 0.4, 0.9, '#f2e3c4');
        if (wingUp) {
          Rl(-2, -9, 4.4, 5, '#ff773d');
          Rl(-1.4, -8.4, 3.2, 4, '#e2552f');
        } else {
          Rl(-2.4, -2, 5, 3, '#ff773d');
          Rl(-1.8, -1.6, 3.8, 2.2, '#e2552f');
        }
        return;
      }
      case 'skeleton': {
        shadow(2, 0.6);
        const l1 = moving && phase ? 0.5 : 0;
        R(-1.1, -2.2, 0.6, 2.2 - l1, '#dedcd2');
        R(0.5, -2.2, 0.6, 2.2 - (moving && !phase ? 0.5 : 0), '#dedcd2');
        R(-1.2, -5, 2.4, 2.6, '#eae8de');
        R(-0.7, -4.4, 1.4, 0.5, '#2b2d30');
        R(-0.7, -3.5, 1.4, 0.5, '#2b2d30');
        R(-1.2, -7.3, 2.4, 2.2, '#f5f4ec');
        R(0.3, -6.5, 0.6, 0.6, '#141518');
        R(1.8, -6.6, 0.5, 3.2, '#b0b8c0');
        return;
      }
      case 'demon': {
        uu = u * 1.15;
        shadow(2.4, 0.7);
        const l1 = moving && phase ? 0.5 : 0;
        R(-1.4, -2.4, 1, 2.4 - l1, '#7a1c1c');
        R(0.4, -2.4, 1, 2.4 - (moving && !phase ? 0.5 : 0), '#7a1c1c');
        R(-1.8, -5.4, 3.6, 3.2, '#c92e24');
        R(-1.3, -7.7, 2.6, 2.4, '#d93829');
        R(-1.6, -8.8, 0.6, 1.2, '#241a1a');
        R(1.0, -8.8, 0.6, 1.2, '#241a1a');
        R(0.5, -6.9, 0.5, 0.5, '#ffd24c');
        R(2.1, -7.2, 0.6, 3.8, '#ff8a3d');
        return;
      }
      case 'mage': {
        shadow(2.2, 0.7);
        R(-1.8, -5.2, 3.6, 5.2, '#f2f5fa');
        R(-1.8, -5.2, 3.6, 0.7, '#ffd666');
        R(-1.1, -7.4, 2.2, 2.2, '#f2cfb6');
        R(-1.8, -8.0, 3.6, 0.8, '#d9e8f5');
        R(-1.0, -9.8, 2.0, 1.8, '#d9e8f5');
        R(2.0, -8.4, 0.5, 7.6, '#7a5230');
        R(1.7, -9.2, 1.1, 1.1, '#66f7ff');
        return;
      }
    }

    // Boats (civilized races on water)
    if (a.onBoat) {
      const bob = Math.sin(tick * 0.12 + a.id) * 0.25;
      const kc = world.kingdoms.get(a.kingdomId)?.color ?? '#d9a74a';
      R(-3.6, -1 + bob, 7.2, 1.6, '#7a4b2a');
      R(-3, -0.2 + bob, 6, 0.8, '#5c3720');
      R(-0.2, -6.2 + bob, 0.4, 5.4, '#5c3b23');
      R(0.2, -6 + bob, 2.8, 3.8, '#f5f2eb');
      R(0.2, -4.8 + bob, 2.8, 0.8, kc);
      R(-2, -2.6 + bob, 1.3, 1.3, a.skinTone);
      return;
    }

    // Civilized races (Human, Elf, Orc, Dwarf) & Zombies
    const isZombie = a.species === 'zombie';
    const isDwarf = a.species === 'dwarf';
    const isOrc = a.species === 'orc';
    const isElf = a.species === 'elf';

    let scale = a.traits.includes('giant') ? 1.3 : a.age < 14 && !isZombie ? 0.72 : 1;
    if (isOrc) scale *= 1.12;
    if (isDwarf) scale *= 0.86;
    uu = u * scale * 0.95;

    const tunic = isZombie ? '#4a5a44' : a.kingdomId > 0 ? world.kingdoms.get(a.kingdomId)?.color ?? '#9da8b3' : '#c7b293';
    const skin = isZombie || a.traits.includes('infected') ? '#8ec452' : a.skinTone;

    // Status Auras (Blessed, Shielded, Madness)
    if (a.traits.includes('blessed')) {
      ctx.fillStyle = 'rgba(255, 214, 102, 0.22)';
      ctx.beginPath();
      ctx.arc(sx, sy - 4 * uu, 4.6 * uu, 0, Math.PI * 2);
      ctx.fill();
    }
    if (a.traits.includes('shielded')) {
      ctx.strokeStyle = 'rgba(120, 213, 255, 0.85)';
      ctx.lineWidth = Math.max(1, 0.4 * uu);
      ctx.beginPath();
      ctx.arc(sx, sy - 4 * uu, 4.4 * uu, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (a.traits.includes('madness')) {
      ctx.fillStyle = 'rgba(255, 64, 100, 0.25)';
      ctx.beginPath();
      ctx.arc(sx, sy - 4 * uu, 4.2 * uu, 0, Math.PI * 2);
      ctx.fill();
    }

    shadow(2.1, 0.7);

    const l1 = moving && phase ? 0.6 : 0;
    const l2 = moving && !phase ? 0.6 : 0;
    R(-1.2, -2.3, 0.95, 2.3 - l1, isZombie ? '#2f3a2c' : '#3d3a4a');
    R(0.25, -2.3, 0.95, 2.3 - l2, isZombie ? '#2f3a2c' : '#3d3a4a');
    R(-1.6, -5, 3.2, 3, tunic);
    R(-1.6, -2.6, 3.2, 0.45, '#4a3420');
    R(-1.6, -5, 3.2, 0.5, 'rgba(255,255,255,0.18)');
    if (isZombie) {
      R(1.4, -4.6, 2, 0.7, skin);
      R(1.2, -3.8, 2, 0.6, skin);
    } else {
      R(-2.25, -4.8 + (moving && phase ? 0.3 : 0), 0.7, 2.3, skin);
      R(1.55, -4.8 + (moving && !phase ? 0.3 : 0), 0.7, 2.3, skin);
    }
    R(-1.2, -7.3, 2.4, 2.3, skin);
    R(0.55, -6.5, 0.4, 0.45, isOrc ? '#ff5c47' : '#1b1b1b');

    // Race-distinct facial features
    if (isElf) {
      R(-1.8, -6.6, 0.6, 0.5, skin); // Pointed elf ear
    } else if (isOrc) {
      R(0.7, -5.6, 0.4, 0.6, '#f2efe4'); // Orc tusk
    } else if (isDwarf) {
      R(-1.1, -5.6, 2.3, 1.6, a.hairColor); // Thick dwarven beard
    }

    if (!isZombie) {
      R(-1.3, -7.75, 2.6, 0.85, a.hairColor);
      R(-1.3, -7.3, 0.7, a.sex === 'F' || isElf ? 2.6 : 1.1, a.hairColor);
    }
    if (a.role === 'king') {
      R(-1.35, -8.75, 2.7, 1.05, '#ffd24c');
      R(-1.35, -9.3, 0.5, 0.6, '#ffd24c');
      R(-0.25, -9.4, 0.5, 0.7, '#ffd24c');
      R(0.85, -9.3, 0.5, 0.6, '#ffd24c');
      R(-0.15, -8.5, 0.3, 0.3, '#e84855');
    }
    if (a.weaponTier > 0 && !isZombie) {
      if (a.weaponTier === 1) {
        R(2.15, -8, 0.4, 5.6, '#8c5e38');
        R(2.05, -8.6, 0.6, 0.8, '#b8bfc4');
      } else {
        const blade = a.weaponTier === 4 ? '#66f7ff' : a.weaponTier === 3 ? '#dfe6ed' : '#9ea4ab';
        R(2.1, -6.8, 0.5, 3.4, blade);
        R(1.75, -3.6, 1.2, 0.45, '#5a3b22');
        if (a.weaponTier === 4) {
          ctx.fillStyle = 'rgba(102, 247, 255, 0.25)';
          ctx.beginPath();
          ctx.arc(sx + f * 2.35 * uu, sy - 5 * uu, 1.6 * uu, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Combat spark & crisp mini HP bar for wounded/fighting units
    if (a.task === 'fighting' && (tick + a.id) % 10 < 4) {
      ctx.fillStyle = '#fff3b0';
      ctx.fillRect(sx + f * 2.4 * uu, sy - 5.2 * uu, 1.4 * uu, 0.5 * uu);
      ctx.fillRect(sx + f * 2.8 * uu, sy - 5.6 * uu, 0.5 * uu, 1.4 * uu);
    }
    if ((a.hp < a.maxHp * 0.95 || a.task === 'fighting') && z >= 10) {
      const bw = 4.6 * uu;
      const bh = Math.max(1.5, 0.75 * uu);
      const bx = sx - bw / 2;
      const by = sy - (a.role === 'king' ? 10.8 : 9.4) * uu;
      const pct = Math.max(0, Math.min(1, a.hp / a.maxHp));
      ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
      ctx.fillRect(bx - 0.5, by - 0.5, bw + 1, bh + 1);
      ctx.fillStyle = pct > 0.5 ? '#66e078' : pct > 0.25 ? '#f5c242' : '#ff5252';
      ctx.fillRect(bx, by, bw * pct, bh);
    }
  }

  // ---------------- Minimap & thumbnails ----------------
  public renderMinimap(
    ctx: CanvasRenderingContext2D,
    mw: number,
    mh: number,
    world: PlanetWorld,
    cam: CameraState,
    viewW: number,
    viewH: number
  ) {
    if (this.minimapDirty || this.frame % 90 === 0) {
      if (this.minimapCache.width !== mw || this.minimapCache.height !== mh) {
        this.minimapCache.width = mw;
        this.minimapCache.height = mh;
      }
      this.minimapCacheCtx.clearRect(0, 0, mw, mh);
      this.minimapCacheCtx.drawImage(this.floraCanvas, 0, 0, mw, mh);
      this.minimapDirty = false;
    }

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.minimapCache, 0, 0, mw, mh);
    const sx = mw / world.width;
    const sy = mh / world.height;

    world.kingdoms.forEach((k) => {
      ctx.fillStyle = k.color;
      ctx.beginPath();
      ctx.arc(k.capitalX * sx, k.capitalY * sy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    const vw = viewW / cam.zoom;
    const vh = viewH / cam.zoom;
    const rx = (cam.x - vw / 2) * sx;
    const ry = (cam.y - vh / 2) * sy;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(rx, ry, vw * sx, vh * sy);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(rx, ry, vw * sx, vh * sy);
  }

  public makeThumbnail(world: PlanetWorld, width = 168): string {
    this.sync(world, this.bordersShown ?? true);
    const height = Math.round((width * world.height) / world.width);
    const [c, cctx] = makeCanvas(width, height);
    cctx.imageSmoothingEnabled = true;
    cctx.drawImage(this.floraCanvas, 0, 0, width, height);
    return c.toDataURL('image/png');
  }
}
