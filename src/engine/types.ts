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
  // WorldBox-style rich biomes & ice
  Enchanted: 14,
  Corrupted: 15,
  Infernal: 16,
  Mushroom: 17,
  Swamp: 18,
  Jungle: 19,
  Ice: 20,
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
  [Terrain.Ash]: 'Ceniza / Yermo',
  [Terrain.FarmField]: 'Campo de cultivo',
  [Terrain.Desert]: 'Desierto',
  [Terrain.Tundra]: 'Tundra',
  [Terrain.Enchanted]: 'Bosque Encantado',
  [Terrain.Corrupted]: 'Tierra Corrupta',
  [Terrain.Infernal]: 'Bioma Infernal',
  [Terrain.Mushroom]: 'Tierra de Setas',
  [Terrain.Swamp]: 'Pantano',
  [Terrain.Jungle]: 'Selva Tropical',
  [Terrain.Ice]: 'Mar Congelado',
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

export type TreeKind = 'oak' | 'pine' | 'palm' | 'cactus' | 'enchanted' | 'corrupted' | 'mushroom' | 'infernal' | 'jungle';

export const TREE_KIND_NAMES: Record<TreeKind, string> = {
  oak: 'Roble',
  pine: 'Pino',
  palm: 'Palmera',
  cactus: 'Cactus',
  enchanted: 'Árbol Encantado',
  corrupted: 'Árbol Maldito',
  mushroom: 'Seta Gigante',
  infernal: 'Árbol de Fuego',
  jungle: 'Ceiba Tropical',
};

export function treeKindForTerrain(t: number): TreeKind {
  if (t === Terrain.Enchanted) return 'enchanted';
  if (t === Terrain.Corrupted) return 'corrupted';
  if (t === Terrain.Mushroom) return 'mushroom';
  if (t === Terrain.Infernal) return 'infernal';
  if (t === Terrain.Jungle || t === Terrain.Swamp) return 'jungle';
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
  | 'infected'
  | 'immortal'
  | 'regeneration'
  | 'shielded'
  | 'madness'
  | 'cursed'
  | 'veteran'
  | 'eagle_eyed'
  | 'strong';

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
  strong: { id: 'strong', name: 'Fuerte', desc: '+35% daño físico y resistencia en combate.', heritable: true, color: '#d97b48' },
  genius: { id: 'genius', name: 'Genio', desc: 'Duplica el avance científico de su reino y recolecta más.', heritable: true, color: '#6ce0a3' },
  pacifist: { id: 'pacifist', name: 'Pacífico', desc: 'Fomenta alianzas comerciales y cosecha más alimentos.', heritable: true, color: '#9ad97b' },
  berserker: { id: 'berserker', name: 'Feroz', desc: '+55% daño de ataque y valentía frente a bestias.', heritable: true, color: '#ef644c' },
  long_lived: { id: 'long_lived', name: 'Longevo', desc: 'Esperanza de vida casi el doble de lo normal.', heritable: true, color: '#d9c47e' },
  immune: { id: 'immune', name: 'Inmune', desc: 'Anticuerpos naturales contra plagas e infección zombie.', heritable: true, color: '#5ad2c4' },
  pyromaniac: { id: 'pyromaniac', name: 'Pirómano', desc: 'En combate puede incendiar el terreno enemigo.', heritable: true, color: '#f5843b' },
  eagle_eyed: { id: 'eagle_eyed', name: 'Ojo de Águila', desc: '+30% probabilidad de golpe crítico.', heritable: true, color: '#7fc8f8' },
  regeneration: { id: 'regeneration', name: 'Regeneración', desc: 'Cura heridas continuamente en combate y paz.', heritable: true, color: '#5ce08a' },
  immortal: { id: 'immortal', name: 'Inmortal', desc: 'No muere por envejecimiento natural.', heritable: false, color: '#ffe58f' },
  blessed: { id: 'blessed', name: 'Bendecido', desc: 'Gracia divina: +35% vida, daño y regeneración.', heritable: false, color: '#ffd666' },
  shielded: { id: 'shielded', name: 'Escudo', desc: 'Barrera mágica que reduce el daño recibido un 55%.', heritable: false, color: '#78d5ff' },
  veteran: { id: 'veteran', name: 'Veterano', desc: 'Curtido en batalla (3+ victorias): +25% salud y daño.', heritable: false, color: '#e6b84c' },
  madness: { id: 'madness', name: 'Locura', desc: 'Ataca sin control a cualquier criatura cercana, incluso aliados.', heritable: false, color: '#ff5277' },
  cursed: { id: 'cursed', name: 'Maldito', desc: 'Debilitado (-30% daño); al morir renace como Esqueleto.', heritable: false, color: '#8f7ca6' },
  infected: { id: 'infected', name: 'Infectado', desc: 'Portador de la plaga: pierde salud y al morir renace como Zombie.', heritable: false, color: '#88c440' },
};

