export const Terrain = {
  DeepWater: 0,
  ShallowWater: 1,
  Sand: 2,
  Grass: 3,
  ForestFloor: 4,
  Savanna: 5,
  Hills: 6,
  Mountain: 7,
  Snow: 8,
  Lava: 9,
  Ash: 10,
  FarmField: 11,
  Desert: 12,
  Tundra: 13,
} as const;
export type Terrain = (typeof Terrain)[keyof typeof Terrain];

export const TERRAIN_NAMES: Record<number, string> = {
  [Terrain.DeepWater]: 'Océano profundo',
  [Terrain.ShallowWater]: 'Aguas costeras',
  [Terrain.Sand]: 'Playa',
  [Terrain.Grass]: 'Pradera',
  [Terrain.ForestFloor]: 'Bosque',
  [Terrain.Savanna]: 'Sabana',
  [Terrain.Hills]: 'Colinas',
  [Terrain.Mountain]: 'Montaña',
  [Terrain.Snow]: 'Nieve perpetua',
  [Terrain.Lava]: 'Lava',
  [Terrain.Ash]: 'Ceniza',
  [Terrain.FarmField]: 'Campo de cultivo',
  [Terrain.Desert]: 'Desierto',
  [Terrain.Tundra]: 'Tundra',
};

export const ResourceType = {
  None: 0,
  Tree: 1,
  Berry: 2,
  Stone: 3,
  Iron: 4,
  Gold: 5,
  AstralOre: 6,
  Wheat: 7,
} as const;
export type ResourceType = (typeof ResourceType)[keyof typeof ResourceType];

export const RESOURCE_NAMES: Record<number, string> = {
  [ResourceType.None]: '',
  [ResourceType.Tree]: 'Árbol',
  [ResourceType.Berry]: 'Arbusto de bayas',
  [ResourceType.Stone]: 'Piedra',
  [ResourceType.Iron]: 'Veta de hierro',
  [ResourceType.Gold]: 'Veta de oro',
  [ResourceType.AstralOre]: 'Mineral astral',
  [ResourceType.Wheat]: 'Trigo',
};

export type TreeKind = 'oak' | 'pine' | 'palm' | 'cactus';

export const TREE_KIND_NAMES: Record<TreeKind, string> = {
  oak: 'Roble',
  pine: 'Pino',
  palm: 'Palmera',
  cactus: 'Cactus',
};

export function treeKindForTerrain(t: number): TreeKind {
  if (t === Terrain.Tundra || t === Terrain.Snow || t === Terrain.Hills || t === Terrain.Mountain) return 'pine';
  if (t === Terrain.Sand) return 'palm';
  if (t === Terrain.Desert) return 'cactus';
  return 'oak';
}

export type TraitId =
  | 'swift'
  | 'giant'
  | 'genius'
  | 'pacifist'
  | 'berserker'
  | 'long_lived'
  | 'immune'
  | 'pyromaniac'
  | 'blessed'
  | 'infected';

export interface TraitMeta {
  id: TraitId;
  name: string;
  desc: string;
  heritable: boolean;
  color: string;
}

export const TRAITS: Record<TraitId, TraitMeta> = {
  swift: { id: 'swift', name: 'Veloz', desc: '+45% velocidad de movimiento y evasión.', heritable: true, color: '#5cc8ff' },
  giant: { id: 'giant', name: 'Gigante', desc: '+65% salud máxima, mayor fuerza y resistencia al frío.', heritable: true, color: '#e8a848' },
  genius: { id: 'genius', name: 'Genio', desc: 'Duplica el avance científico de su reino y recolecta más.', heritable: true, color: '#6ce0a3' },
  pacifist: { id: 'pacifist', name: 'Pacífico', desc: 'Fomenta alianzas comerciales y cosecha más alimentos.', heritable: true, color: '#9ad97b' },
  berserker: { id: 'berserker', name: 'Feroz', desc: '+55% daño de ataque y valentía frente a bestias.', heritable: true, color: '#ef644c' },
  long_lived: { id: 'long_lived', name: 'Longevo', desc: 'Esperanza de vida casi el doble de lo normal.', heritable: true, color: '#d9c47e' },
  immune: { id: 'immune', name: 'Inmune', desc: 'Anticuerpos naturales contra plagas e infección zombie.', heritable: true, color: '#5ad2c4' },
  pyromaniac: { id: 'pyromaniac', name: 'Pirómano', desc: 'En combate puede incendiar el terreno enemigo.', heritable: true, color: '#f5843b' },
  blessed: { id: 'blessed', name: 'Bendecido', desc: 'Tocado por la gracia divina: +35% vida, daño y regeneración.', heritable: false, color: '#ffd666' },
  infected: { id: 'infected', name: 'Infectado', desc: 'Portador de la plaga: pierde salud y al morir renace como zombie.', heritable: false, color: '#88c440' },
};

