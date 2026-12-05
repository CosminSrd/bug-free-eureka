import { sound } from './audio';
import { mulberry32, Noise2D } from './noise';
import { HERITABLE_TRAITS, ResourceType, TECH_META, Terrain, treeKindForTerrain } from './types';
import type {
  Actor,
  Building,
  BuildingType,
  ChronicleEvent,
  Cloud,
  CloudKind,
  FloraStats,
  GodToolId,
  Kingdom,
  MapPreset,
  Particle,
  Projectile,
  Species,
  TechId,
  TraitId,
  TreeKind,
  WorldSaveData,
  WorldSnapshotStats,
} from './types';

const HUMAN_NAMES = [
  'Ael', 'Kael', 'Lyra', 'Orin', 'Nora', 'Tarek', 'Sora', 'Vael', 'Mira', 'Darian',
  'Elia', 'Ronan', 'Zara', 'Bram', 'Iris', 'Cael', 'Nia', 'Theron', 'Alba', 'Gael',
  'Yuna', 'Eirik', 'Luma', 'Kora', 'Hugo', 'Vega', 'Enzo', 'Noa', 'Leo', 'Aria',
  'Inés', 'Bruno', 'Selene', 'Iker', 'Maia', 'Teo', 'Lía', 'Dante', 'Olga', 'Rui',
];

const KINGDOM_NAMES = [
  'Solaria', 'Valdor', 'Aethel', 'Eldoria', 'Kaelia', 'Nym', 'Oakhaven', 'Draken',
  'Aurelia', 'Vesperia', 'Thalassa', 'Cinderhold', 'Verdania', 'Borealis', 'Numen', 'Zephira',
  'Ostara', 'Marisol', 'Brumal', 'Ithria', 'Nordheim', 'Alhambra', 'Korsakov', 'Caldera',
  'Iberia', 'Atlantia', 'Sylvania', 'Valhalla',
];

const KINGDOM_MOTTOS = [
  'Hijos del amanecer',
  'Firmeza en la piedra',
  'Donde florece el bosque',
  'Forjados en hierro y fuego',
  'Guardianes de las mareas',
  'Sabiduría sobre la espada',
  'Unidos bajo las estrellas',
  'El viento nos guía',
  'Honor y frontera',
  'Imperio eterno',
];

const KINGDOM_PALETTE: Array<{ hex: string; rgb: [number, number, number] }> = [
  { hex: '#f0b44c', rgb: [240, 180, 76] },
  { hex: '#52b8e8', rgb: [82, 184, 232] },
  { hex: '#e86852', rgb: [232, 104, 82] },
  { hex: '#6ad18a', rgb: [106, 209, 138] },
  { hex: '#e58a44', rgb: [229, 138, 68] },
  { hex: '#52d6c4', rgb: [82, 214, 196] },
  { hex: '#d9d05b', rgb: [217, 208, 91] },
  { hex: '#f07c9c', rgb: [240, 124, 156] },
  { hex: '#9fc85a', rgb: [159, 200, 90] },
  { hex: '#7fa8f0', rgb: [127, 168, 240] },
  { hex: '#d98860', rgb: [217, 136, 96] },
  { hex: '#e0e0e0', rgb: [224, 224, 224] },
  { hex: '#c75c5c', rgb: [199, 92, 92] },
  { hex: '#4ea898', rgb: [78, 168, 152] },
  { hex: '#f2c777', rgb: [242, 199, 119] },
  { hex: '#7ec4cf', rgb: [126, 196, 207] },
  { hex: '#b8d96e', rgb: [184, 217, 110] },
  { hex: '#eb9486', rgb: [235, 148, 134] },
];

const SKIN_TONES = ['#f5d0b5', '#e6b894', '#c9936b', '#9e6b47', '#734a2e'];
const HAIR_COLORS = ['#2b1e16', '#593a24', '#b87d3b', '#d9b568', '#3c3f47', '#8c3b2b'];

const SPECIES_BASE: Record<Species, { hp: number; maxAge: number; name: string }> = {
  human: { hp: 100, maxAge: 80, name: 'Humano' },
  sheep: { hp: 45, maxAge: 32, name: 'Oveja' },
  deer: { hp: 55, maxAge: 30, name: 'Ciervo' },
  wolf: { hp: 75, maxAge: 38, name: 'Lobo Gris' },
  bear: { hp: 170, maxAge: 46, name: 'Oso Pardo' },
  fish: { hp: 12, maxAge: 16, name: 'Pez' },
  zombie: { hp: 95, maxAge: 999, name: 'Caminante' },
  dragon: { hp: 650, maxAge: 999, name: 'Ignis el Antiguo' },
};

const CELL = 8; // spatial hash cell size in tiles

export function randomSeed(): number {
  return Math.floor(Math.random() * 900000) + 1000;
}

export interface WorldOptions {
  width?: number;
  height?: number;
  preset?: MapPreset;
  seed?: number;
  skipGeneration?: boolean;
  emptyLife?: boolean;
}

interface HerbivoreCfg {
  speed: number;
  fleeSpeed: number;
  cap: number;
  reproCd: number;
  eatsBerries: boolean;
  fearsHumans: boolean;
}

interface PredatorCfg {
  speed: number;
  prey: Species[];
  humanHunger: number;
  dmg: number;
  cooldown: number;
  cap: number;
  reproCd: number;
}

export class PlanetWorld {
  public readonly width: number;
  public readonly height: number;
  public readonly size: number;

  public terrain: Uint8Array;
  public elevation: Float32Array;
  public moisture: Float32Array;
  public temperature: Float32Array;
  public resources: Uint8Array;
  public resourceAmount: Uint8Array;
  public fireTimer: Uint8Array;
  public lavaHeat: Uint8Array;
  public territory: Uint16Array;

  // Render invalidation (consumed by PlanetRenderer)
  public fullRedraw = true;
  public dirtyFlags: Uint8Array;
  public dirtyList: number[] = [];
  public activeHazards: Set<number> = new Set();

  public actors: Actor[] = [];
  public buildings: Building[] = [];
  public kingdoms: Map<number, Kingdom> = new Map();
  public clouds: Cloud[] = [];
  public particles: Particle[] = [];
  public projectiles: Projectile[] = [];
  public chronicles: ChronicleEvent[] = [];
  public wind = { angle: 0.3, speed: 0.035 };

  public tickCount = 0;
  public year = 1;
  public dayProgress = 0.3;
  public seed = 1042;
  public preset: MapPreset = 'archipelago';
  public startFocus: { x: number; y: number } | null = null;

  public speciesCount: Record<Species, number> = {
    human: 0, sheep: 0, deer: 0, wolf: 0, bear: 0, fish: 0, zombie: 0, dragon: 0,
  };

  private nextActorId = 1;
  private nextBuildingId = 1;
  private nextKingdomId = 1;
  private nextChronicleId = 1;
  private nextCloudId = 1;
  private gridCols: number;
  private gridRows: number;
  private spatialBuckets: Actor[][] = [];

  constructor(opts: WorldOptions = {}) {
    this.width = opts.width ?? 192;
    this.height = opts.height ?? 120;
    this.size = this.width * this.height;
    this.terrain = new Uint8Array(this.size);
    this.elevation = new Float32Array(this.size);
    this.moisture = new Float32Array(this.size);
    this.temperature = new Float32Array(this.size);
    this.resources = new Uint8Array(this.size);
    this.resourceAmount = new Uint8Array(this.size);
    this.fireTimer = new Uint8Array(this.size);
    this.lavaHeat = new Uint8Array(this.size);
    this.territory = new Uint16Array(this.size);
    this.dirtyFlags = new Uint8Array(this.size);

    this.gridCols = Math.ceil(this.width / CELL);
    this.gridRows = Math.ceil(this.height / CELL);
    for (let i = 0; i < this.gridCols * this.gridRows; i++) {
      this.spatialBuckets.push([]);
    }

    if (!opts.skipGeneration) {
      this.generateWorld(opts.preset ?? 'archipelago', opts.seed ?? randomSeed(), opts.emptyLife ?? false);
    }
  }

  // Scales caps & counts with map area (reference: 192x120)
  private get areaFactor(): number {
    return this.size / (192 * 120);
  }

  private get maxKingdoms(): number {
    if (this.width >= 850) return 28;
    if (this.width >= 600) return 24;
    if (this.width >= 480) return 20;
    if (this.width >= 360) return 16;
    if (this.width >= 240) return 12;
    return 8;
  }

  public idx(tx: number, ty: number): number {
    return ty * this.width + tx;
  }

  public inBounds(tx: number, ty: number): boolean {
    return tx >= 0 && ty >= 0 && tx < this.width && ty < this.height;
  }

  public isLand(t: number): boolean {
    return t !== Terrain.DeepWater && t !== Terrain.ShallowWater && t !== Terrain.Lava;
  }

  public isWalkableLand(tx: number, ty: number): boolean {
    if (!this.inBounds(tx, ty)) return false;
    return this.isLand(this.terrain[this.idx(tx, ty)]);
  }

  public isWater(tx: number, ty: number): boolean {
    if (!this.inBounds(tx, ty)) return false;
    const t = this.terrain[this.idx(tx, ty)];
    return t === Terrain.DeepWater || t === Terrain.ShallowWater;
  }

