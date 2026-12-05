import { sound } from './audio';
import { mulberry32, Noise2D } from './noise';
import {
  CIV_RACES,
  DEFAULT_WORLD_LAWS,
  HERITABLE_TRAITS,
  isCivilizedSpecies,
  RACE_META,
  ResourceType,
  TECH_META,
  Terrain,
  treeKindForTerrain,
  WORLD_AGE_ORDER,
  WORLD_AGES,
} from './types';
import type {
  Actor,
  Building,
  BuildingType,
  ChronicleEvent,
  CivRace,
  Cloud,
  CloudKind,
  FloraStats,
  GodToolId,
  HistoryPoint,
  Kingdom,
  MapPreset,
  Particle,
  Projectile,
  Species,
  TechId,
  Tornado,
  TraitId,
  TreeKind,
  WorldAgeId,
  WorldLaws,
  WorldSaveData,
  WorldSnapshotStats,
} from './types';

const RACE_NAMES: Record<CivRace, string[]> = {
  human: [
    'Ael', 'Kael', 'Lyra', 'Orin', 'Nora', 'Tarek', 'Sora', 'Vael', 'Mira', 'Darian',
    'Elia', 'Ronan', 'Zara', 'Bram', 'Iris', 'Cael', 'Nia', 'Theron', 'Alba', 'Gael',
    'Inés', 'Bruno', 'Selene', 'Iker', 'Maia', 'Teo', 'Lía', 'Dante', 'Olga', 'Rui',
  ],
  elf: [
    'Sylva', 'Aeren', 'Luthien', 'Thalor', 'Faelar', 'Elara', 'Caelum', 'Nienna', 'Elowen', 'Soren',
    'Galen', 'Vanya', 'Aelar', 'Iriel', 'Lorien', 'Naeris', 'Sariel', 'Talia', 'Rael', 'Mirel',
  ],
  orc: [
    'Grom', 'Uruk', 'Krag', 'Azog', 'Thrall', 'Durok', 'Morg', 'Zug', 'Skar', 'Ghor',
    'Ruk', 'Brog', 'Vorg', 'Drak', 'Korg', 'Grish', 'Narg', 'Tusk', 'Urg', 'Shag',
  ],
  dwarf: [
    'Thorin', 'Balin', 'Gimli', 'Dain', 'Brokk', 'Dori', 'Gloin', 'Bofur', 'Thror', 'Kili',
    'Fili', 'Nori', 'Oin', 'Durin', 'Bramli', 'Hilda', 'Astrid', 'Runa', 'Bryn', 'Torin',
  ],
};