export const HERITABLE_TRAITS: TraitId[] = [
  'swift',
  'giant',
  'genius',
  'pacifist',
  'berserker',
  'long_lived',
  'immune',
  'pyromaniac',
];

export type Species = 'human' | 'sheep' | 'deer' | 'wolf' | 'bear' | 'fish' | 'zombie' | 'dragon';

export const ALL_SPECIES: Species[] = ['human', 'sheep', 'deer', 'wolf', 'bear', 'fish', 'zombie', 'dragon'];

export const SPECIES_NAMES: Record<Species, string> = {
  human: 'Humano',
  sheep: 'Oveja',
  deer: 'Ciervo',
  wolf: 'Lobo',
  bear: 'Oso',
  fish: 'Pez',
  zombie: 'Zombie',
  dragon: 'Dragón',
};

export type HumanRole = 'settler' | 'gatherer' | 'builder' | 'warrior' | 'king';

export type ActorTask =
  | 'wandering'
  | 'foraging'
  | 'chopping'
  | 'mining'
  | 'building'
  | 'fighting'
  | 'fleeing'
  | 'sailing'
  | 'resting'
  | 'grazing'
  | 'swimming';

export interface Actor {
  id: number;
  species: Species;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  age: number;
  maxAge: number;
  hp: number;
  maxHp: number;
  hunger: number; // 0..100 (100 = lleno)
  energy: number; // 0..100
  sex: 'M' | 'F';
  generation: number;
  children: number;
  kills: number;
  traits: TraitId[];
  kingdomId: number; // 0 = nómada / salvaje
  role: HumanRole;
  task: ActorTask;
  weaponTier: 0 | 1 | 2 | 3 | 4;
  skinTone: string;
  hairColor: string;
  isFavorite: boolean;
  onBoat: boolean;
  inspiredTimer: number;
  attackCooldown: number;
  reproCooldown: number;
}

export type BuildingType =
  | 'campfire'
  | 'hut'
  | 'house'
  | 'hall'
  | 'farm'
  | 'mine'
  | 'forge'
  | 'watchtower'
  | 'dock';

export const BUILDING_NAMES: Record<BuildingType, string> = {
  campfire: 'Hoguera tribal',
  hut: 'Choza',
  house: 'Casa de piedra',
  hall: 'Gran Salón',
  farm: 'Molino y granja',
  mine: 'Mina',
  forge: 'Herrería',
  watchtower: 'Torre de vigía',
  dock: 'Puerto',
};

export interface Building {
  id: number;
  type: BuildingType;
  kingdomId: number;
  tx: number;
  ty: number;
  hp: number;
  maxHp: number;
  cooldown: number;
}

export type TechId = 'huts' | 'agriculture' | 'masonry' | 'mining' | 'metallurgy' | 'navigation';

export const TECH_META: Record<TechId, { name: string; cost: number; desc: string }> = {
  huts: { name: 'Chozas de Madera', cost: 18, desc: 'Permite levantar aldeas permanentes.' },
  agriculture: { name: 'Agricultura', cost: 45, desc: 'Construye molinos y campos de trigo.' },
  masonry: { name: 'Albañilería', cost: 85, desc: 'Casas de piedra, Grandes Salones y Torres.' },
  mining: { name: 'Minería Profunda', cost: 135, desc: 'Extrae hierro, oro y mineral astral.' },
  metallurgy: { name: 'Metalurgia', cost: 195, desc: 'Herrerías para forjar espadas de hierro y astrales.' },
  navigation: { name: 'Navegación', cost: 260, desc: 'Puertos y barcos para colonizar nuevas islas.' },
};

export interface Kingdom {
  id: number;
  name: string;
  motto: string;
  color: string;
  rgb: [number, number, number];
  capitalX: number;
  capitalY: number;
  kingId: number | null;
  foundedYear: number;
  population: number;
  soldiers: number;
  territoryTiles: number;
  warsWon: number;
  food: number;
  wood: number;
  stone: number;
  iron: number;
  gold: number;
  astral: number;
  science: number;
  techs: TechId[];
  relations: Record<number, 'peace' | 'alliance' | 'war'>;
}

export interface CloudPuff {
  dx: number;
  dy: number;
  r: number;
}

export type CloudKind = 'fair' | 'rain' | 'storm';