  // ---------- Render invalidation helpers ----------
  public markTile(tx: number, ty: number) {
    for (let dy = -1; dy <= 1; dy++) {
      const y = ty + dy;
      if (y < 0 || y >= this.height) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const x = tx + dx;
        if (x < 0 || x >= this.width) continue;
        const i = y * this.width + x;
        if (this.dirtyFlags[i] === 0) {
          this.dirtyFlags[i] = 1;
          this.dirtyList.push(i);
        }
      }
    }
    if (this.dirtyList.length > this.size * 0.3) this.fullRedraw = true;
  }

  public markArea(cx: number, cy: number, r: number) {
    for (let y = cy - r - 1; y <= cy + r + 1; y++) {
      if (y < 0 || y >= this.height) continue;
      for (let x = cx - r - 1; x <= cx + r + 1; x++) {
        if (x < 0 || x >= this.width) continue;
        const i = y * this.width + x;
        if (this.dirtyFlags[i] === 0) {
          this.dirtyFlags[i] = 1;
          this.dirtyList.push(i);
        }
      }
    }
    if (this.dirtyList.length > this.size * 0.3) this.fullRedraw = true;
  }

  // ---------- World generation ----------
  public generateWorld(preset: MapPreset, seed = randomSeed(), emptyLife = false) {
    this.preset = preset;
    this.seed = seed;
    const elevNoise = new Noise2D(seed);
    const moistNoise = new Noise2D(seed + 7919);
    const detailNoise = new Noise2D(seed + 31337);
    const tempNoise = new Noise2D(seed + 4242);
    const rand = mulberry32(seed + 99);
    const featureScale = 0.85 + rand() * 0.35;
    const octaves = this.width > 250 ? 6 : 5;

    this.actors = [];
    this.buildings = [];
    this.kingdoms.clear();
    this.clouds = [];
    this.particles = [];
    this.projectiles = [];
    this.chronicles = [];
    this.countSpecies();
    this.fireTimer.fill(0);
    this.lavaHeat.fill(0);
    this.activeHazards.clear();
    this.territory.fill(0);
    this.resources.fill(ResourceType.None);
    this.resourceAmount.fill(0);
    this.year = 1;
    this.tickCount = 0;
    this.dayProgress = 0.3;
    this.wind = { angle: rand() * Math.PI * 2, speed: 0.03 + rand() * 0.015 };

    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const i = this.idx(x, y);
        // Normalized feature coordinates => bigger maps get bigger continents & biome zones
        const fx = (x / this.width) * 176 * featureScale;
        const fy = (y / this.height) * 112 * featureScale;
        const nx = (x / this.width) * 2 - 1;
        const ny = (y / this.height) * 2 - 1;
        const edgeDist = Math.sqrt(nx * nx * 0.95 + ny * ny * 1.08);

        let e = 0.1;
        if (preset === 'empty_ocean') {
          e = 0.12 + elevNoise.fbm(fx * 0.04, fy * 0.04, 2) * 0.12;
        } else if (preset === 'archipelago') {
          const base = elevNoise.fbm(fx * 0.045, fy * 0.045, octaves, 2.1, 0.52);
          e = base * 1.18 - Math.pow(edgeDist, 2.2) * 0.42;
        } else if (preset === 'continents') {
          const split = Math.abs(nx) * 0.35 + (1 - Math.abs(Math.abs(nx) - 0.48)) * 0.18;
          const base = elevNoise.fbm(fx * 0.028, fy * 0.028, octaves, 2.0, 0.5);
          e = base * 1.12 + split * 0.2 - Math.pow(edgeDist, 2.6) * 0.52;
          if (Math.abs(nx) < 0.12) e -= (0.12 - Math.abs(nx)) * 1.4;
        } else if (preset === 'pangaea') {
          const base = elevNoise.fbm(fx * 0.03, fy * 0.03, octaves);
          e = base * 1.18 + 0.12 - Math.pow(edgeDist, 1.75) * 0.68;
        } else if (preset === 'volcanic') {
          const ring = 1 - Math.abs(edgeDist - 0.52) * 2.1;
          const centerCrater = edgeDist < 0.22 ? 0.85 - edgeDist * 1.6 : 0;
          const base = elevNoise.fbm(fx * 0.05, fy * 0.05, octaves - 1);
          e = Math.max(base * 0.85 + ring * 0.42, centerCrater * 0.95) - Math.pow(edgeDist, 3) * 0.4;
        }

        // Fine tile-level coastline detail
        e += (detailNoise.sample(x * 0.19, y * 0.19) - 0.5) * 0.035;
        e = Math.max(0, Math.min(1, e));

        const m = moistNoise.fbm(fx * 0.032 + 12, fy * 0.032 + 12, 4);
        const lat = Math.abs(ny);
        let temp = 1.05 - lat * 1.0 + (tempNoise.fbm(fx * 0.025, fy * 0.025, 3) - 0.5) * 0.45;
        temp -= Math.max(0, e - 0.55) * 0.8;
        temp = Math.max(0, Math.min(1, temp));

        this.elevation[i] = e;
        this.moisture[i] = m;
        this.temperature[i] = temp;

        if (preset === 'volcanic' && edgeDist < 0.09) {
          this.terrain[i] = Terrain.Lava;
          this.lavaHeat[i] = 250;
          this.activeHazards.add(i);
          continue;
        }

        this.applyBiome(i);
        this.seedNaturalResource(i, rand, detailNoise.sample(x * 0.25, y * 0.25));
      }
    }

    const cloudCount = Math.min(40, Math.max(5, Math.round(this.size / 3200)));
    for (let c = 0; c < cloudCount; c++) {
      this.clouds.push(this.createCloud(rand() * this.width, rand() * this.height, undefined, undefined, rand));
    }

    this.startFocus = null;
    if (preset !== 'empty_ocean' && !emptyLife) {
      this.seedInitialEcosystem(rand);
    }

    this.addChronicle(
      'miracle',
      emptyLife
        ? 'Un planeta virgen despertó en silencio, esperando tus primeras criaturas.'
        : 'El mundo de Aethel nació de las aguas primordiales.',
      this.width / 2,
      this.height / 2
    );
    this.fullRedraw = true;
  }

  private applyBiome(i: number) {
    const e = this.elevation[i];
    const m = this.moisture[i];
    const t = this.temperature[i];
    let out: number;
    if (e < 0.34) out = Terrain.DeepWater;
    else if (e < 0.42) out = Terrain.ShallowWater;
    else if (e < 0.465) out = t < 0.18 ? Terrain.Snow : t > 0.66 && m < 0.36 ? Terrain.Desert : Terrain.Sand;
    else if (e < 0.7) {
      if (t < 0.15) out = Terrain.Snow;
      else if (t < 0.3) out = Terrain.Tundra;
      else if (m < 0.3) out = t > 0.6 ? Terrain.Desert : Terrain.Savanna;
      else if (m < 0.4 && t > 0.62) out = Terrain.Savanna;
      else if (m > 0.56) out = Terrain.ForestFloor;
      else out = Terrain.Grass;
    } else if (e < 0.79) out = t < 0.12 ? Terrain.Snow : Terrain.Hills;
    else if (e < 0.88) out = Terrain.Mountain;
    else out = Terrain.Snow;
    this.terrain[i] = out;
  }

  private seedNaturalResource(i: number, rand: () => number, clusterNoise: number) {
    const t = this.terrain[i];
    const put = (r: number, amt: number) => {
      this.resources[i] = r;
      this.resourceAmount[i] = amt;
    };
    if (t === Terrain.ForestFloor) {
      if (rand() < 0.5) put(ResourceType.Tree, 3 + Math.floor(rand() * 4));
      else if (rand() < 0.08) put(ResourceType.Berry, 3);
    } else if (t === Terrain.Grass) {
      if (clusterNoise > 0.62 && rand() < 0.26) put(ResourceType.Tree, 2 + Math.floor(rand() * 3));
      else if (rand() < 0.06) put(ResourceType.Berry, 3);
    } else if (t === Terrain.Tundra) {
      if (rand() < 0.22) put(ResourceType.Tree, 2 + Math.floor(rand() * 3));
    } else if (t === Terrain.Savanna) {
      if (rand() < 0.045) put(ResourceType.Tree, 2 + Math.floor(rand() * 2));
      else if (rand() < 0.02) put(ResourceType.Berry, 2);
    } else if (t === Terrain.Desert) {
      if (rand() < 0.03) put(ResourceType.Tree, 2);
    } else if (t === Terrain.Sand) {
      if (this.temperature[i] > 0.5 && rand() < 0.045) put(ResourceType.Tree, 2);
    } else if (t === Terrain.Hills) {
      if (rand() < 0.16) put(ResourceType.Stone, 5);
      else if (rand() < 0.07) put(ResourceType.Iron, 5);
      else if (rand() < 0.05) put(ResourceType.Tree, 2);
    } else if (t === Terrain.Mountain) {
      if (rand() < 0.12) put(ResourceType.Iron, 6);
      else if (rand() < 0.055) put(ResourceType.Gold, 5);
    }
  }

  private findSpot(
    rand: () => number,
    pred: (t: number, i: number) => boolean,
    avoid: Array<{ x: number; y: number }> = [],
    minDist = 0
  ): { x: number; y: number } | null {
    const margin = Math.min(10, Math.floor(this.width * 0.05));
    for (let attempt = 0; attempt < 700; attempt++) {
      const tx = margin + Math.floor(rand() * (this.width - margin * 2));
      const ty = margin + Math.floor(rand() * (this.height - margin * 2));
      const i = this.idx(tx, ty);
      if (!pred(this.terrain[i], i)) continue;
      let ok = true;
      for (const a of avoid) {
        if (Math.hypot(a.x - tx, a.y - ty) < minDist) {
          ok = false;
          break;
        }
      }
      if (ok) return { x: tx + 0.5, y: ty + 0.5 };
    }
    return null;
  }

  private seedInitialEcosystem(rand: () => number) {
    const fertile = (t: number) => t === Terrain.Grass || t === Terrain.ForestFloor;
    const tribes =
      this.width >= 600 ? 9 : this.width >= 480 ? 7 : this.width >= 360 ? 5 : this.width >= 240 ? 4 : 2;
    const minSep = Math.max(28, this.width * 0.16);
    const spots: Array<{ x: number; y: number }> = [];
    for (let k = 0; k < tribes; k++) {
      const s = this.findSpot(rand, fertile, spots, minSep);
      if (!s) continue;
      spots.push(s);
      for (let n = 0; n < 7; n++) {
        this.spawnActor('human', s.x + (rand() - 0.5) * 4, s.y + (rand() - 0.5) * 4);
      }
    }
    this.startFocus = spots[0] ?? null;

    const af = Math.min(3.5, this.areaFactor);
    const spawnMany = (sp: Species, count: number, pred: (t: number) => boolean) => {
      for (let n = 0; n < count; n++) {
        const p = this.findSpot(rand, pred);
        if (p) this.spawnActor(sp, p.x, p.y);
      }
    };
    spawnMany('sheep', Math.round(24 * af), (t) => t === Terrain.Grass || t === Terrain.Savanna);
    spawnMany('deer', Math.round(20 * af), (t) => t === Terrain.ForestFloor || t === Terrain.Grass || t === Terrain.Tundra);
    spawnMany('wolf', Math.round(7 * af), (t) => t === Terrain.ForestFloor || t === Terrain.Tundra || t === Terrain.Grass);
    spawnMany('bear', Math.round(4 * af), (t) => t === Terrain.ForestFloor || t === Terrain.Tundra || t === Terrain.Hills);
    spawnMany('fish', Math.round(32 * af), (t) => t === Terrain.ShallowWater);
  }

  public addChronicle(category: ChronicleEvent['category'], text: string, x: number, y: number) {
    this.chronicles.unshift({ id: this.nextChronicleId++, year: this.year, category, text, x, y });
    if (this.chronicles.length > 120) this.chronicles.length = 120;
  }

  // ---------- Clouds & weather ----------
  public createCloud(x: number, y: number, radius?: number, kind?: CloudKind, rand: () => number = Math.random): Cloud {
    const sizeBoost = Math.sqrt(this.width / 192);
    const r = radius ?? (4 + rand() * 6) * sizeBoost;
    const roll = rand();
    const k: CloudKind = kind ?? (roll < 0.55 ? 'fair' : roll < 0.88 ? 'rain' : 'storm');
    const puffCount = Math.min(16, 6 + Math.floor(r * 0.7));
    const puffs = [];
    for (let p = 0; p < puffCount; p++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.pow(rand(), 0.6) * r * 0.72;
      puffs.push({
        dx: Math.cos(ang) * dist * 1.3,
        dy: Math.sin(ang) * dist * 0.5,
        r: r * (0.34 + rand() * 0.3),
      });
    }
    const life = Math.floor(2000 + rand() * 2600);
    return {
      id: this.nextCloudId++,
      x,
      y,
      radius: r,
      kind: k,
      life,
      maxLife: life,
      puffs,
      strikeTimer: 80 + Math.floor(rand() * 160),
    };
  }

  private lightningStrike(x: number, y: number, radius: number, dmg: number) {
    this.particles.push({ x, y, vx: 0, vy: 0, color: '#dff6ff', size: 3, life: 14, maxLife: 14, kind: 'bolt' });
    this.emitBurst(x, y, '#9be4ff', 14);
    this.damageArea(x, y, radius, dmg, true);
  }

  // ---------- Actors ----------
  public spawnActor(
    species: Species,
    x: number,
    y: number,
    options?: { traits?: TraitId[]; generation?: number; kingdomId?: number; champion?: boolean }
  ): Actor | null {
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (!this.inBounds(tx, ty)) return null;
    if (species === 'fish') {
      if (!this.isWater(tx, ty)) return null;
    } else if (species !== 'dragon' && !this.isWalkableLand(tx, ty)) {
      return null;
    }

    const traits: TraitId[] = options?.traits
      ? [...options.traits]
      : species === 'human'
      ? this.rollRandomTraits(options?.champion ? 3 : 1)
      : [];

    if (options?.champion) {
      if (!traits.includes('blessed')) traits.push('blessed');
      if (!traits.includes('giant')) traits.push('giant');
    }

    const base = SPECIES_BASE[species];
    let hp = base.hp;
    let maxAge = species === 'human' ? 72 + Math.floor(Math.random() * 18) : base.maxAge;
    if (traits.includes('giant')) hp = Math.round(hp * 1.65);
    if (traits.includes('blessed')) hp = Math.round(hp * 1.35);
    if (traits.includes('long_lived')) maxAge = Math.round(maxAge * 1.85);

    const name = species === 'human' ? HUMAN_NAMES[Math.floor(Math.random() * HUMAN_NAMES.length)] : base.name;

    const actor: Actor = {
      id: this.nextActorId++,
      species,
      name,
      x,
      y,
      vx: 0,
      vy: 0,
      targetX: x,
      targetY: y,
      age: species === 'human' && !options?.generation ? 18 + Math.floor(Math.random() * 8) : options?.generation ? 0 : Math.floor(Math.random() * 6),
      maxAge,
      hp,
      maxHp: hp,
      hunger: 88,
      energy: 95,
      sex: Math.random() < 0.5 ? 'M' : 'F',
      generation: options?.generation ?? 1,
      children: 0,
      kills: 0,
      traits,
      kingdomId: options?.kingdomId ?? 0,
      role: options?.champion ? 'warrior' : 'settler',
      task: 'wandering',
      weaponTier: options?.champion ? 4 : 0,
      skinTone: SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)],
      hairColor: HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)],
      isFavorite: Boolean(options?.champion),
      onBoat: false,
      inspiredTimer: options?.champion ? 600 : 0,
      attackCooldown: 0,
      reproCooldown: 120 + Math.floor(Math.random() * 160),
    };

    this.actors.push(actor);
    this.speciesCount[species]++;
    return actor;
  }

  private rollRandomTraits(maxCount: number): TraitId[] {
    const out: TraitId[] = [];
    for (let i = 0; i < maxCount; i++) {
      if (Math.random() < 0.55 || maxCount > 1) {
        const candidate = HERITABLE_TRAITS[Math.floor(Math.random() * HERITABLE_TRAITS.length)];
        if (!out.includes(candidate)) out.push(candidate);
      }
    }
    return out;
  }

  private inheritTraits(parentA: Actor, parentB: Actor): { traits: TraitId[]; mutated: TraitId | null } {
    const childTraits: TraitId[] = [];
    const pool = new Set<TraitId>([...parentA.traits, ...parentB.traits]);
    pool.forEach((tr) => {
      if (HERITABLE_TRAITS.includes(tr) && Math.random() < 0.68 && childTraits.length < 4) {
        if (tr === 'pacifist' && childTraits.includes('berserker')) return;
        if (tr === 'berserker' && childTraits.includes('pacifist')) return;
        childTraits.push(tr);
      }
    });

    let mutated: TraitId | null = null;
    if (Math.random() < 0.16 && childTraits.length < 4) {
      const m = HERITABLE_TRAITS[Math.floor(Math.random() * HERITABLE_TRAITS.length)];
      if (
        !childTraits.includes(m) &&
        !(m === 'pacifist' && childTraits.includes('berserker')) &&
        !(m === 'berserker' && childTraits.includes('pacifist'))
      ) {
        childTraits.push(m);
        mutated = m;
      }
    }
    return { traits: childTraits, mutated };
  }

  public declareWar(idA: number, idB: number): boolean {
    if (idA === idB) return false;
    const a = this.kingdoms.get(idA);
    const b = this.kingdoms.get(idB);
    if (!a || !b || a.relations[idB] === 'war') return false;
    a.relations[idB] = 'war';
    b.relations[idA] = 'war';
    // Mobilize some adult citizens into warriors immediately
    for (const actor of this.actors) {
      if (actor.species !== 'human' || actor.age < 15 || actor.role === 'king') continue;
      if ((actor.kingdomId === idA || actor.kingdomId === idB) && Math.random() < 0.42) {
        actor.role = 'warrior';
        if (actor.weaponTier === 0) actor.weaponTier = 1;
      }
    }
    this.addChronicle('war', `¡${a.name} declaró la guerra a ${b.name}!`, (a.capitalX + b.capitalX) / 2, (a.capitalY + b.capitalY) / 2);
    sound.playExplosion(false);
    return true;
  }

  public makePeace(idA: number, idB: number): boolean {
    const a = this.kingdoms.get(idA);
    const b = this.kingdoms.get(idB);
    if (!a || !b || a.relations[idB] !== 'war') return false;
    a.relations[idB] = 'peace';
    b.relations[idA] = 'peace';
    this.addChronicle('kingdom', `${a.name} y ${b.name} firmaron un tratado de paz.`, a.capitalX, a.capitalY);
    sound.playBlessing();
    return true;
  }

  public makeAlliance(idA: number, idB: number): boolean {
    if (idA === idB) return false;
    const a = this.kingdoms.get(idA);
    const b = this.kingdoms.get(idB);
    if (!a || !b || a.relations[idB] === 'alliance') return false;
    a.relations[idB] = 'alliance';
    b.relations[idA] = 'alliance';
    a.gold += 3;
    b.gold += 3;
    this.addChronicle('kingdom', `${a.name} y ${b.name} sellaron una Alianza Comercial.`, (a.capitalX + b.capitalX) / 2, (a.capitalY + b.capitalY) / 2);
    sound.playBlessing();
    return true;
  }

  private findAdjacentWater(tx: number, ty: number, towardX?: number, towardY?: number): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bestD = Infinity;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = tx + dx;
        const ny = ty + dy;
        if (!this.isWater(nx, ny)) continue;
        const cx = nx + 0.5;
        const cy = ny + 0.5;
        if (towardX === undefined || towardY === undefined) return { x: cx, y: cy };
        const d = Math.hypot(towardX - cx, towardY - cy);
        if (d < bestD) {
          bestD = d;
          best = { x: cx, y: cy };
        }
      }
    }
    return best;
  }

  // ---------- God powers ----------
  public applyGodTool(tool: GodToolId, worldX: number, worldY: number, brushRadius: number) {
    const cx = Math.floor(worldX);
    const cy = Math.floor(worldY);
    if (!this.inBounds(cx, cy)) return;

    if (tool === 'spark_war') {
      let targetId = this.territory[this.idx(cx, cy)];
      if (targetId === 0 || !this.kingdoms.has(targetId)) {
        // Find nearest kingdom to click
        let bestD = 9999;
        this.kingdoms.forEach((k) => {
          const d = Math.hypot(k.capitalX - worldX, k.capitalY - worldY);
          if (d < bestD) {
            bestD = d;
            targetId = k.id;
          }
        });
      }
      const nation = this.kingdoms.get(targetId);
      if (nation && this.kingdoms.size >= 2) {
        let rivalId = 0;
        let bestD = 99999;
        this.kingdoms.forEach((other) => {
          if (other.id === nation.id || nation.relations[other.id] === 'war') return;
          const d = Math.hypot(other.capitalX - nation.capitalX, other.capitalY - nation.capitalY);
          if (d < bestD) {
            bestD = d;
            rivalId = other.id;
          }
        });
        if (rivalId > 0) {
          this.declareWar(nation.id, rivalId);
          this.emitBurst(nation.capitalX, nation.capitalY, '#ef644c', 22);
        }
      }
      return;
    }

    if (tool === 'world_peace') {
      let ended = 0;
      this.kingdoms.forEach((k) => {
        Object.keys(k.relations).forEach((otherIdStr) => {
          const oid = Number(otherIdStr);
          if (k.relations[oid] === 'war') {
            k.relations[oid] = 'peace';
            ended++;
          }
        });
      });
      if (ended > 0) this.addChronicle('miracle', 'Una Paz Divina detuvo todas las guerras del planeta.', worldX, worldY);
      sound.playBlessing();
      this.emitBurst(worldX, worldY, '#ffd666', 22);
      return;
    }

    if (tool === 'spawn_champion') {
      const champ = this.spawnActor('human', worldX, worldY, { champion: true });
      if (champ) {
        this.addChronicle('miracle', `El campeón ${champ.name} descendió de los cielos.`, worldX, worldY);
        sound.playBlessing();
        this.emitBurst(worldX, worldY, '#ffd666', 18);
      }
      return;
    }

    if (tool === 'spawn_dragon') {
      if (this.spawnActor('dragon', worldX, worldY)) {
        this.addChronicle('disaster', '¡Un dragón ancestral despertó sobre el mundo!', worldX, worldY);
        sound.playExplosion(true);
        this.emitBurst(worldX, worldY, '#ff6b3d', 28);
      }
      return;
    }

    if (tool === 'rain_cloud' || tool === 'storm_cloud') {
      const kind: CloudKind = tool === 'storm_cloud' ? 'storm' : 'rain';
      this.clouds.push(this.createCloud(worldX, worldY, Math.max(4, brushRadius * 1.8 + 2), kind));
      if (kind === 'storm') this.addChronicle('disaster', 'Una tormenta eléctrica se formó en los cielos.', worldX, worldY);
      sound.playBrush();
      return;
    }

    if (tool === 'lightning') {
      sound.playExplosion(false);
      this.lightningStrike(worldX, worldY, Math.max(3, brushRadius * 1.4), 85);
      return;
    }

    if (tool === 'meteor') {
      sound.playExplosion(true);
      const r = Math.max(4, brushRadius + 3);
      this.emitBurst(worldX, worldY, '#ff7b3b', 42);
      this.particles.push({ x: worldX, y: worldY, vx: 0, vy: 0, color: '#ffb04f', size: r * 1.3, life: 22, maxLife: 22, kind: 'ring' });
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist > r) continue;
          const tx = cx + dx;
          const ty = cy + dy;
          if (!this.inBounds(tx, ty)) continue;
          const i = this.idx(tx, ty);
          this.territory[i] = 0;
          if (dist < r * 0.48) {
            this.terrain[i] = Terrain.Lava;
            this.lavaHeat[i] = 180;
            this.resources[i] = ResourceType.None;
            this.activeHazards.add(i);
          } else {
            this.terrain[i] = Terrain.Ash;
            this.fireTimer[i] = 45;
            this.activeHazards.add(i);
            if (Math.random() < 0.24) {
              this.resources[i] = ResourceType.AstralOre;
              this.resourceAmount[i] = 6;
            } else {
              this.resources[i] = ResourceType.None;
            }
          }
        }
      }
      this.markArea(cx, cy, r);
      this.damageArea(worldX, worldY, r * 1.35, 220, true);
      this.buildings = this.buildings.filter((b) => Math.hypot(b.tx - worldX, b.ty - worldY) > r);
      this.addChronicle('disaster', 'Un meteorito impactó dejando un cráter de mineral astral.', worldX, worldY);
      return;
    }

    const spawnMap: Partial<Record<GodToolId, Species>> = {
      spawn_human: 'human',
      spawn_sheep: 'sheep',
      spawn_deer: 'deer',
      spawn_wolf: 'wolf',
      spawn_bear: 'bear',
      spawn_fish: 'fish',
      plague_zombie: 'zombie',
    };
    const sp = spawnMap[tool];
    if (sp) {
      const count = brushRadius <= 1 ? 1 : Math.min(5, brushRadius);
      let spawned = 0;
      for (let n = 0; n < count; n++) {
        const ox = count === 1 ? 0 : (Math.random() - 0.5) * brushRadius * 1.8;
        const oy = count === 1 ? 0 : (Math.random() - 0.5) * brushRadius * 1.8;
        if (this.spawnActor(sp, worldX + ox, worldY + oy)) spawned++;
      }
      if (spawned > 0) {
        sound.playSpawn();
        this.emitBurst(worldX, worldY, sp === 'zombie' ? '#88c440' : '#ffd666', 6);
      }
      return;
    }

    if (tool === 'divine_light' || tool === 'inspiration') {
      const r = Math.max(4, brushRadius * 2);
      for (const a of this.actors) {
        if (Math.hypot(a.x - worldX, a.y - worldY) > r) continue;
        if (tool === 'divine_light') {
          a.hp = a.maxHp;
          a.hunger = 100;
          a.traits = a.traits.filter((t) => t !== 'infected');
          if (a.species === 'human' && !a.traits.includes('blessed')) {
            a.traits.push('blessed');
            a.maxHp = Math.round(a.maxHp * 1.25);
            a.hp = a.maxHp;
          } else if (a.species === 'zombie') {
            a.hp = 0;
          }
        } else {
          a.inspiredTimer = 700;
          const k = a.kingdomId > 0 ? this.kingdoms.get(a.kingdomId) : undefined;
          if (k) k.science += 8;
        }
      }
      sound.playBlessing();
      this.emitBurst(worldX, worldY, tool === 'divine_light' ? '#ffe07d' : '#6ce0a3', 16);
      return;
    }

    // Tile-based brushes
    const r = brushRadius;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r + 0.4) continue;
        const tx = cx + dx;
        const ty = cy + dy;
        if (!this.inBounds(tx, ty)) continue;
        const i = this.idx(tx, ty);

        switch (tool) {
          case 'terrain_raise': {
            this.elevation[i] = Math.min(0.98, this.elevation[i] + 0.12);
            this.applyBiome(i);
            break;
          }
          case 'terrain_lower': {
            this.elevation[i] = Math.max(0.05, this.elevation[i] - 0.14);
            this.applyBiome(i);
            if (!this.isLand(this.terrain[i])) {
              this.resources[i] = ResourceType.None;
              this.territory[i] = 0;
            }
            break;
          }
          case 'terrain_grass': {
            this.elevation[i] = 0.54;
            this.moisture[i] = 0.5;
            this.temperature[i] = Math.max(0.45, this.temperature[i]);
            this.terrain[i] = Terrain.Grass;
            this.fireTimer[i] = 0;
            break;
          }
          case 'terrain_sand': {
            this.elevation[i] = 0.44;
            this.terrain[i] = Terrain.Sand;
            this.resources[i] = ResourceType.None;
            break;
          }
          case 'plant_forest': {
            if (this.isLand(this.terrain[i])) {
              const t = this.terrain[i];
              if (t !== Terrain.Tundra && t !== Terrain.Snow && t !== Terrain.Sand && t !== Terrain.Desert) {
                this.terrain[i] = Terrain.ForestFloor;
              }
              this.moisture[i] = Math.max(this.moisture[i], 0.62);
              if (Math.random() < 0.65) {
                this.resources[i] = Math.random() < 0.82 ? ResourceType.Tree : ResourceType.Berry;
                this.resourceAmount[i] = 4;
              }
            }
            break;
          }
          case 'seed_minerals': {
            if (this.isLand(this.terrain[i]) && Math.random() < 0.45) {
              const roll = Math.random();
              this.resources[i] = roll < 0.45 ? ResourceType.Stone : roll < 0.8 ? ResourceType.Iron : ResourceType.Gold;
              this.resourceAmount[i] = 6;
            }
            break;
          }
          case 'fire': {
            if (this.isLand(this.terrain[i])) {
              this.fireTimer[i] = 55 + Math.floor(Math.random() * 35);
              this.activeHazards.add(i);
            }
            break;
          }
          case 'lava': {
            this.terrain[i] = Terrain.Lava;
            this.lavaHeat[i] = 220;
            this.resources[i] = ResourceType.None;
            this.territory[i] = 0;
            this.activeHazards.add(i);
            break;
          }
        }
      }
    }
    if (tool !== 'fire') this.markArea(cx, cy, r);
    sound.playBrush();
  }

  private damageArea(wx: number, wy: number, radius: number, dmg: number, setFire: boolean) {
    for (const a of this.actors) {
      const d = Math.hypot(a.x - wx, a.y - wy);
      if (d <= radius) a.hp -= dmg * (1 - (d / radius) * 0.5);
    }
    if (setFire) {
      const r = Math.ceil(radius * 0.7);
      const cx = Math.floor(wx);
      const cy = Math.floor(wy);
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const tx = cx + dx;
          const ty = cy + dy;
          if (this.inBounds(tx, ty) && Math.random() < 0.45 && this.isWalkableLand(tx, ty)) {
            const hi = this.idx(tx, ty);
            this.fireTimer[hi] = 40;
            this.activeHazards.add(hi);
          }
        }
      }
    }
  }

  public emitBurst(x: number, y: number, color: string, count: number) {
    if (this.particles.length > 600) return;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.05 + Math.random() * 0.22;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        size: 1.5 + Math.random() * 2,
        life: 18 + Math.floor(Math.random() * 18),
        maxLife: 36,
        kind: 'pixel',
      });
    }
  }

  // ---------- Simulation step ----------
  public step() {
    this.tickCount++;
    this.dayProgress = (this.dayProgress + 0.00085) % 1;
    if (this.tickCount % 240 === 0) {
      this.year++;
      this.yearlyKingdomTick();
    }

    this.countSpecies();
    this.rebuildSpatialGrid();
    this.updateEnvironmentCells();
    this.updateClouds();
    this.updateBuildings();
    this.updateProjectiles();
    this.updateActors();
    this.updateParticles();
  }

  private countSpecies() {
    const c = this.speciesCount;
    c.human = c.sheep = c.deer = c.wolf = c.bear = c.fish = c.zombie = c.dragon = 0;
    for (let i = 0; i < this.actors.length; i++) c[this.actors[i].species]++;
  }

  private rebuildSpatialGrid() {
    for (let i = 0; i < this.spatialBuckets.length; i++) this.spatialBuckets[i].length = 0;
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      const gx = Math.max(0, Math.min(this.gridCols - 1, Math.floor(a.x / CELL)));
      const gy = Math.max(0, Math.min(this.gridRows - 1, Math.floor(a.y / CELL)));
      this.spatialBuckets[gy * this.gridCols + gx].push(a);
    }
  }

  public queryNearbyActors(x: number, y: number, radius: number): Actor[] {
    const res: Actor[] = [];
    const r2 = radius * radius;
    const minGx = Math.max(0, Math.floor((x - radius) / CELL));
    const maxGx = Math.min(this.gridCols - 1, Math.floor((x + radius) / CELL));
    const minGy = Math.max(0, Math.floor((y - radius) / CELL));
    const maxGy = Math.min(this.gridRows - 1, Math.floor((y + radius) / CELL));
    for (let gy = minGy; gy <= maxGy; gy++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        const bucket = this.spatialBuckets[gy * this.gridCols + gx];
        for (let k = 0; k < bucket.length; k++) {
          const o = bucket[k];
          const dx = o.x - x;
          const dy = o.y - y;
          if (dx * dx + dy * dy <= r2) res.push(o);
        }
      }
    }
    return res;
  }

  private updateEnvironmentCells() {
    if (this.tickCount % 4 === 0 && this.activeHazards.size > 0) {
      const w = this.width;
      const snapshot = Array.from(this.activeHazards);
      for (let k = 0; k < snapshot.length; k++) {
        const i = snapshot[k];
        const fire = this.fireTimer[i];
        const isLava = this.terrain[i] === Terrain.Lava;
        if (fire === 0 && !isLava) {
          this.activeHazards.delete(i);
          continue;
        }
        const x = i % w;
        const y = (i - x) / w;

        if (fire > 0) {
          this.fireTimer[i]--;
          if (Math.random() < 0.08 && this.particles.length < 400) {
            this.particles.push({
              x: x + 0.5,
              y: y + 0.5,
              vx: (Math.random() - 0.5) * 0.03,
              vy: -0.05 - Math.random() * 0.04,
              color: Math.random() < 0.5 ? '#ff7a2f' : '#ffd15c',
              size: 1.8,
              life: 16,
              maxLife: 16,
            });
          }
          const res = this.resources[i];
          if (res === ResourceType.Tree || res === ResourceType.Berry || res === ResourceType.Wheat) {
            this.resources[i] = ResourceType.None;
            this.resourceAmount[i] = 0;
            this.markTile(x, y);
          }
          if (Math.random() < 0.14 && this.activeHazards.size < 4000) {
            const nx = x + (Math.floor(Math.random() * 3) - 1);
            const ny = y + (Math.floor(Math.random() * 3) - 1);
            if (this.inBounds(nx, ny)) {
              const ni = this.idx(nx, ny);
              const nt = this.terrain[ni];
              if (
                this.fireTimer[ni] === 0 &&
                (this.resources[ni] === ResourceType.Tree ||
                  nt === Terrain.ForestFloor ||
                  nt === Terrain.Savanna ||
                  nt === Terrain.FarmField)
              ) {
                this.fireTimer[ni] = 45;
                this.activeHazards.add(ni);
              }
            }
          }
          if (this.fireTimer[i] === 0) {
            const t = this.terrain[i];
            if (t === Terrain.ForestFloor || t === Terrain.Grass || t === Terrain.Savanna || t === Terrain.FarmField) {
              this.terrain[i] = Terrain.Ash;
              this.markTile(x, y);
            }
            if (!isLava) this.activeHazards.delete(i);
          }
        }

        if (isLava) {
          if (this.lavaHeat[i] > 0) this.lavaHeat[i]--;
          const touchesWater =
            (x > 0 && this.terrain[i - 1] <= Terrain.ShallowWater) ||
            (x < w - 1 && this.terrain[i + 1] <= Terrain.ShallowWater) ||
            (y > 0 && this.terrain[i - w] <= Terrain.ShallowWater) ||
            (y < this.height - 1 && this.terrain[i + w] <= Terrain.ShallowWater);

          if (touchesWater || this.lavaHeat[i] === 0) {
            this.terrain[i] = touchesWater ? Terrain.Hills : Terrain.Ash;
            this.elevation[i] = Math.max(0.68, this.elevation[i]);
            if (touchesWater && Math.random() < 0.18) {
              this.resources[i] = ResourceType.Iron;
              this.resourceAmount[i] = 5;
            }
            if (this.fireTimer[i] === 0) this.activeHazards.delete(i);
            this.markTile(x, y);
          } else if (Math.random() < 0.04 && this.activeHazards.size < 4000) {
            const nx = x + (Math.floor(Math.random() * 3) - 1);
            const ny = y + (Math.floor(Math.random() * 3) - 1);
            if (this.isWalkableLand(nx, ny)) {
              const ni = this.idx(nx, ny);
              this.fireTimer[ni] = 40;
              this.activeHazards.add(ni);
            }
          }
        }
      }
    }

    // Natural ecological regrowth (bounded sample count so 900x900 stays fast)
    const samples = Math.min(260, Math.max(45, Math.round(this.size / 600)));
    for (let s = 0; s < samples; s++) {
      const i = Math.floor(Math.random() * this.size);
      const t = this.terrain[i];
      const empty = this.resources[i] === ResourceType.None;
      let changed = false;
      if (t === Terrain.Ash && Math.random() < 0.12) {
        this.terrain[i] = Terrain.Grass;
        changed = true;
      } else if (!empty) {
        continue;
      } else if (t === Terrain.FarmField && Math.random() < 0.35) {
        this.resources[i] = ResourceType.Wheat;
        this.resourceAmount[i] = 3;
        changed = true;
      } else if (t === Terrain.ForestFloor && Math.random() < 0.08) {
        this.resources[i] = Math.random() < 0.82 ? ResourceType.Tree : ResourceType.Berry;
        this.resourceAmount[i] = 3;
        changed = true;
      } else if (t === Terrain.Grass && Math.random() < 0.02) {
        this.resources[i] = Math.random() < 0.7 ? ResourceType.Berry : ResourceType.Tree;
        this.resourceAmount[i] = 3;
        changed = true;
      } else if (t === Terrain.Tundra && Math.random() < 0.03) {
        this.resources[i] = ResourceType.Tree;
        this.resourceAmount[i] = 2;
        changed = true;
      } else if ((t === Terrain.Savanna && Math.random() < 0.008) || (t === Terrain.Desert && Math.random() < 0.004)) {
        this.resources[i] = ResourceType.Tree;
        this.resourceAmount[i] = 2;
        changed = true;
      }
      if (changed) this.markTile(i % this.width, Math.floor(i / this.width));
    }
  }

  private updateClouds() {
    // Wind slowly drifts in direction and strength
    this.wind.angle += (Math.random() - 0.5) * 0.004;
    this.wind.speed = Math.max(0.018, Math.min(0.06, this.wind.speed + (Math.random() - 0.5) * 0.0008));
    const wx = Math.cos(this.wind.angle) * this.wind.speed;
    const wy = Math.sin(this.wind.angle) * this.wind.speed * 0.6;

    const target = Math.min(42, Math.max(5, Math.round(this.size / 3200)));
    if (this.clouds.length < target && Math.random() < 0.02) {
      // Clouds prefer to condense over the ocean (evaporation)
      let px = Math.random() * this.width;
      let py = Math.random() * this.height;
      for (let tries = 0; tries < 6; tries++) {
        if (this.isWater(Math.floor(px), Math.floor(py))) break;
        px = Math.random() * this.width;
        py = Math.random() * this.height;
      }
      this.clouds.push(this.createCloud(px, py));
    }

    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const c = this.clouds[i];
      const drift = 0.75 + 6 / (c.radius + 6);
      c.x += wx * drift;
      c.y += wy * drift;
      c.life--;
      const m = c.radius * 2;
      if (c.life <= 0 || c.x < -m || c.y < -m || c.x > this.width + m || c.y > this.height + m) {
        this.clouds.splice(i, 1);
        continue;
      }
      if (c.kind === 'fair') continue;

      // Rain extinguishes fires and nourishes plants underneath
      if (this.tickCount % 4 === 0) {
        const n = Math.ceil(c.radius * (c.kind === 'storm' ? 0.8 : 0.5));
        for (let k = 0; k < n; k++) {
          const tx = Math.floor(c.x + (Math.random() - 0.5) * c.radius * 2.2);
          const ty = Math.floor(c.y + (Math.random() - 0.5) * c.radius * 1.1);
          if (!this.inBounds(tx, ty)) continue;
          const idx = this.idx(tx, ty);
          if (this.fireTimer[idx] > 0) this.fireTimer[idx] = 0;
          const t = this.terrain[idx];
          if (t === Terrain.Ash) {
            this.terrain[idx] = Terrain.Grass;
            this.markTile(tx, ty);
          } else if (
            (t === Terrain.Grass || t === Terrain.ForestFloor) &&
            this.resources[idx] === ResourceType.None &&
            Math.random() < 0.05
          ) {
            this.resources[idx] = Math.random() < 0.65 ? ResourceType.Tree : ResourceType.Berry;
            this.resourceAmount[idx] = 3;
            this.markTile(tx, ty);
          }
        }
      }

      if (c.kind === 'storm' && c.life > 200) {
        c.strikeTimer--;
        if (c.strikeTimer <= 0) {
          const sx = c.x + (Math.random() - 0.5) * c.radius * 1.6;
          const sy = c.y + (Math.random() - 0.5) * c.radius * 0.8;
          if (this.inBounds(Math.floor(sx), Math.floor(sy))) {
            this.lightningStrike(sx, sy, 2.2, 55);
            sound.playExplosion(false);
          }
          c.strikeTimer = 90 + Math.floor(Math.random() * 200);
        }
      }
    }
  }

  private updateBuildings() {
    for (let i = this.buildings.length - 1; i >= 0; i--) {
      const b = this.buildings[i];
      if (b.hp <= 0) {
        this.buildings.splice(i, 1);
        continue;
      }
      if (this.fireTimer[this.idx(b.tx, b.ty)] > 0) b.hp -= 0.4;
      if (b.cooldown > 0) b.cooldown--;

      if (b.type === 'watchtower' && b.cooldown === 0) {
        const k = this.kingdoms.get(b.kingdomId);
        const nearby = this.queryNearbyActors(b.tx + 0.5, b.ty + 0.5, 11);
        for (const target of nearby) {
          const isHostileMonster =
            target.species === 'zombie' || target.species === 'wolf' || target.species === 'bear' || target.species === 'dragon';
          const isWarEnemy =
            target.species === 'human' &&
            target.kingdomId > 0 &&
            target.kingdomId !== b.kingdomId &&
            k?.relations[target.kingdomId] === 'war';
          if (isHostileMonster || isWarEnemy) {
            this.projectiles.push({
              x: b.tx + 0.5,
              y: b.ty - 0.2,
              tx: target.x,
              ty: target.y,
              speed: 0.45,
              damage: 18,
              kingdomId: b.kingdomId,
              color: k?.color ?? '#ffd666',
            });
            b.cooldown = 32;
            break;
          }
        }
      }

      if (b.type === 'mine' && this.tickCount % 90 === 0) {
        const k = this.kingdoms.get(b.kingdomId);
        if (k) {
          k.stone += 2;
          if (k.techs.includes('mining')) {
            k.iron += 1;
            if (Math.random() < 0.25) k.gold += 1;
          }
        }
      }

      if (b.type === 'farm' && this.tickCount % 80 === 0) {
        const k = this.kingdoms.get(b.kingdomId);
        if (k) k.food += 4;
      }
    }
  }

  private updateProjectiles() {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= p.speed + 0.25) {
        const targets = this.queryNearbyActors(p.tx, p.ty, 1.4);
        for (const t of targets) {
          if (t.kingdomId !== p.kingdomId) {
            t.hp -= p.damage;
            break;
          }
        }
        this.projectiles.splice(i, 1);
      } else {
        p.x += (dx / dist) * p.speed;
        p.y += (dy / dist) * p.speed;
      }
    }
  }

  private updateParticles() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life--;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  // ---------- Kingdoms ----------
  private yearlyKingdomTick() {
    this.kingdoms.forEach((k) => {
      k.population = 0;
      k.soldiers = 0;
      k.territoryTiles = 0;
    });

    for (let i = 0; i < this.size; i++) {
      const tid = this.territory[i];
      if (tid > 0) {
        const k = this.kingdoms.get(tid);
        if (k) k.territoryTiles++;
      }
    }

    for (const a of this.actors) {
      a.age++;
      if (a.age > a.maxAge) a.hp -= 18;
      if (a.species === 'human' && a.kingdomId > 0) {
        const k = this.kingdoms.get(a.kingdomId);
        if (k) {
          k.population++;
          if (a.role === 'warrior') k.soldiers++;
        }
      }
    }

    this.kingdoms.forEach((k) => {
      if (k.population <= 0) {
        const w = this.width;
        for (let i = 0; i < this.size; i++) {
          if (this.territory[i] === k.id) {
            this.territory[i] = 0;
            this.markTile(i % w, Math.floor(i / w));
          }
        }
        this.addChronicle('kingdom', `La nación de ${k.name} desapareció en las arenas del tiempo.`, k.capitalX, k.capitalY);
        this.kingdoms.delete(k.id);
        return;
      }

      const currentKing = k.kingId ? this.actors.find((a) => a.id === k.kingId && a.hp > 0) : undefined;
      if (!currentKing) {
        const candidate = this.actors.find((a) => a.species === 'human' && a.kingdomId === k.id && a.age >= 16);
        if (candidate) {
          candidate.role = 'king';
          k.kingId = candidate.id;
        }
      }

      // Mobilize army if at war
      const atWar = Object.values(k.relations).some((rel) => rel === 'war');
      if (atWar && k.soldiers < Math.ceil(k.population * 0.48)) {
        for (const a of this.actors) {
          if (a.species === 'human' && a.kingdomId === k.id && a.age >= 15 && a.role !== 'king' && a.role !== 'warrior') {
            if (Math.random() < 0.35) {
              a.role = 'warrior';
              if (a.weaponTier === 0) a.weaponTier = 1;
              k.soldiers++;
            }
          }
        }
      }

      k.science += Math.max(2, Math.floor(k.population * 0.65));
      const techOrder: TechId[] = ['huts', 'agriculture', 'masonry', 'mining', 'metallurgy', 'navigation'];
      for (const tid of techOrder) {
        if (!k.techs.includes(tid) && k.science >= TECH_META[tid].cost) {
          k.techs.push(tid);
          this.addChronicle('tech', `${k.name} descubrió ${TECH_META[tid].name}.`, k.capitalX, k.capitalY);
          break;
        }
      }

      this.tryExpandKingdomBuildings(k);

      this.kingdoms.forEach((other) => {
        if (other.id <= k.id) return;
        const currentRel = k.relations[other.id] ?? 'peace';
        const king = this.actors.find((a) => a.id === k.kingId);
        const isAggressive = king?.traits.includes('berserker') || king?.traits.includes('pyromaniac');
        const isPeaceful = king?.traits.includes('pacifist');
        const dist = Math.hypot(k.capitalX - other.capitalX, k.capitalY - other.capitalY);
        const closeNeighbors = dist < Math.max(55, this.width * 0.28);

        if (currentRel === 'peace') {
          if (isPeaceful && Math.random() < 0.08) {
            k.relations[other.id] = 'alliance';
            other.relations[k.id] = 'alliance';
            k.gold += 3;
            other.gold += 3;
            this.addChronicle('kingdom', `${k.name} y ${other.name} sellaron una Alianza Comercial.`, k.capitalX, k.capitalY);
          } else if (
            k.population >= 10 &&
            other.population >= 8 &&
            Math.random() < (isAggressive ? 0.1 : closeNeighbors ? 0.045 : 0.02)
          ) {
            this.declareWar(k.id, other.id);
          }
        } else if (currentRel === 'war' && Math.random() < 0.06) {
          this.makePeace(k.id, other.id);
        }
      });
    });
  }

  private claimTerritory(tx: number, ty: number, kingdomId: number, radius: number) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy > radius * radius) continue;
        const nx = tx + dx;
        const ny = ty + dy;
        if (!this.inBounds(nx, ny)) continue;
        const i = this.idx(nx, ny);
        if (this.isLand(this.terrain[i])) this.territory[i] = kingdomId;
      }
    }
    this.markArea(tx, ty, radius);
  }

  private tryExpandKingdomBuildings(k: Kingdom) {
    const kBuildings = this.buildings.filter((b) => b.kingdomId === k.id);
    const maxBuildings = Math.min(54, 4 + Math.floor(k.population * 0.9));
    if (kBuildings.length >= maxBuildings) return;

    let want: BuildingType | null = null;
    const hasHall = kBuildings.some((b) => b.type === 'hall');
    const farms = kBuildings.filter((b) => b.type === 'farm').length;
    const mines = kBuildings.filter((b) => b.type === 'mine').length;
    const forges = kBuildings.filter((b) => b.type === 'forge').length;
    const towers = kBuildings.filter((b) => b.type === 'watchtower').length;
    const docks = kBuildings.filter((b) => b.type === 'dock').length;

    if (k.techs.includes('masonry') && !hasHall && k.wood >= 12 && k.stone >= 10) {
      want = 'hall';
      k.wood -= 12;
      k.stone -= 10;
    } else if (k.techs.includes('navigation') && docks < 3 && k.wood >= 12) {
      if (this.placeCoastalDock(k)) {
        k.wood -= 12;
        return;
      }
    } else if (k.techs.includes('agriculture') && farms < Math.ceil(k.population / 9) && k.wood >= 8) {
      want = 'farm';
      k.wood -= 8;
    } else if (k.techs.includes('mining') && mines < 3 && k.wood >= 8) {
      want = 'mine';
      k.wood -= 8;
    } else if (k.techs.includes('metallurgy') && forges < 2 && k.stone >= 8 && k.iron >= 4) {
      want = 'forge';
      k.stone -= 8;
      k.iron -= 4;
    } else if (k.techs.includes('masonry') && towers < 4 && k.stone >= 8) {
      want = 'watchtower';
      k.stone -= 8;
    } else if (k.techs.includes('masonry') && k.stone >= 6 && k.wood >= 4) {
      want = 'house';
      k.stone -= 6;
      k.wood -= 4;
    } else if (k.techs.includes('huts') && k.wood >= 6) {
      want = 'hut';
      k.wood -= 6;
    }

    if (!want) return;

    const spread = Math.min(28, 9 + Math.floor(kBuildings.length * 0.75));
    for (let attempt = 0; attempt < 28; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 2 + Math.random() * spread;
      const tx = Math.floor(k.capitalX + Math.cos(ang) * dist);
      const ty = Math.floor(k.capitalY + Math.sin(ang) * dist);
      if (!this.isWalkableLand(tx, ty)) continue;
      // Do not build inside another peaceful nation's territory
      const owner = this.territory[this.idx(tx, ty)];
      if (owner !== 0 && owner !== k.id && k.relations[owner] !== 'war') continue;
      if (this.buildings.some((b) => Math.abs(b.tx - tx) <= 1 && Math.abs(b.ty - ty) <= 1)) continue;

      this.buildings.push({
        id: this.nextBuildingId++,
        type: want,
        kingdomId: k.id,
        tx,
        ty,
        hp: want === 'hall' ? 280 : want === 'watchtower' ? 180 : 120,
        maxHp: want === 'hall' ? 280 : want === 'watchtower' ? 180 : 120,
        cooldown: 0,
      });
      const ti = this.idx(tx, ty);
      this.resources[ti] = ResourceType.None;
      this.claimTerritory(tx, ty, k.id, want === 'hall' ? 12 : want === 'watchtower' ? 9 : 7);

      if (want === 'farm') {
        for (let fy = -1; fy <= 1; fy++) {
          for (let fx = -1; fx <= 1; fx++) {
            if (fx === 0 && fy === 0) continue;
            if (this.isWalkableLand(tx + fx, ty + fy)) {
              const fi = this.idx(tx + fx, ty + fy);
              this.terrain[fi] = Terrain.FarmField;
              this.resources[fi] = ResourceType.Wheat;
              this.resourceAmount[fi] = 3;
            }
          }
        }
        this.markArea(tx, ty, 1);
      }
      break;
    }
  }

  private placeCoastalDock(k: Kingdom): boolean {
    const searchDist = Math.min(26, 13 + Math.floor(this.width / 40));
    for (let attempt = 0; attempt < 45; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 3 + Math.random() * searchDist;
      const tx = Math.floor(k.capitalX + Math.cos(ang) * dist);
      const ty = Math.floor(k.capitalY + Math.sin(ang) * dist);
      if (!this.isWalkableLand(tx, ty)) continue;
      const touchesCoast =
        this.isWater(tx - 1, ty) || this.isWater(tx + 1, ty) || this.isWater(tx, ty - 1) || this.isWater(tx, ty + 1);
      if (!touchesCoast) continue;
      if (this.buildings.some((b) => Math.abs(b.tx - tx) <= 2 && Math.abs(b.ty - ty) <= 2)) continue;

      this.buildings.push({ id: this.nextBuildingId++, type: 'dock', kingdomId: k.id, tx, ty, hp: 150, maxHp: 150, cooldown: 0 });
      this.claimTerritory(tx, ty, k.id, 6);
      return true;
    }
    return false;
  }

  private foundNewKingdom(founder: Actor) {
    const tx = Math.floor(founder.x);
    const ty = Math.floor(founder.y);
    if (!this.isWalkableLand(tx, ty)) return;
    if (this.territory[this.idx(tx, ty)] !== 0) {
      founder.kingdomId = this.territory[this.idx(tx, ty)];
      return;
    }

    const minDist = this.width >= 480 ? 34 : this.width >= 360 ? 28 : 22;
    for (const existing of this.kingdoms.values()) {
      if (Math.hypot(existing.capitalX - founder.x, existing.capitalY - founder.y) < minDist) {
        founder.kingdomId = existing.id;
        existing.population++;
        return;
      }
    }

    const id = this.nextKingdomId++;
    const palette = KINGDOM_PALETTE[(id - 1) % KINGDOM_PALETTE.length];
    const usedNames = new Set(Array.from(this.kingdoms.values()).map((k) => k.name));
    const available = KINGDOM_NAMES.filter((n) => !usedNames.has(n));
    const name = available.length > 0 ? available[Math.floor(Math.random() * available.length)] : `Nación ${id}`;

    const kingdom: Kingdom = {
      id,
      name,
      motto: KINGDOM_MOTTOS[Math.floor(Math.random() * KINGDOM_MOTTOS.length)],
      color: palette.hex,
      rgb: palette.rgb,
      capitalX: tx + 0.5,
      capitalY: ty + 0.5,
      kingId: founder.id,
      foundedYear: this.year,
      population: 1,
      soldiers: 0,
      territoryTiles: 0,
      warsWon: 0,
      food: 16,
      wood: 10,
      stone: 4,
      iron: 0,
      gold: 0,
      astral: 0,
      science: 5,
      techs: [],
      relations: {},
    };

    this.kingdoms.forEach((other) => {
      kingdom.relations[other.id] = 'peace';
      other.relations[id] = 'peace';
    });

    this.kingdoms.set(id, kingdom);
    founder.kingdomId = id;
    founder.role = 'king';

    for (const n of this.queryNearbyActors(founder.x, founder.y, 14)) {
      if (n.species === 'human' && n.kingdomId === 0) {
        n.kingdomId = id;
        kingdom.population++;
      }
    }

    this.buildings.push({ id: this.nextBuildingId++, type: 'campfire', kingdomId: id, tx, ty, hp: 100, maxHp: 100, cooldown: 0 });
    this.resources[this.idx(tx, ty)] = ResourceType.None;
    this.claimTerritory(tx, ty, id, 9);
    sound.playKingdomFounded();
    this.addChronicle('kingdom', `${founder.name} fundó la nación de ${name}.`, founder.x, founder.y);
  }

  // ---------- Actor behaviour ----------
  private updateActors() {
    const af = Math.min(2.0, this.areaFactor);
    for (let i = this.actors.length - 1; i >= 0; i--) {
      const a = this.actors[i];

      if (a.hp <= 0) {
        if (a.species === 'human' && a.traits.includes('infected')) this.spawnActor('zombie', a.x, a.y);
        if (a.isFavorite) this.addChronicle('disaster', `El favorito ${a.name} pereció a los ${a.age} años.`, a.x, a.y);
        this.actors.splice(i, 1);
        continue;
      }

      if (a.attackCooldown > 0) a.attackCooldown--;
      if (a.reproCooldown > 0) a.reproCooldown--;
      if (a.inspiredTimer > 0) a.inspiredTimer--;

      const tx = Math.floor(a.x);
      const ty = Math.floor(a.y);
      if (this.inBounds(tx, ty) && a.species !== 'dragon' && a.species !== 'fish') {
        const tileIdx = this.idx(tx, ty);
        if (this.fireTimer[tileIdx] > 0 || this.terrain[tileIdx] === Terrain.Lava) a.hp -= 1.2;
        if (
          a.species === 'human' &&
          this.terrain[tileIdx] === Terrain.Snow &&
          !a.traits.includes('giant') &&
          !a.traits.includes('blessed')
        ) {
          a.energy = Math.max(0, a.energy - 0.08);
          if (a.energy <= 2) a.hp -= 0.15;
        }
      }

      if (a.traits.includes('infected')) {
        a.hp -= 0.12;
        if (Math.random() < 0.015) {
          for (const other of this.queryNearbyActors(a.x, a.y, 2.2)) {
            if (
              other.species === 'human' &&
              !other.traits.includes('immune') &&
              !other.traits.includes('blessed') &&
              !other.traits.includes('infected')
            ) {
              other.traits.push('infected');
            }
          }
        }
      }

      if (a.traits.includes('blessed') && a.hp < a.maxHp) a.hp = Math.min(a.maxHp, a.hp + 0.08);

      switch (a.species) {
        case 'dragon':
          this.stepDragon(a);
          break;
        case 'zombie':
          this.stepZombie(a);
          break;
        case 'wolf':
          this.stepPredator(a, { speed: 0.095, prey: ['sheep', 'deer'], humanHunger: 55, dmg: 16, cooldown: 28, cap: Math.round(30 * af), reproCd: 520 });
          break;
        case 'bear':
          this.stepPredator(a, { speed: 0.075, prey: ['sheep', 'deer', 'fish'], humanHunger: 35, dmg: 30, cooldown: 40, cap: Math.round(14 * af), reproCd: 900 });
          break;
        case 'sheep':
          this.stepHerbivore(a, { speed: 0.04, fleeSpeed: 0.09, cap: Math.round(60 * af), reproCd: 380, eatsBerries: false, fearsHumans: false });
          break;
        case 'deer':
          this.stepHerbivore(a, { speed: 0.05, fleeSpeed: 0.125, cap: Math.round(50 * af), reproCd: 440, eatsBerries: true, fearsHumans: true });
          break;
        case 'fish':
          this.stepFish(a, Math.round(90 * af));
          break;
        default:
          this.stepHuman(a);
      }
    }
  }

  private stepDragon(a: Actor) {
    if (Math.hypot(a.targetX - a.x, a.targetY - a.y) < 3 || Math.random() < 0.01) {
      a.targetX = 12 + Math.random() * (this.width - 24);
      a.targetY = 12 + Math.random() * (this.height - 24);
    }
    this.moveTowards(a, a.targetX, a.targetY, 0.14, true);
    if (a.attackCooldown === 0 && Math.random() < 0.06) {
      const victims = this.queryNearbyActors(a.x, a.y, 6);
      if (victims.some((v) => v.id !== a.id && v.species !== 'fish')) {
        this.damageArea(a.x, a.y, 4.5, 38, true);
        this.emitBurst(a.x, a.y, '#ff6b3d', 10);
        a.attackCooldown = 45;
      }
    }
  }

  private stepZombie(a: Actor) {
    const near = this.queryNearbyActors(a.x, a.y, 10);
    let target: Actor | null = null;
    let bestD = 999;
    for (const o of near) {
      if (o.species === 'human' || o.species === 'sheep' || o.species === 'deer') {
        const d = Math.hypot(o.x - a.x, o.y - a.y);
        if (d < bestD) {
          bestD = d;
          target = o;
        }
      }
    }
    if (target) {
      a.task = 'fighting';
      this.moveTowards(a, target.x, target.y, 0.065, false);
      if (bestD < 1.1 && a.attackCooldown === 0) {
        target.hp -= 14;
        if (
          target.species === 'human' &&
          !target.traits.includes('immune') &&
          !target.traits.includes('blessed') &&
          !target.traits.includes('infected') &&
          Math.random() < 0.45
        ) {
          target.traits.push('infected');
        }
        if (target.hp <= 0) a.kills++;
        a.attackCooldown = 30;
      }
    } else {
      this.wanderLand(a, 0.04);
    }
  }

  private stepPredator(a: Actor, cfg: PredatorCfg) {
    a.hunger = Math.max(0, a.hunger - 0.03);
    if (a.hunger <= 0) a.hp -= 0.1;

    const near = this.queryNearbyActors(a.x, a.y, 9);
    let prey: Actor | null = null;
    let bestD = 999;
    for (const o of near) {
      if (o.id === a.id) continue;
      if (cfg.prey.includes(o.species) || (o.species === 'human' && a.hunger < cfg.humanHunger)) {
        const d = Math.hypot(o.x - a.x, o.y - a.y);
        if (d < bestD) {
          bestD = d;
          prey = o;
        }
      }
    }
    if (prey && a.hunger < 92) {
      a.task = 'fighting';
      this.moveTowards(a, prey.x, prey.y, cfg.speed, false);
      if (bestD < 1.25 && a.attackCooldown === 0) {
        prey.hp -= cfg.dmg;
        if (prey.hp <= 0) {
          a.hunger = 100;
          a.kills++;
        }
        a.attackCooldown = cfg.cooldown;
      }
      return;
    }
    if (a.hunger > 75 && a.reproCooldown === 0 && this.speciesCount[a.species] < cfg.cap) {
      const mate = near.find((o) => o.species === a.species && o.id !== a.id && o.reproCooldown === 0);
      if (mate) {
        this.spawnActor(a.species, a.x, a.y, { generation: Math.max(a.generation, mate.generation) + 1 });
        a.reproCooldown = cfg.reproCd;
        mate.reproCooldown = cfg.reproCd;
      }
    }
    this.wanderLand(a, cfg.speed * 0.55);
  }

  private stepHerbivore(a: Actor, cfg: HerbivoreCfg) {
    a.hunger = Math.max(0, a.hunger - 0.025);
    if (a.hunger <= 0) a.hp -= 0.1;
    const tx = Math.floor(a.x);
    const ty = Math.floor(a.y);
    if (this.inBounds(tx, ty)) {
      const i = this.idx(tx, ty);
      const t = this.terrain[i];
      if (
        (t === Terrain.Grass || t === Terrain.ForestFloor || t === Terrain.Savanna || t === Terrain.Tundra || t === Terrain.FarmField) &&
        a.hunger < 92
      ) {
        a.hunger = Math.min(100, a.hunger + 0.35);
        a.task = 'grazing';
      }
      if (cfg.eatsBerries && a.hunger < 70 && this.resources[i] === ResourceType.Berry) {
        this.useTileResource(i);
        a.hunger = Math.min(100, a.hunger + 30);
      }
    }

    const near = this.queryNearbyActors(a.x, a.y, 6);
    const threat = near.find(
      (o) =>
        o.species === 'wolf' ||
        o.species === 'bear' ||
        o.species === 'zombie' ||
        o.species === 'dragon' ||
        (cfg.fearsHumans && o.species === 'human' && Math.hypot(o.x - a.x, o.y - a.y) < 3)
    );
    if (threat) {
      a.task = 'fleeing';
      this.moveTowards(a, a.x + (a.x - threat.x) * 3, a.y + (a.y - threat.y) * 3, cfg.fleeSpeed, false);
      return;
    }

    if (a.hunger > 80 && a.reproCooldown === 0 && this.speciesCount[a.species] < cfg.cap) {
      const mate = near.find((o) => o.species === a.species && o.id !== a.id && o.reproCooldown === 0);
      if (mate) {
        this.spawnActor(a.species, a.x, a.y, { generation: Math.max(a.generation, mate.generation) + 1 });
        a.reproCooldown = cfg.reproCd;
        mate.reproCooldown = cfg.reproCd;
      }
    }
    this.wanderLand(a, cfg.speed);
  }

  private stepFish(a: Actor, cap: number) {
    a.task = 'swimming';
    if (Math.hypot(a.targetX - a.x, a.targetY - a.y) < 0.6 || Math.random() < 0.01) {
      for (let tries = 0; tries < 6; tries++) {
        const nx = a.x + (Math.random() - 0.5) * 10;
        const ny = a.y + (Math.random() - 0.5) * 10;
        if (this.isWater(Math.floor(nx), Math.floor(ny))) {
          a.targetX = nx;
          a.targetY = ny;
          break;
        }
      }
    }
    const dx = a.targetX - a.x;
    const dy = a.targetY - a.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.05) {
      const speed = 0.045;
      const nx = a.x + (dx / d) * speed;
      const ny = a.y + (dy / d) * speed;
      if (this.isWater(Math.floor(nx), Math.floor(ny))) {
        a.vx = (dx / d) * speed;
        a.vy = (dy / d) * speed;
        a.x = nx;
        a.y = ny;
      } else {
        a.targetX = a.x;
        a.targetY = a.y;
      }
    }
    // Stranded fish (e.g. land raised under it) slowly die
    if (!this.isWater(Math.floor(a.x), Math.floor(a.y))) a.hp -= 0.5;
    if (a.reproCooldown === 0 && this.speciesCount.fish < cap && Math.random() < 0.004) {
      this.spawnActor('fish', a.x + (Math.random() - 0.5), a.y + (Math.random() - 0.5), { generation: a.generation + 1 });
      a.reproCooldown = 700;
    }
  }

  private stepHuman(a: Actor) {
    a.hunger = Math.max(0, a.hunger - 0.028);
    if (a.hunger <= 0) a.hp -= 0.14;
    if (a.hunger > 60 && a.hp < a.maxHp) a.hp = Math.min(a.maxHp, a.hp + 0.04);

    let speed = 0.072;
    if (a.traits.includes('swift')) speed *= 1.45;
    if (a.inspiredTimer > 0) speed *= 1.45;
    if (a.onBoat) speed *= 1.55;

    const kingdom = a.kingdomId > 0 ? this.kingdoms.get(a.kingdomId) : undefined;
    if (a.kingdomId > 0 && !kingdom) {
      a.kingdomId = 0;
      a.role = 'settler';
    }

    if (kingdom && a.age >= 15 && this.tickCount % 60 === 0) {
      if (kingdom.astral > 0 && kingdom.techs.includes('metallurgy') && a.weaponTier < 4) {
        kingdom.astral--;
        a.weaponTier = 4;
        if (a.role !== 'king') a.role = 'warrior';
      } else if (kingdom.iron > 1 && kingdom.techs.includes('metallurgy') && a.weaponTier < 3) {
        kingdom.iron -= 2;
        a.weaponTier = 3;
        if (Math.random() < 0.5 && a.role !== 'king') a.role = 'warrior';
      } else if (kingdom.stone > 2 && kingdom.techs.includes('masonry') && a.weaponTier < 2) {
        kingdom.stone -= 2;
        a.weaponTier = 2;
      } else if (kingdom.wood > 2 && a.weaponTier < 1) {
        kingdom.wood -= 1;
        a.weaponTier = 1;
      }
    }

    // 1. Threats & enemies
    const near = this.queryNearbyActors(a.x, a.y, 8.5);
    let enemy: Actor | null = null;
    let enemyDist = 999;
    for (const o of near) {
      if (o.id === a.id) continue;
      const isMonster = o.species === 'zombie' || o.species === 'wolf' || o.species === 'bear' || o.species === 'dragon';
      const isWarRival =
        o.species === 'human' &&
        a.kingdomId > 0 &&
        o.kingdomId > 0 &&
        o.kingdomId !== a.kingdomId &&
        kingdom?.relations[o.kingdomId] === 'war';
      if (isMonster || isWarRival) {
        const d = Math.hypot(o.x - a.x, o.y - a.y);
        if (d < enemyDist) {
          enemyDist = d;
          enemy = o;
        }
      }
    }

    if (enemy && !a.onBoat) {
      const shouldFlee =
        (a.traits.includes('pacifist') && a.hp < a.maxHp * 0.65) ||
        (enemy.species === 'dragon' && a.weaponTier < 3) ||
        a.age < 12;
      if (shouldFlee) {
        a.task = 'fleeing';
        this.moveTowards(a, a.x + (a.x - enemy.x) * 3, a.y + (a.y - enemy.y) * 3, speed, false);
        return;
      }
      a.task = 'fighting';
      this.moveTowards(a, enemy.x, enemy.y, speed, false);
      if (enemyDist < 1.15 && a.attackCooldown === 0) {
        let dmg = 10 + a.weaponTier * 7;
        if (a.traits.includes('berserker')) dmg *= 1.55;
        if (a.traits.includes('giant')) dmg *= 1.3;
        if (a.traits.includes('blessed')) dmg *= 1.35;
        enemy.hp -= dmg;
        if (a.traits.includes('pyromaniac') && Math.random() < 0.18) {
          const etx = Math.floor(enemy.x);
          const ety = Math.floor(enemy.y);
          if (this.inBounds(etx, ety)) this.fireTimer[this.idx(etx, ety)] = 30;
        }
        if (enemy.hp <= 0) {
          a.kills++;
          if (enemy.species === 'wolf' || enemy.species === 'bear') a.hunger = Math.min(100, a.hunger + 35);
        }
        a.attackCooldown = 24;
      }
      return;
    }

    // 2. Sailing (strictly water-only: boats NEVER move over land!)
    if (a.onBoat) {
      const curX = Math.floor(a.x);
      const curY = Math.floor(a.y);
      if (!this.isWater(curX, curY)) {
        a.onBoat = false;
        return;
      }
      a.task = 'sailing';
      const dx = a.targetX - a.x;
      const dy = a.targetY - a.y;
      const distToDest = Math.hypot(dx, dy);
      if (distToDest < 0.25) {
        a.onBoat = false;
        return;
      }
      const step = Math.min(speed, distToDest);
      const nx = a.x + (dx / distToDest) * step;
      const ny = a.y + (dy / distToDest) * step;
      const ntx = Math.floor(nx);
      const nty = Math.floor(ny);

      if (this.isWater(ntx, nty)) {
        a.vx = (dx / distToDest) * step;
        a.vy = (dy / distToDest) * step;
        a.x = nx;
        a.y = ny;
        return;
      }

      if (this.isWalkableLand(ntx, nty)) {
        // Reached shore! Disembark onto walkable land
        a.x = nx;
        a.y = ny;
        a.onBoat = false;
        if (this.territory[this.idx(ntx, nty)] === 0 && a.kingdomId > 0) {
          const home = this.kingdoms.get(a.kingdomId);
          const farFromHome = !home || Math.hypot(home.capitalX - nx, home.capitalY - ny) > 26;
          if (farFromHome && Math.random() < 0.4 && this.kingdoms.size < this.maxKingdoms) {
            a.kingdomId = 0;
            this.foundNewKingdom(a);
          } else {
            this.claimTerritory(ntx, nty, a.kingdomId, 5);
          }
        }
        return;
      }

      // Blocked by map edge or lava -> pick a nearby water or land tile
      a.targetX = a.x + (Math.random() - 0.5) * 16;
      a.targetY = a.y + (Math.random() - 0.5) * 16;
      return;
    }

    // 3. Food: granary, berries/wheat, hunting & fishing
    if (a.hunger < 48) {
      if (kingdom && kingdom.food > 0) {
        kingdom.food--;
        a.hunger = Math.min(100, a.hunger + 48);
      } else {
        a.task = 'foraging';
        const foodTile = this.findNearbyResource(a.x, a.y, [ResourceType.Berry, ResourceType.Wheat], 10);
        if (foodTile) {
          this.moveTowards(a, foodTile.x + 0.5, foodTile.y + 0.5, speed, false);
          if (Math.hypot(foodTile.x + 0.5 - a.x, foodTile.y + 0.5 - a.y) < 1.0) {
            this.useTileResource(this.idx(foodTile.x, foodTile.y));
            a.hunger = Math.min(100, a.hunger + 50);
            if (kingdom) kingdom.food += a.traits.includes('pacifist') ? 3 : 2;
          }
          return;
        }
        let game: Actor | null = null;
        let gd = 999;
        for (const o of near) {
          if (o.species === 'sheep' || o.species === 'deer' || o.species === 'fish') {
            const d = Math.hypot(o.x - a.x, o.y - a.y);
            if (d < gd) {
              gd = d;
              game = o;
            }
          }
        }
        if (game) {
          this.moveTowards(a, game.x, game.y, speed, false);
          if (gd < 1.5 && a.attackCooldown === 0) {
            game.hp -= 12 + a.weaponTier * 7;
            a.attackCooldown = 24;
            if (game.hp <= 0) {
              a.hunger = Math.min(100, a.hunger + 55);
              if (kingdom) kingdom.food += 4;
            }
          }
          return;
        }
      }
    }

    // 4. Found a tribe
    if (a.kingdomId === 0 && a.age >= 15 && this.kingdoms.size < this.maxKingdoms && Math.random() < 0.015) {
      this.foundNewKingdom(a);
      return;
    }

    // 5. Reproduction with genetic inheritance
    const humanCap = Math.min(1600, Math.round(this.size / 65));
    if (a.age >= 16 && a.age <= a.maxAge * 0.78 && a.hunger > 62 && a.reproCooldown === 0 && this.speciesCount.human < humanCap) {
      const partner = near.find(
        (o) =>
          o.species === 'human' &&
          o.id !== a.id &&
          o.sex !== a.sex &&
          o.age >= 16 &&
          o.hunger > 55 &&
          o.reproCooldown === 0 &&
          (o.kingdomId === a.kingdomId || a.kingdomId === 0)
      );
      if (partner) {
        const { traits, mutated } = this.inheritTraits(a, partner);
        const childGen = Math.max(a.generation, partner.generation) + 1;
        const child = this.spawnActor('human', a.x, a.y, { traits, generation: childGen, kingdomId: a.kingdomId || partner.kingdomId });
        if (child) {
          a.children++;
          partner.children++;
          a.reproCooldown = 360;
          partner.reproCooldown = 360;
          if (this.particles.length < 450) {
            this.particles.push({ x: a.x, y: a.y - 0.8, vx: 0, vy: -0.04, color: '#ff7c9c', size: 2.5, life: 24, maxLife: 24, kind: 'heart' });
          }
          if (mutated && childGen >= 3 && Math.random() < 0.35) {
            this.addChronicle('evolution', `En la generación ${childGen} nació ${child.name} con una mutación genética.`, child.x, child.y);
          }
        }
      }
    }

    // 6. Kingdom duties
    if (kingdom) {
      const warEnemyId = Object.keys(kingdom.relations)
        .map(Number)
        .find((oid) => kingdom.relations[oid] === 'war' && this.kingdoms.has(oid));

      if (warEnemyId && (a.role === 'warrior' || a.traits.includes('berserker'))) {
        const enemyKingdom = this.kingdoms.get(warEnemyId)!;
        a.task = 'fighting';
        const moved = this.moveTowards(a, enemyKingdom.capitalX, enemyKingdom.capitalY, speed, false);

        // Conquer enemy territory and capture buildings while advancing!
        const cx = Math.floor(a.x);
        const cy = Math.floor(a.y);
        if (this.inBounds(cx, cy) && this.territory[this.idx(cx, cy)] === warEnemyId) {
          this.claimTerritory(cx, cy, kingdom.id, 3);
          for (const b of this.buildings) {
            if (b.kingdomId === warEnemyId && Math.hypot(b.tx - cx, b.ty - cy) <= 2.5) {
              b.kingdomId = kingdom.id;
              this.claimTerritory(b.tx, b.ty, kingdom.id, 6);
              this.emitBurst(b.tx + 0.5, b.ty + 0.5, kingdom.color, 10);
            }
          }
        }

        // If soldier reaches the enemy capital with no defenders right there, annex the enemy nation!
        if (Math.hypot(a.x - enemyKingdom.capitalX, a.y - enemyKingdom.capitalY) < 3.2) {
          const defenders = this.queryNearbyActors(enemyKingdom.capitalX, enemyKingdom.capitalY, 7).filter(
            (o) => o.species === 'human' && o.kingdomId === warEnemyId && (o.role === 'warrior' || o.role === 'king')
          );
          if (defenders.length === 0) {
            for (let ti = 0; ti < this.size; ti++) {
              if (this.territory[ti] === warEnemyId) this.territory[ti] = kingdom.id;
            }
            for (const b of this.buildings) {
              if (b.kingdomId === warEnemyId) b.kingdomId = kingdom.id;
            }
            for (const citizen of this.actors) {
              if (citizen.kingdomId === warEnemyId) {
                citizen.kingdomId = kingdom.id;
                if (citizen.role === 'king') citizen.role = 'settler';
              }
            }
            kingdom.warsWon = (kingdom.warsWon ?? 0) + 1;
            kingdom.gold += enemyKingdom.gold + 10;
            kingdom.wood += enemyKingdom.wood;
            kingdom.stone += enemyKingdom.stone;
            this.fullRedraw = true;
            this.addChronicle(
              'war',
              `¡${kingdom.name} conquistó y anexó por completo a ${enemyKingdom.name}!`,
              enemyKingdom.capitalX,
              enemyKingdom.capitalY
            );
            this.emitBurst(enemyKingdom.capitalX, enemyKingdom.capitalY, kingdom.color, 26);
            this.kingdoms.delete(warEnemyId);
            this.kingdoms.forEach((other) => {
              delete other.relations[warEnemyId];
            });
            sound.playKingdomFounded();
            return;
          }
        }

        if (!moved && (kingdom.techs.includes('navigation') || Math.random() < 0.08)) {
          const water = this.findAdjacentWater(Math.floor(a.x), Math.floor(a.y), enemyKingdom.capitalX, enemyKingdom.capitalY);
          if (water) {
            a.x = water.x;
            a.y = water.y;
            a.onBoat = true;
            a.targetX = enemyKingdom.capitalX;
            a.targetY = enemyKingdom.capitalY;
          }
        }
        return;
      }

      if (kingdom.techs.includes('navigation') && kingdom.population >= 10 && Math.random() < 0.0012 && a.role !== 'king') {
        const dock = this.buildings.find((b) => b.kingdomId === kingdom.id && b.type === 'dock');
        if (dock) {
          const spot = this.findSpot(
            Math.random,
            (t) => t === Terrain.Grass || t === Terrain.ForestFloor,
            [{ x: kingdom.capitalX, y: kingdom.capitalY }],
            30
          );
          const water = spot ? this.findAdjacentWater(dock.tx, dock.ty, spot.x, spot.y) : null;
          if (spot && water) {
            a.x = water.x;
            a.y = water.y;
            a.onBoat = true;
            a.targetX = spot.x;
            a.targetY = spot.y;
            return;
          }
        }
      }

      if (Math.hypot(a.targetX - a.x, a.targetY - a.y) < 1.1) {
        const txNow = Math.floor(a.x);
        const tyNow = Math.floor(a.y);
        if (this.inBounds(txNow, tyNow)) {
          const idx = this.idx(txNow, tyNow);
          const res = this.resources[idx];
          if (res !== ResourceType.None) {
            this.useTileResource(idx);
            const bonus = a.traits.includes('genius') ? 2 : 1;
            kingdom.science += a.traits.includes('genius') ? 1.4 : 0.4;
            if (res === ResourceType.Tree) kingdom.wood += 2 * bonus;
            else if (res === ResourceType.Berry || res === ResourceType.Wheat) kingdom.food += 3;
            else if (res === ResourceType.Stone) kingdom.stone += 2 * bonus;
            else if (res === ResourceType.Iron) kingdom.iron += 2;
            else if (res === ResourceType.Gold) kingdom.gold += 2;
            else if (res === ResourceType.AstralOre) kingdom.astral += 2;
          }
        }

        if (Math.random() < 0.65) {
          const wanted: number[] = [ResourceType.Tree, ResourceType.Berry, ResourceType.Stone];
          if (kingdom.techs.includes('mining')) wanted.push(ResourceType.Iron, ResourceType.Gold, ResourceType.AstralOre);
          const tile = this.findNearbyResource(a.x, a.y, wanted, 14);
          if (tile) {
            a.targetX = tile.x + 0.5;
            a.targetY = tile.y + 0.5;
            a.task = this.resources[this.idx(tile.x, tile.y)] === ResourceType.Tree ? 'chopping' : 'mining';
          } else {
            a.targetX = kingdom.capitalX + (Math.random() - 0.5) * 14;
            a.targetY = kingdom.capitalY + (Math.random() - 0.5) * 14;
            a.task = 'wandering';
          }
        } else {
          a.targetX = kingdom.capitalX + (Math.random() - 0.5) * 12;
          a.targetY = kingdom.capitalY + (Math.random() - 0.5) * 12;
          a.task = 'wandering';
        }
      }

      this.moveTowards(a, a.targetX, a.targetY, speed, false);
      return;
    }

    this.wanderLand(a, speed);
  }

  private useTileResource(idx: number) {
    if (this.resourceAmount[idx] > 1) {
      this.resourceAmount[idx]--;
    } else {
      this.resources[idx] = ResourceType.None;
      this.resourceAmount[idx] = 0;
    }
    this.markTile(idx % this.width, Math.floor(idx / this.width));
  }

  private findNearbyResource(wx: number, wy: number, types: number[], radius: number): { x: number; y: number } | null {
    const cx = Math.floor(wx);
    const cy = Math.floor(wy);
    for (let sample = 0; sample < 22; sample++) {
      const tx = cx + Math.floor((Math.random() - 0.5) * radius * 2);
      const ty = cy + Math.floor((Math.random() - 0.5) * radius * 2);
      if (!this.inBounds(tx, ty)) continue;
      if (types.includes(this.resources[this.idx(tx, ty)])) return { x: tx, y: ty };
    }
    return null;
  }

  private wanderLand(a: Actor, speed: number) {
    if (a.task !== 'grazing') a.task = 'wandering';
    if (Math.hypot(a.targetX - a.x, a.targetY - a.y) < 1.0 || Math.random() < 0.02) {
      const nx = a.x + (Math.random() - 0.5) * 10;
      const ny = a.y + (Math.random() - 0.5) * 10;
      if (this.isWalkableLand(Math.floor(nx), Math.floor(ny))) {
        a.targetX = nx;
        a.targetY = ny;
      }
    }
    this.moveTowards(a, a.targetX, a.targetY, speed, false);
  }

  private moveTowards(a: Actor, tx: number, ty: number, speed: number, ignoreWater: boolean): boolean {
    const dx = tx - a.x;
    const dy = ty - a.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.05) {
      a.vx = 0;
      a.vy = 0;
      return true;
    }
    const step = Math.min(speed, dist);
    const nx = a.x + (dx / dist) * step;
    const ny = a.y + (dy / dist) * step;
    if (!this.inBounds(Math.floor(nx), Math.floor(ny))) return false;

    if (ignoreWater || this.isWalkableLand(Math.floor(nx), Math.floor(ny))) {
      a.vx = (dx / dist) * step;
      a.vy = (dy / dist) * step;
      a.x = nx;
      a.y = ny;
      return true;
    }
    if (this.isWalkableLand(Math.floor(nx), Math.floor(a.y))) {
      a.vx = nx - a.x;
      a.vy = 0;
      a.x = nx;
      return true;
    }
    if (this.isWalkableLand(Math.floor(a.x), Math.floor(ny))) {
      a.vx = 0;
      a.vy = ny - a.y;
      a.y = ny;
      return true;
    }
    a.targetX = a.x + (Math.random() - 0.5) * 6;
    a.targetY = a.y + (Math.random() - 0.5) * 6;
    return false;
  }

  // ---------- Queries for UI ----------
  public getSnapshotStats(): WorldSnapshotStats {
    let humans = 0;
    let animals = 0;
    let monsters = 0;
    let maxGen = 1;
    const traitCounts: Record<TraitId, number> = {
      swift: 0, giant: 0, genius: 0, pacifist: 0, berserker: 0, long_lived: 0, immune: 0, pyromaniac: 0, blessed: 0, infected: 0,
    };
    const speciesCounts: Record<Species, number> = {
      human: 0, sheep: 0, deer: 0, wolf: 0, bear: 0, fish: 0, zombie: 0, dragon: 0,
    };

    for (const a of this.actors) {
      speciesCounts[a.species]++;
      if (a.species === 'human') {
        humans++;
        if (a.generation > maxGen) maxGen = a.generation;
        for (const t of a.traits) traitCounts[t] = (traitCounts[t] ?? 0) + 1;
      } else if (a.species === 'zombie' || a.species === 'dragon') {
        monsters++;
      } else {
        animals++;
      }
    }

    return {
      year: this.year,
      dayProgress: this.dayProgress,
      humans,
      animals,
      monsters,
      kingdoms: this.kingdoms.size,
      maxGeneration: maxGen,
      traitCounts,
      speciesCounts,
    };
  }

  public getFloraStats(): FloraStats {
    const trees: Record<TreeKind, number> = { oak: 0, pine: 0, palm: 0, cactus: 0 };
    const out: FloraStats = { trees, berries: 0, wheat: 0, stone: 0, iron: 0, gold: 0, astral: 0, landTiles: 0, biomes: {} };
    for (let i = 0; i < this.size; i++) {
      const t = this.terrain[i];
      if (this.isLand(t)) {
        out.landTiles++;
        out.biomes[t] = (out.biomes[t] ?? 0) + 1;
      }
      switch (this.resources[i]) {
        case ResourceType.Tree:
          trees[treeKindForTerrain(t)]++;
          break;
        case ResourceType.Berry:
          out.berries++;
          break;
        case ResourceType.Wheat:
          out.wheat++;
          break;
        case ResourceType.Stone:
          out.stone++;
          break;
        case ResourceType.Iron:
          out.iron++;
          break;
        case ResourceType.Gold:
          out.gold++;
          break;
        case ResourceType.AstralOre:
          out.astral++;
          break;
      }
    }
    return out;
  }

  public findResourceTile(res: number, kind?: TreeKind): { x: number; y: number } | null {
    const start = Math.floor(Math.random() * this.size);
    for (let k = 0; k < this.size; k++) {
      const i = (start + k) % this.size;
      if (this.resources[i] !== res) continue;
      if (kind && treeKindForTerrain(this.terrain[i]) !== kind) continue;
      return { x: (i % this.width) + 0.5, y: Math.floor(i / this.width) + 0.5 };
    }
    return null;
  }

  // ---------- Save / Load ----------
  public serialize(): WorldSaveData {
    return {
      version: 2,
      width: this.width,
      height: this.height,
      seed: this.seed,
      preset: this.preset,
      year: this.year,
      tickCount: this.tickCount,
      dayProgress: this.dayProgress,
      terrain: this.terrain.slice(),
      elevation: this.elevation.slice(),
      moisture: this.moisture.slice(),
      temperature: this.temperature.slice(),
      resources: this.resources.slice(),
      resourceAmount: this.resourceAmount.slice(),
      fireTimer: this.fireTimer.slice(),
      lavaHeat: this.lavaHeat.slice(),
      territory: this.territory.slice(),
      actors: this.actors.map((a) => ({ ...a, traits: [...a.traits] })),
      buildings: this.buildings.map((b) => ({ ...b })),
      kingdoms: Array.from(this.kingdoms.entries()).map(
        ([id, k]) => [id, { ...k, rgb: [...k.rgb] as [number, number, number], techs: [...k.techs], relations: { ...k.relations } }] as [number, Kingdom]
      ),
      chronicles: this.chronicles.map((c) => ({ ...c })),
      clouds: this.clouds.map((c) => ({ ...c, puffs: c.puffs.map((p) => ({ ...p })) })),
      wind: { ...this.wind },
      nextActorId: this.nextActorId,
      nextBuildingId: this.nextBuildingId,
      nextKingdomId: this.nextKingdomId,
      nextChronicleId: this.nextChronicleId,
      nextCloudId: this.nextCloudId,
    };
  }

  public static fromSave(d: WorldSaveData): PlanetWorld | null {
    if (!d || d.version !== 2 || !d.width || !d.height) return null;
    const size = d.width * d.height;
    if (!d.terrain || d.terrain.length !== size) return null;
    const w = new PlanetWorld({ width: d.width, height: d.height, skipGeneration: true });
    w.seed = d.seed;
    w.preset = d.preset;
    w.year = d.year;
    w.tickCount = d.tickCount;
    w.dayProgress = d.dayProgress ?? 0.3;
    w.terrain.set(d.terrain);
    w.elevation.set(d.elevation);
    w.moisture.set(d.moisture);
    w.temperature.set(d.temperature);
    w.resources.set(d.resources);
    w.resourceAmount.set(d.resourceAmount);
    if (d.fireTimer) w.fireTimer.set(d.fireTimer);
    if (d.lavaHeat) w.lavaHeat.set(d.lavaHeat);
    w.territory.set(d.territory);
    w.actors = d.actors ?? [];
    w.buildings = d.buildings ?? [];
    w.kingdoms = new Map(d.kingdoms ?? []);
    w.chronicles = d.chronicles ?? [];
    w.clouds = d.clouds ?? [];
    w.wind = d.wind ?? { angle: 0.3, speed: 0.035 };
    w.nextActorId = d.nextActorId ?? 100000;
    w.nextBuildingId = d.nextBuildingId ?? 100000;
    w.nextKingdomId = d.nextKingdomId ?? 1000;
    w.nextChronicleId = d.nextChronicleId ?? 100000;
    w.nextCloudId = d.nextCloudId ?? 100000;
    const firstKingdom = w.kingdoms.values().next().value;
    w.startFocus = firstKingdom ? { x: firstKingdom.capitalX, y: firstKingdom.capitalY } : null;
    w.countSpecies();
    w.rebuildSpatialGrid();
    for (let i = 0; i < w.size; i++) {
      if (w.fireTimer[i] > 0 || w.terrain[i] === Terrain.Lava) {
        w.activeHazards.add(i);
      }
    }
    w.fullRedraw = true;
    return w;
  }
}
