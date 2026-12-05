import type { LucideIcon } from 'lucide-react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Biohazard,
  CloudLightning,
  CloudRain,
  Crown,
  Fish,
  Flame,
  Footprints,
  Gem,
  Handshake,
  Lightbulb,
  Mountain,
  MousePointerClick,
  Orbit,
  PawPrint,
  Rabbit,
  ShieldAlert,
  Sparkles,
  Sprout,
  Sun,
  Swords,
  Trees,
  Users,
  Waves,
  Zap,
} from 'lucide-react';
import type { GodToolId, ToolCategory } from '../engine/types';

export interface ToolDef {
  id: GodToolId;
  category: ToolCategory;
  label: string;
  desc: string;
  icon: LucideIcon;
  continuous: boolean;
}

export const CATEGORIES: Array<{ id: ToolCategory; label: string }> = [
  { id: 'inspect', label: 'Explorar' },
  { id: 'life', label: 'Vida' },
  { id: 'terrain', label: 'Terreno' },
  { id: 'blessings', label: 'Bendiciones' },
  { id: 'chaos', label: 'Caos' },
];

export const GOD_TOOLS: ToolDef[] = [
  // Explorar
  {
    id: 'inspect',
    category: 'inspect',
    label: 'Mover / Ver',
    desc: 'Arrastra para moverte por el mapa o haz clic en cualquier humano/animal para inspeccionarlo. (También puedes moverte con Shift+arrastrar, clic derecho o WASD).',
    icon: MousePointerClick,
    continuous: false,
  },
  {
    id: 'spawn_champion',
    category: 'inspect',
    label: 'Campeón',
    desc: 'Envía un héroe bendecido con hoja astral y rasgos superiores.',
    icon: Crown,
    continuous: false,
  },

  // Vida
  {
    id: 'spawn_human',
    category: 'life',
    label: 'Humanos',
    desc: 'Suelta colonos humanos con genética heredable que fundan tribus y reinos.',
    icon: Users,
    continuous: false,
  },
  {
    id: 'spawn_sheep',
    category: 'life',
    label: 'Ovejas',
    desc: 'Rebaños pacíficos que pastan en praderas y sabanas.',
    icon: Rabbit,
    continuous: false,
  },
  {
    id: 'spawn_deer',
    category: 'life',
    label: 'Ciervos',
    desc: 'Ágiles herbívoros de bosque y tundra que huyen del peligro.',
    icon: Footprints,
    continuous: false,
  },
  {
    id: 'spawn_wolf',
    category: 'life',
    label: 'Lobos',
    desc: 'Cazadores veloces que persiguen presas e impulsan la selección natural.',
    icon: PawPrint,
    continuous: false,
  },
  {
    id: 'spawn_bear',
    category: 'life',
    label: 'Osos',
    desc: 'Grandes depredadores territoriales de bosques y colinas.',
    icon: ShieldAlert,
    continuous: false,
  },
  {
    id: 'spawn_fish',
    category: 'life',
    label: 'Peces',
    desc: 'Cardúmenes que nadan en mares y costas (suéltalos en el agua).',
    icon: Fish,
    continuous: false,
  },

  // Terreno
  {
    id: 'terrain_raise',
    category: 'terrain',
    label: 'Elevar Tierra',
    desc: 'Levanta islas del mar, colinas rocosas y cordilleras nevadas.',
    icon: ArrowUpFromLine,
    continuous: true,
  },
  {
    id: 'terrain_lower',
    category: 'terrain',
    label: 'Excavar Mar',
    desc: 'Hunde el terreno para abrir ríos, estrechos u océanos profundos.',
    icon: ArrowDownToLine,
    continuous: true,
  },
  {
    id: 'terrain_grass',
    category: 'terrain',
    label: 'Pradera',
    desc: 'Transforma tierra árida o ceniza en fértiles llanuras verdes.',
    icon: Sprout,
    continuous: true,
  },
  {
    id: 'terrain_sand',
    category: 'terrain',
    label: 'Playa / Arena',
    desc: 'Moldea costas doradas, bancos de arena y playas con palmeras.',
    icon: Waves,
    continuous: true,
  },
  {
    id: 'plant_forest',
    category: 'terrain',
    label: 'Bosque Vivo',
    desc: 'Planta robles, pinos, palmeras o cactus según el clima y arbustos de bayas.',
    icon: Trees,
    continuous: true,
  },
  {
    id: 'seed_minerals',
    category: 'terrain',
    label: 'Minerales',
    desc: 'Siembra vetas de piedra, hierro y oro para impulsar la edad de los metales.',
    icon: Gem,
    continuous: true,
  },

  // Bendiciones
  {
    id: 'rain_cloud',
    category: 'blessings',
    label: 'Nube de Lluvia',
    desc: 'Invoca nubes de lluvia que viajan con el viento, apagan incendios y hacen brotar flora.',
    icon: CloudRain,
    continuous: false,
  },
  {
    id: 'divine_light',
    category: 'blessings',
    label: 'Luz Divina',
    desc: 'Sana heridas, purga la infección zombie y otorga el rasgo Bendecido.',
    icon: Sun,
    continuous: false,
  },
  {
    id: 'inspiration',
    category: 'blessings',
    label: 'Inspiración',
    desc: 'Acelera la mente y los pasos de los aldeanos, sumando ciencia a su reino.',
    icon: Lightbulb,
    continuous: false,
  },
  {
    id: 'world_peace',
    category: 'blessings',
    label: 'Paz Mundial',
    desc: 'Detiene al instante todas las guerras activas entre los reinos.',
    icon: Handshake,
    continuous: false,
  },

  // Caos y Fantasía
  {
    id: 'spark_war',
    category: 'chaos',
    label: 'Provocar Guerra',
    desc: 'Haz clic sobre una nación para desatar una guerra contra su vecino más cercano.',
    icon: Swords,
    continuous: false,
  },
  {
    id: 'storm_cloud',
    category: 'chaos',
    label: 'Tormenta',
    desc: 'Nube oscura de tormenta eléctrica que descarga rayos aleatorios a su paso.',
    icon: CloudLightning,
    continuous: false,
  },
  {
    id: 'lightning',
    category: 'chaos',
    label: 'Rayo Divino',
    desc: 'Descarga eléctrica celeste que golpea e incendia el punto elegido.',
    icon: Zap,
    continuous: false,
  },
  {
    id: 'fire',
    category: 'chaos',
    label: 'Fuego',
    desc: 'Prende llamas que se propagan por bosques y cultivos secos.',
    icon: Flame,
    continuous: true,
  },
  {
    id: 'lava',
    category: 'chaos',
    label: 'Lava Volcánica',
    desc: 'Roca fundida que al enfriarse junto al agua crea nuevas islas de piedra.',
    icon: Mountain,
    continuous: true,
  },
  {
    id: 'meteor',
    category: 'chaos',
    label: 'Meteorito',
    desc: 'Impacto catastrófico que abre un cráter rico en Mineral Astral legendario.',
    icon: Orbit,
    continuous: false,
  },
  {
    id: 'plague_zombie',
    category: 'chaos',
    label: 'Plaga Zombie',
    desc: 'Desata no-muertos que infectan aldeas; solo los Inmunes o Bendecidos resisten.',
    icon: Biohazard,
    continuous: false,
  },
  {
    id: 'spawn_dragon',
    category: 'chaos',
    label: 'Dragón',
    desc: 'Invoca a Ignis, una bestia alada colosal que surca los cielos escupiendo fuego.',
    icon: Sparkles,
    continuous: false,
  },
];