export interface Cloud {
  id: number;
  x: number;
  y: number;
  radius: number;
  kind: CloudKind;
  life: number;
  maxLife: number;
  puffs: CloudPuff[];
  strikeTimer: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  kind?: 'pixel' | 'ring' | 'heart' | 'bolt';
}

export interface Projectile {
  x: number;
  y: number;
  tx: number;
  ty: number;
  speed: number;
  damage: number;
  kingdomId: number;
  color: string;
}

export interface ChronicleEvent {
  id: number;
  year: number;
  category: 'kingdom' | 'war' | 'tech' | 'disaster' | 'miracle' | 'evolution';
  text: string;
  x: number;
  y: number;
}

export type ToolCategory = 'inspect' | 'terrain' | 'life' | 'blessings' | 'chaos';

export type GodToolId =
  | 'inspect'
  | 'spawn_champion'
  | 'terrain_raise'
  | 'terrain_lower'
  | 'terrain_grass'
  | 'terrain_sand'
  | 'plant_forest'
  | 'seed_minerals'
  | 'spawn_human'
  | 'spawn_sheep'
  | 'spawn_deer'
  | 'spawn_wolf'
  | 'spawn_bear'
  | 'spawn_fish'
  | 'rain_cloud'
  | 'storm_cloud'
  | 'divine_light'
  | 'inspiration'
  | 'world_peace'
  | 'lightning'
  | 'fire'
  | 'lava'
  | 'meteor'
  | 'plague_zombie'
  | 'spawn_dragon'
  | 'spark_war';

export type MapPreset = 'archipelago' | 'continents' | 'pangaea' | 'volcanic' | 'empty_ocean';

export const MAP_PRESETS: Array<{ id: MapPreset; name: string; desc: string }> = [
  { id: 'continents', name: 'Continentes', desc: 'Grandes masas de tierra ideales para naciones y guerras.' },
  { id: 'pangaea', name: 'Pangea Imperial', desc: 'Un supercontinente donde chocan fronteras e imperios.' },
  { id: 'archipelago', name: 'Archipiélago', desc: 'Islas fértiles ideales para potencias navales.' },
  { id: 'volcanic', name: 'Atolón Volcánico', desc: 'Anillo de islas alrededor de una caldera de lava.' },
  { id: 'empty_ocean', name: 'Océano en Blanco', desc: 'Lienzo marino puro para esculpir desde cero.' },
];

export type MapSizeId = 'small' | 'medium' | 'large' | 'huge' | 'titanic' | 'colossal';

export const MAP_SIZES: Record<MapSizeId, { label: string; width: number; height: number }> = {
  small: { label: 'Pequeño', width: 160, height: 100 },
  medium: { label: 'Mediano', width: 256, height: 160 },
  large: { label: 'Grande', width: 384, height: 240 },
  huge: { label: 'Continental', width: 512, height: 320 },
  titanic: { label: 'Mundial', width: 640, height: 400 },
  colossal: { label: 'Colosal', width: 900, height: 900 },
};

export interface WorldSnapshotStats {
  year: number;
  dayProgress: number;
  humans: number;
  animals: number;
  monsters: number;
  kingdoms: number;
  maxGeneration: number;
  traitCounts: Record<TraitId, number>;
  speciesCounts: Record<Species, number>;
}

export interface FloraStats {
  trees: Record<TreeKind, number>;
  berries: number;
  wheat: number;
  stone: number;
  iron: number;
  gold: number;
  astral: number;
  landTiles: number;
  biomes: Record<number, number>;
}

export interface WorldSaveData {
  version: 2;
  width: number;
  height: number;
  seed: number;
  preset: MapPreset;
  year: number;
  tickCount: number;
  dayProgress: number;
  terrain: Uint8Array;
  elevation: Float32Array;
  moisture: Float32Array;
  temperature: Float32Array;
  resources: Uint8Array;
  resourceAmount: Uint8Array;
  fireTimer: Uint8Array;
  lavaHeat: Uint8Array;
  territory: Uint16Array;
  actors: Actor[];
  buildings: Building[];
  kingdoms: Array<[number, Kingdom]>;
  chronicles: ChronicleEvent[];
  clouds: Cloud[];
  wind: { angle: number; speed: number };
  nextActorId: number;
  nextBuildingId: number;
  nextKingdomId: number;
  nextChronicleId: number;
  nextCloudId: number;
}

export type SaveKind = 'manual' | 'auto' | 'quick' | 'import';

export interface SaveMeta {
  id: string;
  name: string;
  kind: SaveKind;
  createdAt: number;
  updatedAt: number;
  year: number;
  humans: number;
  kingdoms: number;
  width: number;
  height: number;
  preset: MapPreset;
  seed: number;
  thumbnail: string;
}