export const ALL_TRAITS: TraitId[] = Object.keys(TRAITS) as TraitId[];

export const HERITABLE_TRAITS: TraitId[] = [
  'swift',
  'giant',
  'strong',
  'genius',
  'pacifist',
  'berserker',
  'long_lived',
  'immune',
  'pyromaniac',
  'eagle_eyed',
  'regeneration',
];

export type CivRace = 'human' | 'elf' | 'orc' | 'dwarf';

export const CIV_RACES: CivRace[] = ['human', 'elf', 'orc', 'dwarf'];

export const RACE_META: Record<CivRace, { name: string; plural: string; desc: string; baseHp: number; maxAge: number; speedMul: number; dmgMul: number; innateTraits: TraitId[] }> = {
  human: {
    name: 'Humano',
    plural: 'Humanos',
    desc: 'Equilibrados, rápidos en ciencia, comercio y expansión marítima.',
    baseHp: 100,
    maxAge: 78,
    speedMul: 1.0,
    dmgMul: 1.0,
    innateTraits: [],
  },
  elf: {
    name: 'Elfo',
    plural: 'Elfos',
    desc: 'Longevos, ágiles, amigos del bosque y letales con ataques precisos.',
    baseHp: 95,
    maxAge: 165,
    speedMul: 1.15,
    dmgMul: 1.1,
    innateTraits: ['long_lived', 'eagle_eyed'],
  },
  orc: {
    name: 'Orco',
    plural: 'Orcos',
    desc: 'Guerreros feroces con regeneración natural y gran fuerza física.',
    baseHp: 140,
    maxAge: 64,
    speedMul: 0.96,
    dmgMul: 1.32,
    innateTraits: ['regeneration', 'strong'],
  },
  dwarf: {
    name: 'Enano',
    plural: 'Enanos',
    desc: 'Maestros mineros y herreros; forjan armas de metal y piedra mucho antes.',
    baseHp: 130,
    maxAge: 120,
    speedMul: 0.88,
    dmgMul: 1.15,
    innateTraits: ['strong'],
  },
};

export type Species =
  | 'human'
  | 'elf'
  | 'orc'
  | 'dwarf'
  | 'sheep'
  | 'deer'
  | 'wolf'
  | 'bear'
  | 'fish'
  | 'zombie'
  | 'skeleton'
  | 'demon'
  | 'mage'
  | 'dragon'
  | 'ufo';

export const ALL_SPECIES: Species[] = [
  'human',
  'elf',
  'orc',
  'dwarf',
  'sheep',
  'deer',
  'wolf',
  'bear',
  'fish',
  'skeleton',
  'zombie',
  'demon',
  'mage',
  'dragon',
  'ufo',
];

export const SPECIES_NAMES: Record<Species, string> = {
  human: 'Humano',
  elf: 'Elfo',
  orc: 'Orco',
  dwarf: 'Enano',
  sheep: 'Oveja',
  deer: 'Ciervo',
  wolf: 'Lobo',
  bear: 'Oso',
  fish: 'Pez',
  zombie: 'Zombie',
  skeleton: 'Esqueleto',
  demon: 'Demonio',
  mage: 'Mago Blanco',
  dragon: 'Dragón',
  ufo: 'OVNI',
};

export function isCivilizedSpecies(sp: Species): sp is CivRace {
  return sp === 'human' || sp === 'elf' || sp === 'orc' || sp === 'dwarf';
}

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
  level: number;
  xp: number;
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
  race: CivRace;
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

export interface WorldLaws {
  diplomacy: boolean;
  rebellions: boolean;
  hunger: boolean;
  oldAge: boolean;
  reproduction: boolean;
  fireSpread: boolean;
  naturalDisasters: boolean;
  peacefulAnimals: boolean;
  floraGrowth: boolean;
  dayNightCycle: boolean;
  autoAges: boolean;
}