const KINGDOM_NAMES = [
  'Solaria', 'Valdor', 'Aethel', 'Eldoria', 'Kaelia', 'Nym', 'Oakhaven', 'Draken',
  'Aurelia', 'Vesperia', 'Thalassa', 'Cinderhold', 'Verdania', 'Borealis', 'Numen', 'Zephira',
  'Ostara', 'Marisol', 'Brumal', 'Ithria', 'Nordheim', 'Alhambra', 'Korsakov', 'Caldera',
  'Lothlorien', 'Khazad', 'Mordrak', 'Sylvania', 'Valhalla', 'Iberia', 'Atlantia', 'Gondar',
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

const SKIN_BY_RACE: Record<CivRace, string[]> = {
  human: ['#f5d0b5', '#e6b894', '#c9936b', '#9e6b47', '#734a2e'],
  elf: ['#f7e3d0', '#f0d4bc', '#e8c7a9'],
  orc: ['#6d9454', '#587d42', '#7ba35c', '#4d6e3a'],
  dwarf: ['#e8be9e', '#d6a482', '#c48f6c'],
};

const HAIR_BY_RACE: Record<CivRace, string[]> = {
  human: ['#2b1e16', '#593a24', '#b87d3b', '#d9b568', '#3c3f47', '#8c3b2b'],
  elf: ['#f5e7a8', '#e6eef2', '#d4b46a', '#c9d9a3'],
  orc: ['#1c1c1e', '#2e241d', '#3b332c'],
  dwarf: ['#b85828', '#8c3b22', '#c78c38', '#4a3525', '#c8ccd0'],
};

const SPECIES_BASE: Record<Species, { hp: number; maxAge: number; name: string }> = {
  human: { hp: 100, maxAge: 78, name: 'Humano' },
  elf: { hp: 95, maxAge: 165, name: 'Elfo' },
  orc: { hp: 140, maxAge: 64, name: 'Orco' },
  dwarf: { hp: 130, maxAge: 120, name: 'Enano' },
  sheep: { hp: 45, maxAge: 32, name: 'Oveja' },
  deer: { hp: 55, maxAge: 30, name: 'Ciervo' },
  wolf: { hp: 75, maxAge: 38, name: 'Lobo Gris' },
  bear: { hp: 170, maxAge: 46, name: 'Oso Pardo' },
  fish: { hp: 12, maxAge: 16, name: 'Pez' },
  zombie: { hp: 95, maxAge: 999, name: 'Caminante' },
  skeleton: { hp: 85, maxAge: 999, name: 'Esqueleto' },
  demon: { hp: 220, maxAge: 999, name: 'Demonio' },
  mage: { hp: 210, maxAge: 400, name: 'Mago Blanco' },
  dragon: { hp: 700, maxAge: 999, name: 'Ignis el Antiguo' },
  ufo: { hp: 520, maxAge: 999, name: 'OVNI Estelar' },
};

const CELL = 8;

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

  public fullRedraw = true;
  public shakeIntensity = 0;
  public dirtyFlags: Uint8Array;
  public dirtyList: number[] = [];
  public activeHazards: Set<number> = new Set();

  public actors: Actor[] = [];
  public buildings: Building[] = [];
  public kingdoms: Map<number, Kingdom> = new Map();
  public clouds: Cloud[] = [];
  public tornadoes: Tornado[] = [];
  public particles: Particle[] = [];
  public projectiles: Projectile[] = [];
  public chronicles: ChronicleEvent[] = [];
  public history: HistoryPoint[] = [];
  public wind = { angle: 0.3, speed: 0.035 };

  public laws: WorldLaws = { ...DEFAULT_WORLD_LAWS };
  public worldAge: WorldAgeId = 'hope';
  public grabbedActorIds: Set<number> = new Set();

  public tickCount = 0;
  public year = 1;
  public dayProgress = 0.3;
  public seed = 1042;
  public preset: MapPreset = 'archipelago';
  public startFocus: { x: number; y: number } | null = null;

  public speciesCount: Record<Species, number> = {
    human: 0, elf: 0, orc: 0, dwarf: 0,
    sheep: 0, deer: 0, wolf: 0, bear: 0, fish: 0,
    zombie: 0, skeleton: 0, demon: 0, mage: 0, dragon: 0, ufo: 0,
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
      this.generateWorld(opts.preset ?? 'continents', opts.seed ?? randomSeed(), opts.emptyLife ?? false);
    }
  }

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
    this.tornadoes = [];
    this.particles = [];
    this.projectiles = [];
    this.chronicles = [];
    this.history = [];
    this.grabbedActorIds.clear();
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
    this.worldAge = 'hope';
    this.wind = { angle: rand() * Math.PI * 2, speed: 0.03 + rand() * 0.015 };

    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const i = this.idx(x, y);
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

    const cloudCount = Math.min(36, Math.max(5, Math.round(this.size / 3600)));
    for (let c = 0; c < cloudCount; c++) {
      this.clouds.push(this.createCloud(rand() * this.width, rand() * this.height, undefined, undefined, rand));
    }

    this.startFocus = null;
    if (preset !== 'empty_ocean' && !emptyLife) {
      this.seedInitialEcosystem(rand);
    }

    this.recordHistory();
    this.addChronicle(
      'miracle',
      emptyLife
        ? 'Un planeta virgen despertó en silencio, esperando tus primeras criaturas.'
        : 'El mundo de Aethel nació en la Era de Esperanza.',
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
      else if (m > 0.68 && t > 0.62) out = Terrain.Jungle;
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
    if (t === Terrain.ForestFloor || t === Terrain.Jungle || t === Terrain.Enchanted || t === Terrain.Mushroom) {
      if (rand() < 0.5) put(ResourceType.Tree, 3 + Math.floor(rand() * 4));
      else if (rand() < 0.08) put(ResourceType.Berry, 3);
    } else if (t === Terrain.Corrupted || t === Terrain.Infernal || t === Terrain.Swamp) {
      if (rand() < 0.25) put(ResourceType.Tree, 3);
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
    const fertile = (t: number) => t === Terrain.Grass || t === Terrain.ForestFloor || t === Terrain.Jungle;
    const tribes = this.width >= 600 ? 8 : this.width >= 480 ? 6 : this.width >= 360 ? 4 : 3;
    const minSep = Math.max(28, this.width * 0.16);
    const spots: Array<{ x: number; y: number }> = [];
    for (let k = 0; k < tribes; k++) {
      const race: CivRace = CIV_RACES[k % CIV_RACES.length];
      const s = this.findSpot(rand, fertile, spots, minSep);
      if (!s) continue;
      spots.push(s);
      for (let n = 0; n < 7; n++) {
        this.spawnActor(race, s.x + (rand() - 0.5) * 4, s.y + (rand() - 0.5) * 4);
      }
    }
    this.startFocus = spots[0] ?? null;

    const af = Math.min(2.2, this.areaFactor);
    const spawnMany = (sp: Species, count: number, pred: (t: number) => boolean) => {
      for (let n = 0; n < count; n++) {
        const p = this.findSpot(rand, pred);
        if (p) this.spawnActor(sp, p.x, p.y);
      }
    };
    spawnMany('sheep', Math.round(22 * af), (t) => t === Terrain.Grass || t === Terrain.Savanna);
    spawnMany('deer', Math.round(18 * af), (t) => t === Terrain.ForestFloor || t === Terrain.Grass || t === Terrain.Tundra);
    spawnMany('wolf', Math.round(6 * af), (t) => t === Terrain.ForestFloor || t === Terrain.Tundra || t === Terrain.Grass);
    spawnMany('bear', Math.round(3 * af), (t) => t === Terrain.ForestFloor || t === Terrain.Tundra || t === Terrain.Hills);
    spawnMany('fish', Math.round(28 * af), (t) => t === Terrain.ShallowWater);
  }

  public addChronicle(category: ChronicleEvent['category'], text: string, x: number, y: number) {
    this.chronicles.unshift({ id: this.nextChronicleId++, year: this.year, category, text, x, y });
    if (this.chronicles.length > 120) this.chronicles.length = 120;
  }

  public setWorldAge(age: WorldAgeId) {
    if (this.worldAge === age) return;
    this.worldAge = age;
    this.addChronicle('miracle', `Comenzó la ${WORLD_AGES[age].name}.`, this.width / 2, this.height / 2);
  }

  private recordHistory() {
    const stats = this.getSnapshotStats();
    this.history.push({
      year: this.year,
      civPop: stats.humans,
      kingdoms: stats.kingdoms,
      animals: stats.animals,
      monsters: stats.monsters,
    });
    if (this.history.length > 100) this.history.shift();
  }

  // ---------- Clouds & weather ----------
  public createCloud(x: number, y: number, radius?: number, kind?: CloudKind, rand: () => number = Math.random): Cloud {
    const sizeBoost = Math.sqrt(this.width / 192);
    const r = radius ?? (4 + rand() * 6) * sizeBoost;
    const roll = rand();
    const k: CloudKind =
      kind ??
      (this.worldAge === 'tears'
        ? roll < 0.75
          ? 'rain'
          : 'storm'
        : this.worldAge === 'sun'
        ? 'fair'
        : roll < 0.55
        ? 'fair'
        : roll < 0.88
        ? 'rain'
        : 'storm');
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

  // ---------- Actors & Traits ----------
  public toggleActorTrait(actorId: number, trait: TraitId) {
    const a = this.actors.find((x) => x.id === actorId);
    if (!a) return;
    if (a.traits.includes(trait)) {
      a.traits = a.traits.filter((t) => t !== trait);
      if (trait === 'giant') a.maxHp = Math.max(40, Math.round(a.maxHp / 1.55));
      if (trait === 'blessed') a.maxHp = Math.max(40, Math.round(a.maxHp / 1.3));
      a.hp = Math.min(a.hp, a.maxHp);
    } else {
      a.traits.push(trait);
      if (trait === 'giant') {
        a.maxHp = Math.round(a.maxHp * 1.55);
        a.hp = a.maxHp;
      } else if (trait === 'blessed') {
        a.maxHp = Math.round(a.maxHp * 1.3);
        a.hp = a.maxHp;
      } else if (trait === 'long_lived') {
        a.maxAge = Math.round(a.maxAge * 1.7);
      }
      this.emitBurst(a.x, a.y, '#ffd666', 6);
    }
  }

  private grantXp(a: Actor, amount: number) {
    if (a.level >= 12) return;
    a.xp += amount;
    const needed = a.level * 25;
    if (a.xp >= needed) {
      a.xp -= needed;
      a.level++;
      a.maxHp = Math.round(a.maxHp * 1.12);
      a.hp = a.maxHp;
      if (a.kills >= 3 && !a.traits.includes('veteran')) {
        a.traits.push('veteran');
      }
    }
  }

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
    } else if (species !== 'dragon' && species !== 'ufo' && !this.isWalkableLand(tx, ty)) {
      return null;
    }

    const isCiv = isCivilizedSpecies(species);
    const traits: TraitId[] = options?.traits
      ? [...options.traits]
      : isCiv
      ? [...RACE_META[species].innateTraits, ...this.rollRandomTraits(options?.champion ? 3 : 1)]
      : [];

    // Deduplicate traits
    const uniqTraits = Array.from(new Set(traits));
    if (options?.champion) {
      if (!uniqTraits.includes('blessed')) uniqTraits.push('blessed');
      if (!uniqTraits.includes('giant')) uniqTraits.push('giant');
      if (!uniqTraits.includes('immortal')) uniqTraits.push('immortal');
    }

    const base = SPECIES_BASE[species];
    let hp = base.hp;
    let maxAge = isCiv ? base.maxAge + Math.floor(Math.random() * 18) : base.maxAge;
    if (uniqTraits.includes('giant')) hp = Math.round(hp * 1.65);
    if (uniqTraits.includes('blessed')) hp = Math.round(hp * 1.35);
    if (uniqTraits.includes('long_lived')) maxAge = Math.round(maxAge * 1.65);

    const name = isCiv
      ? RACE_NAMES[species][Math.floor(Math.random() * RACE_NAMES[species].length)]
      : base.name;

    const skinPool = isCiv ? SKIN_BY_RACE[species] : SKIN_BY_RACE.human;
    const hairPool = isCiv ? HAIR_BY_RACE[species] : HAIR_BY_RACE.human;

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
      age: isCiv && !options?.generation ? 18 + Math.floor(Math.random() * 8) : options?.generation ? 0 : Math.floor(Math.random() * 6),
      maxAge,
      level: options?.champion ? 5 : 1,
      xp: 0,
      hp,
      maxHp: hp,
      hunger: 88,
      energy: 95,
      sex: Math.random() < 0.5 ? 'M' : 'F',
      generation: options?.generation ?? 1,
      children: 0,
      kills: 0,
      traits: uniqTraits,
      kingdomId: options?.kingdomId ?? 0,
      role: options?.champion ? 'warrior' : 'settler',
      task: 'wandering',
      weaponTier: options?.champion ? 4 : species === 'skeleton' ? 1 : species === 'demon' ? 3 : 0,
      skinTone: skinPool[Math.floor(Math.random() * skinPool.length)],
      hairColor: hairPool[Math.floor(Math.random() * hairPool.length)],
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
    if (isCivilizedSpecies(parentA.species)) {
      for (const innate of RACE_META[parentA.species].innateTraits) {
        childTraits.push(innate);
      }
    }
    const pool = new Set<TraitId>([...parentA.traits, ...parentB.traits]);
    pool.forEach((tr) => {
      if (HERITABLE_TRAITS.includes(tr) && !childTraits.includes(tr) && Math.random() < 0.68 && childTraits.length < 5) {
        if (tr === 'pacifist' && childTraits.includes('berserker')) return;
        if (tr === 'berserker' && childTraits.includes('pacifist')) return;
        childTraits.push(tr);
      }
    });

    let mutated: TraitId | null = null;
    const mutRate = this.worldAge === 'wonders' ? 0.34 : 0.16;
    if (Math.random() < mutRate && childTraits.length < 5) {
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

  // ---------- Diplomacy & Rebellions ----------
  public declareWar(idA: number, idB: number): boolean {
    if (idA === idB) return false;
    const a = this.kingdoms.get(idA);
    const b = this.kingdoms.get(idB);
    if (!a || !b || a.relations[idB] === 'war') return false;
    a.relations[idB] = 'war';
    b.relations[idA] = 'war';
    for (const actor of this.actors) {
      if (!isCivilizedSpecies(actor.species) || actor.age < 15 || actor.role === 'king') continue;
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

  public triggerRebellion(kingdomId: number): boolean {
    const parent = this.kingdoms.get(kingdomId);
    if (!parent || parent.population < 8 || this.kingdoms.size >= this.maxKingdoms) return false;
    const citizens = this.actors.filter(
      (a) => isCivilizedSpecies(a.species) && a.kingdomId === kingdomId && a.role !== 'king'
    );
    if (citizens.length < 4) return false;

    // Pick a rebel leader farthest from capital
    citizens.sort(
      (a, b) =>
        Math.hypot(b.x - parent.capitalX, b.y - parent.capitalY) -
        Math.hypot(a.x - parent.capitalX, a.y - parent.capitalY)
    );
    const leader = citizens[0];
    const tx = Math.floor(leader.x);
    const ty = Math.floor(leader.y);
    if (!this.isWalkableLand(tx, ty)) return false;

    const newId = this.nextKingdomId++;
    const palette = KINGDOM_PALETTE[(newId - 1) % KINGDOM_PALETTE.length];
    const usedNames = new Set(Array.from(this.kingdoms.values()).map((k) => k.name));
    const available = KINGDOM_NAMES.filter((n) => !usedNames.has(n));
    const name = available.length > 0 ? available[Math.floor(Math.random() * available.length)] : `Rebeldes ${newId}`;

    const rebel: Kingdom = {
      id: newId,
      race: parent.race,
      name,
      motto: '¡Libertad o muerte!',
      color: palette.hex,
      rgb: palette.rgb,
      capitalX: tx + 0.5,
      capitalY: ty + 0.5,
      kingId: leader.id,
      foundedYear: this.year,
      population: 0,
      soldiers: 0,
      territoryTiles: 0,
      warsWon: 0,
      food: Math.floor(parent.food * 0.4),
      wood: Math.floor(parent.wood * 0.4),
      stone: Math.floor(parent.stone * 0.4),
      iron: Math.floor(parent.iron * 0.4),
      gold: Math.floor(parent.gold * 0.3),
      astral: 0,
      science: parent.science * 0.85,
      techs: [...parent.techs],
      relations: {},
    };

    this.kingdoms.forEach((other) => {
      rebel.relations[other.id] = 'peace';
      other.relations[newId] = 'peace';
    });
    this.kingdoms.set(newId, rebel);

    leader.kingdomId = newId;
    leader.role = 'king';

    // Convert closest ~40% of citizens to the rebellion
    const convertCount = Math.max(3, Math.floor(citizens.length * 0.4));
    for (let k = 1; k < convertCount; k++) {
      citizens[k].kingdomId = newId;
      if (Math.random() < 0.5) citizens[k].role = 'warrior';
    }
    // Transfer nearby buildings
    for (const b of this.buildings) {
      if (b.kingdomId === kingdomId && Math.hypot(b.tx - tx, b.ty - ty) < 12) {
        b.kingdomId = newId;
      }
    }

    this.claimTerritory(tx, ty, newId, 9);
    this.declareWar(newId, kingdomId);
    this.addChronicle('war', `¡Estalló una rebelión en ${parent.name}! Nació la nación rebelde de ${name}.`, leader.x, leader.y);
    this.emitBurst(leader.x, leader.y, '#ef644c', 22);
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

  // ---------- Divine Magnet ----------
  public grabActorsAt(wx: number, wy: number, radius: number) {
    const r = Math.max(4, radius * 2.2);
    for (const a of this.queryNearbyActors(wx, wy, r)) {
      if (this.grabbedActorIds.size < 45) {
        this.grabbedActorIds.add(a.id);
      }
    }
  }

  public moveGrabbedActors(wx: number, wy: number) {
    if (this.grabbedActorIds.size === 0) return;
    let idx = 0;
    for (const a of this.actors) {
      if (!this.grabbedActorIds.has(a.id)) continue;
      const ang = idx * 2.39996;
      const dist = Math.sqrt(idx) * 0.45;
      a.x = Math.max(1, Math.min(this.width - 2, wx + Math.cos(ang) * dist));
      a.y = Math.max(1, Math.min(this.height - 2, wy + Math.sin(ang) * dist));
      a.onBoat = false;
      idx++;
    }
  }

  public releaseGrabbedActors() {
    this.grabbedActorIds.clear();
  }

  // ---------- God powers ----------
  public applyGodTool(tool: GodToolId, worldX: number, worldY: number, brushRadius: number) {
    const cx = Math.floor(worldX);
    const cy = Math.floor(worldY);
    if (!this.inBounds(cx, cy)) return;

    if (tool === 'infinity_coin') {
      const victims = this.actors.filter((a) => !a.isFavorite && a.species !== 'fish');
      const half = Math.ceil(victims.length / 2);
      for (let i = victims.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = victims[i];
        victims[i] = victims[j];
        victims[j] = tmp;
      }
      for (let i = 0; i < half; i++) {
        victims[i].hp = 0;
        if (i < 40) this.emitBurst(victims[i].x, victims[i].y, '#ffd666', 4);
      }
      sound.playExplosion(true);
      this.addChronicle('disaster', `La Moneda del Infinito desintegró a la mitad de la vida (${half} seres).`, worldX, worldY);
      return;
    }

    if (tool === 'spark_war' || tool === 'rebellion_spark') {
      let targetId = this.territory[this.idx(cx, cy)];
      if (targetId === 0 || !this.kingdoms.has(targetId)) {
        let bestD = 9999;
        this.kingdoms.forEach((k) => {
          const d = Math.hypot(k.capitalX - worldX, k.capitalY - worldY);
          if (d < bestD) {
            bestD = d;
            targetId = k.id;
          }
        });
      }
      if (tool === 'rebellion_spark') {
        if (targetId > 0) this.triggerRebellion(targetId);
        return;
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
        this.addChronicle('miracle', `El campeón inmortal ${champ.name} descendió de los cielos.`, worldX, worldY);
        sound.playBlessing();
        this.emitBurst(worldX, worldY, '#ffd666', 18);
      }
      return;
    }

    if (tool === 'spawn_dragon' || tool === 'spawn_ufo') {
      const sp: Species = tool === 'spawn_ufo' ? 'ufo' : 'dragon';
      if (this.spawnActor(sp, worldX, worldY)) {
        this.addChronicle(
          'disaster',
          sp === 'ufo' ? '¡Un OVNI misterioso descendió sobre el planeta!' : '¡Un dragón ancestral despertó sobre el mundo!',
          worldX,
          worldY
        );
        sound.playExplosion(true);
        this.emitBurst(worldX, worldY, sp === 'ufo' ? '#66f7ff' : '#ff6b3d', 26);
      }
      return;
    }

    if (tool === 'tornado') {
      this.tornadoes.push({
        id: Math.random(),
        x: worldX,
        y: worldY,
        vx: (Math.random() - 0.5) * 0.16,
        vy: (Math.random() - 0.5) * 0.16,
        radius: 3.5 + brushRadius * 0.7,
        life: 650,
      });
      this.addChronicle('disaster', '¡Un tornado devastador se formó sobre la superficie!', worldX, worldY);
      sound.playExplosion(false);
      return;
    }

    if (tool === 'earthquake') {
      sound.playExplosion(true);
      this.shakeIntensity = Math.max(this.shakeIntensity, 10);
      let ex = cx;
      let ey = cy;
      let ang = Math.random() * Math.PI * 2;
      const len = 18 + brushRadius * 4;
      for (let step = 0; step < len; step++) {
        ang += (Math.random() - 0.5) * 0.65;
        ex = Math.round(ex + Math.cos(ang) * 1.4);
        ey = Math.round(ey + Math.sin(ang) * 1.4);
        if (!this.inBounds(ex, ey)) break;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const tx = ex + dx;
            const ty = ey + dy;
            if (!this.inBounds(tx, ty)) continue;
            const i = this.idx(tx, ty);
            const delta = Math.abs(dx) + Math.abs(dy) <= 1 ? 0.24 : -0.14;
            this.elevation[i] = Math.max(0.08, Math.min(0.95, this.elevation[i] + delta));
            this.applyBiome(i);
            this.resources[i] = ResourceType.None;
          }
        }
        this.markArea(ex, ey, 2);
        this.damageArea(ex, ey, 3, 45, false);
      }
      this.addChronicle('disaster', 'Un gran terremoto abrió una falla tectónica en la corteza.', worldX, worldY);
      return;
    }

    if (tool === 'rain_cloud' || tool === 'storm_cloud' || tool === 'acid_rain') {
      const kind: CloudKind = tool === 'storm_cloud' ? 'storm' : tool === 'acid_rain' ? 'acid' : 'rain';
      this.clouds.push(this.createCloud(worldX, worldY, Math.max(4, brushRadius * 1.8 + 2), kind));
      if (kind === 'storm') this.addChronicle('disaster', 'Una tormenta eléctrica se formó en los cielos.', worldX, worldY);
      if (kind === 'acid') this.addChronicle('disaster', 'Una nube tóxica de lluvia ácida oscureció el cielo.', worldX, worldY);
      sound.playBrush();
      return;
    }

    if (tool === 'lightning') {
      sound.playExplosion(false);
      this.shakeIntensity = Math.max(this.shakeIntensity, 4.5);
      this.lightningStrike(worldX, worldY, Math.max(3, brushRadius * 1.4), 85);
      return;
    }

    if (tool === 'tnt' || tool === 'meteor' || tool === 'nuke' || tool === 'antimatter') {
      sound.playExplosion(true);
      const isNuke = tool === 'nuke';
      const isAnti = tool === 'antimatter';
      this.shakeIntensity = Math.max(this.shakeIntensity, isNuke ? 16 : isAnti ? 13 : tool === 'meteor' ? 11 : 6.5);
      const r = isNuke ? Math.max(10, brushRadius * 2 + 8) : isAnti ? Math.max(7, brushRadius * 2 + 4) : tool === 'meteor' ? Math.max(5, brushRadius + 3) : Math.max(3, brushRadius + 1);
      this.emitBurst(worldX, worldY, isAnti ? '#b388ff' : isNuke ? '#ffeb7a' : '#ff7b3b', isNuke ? 65 : 36);
      this.particles.push({
        x: worldX,
        y: worldY,
        vx: 0,
        vy: 0,
        color: isAnti ? '#9e7bff' : isNuke ? '#ffea80' : '#ffb04f',
        size: r * 1.4,
        life: isNuke ? 38 : 22,
        maxLife: isNuke ? 38 : 22,
        kind: isNuke ? 'nuke' : 'ring',
      });

      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist > r) continue;
          const tx = cx + dx;
          const ty = cy + dy;
          if (!this.inBounds(tx, ty)) continue;
          const i = this.idx(tx, ty);
          this.territory[i] = 0;
          this.resources[i] = ResourceType.None;
          if (isAnti) {
            this.terrain[i] = Terrain.DeepWater;
            this.elevation[i] = 0.1;
            this.fireTimer[i] = 0;
            this.activeHazards.delete(i);
          } else if (dist < r * (isNuke ? 0.35 : 0.45) && tool !== 'tnt') {
            this.terrain[i] = Terrain.Lava;
            this.lavaHeat[i] = 180;
            this.activeHazards.add(i);
          } else {
            this.terrain[i] = Terrain.Ash;
            this.fireTimer[i] = isNuke ? 75 : 45;
            this.activeHazards.add(i);
            if (tool === 'meteor' && Math.random() < 0.24) {
              this.resources[i] = ResourceType.AstralOre;
              this.resourceAmount[i] = 6;
            }
          }
        }
      }
      this.markArea(cx, cy, r);
      this.damageArea(worldX, worldY, r * 1.45, isNuke ? 480 : isAnti ? 999 : 220, !isAnti);
      this.buildings = this.buildings.filter((b) => Math.hypot(b.tx - worldX, b.ty - worldY) > r);
      if (isNuke) {
        this.clouds.push(this.createCloud(worldX, worldY, r * 0.7, 'acid'));
        this.addChronicle('disaster', '¡Una Bomba Nuclear arrasó la región dejando lluvia radiactiva!', worldX, worldY);
      } else if (isAnti) {
        this.addChronicle('disaster', 'Una bomba de Antimateria borró la tierra hasta el océano profundo.', worldX, worldY);
      } else if (tool === 'meteor') {
        this.addChronicle('disaster', 'Un meteorito impactó dejando un cráter de mineral astral.', worldX, worldY);
      }
      return;
    }

    const spawnMap: Partial<Record<GodToolId, Species>> = {
      spawn_human: 'human',
      spawn_elf: 'elf',
      spawn_orc: 'orc',
      spawn_dwarf: 'dwarf',
      spawn_sheep: 'sheep',
      spawn_deer: 'deer',
      spawn_wolf: 'wolf',
      spawn_bear: 'bear',
      spawn_fish: 'fish',
      spawn_mage: 'mage',
      spawn_skeleton: 'skeleton',
      spawn_demon: 'demon',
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
        this.emitBurst(worldX, worldY, sp === 'zombie' ? '#88c440' : sp === 'demon' ? '#ff5a2f' : '#ffd666', 6);
      }
      return;
    }

    if (
      tool === 'divine_light' ||
      tool === 'inspiration' ||
      tool === 'shield_rain' ||
      tool === 'madness_rain' ||
      tool === 'curse_rain'
    ) {
      const r = Math.max(4, brushRadius * 2.2);
      for (const a of this.queryNearbyActors(worldX, worldY, r)) {
        if (tool === 'divine_light') {
          a.hp = a.maxHp;
          a.hunger = 100;
          a.traits = a.traits.filter((t) => t !== 'infected' && t !== 'madness' && t !== 'cursed');
          if (isCivilizedSpecies(a.species) && !a.traits.includes('blessed')) {
            a.traits.push('blessed');
            a.maxHp = Math.round(a.maxHp * 1.25);
            a.hp = a.maxHp;
          } else if (a.species === 'zombie' || a.species === 'skeleton') {
            a.hp = 0;
          }
        } else if (tool === 'inspiration') {
          a.inspiredTimer = 700;
          const k = a.kingdomId > 0 ? this.kingdoms.get(a.kingdomId) : undefined;
          if (k) k.science += 10;
        } else if (tool === 'shield_rain') {
          if (!a.traits.includes('shielded')) a.traits.push('shielded');
        } else if (tool === 'madness_rain') {
          if (!a.traits.includes('madness')) a.traits.push('madness');
        } else if (tool === 'curse_rain') {
          if (!a.traits.includes('blessed') && !a.traits.includes('cursed')) a.traits.push('cursed');
        }
      }
      sound.playBlessing();
      const col =
        tool === 'madness_rain' ? '#ff5277' : tool === 'curse_rain' ? '#9c7cc4' : tool === 'shield_rain' ? '#78d5ff' : '#ffe07d';
      this.emitBurst(worldX, worldY, col, 18);
      return;
    }

    // Tile-based terrain & biome brushes
    const biomeBrushMap: Partial<Record<GodToolId, number>> = {
      biome_enchanted: Terrain.Enchanted,
      biome_corrupted: Terrain.Corrupted,
      biome_infernal: Terrain.Infernal,
      biome_mushroom: Terrain.Mushroom,
      biome_jungle: Terrain.Jungle,
      biome_swamp: Terrain.Swamp,
      biome_snow: Terrain.Snow,
      biome_desert: Terrain.Desert,
    };
    const biomeTarget = biomeBrushMap[tool];

    const r = brushRadius;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r + 0.4) continue;
        const tx = cx + dx;
        const ty = cy + dy;
        if (!this.inBounds(tx, ty)) continue;
        const i = this.idx(tx, ty);

        if (biomeTarget !== undefined) {
          if (this.isLand(this.terrain[i])) {
            this.terrain[i] = biomeTarget;
            if (Math.random() < 0.32 && this.resources[i] === ResourceType.None) {
              this.resources[i] = ResourceType.Tree;
              this.resourceAmount[i] = 4;
            }
          }
          continue;
        }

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
              if (t === Terrain.Grass || t === Terrain.Ash || t === Terrain.Savanna) {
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
    for (const a of this.queryNearbyActors(wx, wy, radius)) {
      const d = Math.hypot(a.x - wx, a.y - wy);
      const mult = a.traits.includes('shielded') ? 0.45 : 1;
      a.hp -= dmg * mult * (1 - (d / radius) * 0.5);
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
    if (this.particles.length > 520) return;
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
    if (this.laws.dayNightCycle) {
      this.dayProgress = (this.dayProgress + 0.00085) % 1;
    } else {
      this.dayProgress = 0.35;
    }

    if (this.tickCount % 240 === 0) {
      this.year++;
      this.yearlyKingdomTick();
      if (this.year % 2 === 0) this.recordHistory();

      // Auto-rotate World Ages every 35 years
      if (this.laws.autoAges && this.year % 35 === 0) {
        const curIdx = WORLD_AGE_ORDER.indexOf(this.worldAge);
        const nextAge = WORLD_AGE_ORDER[(curIdx + 1) % WORLD_AGE_ORDER.length];
        this.setWorldAge(nextAge);
      }
    }

    this.countSpecies();
    this.rebuildSpatialGrid();
    this.updateEnvironmentCells();
    this.updateClouds();
    this.updateTornadoes();
    this.updateBuildings();
    this.updateProjectiles();
    this.updateActors();
    this.updateParticles();
  }

  private countSpecies() {
    const c = this.speciesCount;
    c.human = c.elf = c.orc = c.dwarf = 0;
    c.sheep = c.deer = c.wolf = c.bear = c.fish = 0;
    c.zombie = c.skeleton = c.demon = c.mage = c.dragon = c.ufo = 0;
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
          if (Math.random() < 0.08 && this.particles.length < 380) {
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
          const spreadChance = this.worldAge === 'sun' ? 0.22 : this.worldAge === 'tears' ? 0.03 : 0.14;
          if (this.laws.fireSpread && Math.random() < spreadChance && this.activeHazards.size < 3500) {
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
                  nt === Terrain.Jungle ||
                  nt === Terrain.FarmField)
              ) {
                this.fireTimer[ni] = 45;
                this.activeHazards.add(ni);
              }
            }
          }
          if (this.fireTimer[i] === 0) {
            const t = this.terrain[i];
            if (t === Terrain.ForestFloor || t === Terrain.Grass || t === Terrain.Savanna || t === Terrain.FarmField || t === Terrain.Jungle) {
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
          } else if (this.laws.fireSpread && Math.random() < 0.04 && this.activeHazards.size < 3500) {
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

    // Age of Ice freezes shallow water; other ages thaw ice back to water!
    const samples = Math.min(240, Math.max(45, Math.round(this.size / 650)));
    for (let s = 0; s < samples; s++) {
      const i = Math.floor(Math.random() * this.size);
      const t = this.terrain[i];
      let changed = false;

      if (this.worldAge === 'ice' && t === Terrain.ShallowWater && Math.random() < 0.25) {
        this.terrain[i] = Terrain.Ice;
        changed = true;
      } else if (this.worldAge !== 'ice' && t === Terrain.Ice && Math.random() < 0.35) {
        this.terrain[i] = Terrain.ShallowWater;
        changed = true;
      } else if (this.worldAge === 'sun' && this.laws.naturalDisasters && t === Terrain.Savanna && Math.random() < 0.0015) {
        this.fireTimer[i] = 45;
        this.activeHazards.add(i);
      } else if (this.laws.floraGrowth) {
        const empty = this.resources[i] === ResourceType.None;
        if (t === Terrain.Ash && Math.random() < 0.12) {
          this.terrain[i] = Terrain.Grass;
          changed = true;
        } else if (empty) {
          if (t === Terrain.FarmField && Math.random() < 0.35) {
            this.resources[i] = ResourceType.Wheat;
            this.resourceAmount[i] = 3;
            changed = true;
          } else if ((t === Terrain.ForestFloor || t === Terrain.Enchanted || t === Terrain.Jungle || t === Terrain.Mushroom) && Math.random() < 0.08) {
            this.resources[i] = Math.random() < 0.82 ? ResourceType.Tree : ResourceType.Berry;
            this.resourceAmount[i] = 3;
            changed = true;
          } else if (t === Terrain.Grass && Math.random() < 0.025) {
            this.resources[i] = Math.random() < 0.7 ? ResourceType.Berry : ResourceType.Tree;
            this.resourceAmount[i] = 3;
            changed = true;
          } else if (t === Terrain.Tundra && Math.random() < 0.03) {
            this.resources[i] = ResourceType.Tree;
            this.resourceAmount[i] = 2;
            changed = true;
          } else if ((t === Terrain.Corrupted || t === Terrain.Infernal) && Math.random() < 0.03) {
            this.resources[i] = ResourceType.Tree;
            this.resourceAmount[i] = 3;
            changed = true;
          }
        }
      }
      if (changed) this.markTile(i % this.width, Math.floor(i / this.width));
    }

    // Age of Darkness & Corrupted/Infernal spontaneous monster spawns (if naturalDisasters enabled)
    if (this.laws.naturalDisasters && this.tickCount % 180 === 0 && this.actors.length < 1800) {
      const rx = Math.floor(Math.random() * this.width);
      const ry = Math.floor(Math.random() * this.height);
      const i = this.idx(rx, ry);
      const t = this.terrain[i];
      if (t === Terrain.Corrupted && this.speciesCount.skeleton < 35) {
        this.spawnActor('skeleton', rx + 0.5, ry + 0.5);
      } else if (t === Terrain.Infernal && this.speciesCount.demon < 18) {
        this.spawnActor('demon', rx + 0.5, ry + 0.5);
      } else if (this.worldAge === 'dark' && this.isLand(t) && this.territory[i] === 0 && this.speciesCount.skeleton < 35) {
        this.spawnActor('skeleton', rx + 0.5, ry + 0.5);
      }
    }
  }

  private updateClouds() {
    this.wind.angle += (Math.random() - 0.5) * 0.004;
    this.wind.speed = Math.max(0.018, Math.min(0.06, this.wind.speed + (Math.random() - 0.5) * 0.0008));
    const wx = Math.cos(this.wind.angle) * this.wind.speed;
    const wy = Math.sin(this.wind.angle) * this.wind.speed * 0.6;

    const target = Math.min(36, Math.max(5, Math.round(this.size / 3600)));
    if (this.clouds.length < target && Math.random() < (this.worldAge === 'tears' ? 0.05 : 0.02)) {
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

      if (this.tickCount % 4 === 0) {
        const n = Math.ceil(c.radius * (c.kind === 'storm' ? 0.8 : 0.5));
        for (let k = 0; k < n; k++) {
          const tx = Math.floor(c.x + (Math.random() - 0.5) * c.radius * 2.2);
          const ty = Math.floor(c.y + (Math.random() - 0.5) * c.radius * 1.1);
          if (!this.inBounds(tx, ty)) continue;
          const idx = this.idx(tx, ty);
          if (c.kind === 'acid') {
            if (this.isLand(this.terrain[idx])) {
              this.terrain[idx] = Terrain.Ash;
              this.resources[idx] = ResourceType.None;
              this.markTile(tx, ty);
            }
            for (const a of this.queryNearbyActors(tx + 0.5, ty + 0.5, 1.5)) {
              a.hp -= 5;
            }
          } else {
            if (this.fireTimer[idx] > 0) this.fireTimer[idx] = 0;
            const t = this.terrain[idx];
            if (t === Terrain.Ash) {
              this.terrain[idx] = Terrain.Grass;
              this.markTile(tx, ty);
            } else if (
              this.laws.floraGrowth &&
              (t === Terrain.Grass || t === Terrain.ForestFloor || t === Terrain.Enchanted || t === Terrain.Jungle) &&
              this.resources[idx] === ResourceType.None &&
              Math.random() < 0.05
            ) {
              this.resources[idx] = Math.random() < 0.65 ? ResourceType.Tree : ResourceType.Berry;
              this.resourceAmount[idx] = 3;
              this.markTile(tx, ty);
            }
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

  private updateTornadoes() {
    for (let i = this.tornadoes.length - 1; i >= 0; i--) {
      const t = this.tornadoes[i];
      t.life--;
      t.vx += (Math.random() - 0.5) * 0.025;
      t.vy += (Math.random() - 0.5) * 0.025;
      const spd = Math.hypot(t.vx, t.vy);
      if (spd > 0.22) {
        t.vx = (t.vx / spd) * 0.22;
        t.vy = (t.vy / spd) * 0.22;
      }
      t.x += t.vx;
      t.y += t.vy;
      if (t.life <= 0 || !this.inBounds(Math.floor(t.x), Math.floor(t.y))) {
        this.tornadoes.splice(i, 1);
        continue;
      }
      // Uproot trees and fling actors
      const cx = Math.floor(t.x);
      const cy = Math.floor(t.y);
      const idx = this.idx(cx, cy);
      if (this.resources[idx] === ResourceType.Tree || this.resources[idx] === ResourceType.Berry) {
        this.resources[idx] = ResourceType.None;
        this.markTile(cx, cy);
      }
      for (const a of this.queryNearbyActors(t.x, t.y, t.radius)) {
        const ang = Math.atan2(a.y - t.y, a.x - t.x) + 0.9;
        const nx = a.x + Math.cos(ang) * 0.35;
        const ny = a.y + Math.sin(ang) * 0.35;
        if (this.inBounds(Math.floor(nx), Math.floor(ny))) {
          a.x = nx;
          a.y = ny;
        }
        a.hp -= 0.5;
      }
      for (const b of this.buildings) {
        if (Math.hypot(b.tx - t.x, b.ty - t.y) < t.radius * 0.7) {
          b.hp -= 1.2;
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
            target.species === 'zombie' ||
            target.species === 'skeleton' ||
            target.species === 'demon' ||
            target.species === 'dragon' ||
            target.species === 'ufo' ||
            (!this.laws.peacefulAnimals && (target.species === 'wolf' || target.species === 'bear'));
          const isWarEnemy =
            isCivilizedSpecies(target.species) &&
            target.kingdomId > 0 &&
            target.kingdomId !== b.kingdomId &&
            k?.relations[target.kingdomId] === 'war';
          if (isHostileMonster || isWarEnemy || target.traits.includes('madness')) {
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
          const dwarfBonus = k.race === 'dwarf' ? 2 : 1;
          k.stone += 2 * dwarfBonus;
          if (k.techs.includes('mining')) {
            k.iron += 1 * dwarfBonus;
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
        const targets = this.queryNearbyActors(p.tx, p.ty, 1.5);
        for (const t of targets) {
          if (t.kingdomId !== p.kingdomId || p.kingdomId === 0) {
            const mult = t.traits.includes('shielded') ? 0.45 : 1;
            t.hp -= p.damage * mult;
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
      if (this.laws.oldAge && !a.traits.includes('immortal') && a.age > a.maxAge) {
        a.hp -= 18;
      }
      if (isCivilizedSpecies(a.species) && a.kingdomId > 0) {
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
        this.kingdoms.forEach((other) => delete other.relations[k.id]);
        return;
      }

      const currentKing = k.kingId ? this.actors.find((a) => a.id === k.kingId && a.hp > 0) : undefined;
      if (!currentKing) {
        const candidate = this.actors.find((a) => isCivilizedSpecies(a.species) && a.kingdomId === k.id && a.age >= 16);
        if (candidate) {
          candidate.role = 'king';
          k.kingId = candidate.id;
        }
      }

      // Autonomous Rebellions if kingdom gets large
      if (this.laws.rebellions && k.population >= 36 && Math.random() < 0.025) {
        this.triggerRebellion(k.id);
      }

      const atWar = Object.entries(k.relations).some(([oid, rel]) => rel === 'war' && this.kingdoms.has(Number(oid)));
      if (atWar && k.soldiers < Math.ceil(k.population * 0.48)) {
        for (const a of this.actors) {
          if (isCivilizedSpecies(a.species) && a.kingdomId === k.id && a.age >= 15 && a.role !== 'king' && a.role !== 'warrior') {
            if (Math.random() < 0.35) {
              a.role = 'warrior';
              if (a.weaponTier === 0) a.weaponTier = 1;
              k.soldiers++;
            }
          }
        }
      }

      const ageSciBonus = this.worldAge === 'wonders' ? 1.8 : 1;
      const raceSciBonus = k.race === 'human' ? 1.25 : k.race === 'dwarf' ? 1.15 : 1.0;
      k.science += Math.max(2, Math.floor(k.population * 0.65 * ageSciBonus * raceSciBonus));
      const techOrder: TechId[] = ['huts', 'agriculture', 'masonry', 'mining', 'metallurgy', 'navigation'];
      for (const tid of techOrder) {
        if (!k.techs.includes(tid) && k.science >= TECH_META[tid].cost) {
          k.techs.push(tid);
          this.addChronicle('tech', `${k.name} descubrió ${TECH_META[tid].name}.`, k.capitalX, k.capitalY);
          break;
        }
      }

      this.tryExpandKingdomBuildings(k);

      if (this.laws.diplomacy) {
        this.kingdoms.forEach((other) => {
          if (other.id <= k.id) return;
          const currentRel = k.relations[other.id] ?? 'peace';
          const king = this.actors.find((a) => a.id === k.kingId);
          const isAggressive =
            k.race === 'orc' || other.race === 'orc' || king?.traits.includes('berserker') || king?.traits.includes('pyromaniac');
          const isPeaceful = k.race === 'elf' || king?.traits.includes('pacifist');
          const dist = Math.hypot(k.capitalX - other.capitalX, k.capitalY - other.capitalY);
          const closeNeighbors = dist < Math.max(55, this.width * 0.28);

          if (currentRel === 'peace') {
            if (isPeaceful && k.race === other.race && Math.random() < 0.08) {
              this.makeAlliance(k.id, other.id);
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
      }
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
    if (!isCivilizedSpecies(founder.species)) return;
    const tx = Math.floor(founder.x);
    const ty = Math.floor(founder.y);
    if (!this.isWalkableLand(tx, ty)) return;
    const tileOwner = this.territory[this.idx(tx, ty)];
    if (tileOwner !== 0) {
      const ownerK = this.kingdoms.get(tileOwner);
      if (ownerK && ownerK.race === founder.species) {
        founder.kingdomId = tileOwner;
        return;
      }
    }

    const minDist = this.width >= 480 ? 34 : this.width >= 360 ? 28 : 22;
    for (const existing of this.kingdoms.values()) {
      if (existing.race === founder.species && Math.hypot(existing.capitalX - founder.x, existing.capitalY - founder.y) < minDist) {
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
      race: founder.species,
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
      stone: founder.species === 'dwarf' ? 10 : 4,
      iron: founder.species === 'dwarf' ? 4 : 0,
      gold: 0,
      astral: 0,
      science: 5,
      techs: founder.species === 'dwarf' ? ['huts'] : [],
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
      if (n.species === founder.species && n.kingdomId === 0) {
        n.kingdomId = id;
        kingdom.population++;
      }
    }

    this.buildings.push({ id: this.nextBuildingId++, type: 'campfire', kingdomId: id, tx, ty, hp: 100, maxHp: 100, cooldown: 0 });
    this.resources[this.idx(tx, ty)] = ResourceType.None;
    this.claimTerritory(tx, ty, id, 9);
    sound.playKingdomFounded();
    this.addChronicle('kingdom', `${founder.name} fundó la nación ${RACE_META[founder.species].name.toLowerCase()} de ${name}.`, founder.x, founder.y);
  }

  // ---------- Actor behaviour ----------
  private updateActors() {
    const af = Math.min(2.0, this.areaFactor);
    for (let i = this.actors.length - 1; i >= 0; i--) {
      const a = this.actors[i];

      if (this.grabbedActorIds.has(a.id)) continue;

      if (a.hp <= 0) {
        if (isCivilizedSpecies(a.species)) {
          if (a.traits.includes('infected')) this.spawnActor('zombie', a.x, a.y);
          else if (a.traits.includes('cursed')) this.spawnActor('skeleton', a.x, a.y);
        } else if (a.species === 'ufo') {
          this.damageArea(a.x, a.y, 5, 90, true);
          this.emitBurst(a.x, a.y, '#66f7ff', 28);
        }
        if (a.isFavorite) this.addChronicle('disaster', `El favorito ${a.name} pereció a los ${a.age} años.`, a.x, a.y);
        this.actors.splice(i, 1);
        continue;
      }

      if (a.attackCooldown > 0) a.attackCooldown--;
      if (a.reproCooldown > 0) a.reproCooldown--;
      if (a.inspiredTimer > 0) a.inspiredTimer--;

      const tx = Math.floor(a.x);
      const ty = Math.floor(a.y);
      if (this.inBounds(tx, ty) && a.species !== 'dragon' && a.species !== 'ufo' && a.species !== 'fish') {
        const tileIdx = this.idx(tx, ty);
        const t = this.terrain[tileIdx];
        if (a.species !== 'demon' && (this.fireTimer[tileIdx] > 0 || t === Terrain.Lava)) {
          a.hp -= 1.2;
        }
        // Biome passive traits!
        if (isCivilizedSpecies(a.species)) {
          if (t === Terrain.Enchanted && !a.traits.includes('blessed') && Math.random() < 0.002) {
            a.traits.push('blessed');
            a.maxHp = Math.round(a.maxHp * 1.2);
          } else if (t === Terrain.Corrupted && !a.traits.includes('blessed') && !a.traits.includes('immune') && !a.traits.includes('cursed') && Math.random() < 0.002) {
            a.traits.push('cursed');
          } else if ((t === Terrain.Snow || t === Terrain.Ice) && !a.traits.includes('giant') && !a.traits.includes('blessed')) {
            a.energy = Math.max(0, a.energy - 0.08);
            if (a.energy <= 2) a.hp -= 0.15;
          }
        }
      }

      if (a.traits.includes('infected')) {
        a.hp -= 0.12;
        if (Math.random() < 0.015) {
          for (const other of this.queryNearbyActors(a.x, a.y, 2.2)) {
            if (
              isCivilizedSpecies(other.species) &&
              !other.traits.includes('immune') &&
              !other.traits.includes('blessed') &&
              !other.traits.includes('infected')
            ) {
              other.traits.push('infected');
            }
          }
        }
      }

      if ((a.traits.includes('blessed') || a.traits.includes('regeneration')) && a.hp < a.maxHp) {
        a.hp = Math.min(a.maxHp, a.hp + (a.traits.includes('regeneration') ? 0.14 : 0.08));
      }

      if (isCivilizedSpecies(a.species)) {
        this.stepCivilized(a);
        continue;
      }

      switch (a.species) {
        case 'dragon':
          this.stepDragon(a);
          break;
        case 'ufo':
          this.stepUfo(a);
          break;
        case 'mage':
          this.stepMage(a);
          break;
        case 'zombie':
        case 'skeleton':
        case 'demon':
          this.stepMonster(a);
          break;
        case 'wolf':
          this.stepPredator(a, { speed: 0.095, prey: ['sheep', 'deer'], humanHunger: 55, dmg: 16, cooldown: 28, cap: Math.round(28 * af), reproCd: 520 });
          break;
        case 'bear':
          this.stepPredator(a, { speed: 0.075, prey: ['sheep', 'deer', 'fish'], humanHunger: 35, dmg: 30, cooldown: 40, cap: Math.round(12 * af), reproCd: 900 });
          break;
        case 'sheep':
          this.stepHerbivore(a, { speed: 0.04, fleeSpeed: 0.09, cap: Math.round(52 * af), reproCd: 380, eatsBerries: false, fearsHumans: false });
          break;
        case 'deer':
          this.stepHerbivore(a, { speed: 0.05, fleeSpeed: 0.125, cap: Math.round(45 * af), reproCd: 440, eatsBerries: true, fearsHumans: true });
          break;
        case 'fish':
          this.stepFish(a, Math.round(65 * af));
          break;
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

  private stepUfo(a: Actor) {
    if (Math.hypot(a.targetX - a.x, a.targetY - a.y) < 4 || Math.random() < 0.012) {
      a.targetX = 14 + Math.random() * (this.width - 28);
      a.targetY = 14 + Math.random() * (this.height - 28);
    }
    this.moveTowards(a, a.targetX, a.targetY, 0.16, true);
    if (a.attackCooldown === 0) {
      const victims = this.queryNearbyActors(a.x, a.y, 8).filter((v) => v.id !== a.id && v.species !== 'ufo' && v.species !== 'fish');
      if (victims.length > 0) {
        const target = victims[0];
        this.particles.push({
          x: a.x,
          y: a.y,
          tx: target.x,
          ty: target.y,
          vx: 0,
          vy: 0,
          color: '#66ff99',
          size: 2.5,
          life: 10,
          maxLife: 10,
          kind: 'laser',
        });
        this.damageArea(target.x, target.y, 2.5, 42, true);
        a.attackCooldown = 50;
      }
    }
  }

  private stepMage(a: Actor) {
    const near = this.queryNearbyActors(a.x, a.y, 12);
    // Blast monsters
    const monster = near.find(
      (o) => o.species === 'zombie' || o.species === 'skeleton' || o.species === 'demon' || o.species === 'dragon' || o.species === 'ufo'
    );
    if (monster) {
      a.task = 'fighting';
      if (a.attackCooldown === 0) {
        this.projectiles.push({
          x: a.x,
          y: a.y,
          tx: monster.x,
          ty: monster.y,
          speed: 0.5,
          damage: 34,
          kingdomId: 0,
          color: '#7ce8ff',
        });
        a.attackCooldown = 28;
      }
      return;
    }
    // Heal nearby wounded civilized folk
    if (a.attackCooldown === 0) {
      const wounded = near.find((o) => isCivilizedSpecies(o.species) && o.hp < o.maxHp * 0.85);
      if (wounded) {
        wounded.hp = Math.min(wounded.maxHp, wounded.hp + 35);
        this.emitBurst(wounded.x, wounded.y, '#ffe07d', 5);
        a.attackCooldown = 36;
      }
    }
    this.wanderLand(a, 0.065);
  }

  private stepMonster(a: Actor) {
    const near = this.queryNearbyActors(a.x, a.y, 11);
    let target: Actor | null = null;
    let bestD = 999;
    for (const o of near) {
      if (o.id === a.id || o.species === a.species) continue;
      if (isCivilizedSpecies(o.species) || o.species === 'sheep' || o.species === 'deer' || o.species === 'mage') {
        const d = Math.hypot(o.x - a.x, o.y - a.y);
        if (d < bestD) {
          bestD = d;
          target = o;
        }
      }
    }
    if (a.species === 'demon' && Math.random() < 0.04) {
      const tx = Math.floor(a.x);
      const ty = Math.floor(a.y);
      if (this.inBounds(tx, ty) && this.isWalkableLand(tx, ty)) {
        const fi = this.idx(tx, ty);
        this.fireTimer[fi] = 28;
        this.activeHazards.add(fi);
      }
    }
    if (target) {
      a.task = 'fighting';
      const spd = a.species === 'demon' ? 0.085 : 0.068;
      this.moveTowards(a, target.x, target.y, spd, false);
      if (bestD < 1.2 && a.attackCooldown === 0) {
        const baseDmg = a.species === 'demon' ? 28 : a.species === 'skeleton' ? 16 : 14;
        const mult = target.traits.includes('shielded') ? 0.45 : 1;
        target.hp -= baseDmg * mult;
        if (
          a.species === 'zombie' &&
          isCivilizedSpecies(target.species) &&
          !target.traits.includes('immune') &&
          !target.traits.includes('blessed') &&
          !target.traits.includes('infected') &&
          Math.random() < 0.45
        ) {
          target.traits.push('infected');
        }
        if (target.hp <= 0) {
          a.kills++;
          this.grantXp(a, 12);
        }
        a.attackCooldown = 28;
      }
    } else {
      this.wanderLand(a, 0.045);
    }
  }

  private stepPredator(a: Actor, cfg: PredatorCfg) {
    if (this.laws.hunger) {
      a.hunger = Math.max(0, a.hunger - 0.03);
      if (a.hunger <= 0) a.hp -= 0.1;
    }

    const near = this.queryNearbyActors(a.x, a.y, 9);
    if (!this.laws.peacefulAnimals) {
      let prey: Actor | null = null;
      let bestD = 999;
      for (const o of near) {
        if (o.id === a.id) continue;
        if (cfg.prey.includes(o.species) || (isCivilizedSpecies(o.species) && a.hunger < cfg.humanHunger)) {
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
          const mult = prey.traits.includes('shielded') ? 0.45 : 1;
          prey.hp -= cfg.dmg * mult;
          if (prey.hp <= 0) {
            a.hunger = 100;
            a.kills++;
          }
          a.attackCooldown = cfg.cooldown;
        }
        return;
      }
    }
    if (this.laws.reproduction && a.hunger > 75 && a.reproCooldown === 0 && this.speciesCount[a.species] < cfg.cap) {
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
    if (this.laws.hunger) {
      a.hunger = Math.max(0, a.hunger - 0.025);
      if (a.hunger <= 0) a.hp -= 0.1;
    }
    const tx = Math.floor(a.x);
    const ty = Math.floor(a.y);
    if (this.inBounds(tx, ty)) {
      const i = this.idx(tx, ty);
      const t = this.terrain[i];
      if (
        (t === Terrain.Grass || t === Terrain.ForestFloor || t === Terrain.Savanna || t === Terrain.Tundra || t === Terrain.FarmField || t === Terrain.Enchanted) &&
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
        (!this.laws.peacefulAnimals && (o.species === 'wolf' || o.species === 'bear')) ||
        o.species === 'zombie' ||
        o.species === 'skeleton' ||
        o.species === 'demon' ||
        o.species === 'dragon' ||
        (cfg.fearsHumans && isCivilizedSpecies(o.species) && Math.hypot(o.x - a.x, o.y - a.y) < 3)
    );
    if (threat) {
      a.task = 'fleeing';
      this.moveTowards(a, a.x + (a.x - threat.x) * 3, a.y + (a.y - threat.y) * 3, cfg.fleeSpeed, false);
      return;
    }

    if (this.laws.reproduction && a.hunger > 80 && a.reproCooldown === 0 && this.speciesCount[a.species] < cfg.cap) {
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
    if (!this.isWater(Math.floor(a.x), Math.floor(a.y))) a.hp -= 0.5;
    if (this.laws.reproduction && a.reproCooldown === 0 && this.speciesCount.fish < cap && Math.random() < 0.004) {
      this.spawnActor('fish', a.x + (Math.random() - 0.5), a.y + (Math.random() - 0.5), { generation: a.generation + 1 });
      a.reproCooldown = 700;
    }
  }

  private stepCivilized(a: Actor) {
    const race = a.species as CivRace;
    const rMeta = RACE_META[race];

    if (this.laws.hunger) {
      a.hunger = Math.max(0, a.hunger - 0.028);
      if (a.hunger <= 0) a.hp -= 0.14;
    } else {
      a.hunger = 100;
    }
    if (a.hunger > 60 && a.hp < a.maxHp) a.hp = Math.min(a.maxHp, a.hp + 0.04);

    let speed = 0.072 * rMeta.speedMul;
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

    // 1. Threats, madness & enemies
    const isMad = a.traits.includes('madness');
    const near = this.queryNearbyActors(a.x, a.y, 8.5);
    let enemy: Actor | null = null;
    let enemyDist = 999;
    for (const o of near) {
      if (o.id === a.id || o.species === 'fish') continue;
      const isMonster =
        o.species === 'zombie' ||
        o.species === 'skeleton' ||
        o.species === 'demon' ||
        o.species === 'dragon' ||
        o.species === 'ufo' ||
        (!this.laws.peacefulAnimals && (o.species === 'wolf' || o.species === 'bear'));
      const isWarRival =
        isCivilizedSpecies(o.species) &&
        a.kingdomId > 0 &&
        o.kingdomId > 0 &&
        o.kingdomId !== a.kingdomId &&
        kingdom?.relations[o.kingdomId] === 'war';
      if (isMad || o.traits.includes('madness') || isMonster || isWarRival) {
        const d = Math.hypot(o.x - a.x, o.y - a.y);
        if (d < enemyDist) {
          enemyDist = d;
          enemy = o;
        }
      }
    }

    if (enemy && !a.onBoat) {
      const shouldFlee =
        !isMad &&
        ((a.traits.includes('pacifist') && a.hp < a.maxHp * 0.65) ||
          (enemy.species === 'dragon' && a.weaponTier < 3) ||
          a.age < 12);
      if (shouldFlee) {
        a.task = 'fleeing';
        this.moveTowards(a, a.x + (a.x - enemy.x) * 3, a.y + (a.y - enemy.y) * 3, speed, false);
        return;
      }
      a.task = 'fighting';
      this.moveTowards(a, enemy.x, enemy.y, speed, false);
      if (enemyDist < 1.2 && a.attackCooldown === 0) {
        let dmg = (10 + a.weaponTier * 7 + (a.level - 1) * 2) * rMeta.dmgMul;
        if (a.traits.includes('berserker')) dmg *= 1.55;
        if (a.traits.includes('strong')) dmg *= 1.35;
        if (a.traits.includes('giant')) dmg *= 1.3;
        if (a.traits.includes('blessed')) dmg *= 1.35;
        if (a.traits.includes('veteran')) dmg *= 1.25;
        if (a.traits.includes('cursed')) dmg *= 0.7;
        if (a.traits.includes('eagle_eyed') && Math.random() < 0.3) dmg *= 1.8;
        if (enemy.traits.includes('shielded')) dmg *= 0.45;

        enemy.hp -= dmg;
        if (a.traits.includes('pyromaniac') && Math.random() < 0.18) {
          const etx = Math.floor(enemy.x);
          const ety = Math.floor(enemy.y);
          if (this.inBounds(etx, ety)) {
            const fi = this.idx(etx, ety);
            this.fireTimer[fi] = 30;
            this.activeHazards.add(fi);
          }
        }
        if (enemy.hp <= 0) {
          a.kills++;
          this.grantXp(a, 15);
          if (enemy.species === 'wolf' || enemy.species === 'bear') a.hunger = Math.min(100, a.hunger + 35);
        }
        a.attackCooldown = 24;
      }
      return;
    }

    // 2. Sailing (strictly water-only!)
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

      a.targetX = a.x + (Math.random() - 0.5) * 16;
      a.targetY = a.y + (Math.random() - 0.5) * 16;
      return;
    }

    // 3. Food
    if (this.laws.hunger && a.hunger < 48) {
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
      }
    }

    // 4. Found a tribe
    if (!isMad && a.kingdomId === 0 && a.age >= 15 && this.kingdoms.size < this.maxKingdoms && Math.random() < 0.015) {
      this.foundNewKingdom(a);
      return;
    }

    // 5. Reproduction
    const totalCiv = this.speciesCount.human + this.speciesCount.elf + this.speciesCount.orc + this.speciesCount.dwarf;
    const civCap = Math.min(1600, Math.round(this.size / 65));
    if (
      this.laws.reproduction &&
      !isMad &&
      a.age >= 16 &&
      a.age <= a.maxAge * 0.78 &&
      a.hunger > 62 &&
      a.reproCooldown === 0 &&
      totalCiv < civCap
    ) {
      const partner = near.find(
        (o) =>
          o.species === a.species &&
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
        const child = this.spawnActor(a.species, a.x, a.y, { traits, generation: childGen, kingdomId: a.kingdomId || partner.kingdomId });
        if (child) {
          a.children++;
          partner.children++;
          a.reproCooldown = 360;
          partner.reproCooldown = 360;
          if (this.particles.length < 400) {
            this.particles.push({ x: a.x, y: a.y - 0.8, vx: 0, vy: -0.04, color: '#ff7c9c', size: 2.5, life: 24, maxLife: 24, kind: 'heart' });
          }
          if (mutated && childGen >= 3 && Math.random() < 0.35) {
            this.addChronicle('evolution', `En la generación ${childGen} nació ${child.name} con una mutación genética.`, child.x, child.y);
          }
        }
      }
    }

    // 6. Kingdom duties
    if (kingdom && !isMad) {
      const warEnemyId = Object.keys(kingdom.relations)
        .map(Number)
        .find((oid) => kingdom.relations[oid] === 'war' && this.kingdoms.has(oid));

      if (warEnemyId && (a.role === 'warrior' || a.traits.includes('berserker'))) {
        const enemyKingdom = this.kingdoms.get(warEnemyId)!;
        a.task = 'fighting';
        const moved = this.moveTowards(a, enemyKingdom.capitalX, enemyKingdom.capitalY, speed, false);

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

        if (Math.hypot(a.x - enemyKingdom.capitalX, a.y - enemyKingdom.capitalY) < 3.2) {
          const defenders = this.queryNearbyActors(enemyKingdom.capitalX, enemyKingdom.capitalY, 7).filter(
            (o) => isCivilizedSpecies(o.species) && o.kingdomId === warEnemyId && (o.role === 'warrior' || o.role === 'king')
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
            this.kingdoms.forEach((other) => delete other.relations[warEnemyId]);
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
            this.grantXp(a, 2);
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
      swift: 0, giant: 0, strong: 0, genius: 0, pacifist: 0, berserker: 0,
      long_lived: 0, immune: 0, pyromaniac: 0, eagle_eyed: 0, regeneration: 0,
      immortal: 0, blessed: 0, shielded: 0, veteran: 0, madness: 0, cursed: 0, infected: 0,
    };
    const speciesCounts: Record<Species, number> = {
      human: 0, elf: 0, orc: 0, dwarf: 0,
      sheep: 0, deer: 0, wolf: 0, bear: 0, fish: 0,
      zombie: 0, skeleton: 0, demon: 0, mage: 0, dragon: 0, ufo: 0,
    };

    for (const a of this.actors) {
      speciesCounts[a.species]++;
      if (isCivilizedSpecies(a.species)) {
        humans++;
        if (a.generation > maxGen) maxGen = a.generation;
        for (const t of a.traits) traitCounts[t] = (traitCounts[t] ?? 0) + 1;
      } else if (
        a.species === 'zombie' ||
        a.species === 'skeleton' ||
        a.species === 'demon' ||
        a.species === 'dragon' ||
        a.species === 'ufo'
      ) {
        monsters++;
      } else {
        animals++;
      }
    }

    return {
      year: this.year,
      dayProgress: this.dayProgress,
      age: this.worldAge,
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
    const trees: Record<TreeKind, number> = {
      oak: 0, pine: 0, palm: 0, cactus: 0,
      enchanted: 0, corrupted: 0, mushroom: 0, infernal: 0, jungle: 0,
    };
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
      worldAge: this.worldAge,
      laws: { ...this.laws },
      history: this.history.map((h) => ({ ...h })),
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
      tornadoes: this.tornadoes.map((t) => ({ ...t })),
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
    w.worldAge = d.worldAge ?? 'hope';
    w.laws = { ...DEFAULT_WORLD_LAWS, ...(d.laws ?? {}) };
    w.history = d.history ?? [];
    w.terrain.set(d.terrain);
    w.elevation.set(d.elevation);
    w.moisture.set(d.moisture);
    w.temperature.set(d.temperature);
    w.resources.set(d.resources);
    w.resourceAmount.set(d.resourceAmount);
    if (d.fireTimer) w.fireTimer.set(d.fireTimer);
    if (d.lavaHeat) w.lavaHeat.set(d.lavaHeat);
    w.territory.set(d.territory);
    w.actors = (d.actors ?? []).map((a) => ({ ...a, level: a.level ?? 1, xp: a.xp ?? 0 }));
    w.buildings = d.buildings ?? [];
    w.kingdoms = new Map(
      (d.kingdoms ?? []).map(([id, k]) => [id, { ...k, race: k.race ?? 'human', soldiers: k.soldiers ?? 0, territoryTiles: k.territoryTiles ?? 0, warsWon: k.warsWon ?? 0 }])
    );
    w.chronicles = d.chronicles ?? [];
    w.clouds = d.clouds ?? [];
    w.tornadoes = d.tornadoes ?? [];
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