export const DEFAULT_WORLD_LAWS: WorldLaws = {
  diplomacy: true,
  rebellions: true,
  hunger: true,
  oldAge: true,
  reproduction: true,
  fireSpread: true,
  naturalDisasters: true,
  peacefulAnimals: false,
  floraGrowth: true,
  dayNightCycle: true,
  autoAges: true,
};

export type WorldAgeId = 'hope' | 'sun' | 'dark' | 'ice' | 'tears' | 'wonders';

export const WORLD_AGES: Record<
  WorldAgeId,
  { name: string; desc: string; tint: string; color: string }
> = {
  hope: {
    name: 'Era de Esperanza',
    desc: 'Clima templado, crecimiento equilibrado y cielos claros.',
    tint: 'rgba(255, 232, 180, 0.03)',
    color: '#f0c45c',
  },
  sun: {
    name: 'Era del Sol',
    desc: 'Calor extremo: incendios frecuentes y menos nubes de lluvia.',
    tint: 'rgba(255, 148, 52, 0.11)',
    color: '#ff9642',
  },
  dark: {
    name: 'Era de la Oscuridad',
    desc: 'Penumbra constante; surgen esqueletos y sombras en tierras abandonadas.',
    tint: 'rgba(12, 16, 38, 0.32)',
    color: '#7c8db8',
  },
  ice: {
    name: 'Era del Hielo',
    desc: 'Las costas se congelan en hielo transitable y cae frío ártico.',
    tint: 'rgba(168, 224, 255, 0.14)',
    color: '#7cd4ff',
  },
  tears: {
    name: 'Era de las Lágrimas',
    desc: 'Lluvias torrenciales apagan el fuego y hacen brotar bosques rápidos.',
    tint: 'rgba(72, 118, 178, 0.14)',
    color: '#5fa8e8',
  },
  wonders: {
    name: 'Era de las Maravillas',
    desc: 'Aumentan las bendiciones, las mutaciones genéticas y la ciencia.',
    tint: 'rgba(130, 230, 180, 0.09)',
    color: '#6ce0a3',
  },
};

export const WORLD_AGE_ORDER: WorldAgeId[] = ['hope', 'sun', 'tears', 'wonders', 'ice', 'dark'];

export interface Tornado {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
}

export interface HistoryPoint {
  year: number;
  civPop: number;
  kingdoms: number;
  animals: number;
  monsters: number;
}

export interface CloudPuff {
  dx: number;
  dy: number;
  r: number;
}

export type CloudKind = 'fair' | 'rain' | 'storm' | 'acid';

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
  kind?: 'pixel' | 'ring' | 'heart' | 'bolt' | 'laser' | 'nuke';
  tx?: number;
  ty?: number;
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

export type ToolCategory = 'inspect' | 'terrain' | 'biomes' | 'life' | 'blessings' | 'chaos';

export type GodToolId =
  | 'inspect'
  | 'magnet'
  | 'spawn_champion'
  | 'terrain_raise'
  | 'terrain_lower'
  | 'terrain_grass'
  | 'terrain_sand'
  | 'plant_forest'
  | 'seed_minerals'
  | 'biome_enchanted'
  | 'biome_corrupted'
  | 'biome_infernal'
  | 'biome_mushroom'
  | 'biome_jungle'
  | 'biome_swamp'
  | 'biome_snow'
  | 'biome_desert'
  | 'spawn_human'
  | 'spawn_elf'
  | 'spawn_orc'
  | 'spawn_dwarf'
  | 'spawn_sheep'
  | 'spawn_deer'
  | 'spawn_wolf'
  | 'spawn_bear'
  | 'spawn_fish'
  | 'spawn_mage'
  | 'rain_cloud'
  | 'divine_light'
  | 'shield_rain'
  | 'inspiration'
  | 'world_peace'
  | 'spark_war'
  | 'rebellion_spark'
  | 'madness_rain'
  | 'curse_rain'
  | 'acid_rain'
  | 'storm_cloud'
  | 'lightning'
  | 'fire'
  | 'lava'
  | 'earthquake'
  | 'tornado'
  | 'tnt'
  | 'meteor'
  | 'nuke'
  | 'antimatter'
  | 'infinity_coin'
  | 'plague_zombie'
  | 'spawn_skeleton'
  | 'spawn_demon'
  | 'spawn_dragon'
  | 'spawn_ufo';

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
  age: WorldAgeId;
  humans: number; // total civilized population (humans + elves + orcs + dwarves)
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
  worldAge?: WorldAgeId;
  laws?: WorldLaws;
  history?: HistoryPoint[];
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
  tornadoes?: Tornado[];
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
