import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  Crown,
  Dices,
  Dna,
  Download,
  Eye,
  Flame,
  FolderOpen,
  Globe,
  Heart,
  Leaf,
  Save,
  Scale,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Star,
  Swords,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import {
  ALL_SPECIES,
  ALL_TRAITS,
  HERITABLE_TRAITS,
  isCivilizedSpecies,
  MAP_PRESETS,
  MAP_SIZES,
  RACE_META,
  ResourceType,
  SPECIES_NAMES,
  TECH_META,
  TRAITS,
  TREE_KIND_NAMES,
  WORLD_AGE_ORDER,
  WORLD_AGES,
} from '../engine/types';
import type {
  Actor,
  Kingdom,
  MapPreset,
  MapSizeId,
  SaveMeta,
  Species,
  TreeKind,
  WorldLaws,
  WorldSnapshotStats,
} from '../engine/types';
import { PlanetWorld, randomSeed } from '../engine/world';

export type DrawerMode = 'actor' | 'kingdoms' | 'ecosystem' | 'genetics' | 'chronicles' | 'laws' | 'world' | null;

interface SideDrawerProps {
  mode: DrawerMode;
  world: PlanetWorld;
  stats: WorldSnapshotStats;
  selectedActorId: number | null;
  followActorId: number | null;
  saves: SaveMeta[];
  selectedMapSize: MapSizeId;
  onSelectMapSize: (size: MapSizeId) => void;
  maxVisibleActors: number;
  onChangeMaxVisibleActors: (cap: number) => void;
  onClose: () => void;
  onCenterCamera: (x: number, y: number, zoom?: number) => void;
  onSelectActor: (actorId: number, zoomClose?: boolean) => void;
  onToggleFollow: (actorId: number) => void;
  onGenerateWorld: (preset: MapPreset, sizeId: MapSizeId, seed?: number, emptyLife?: boolean) => void;
  onSaveNamedSlot: (name: string) => void;
  onLoadSlot: (id: string) => void;
  onDeleteSlot: (id: string) => void;
  onExportFile: () => void;
  onImportFile: (file: File) => void;
  saveFeedback: string | null;
  onForceRefresh: () => void;
}

const WEAPON_NAMES: Record<number, string> = {
  0: 'Manos desnudas',
  1: 'Lanza de madera',
  2: 'Hacha de piedra',
  3: 'Espada de hierro',
  4: 'Hoja Astral',
};

const TASK_LABELS: Record<string, string> = {
  wandering: 'Explorando',
  foraging: 'Recolectando alimento',
  chopping: 'Talando madera',
  mining: 'Extrayendo mineral',
  building: 'Construyendo',
  fighting: 'En combate',
  fleeing: 'Huyendo del peligro',
  sailing: 'Navegando el océano',
  resting: 'Descansando',
  grazing: 'Pastando',
  swimming: 'Nadando',
};

const TREE_KINDS: TreeKind[] = ['oak', 'pine', 'palm', 'cactus', 'enchanted', 'corrupted', 'mushroom', 'infernal', 'jungle'];

const LAW_ITEMS: Array<{ key: keyof WorldLaws; label: string; desc: string }> = [
  { key: 'diplomacy', label: 'Diplomacia y Guerras', desc: 'Las naciones declaran guerras y alianzas solas.' },
  { key: 'rebellions', label: 'Rebeliones', desc: 'Los imperios grandes pueden sufrir guerras civiles.' },
  { key: 'hunger', label: 'Hambre', desc: 'Las criaturas necesitan recolectar comida para sobrevivir.' },
  { key: 'oldAge', label: 'Envejecimiento', desc: 'Las criaturas mueren de viejas (salvo Inmortales).' },
  { key: 'reproduction', label: 'Reproducción', desc: 'Permite nacimientos y evolución generacional.' },
  { key: 'fireSpread', label: 'Propagación del Fuego', desc: 'El fuego se extiende por bosques y granjas.' },
  { key: 'naturalDisasters', label: 'Desastres y Monstruos', desc: 'Aparecen esqueletos, demonios e incendios en eras oscuras/solares.' },
  { key: 'peacefulAnimals', label: 'Animales Pacíficos', desc: 'Lobos y osos dejan de atacar a otras criaturas.' },
  { key: 'floraGrowth', label: 'Crecimiento de Flora', desc: 'Los bosques, setas y bayas rebrotan con el tiempo.' },
  { key: 'dayNightCycle', label: 'Ciclo Día / Noche', desc: 'Alterna luz solar y anocheceres en el planeta.' },
  { key: 'autoAges', label: 'Cambio Auto de Eras', desc: 'Las Edades del Mundo rotan cada 35 años.' },
];

export const SideDrawer: React.FC<SideDrawerProps> = ({
  mode,
  world,
  stats,
  selectedActorId,
  followActorId,
  saves,
  selectedMapSize,
  onSelectMapSize,
  maxVisibleActors,
  onChangeMaxVisibleActors,
  onClose,
  onCenterCamera,
  onSelectActor,
  onToggleFollow,
  onGenerateWorld,
  onSaveNamedSlot,
  onLoadSlot,
  onDeleteSlot,
  onExportFile,
  onImportFile,
  saveFeedback,
  onForceRefresh,
}) => {
  const [saveName, setSaveName] = useState('');
  const [seedInput, setSeedInput] = useState(() => String(world.seed));
  const [startFromZero, setStartFromZero] = useState(true);
  const [editingTraits, setEditingTraits] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const floraStats = useMemo(() => {
    if (mode !== 'ecosystem') return null;
    return world.getFloraStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, world, stats.year, stats.humans, stats.animals]);

  if (!mode) return null;

  const actor: Actor | undefined =
    mode === 'actor' && selectedActorId !== null
      ? world.actors.find((a) => a.id === selectedActorId)
      : undefined;

  const kingdomsList: Kingdom[] = Array.from(world.kingdoms.values()).sort(
    (a, b) => b.population - a.population
  );

  const jumpToSpecies = (sp: Species) => {
    const matches = world.actors.filter((a) => a.species === sp);
    if (matches.length === 0) return;
    const pick = matches[Math.floor(Math.random() * matches.length)];
    onSelectActor(pick.id, true);
  };

  const jumpToResource = (res: number, kind?: TreeKind) => {
    const spot = world.findResourceTile(res, kind);
    if (spot) onCenterCamera(spot.x, spot.y, 28);
  };

  const parsedSeed = () => {
    const n = Number(seedInput.trim());
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : randomSeed();
  };

  const formatDate = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleString('es-ES', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // History chart SVG path
  const renderHistoryChart = () => {
    const pts = world.history;
    if (pts.length < 2) return null;
    const W = 292;
    const H = 76;
    const maxPop = Math.max(10, ...pts.map((p) => p.civPop));
    const coords = pts.map((p, idx) => {
      const x = (idx / (pts.length - 1)) * W;
      const y = H - 6 - (p.civPop / maxPop) * (H - 14);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    const linePath = `M ${coords.join(' L ')}`;
    const areaPath = `${linePath} L ${W},${H} L 0,${H} Z`;

    return (
      <div className="section-block">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="section-heading">Historia de Población</span>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem', color: 'var(--accent-amber)' }}>
            Máx: {maxPop}
          </span>
        </div>
        <div style={{ background: 'var(--surface-2)', borderRadius: 8, padding: '6px 6px 2px', border: '1px solid var(--hairline)' }}>
          <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
            <path d={areaPath} fill="rgba(240, 180, 76, 0.18)" />
            <path d={linePath} fill="none" stroke="#f0b44c" strokeWidth="2" />
          </svg>
        </div>
      </div>
    );
  };

  return (
    <aside className="side-drawer hud-panel" aria-label="Panel de detalles del mundo">
      <div className="drawer-header">
        <div className="drawer-title">
          {mode === 'actor' && (
            <>
              <User size={16} /> Individuo
            </>
          )}
          {mode === 'kingdoms' && (
            <>
              <Crown size={16} /> Civilizaciones ({kingdomsList.length})
            </>
          )}
          {mode === 'ecosystem' && (
            <>
              <Leaf size={16} /> Flora y Fauna
            </>
          )}
          {mode === 'genetics' && (
            <>
              <Dna size={16} /> ADN y Evolución
            </>
          )}
          {mode === 'chronicles' && (
            <>
              <BookOpen size={16} /> Crónicas e Historia
            </>
          )}
          {mode === 'laws' && (
            <>
              <Scale size={16} /> Leyes y Edades
            </>
          )}
          {mode === 'world' && (
            <>
              <Globe size={16} /> Planeta y Partidas
            </>
          )}
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Cerrar panel" id="drawer-close-btn">
          <X size={16} />
        </button>
      </div>

      <div className="drawer-body">
        {mode === 'laws' && (
          <>
            <div className="section-block">
              <span className="section-heading">Edad Actual del Mundo</span>
              <div className="size-pills">
                {WORLD_AGE_ORDER.map((ageId) => {
                  const meta = WORLD_AGES[ageId];
                  const active = world.worldAge === ageId;
                  return (
                    <button
                      key={ageId}
                      id={`world-age-${ageId}`}
                      className={`size-pill ${active ? 'is-active' : ''}`}
                      onClick={() => {
                        world.setWorldAge(ageId);
                        onForceRefresh();
                      }}
                      title={meta.desc}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: meta.color }} />
                        {meta.name.replace(/^Era (?:de las |de la |del |de )/, '')}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                {WORLD_AGES[world.worldAge].desc}
              </p>
            </div>

            <div className="section-block">
              <span className="section-heading">Leyes del Mundo</span>
              <div className="eco-list">
                {LAW_ITEMS.map((item) => {
                  const enabled = world.laws[item.key];
                  return (
                    <button
                      key={item.key}
                      id={`law-toggle-${item.key}`}
                      className="eco-row"
                      title={item.desc}
                      onClick={() => {
                        world.laws[item.key] = !enabled;
                        onForceRefresh();
                      }}
                    >
                      <div style={{ textAlign: 'left' }}>
                        <div style={{ fontWeight: 600, fontSize: '0.78rem' }}>{item.label}</div>
                        <div style={{ fontSize: '0.67rem', color: 'var(--ink-muted)' }}>{item.desc}</div>
                      </div>
                      <span
                        className={`law-pill ${enabled ? 'is-on' : ''}`}
                      >
                        {enabled ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {mode === 'actor' && !actor && (
          <div className="section-block">
            <p style={{ color: 'var(--ink-secondary)', fontSize: '0.84rem' }}>
              Haz clic sobre cualquier humano, elfo, orco, enano, animal o monstruo en el mapa para inspeccionarlo y editar sus rasgos.
            </p>
          </div>
        )}

        {mode === 'actor' && actor && (
          <>
            <div className="section-block">
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  className="inline-name-input"
                  value={actor.name}
                  aria-label="Nombre del individuo"
                  onChange={(e) => {
                    actor.name = e.target.value;
                    onForceRefresh();
                  }}
                />
                <button
                  className={`icon-btn ${actor.isFavorite ? 'is-active' : ''}`}
                  title="Marcar como Favorito"
                  onClick={() => {
                    actor.isFavorite = !actor.isFavorite;
                    onForceRefresh();
                  }}
                >
                  <Star size={16} fill={actor.isFavorite ? 'currentColor' : 'none'} />
                </button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                <span>
                  {SPECIES_NAMES[actor.species]} · Nv.{actor.level} · Gen {actor.generation}
                </span>
                <span>{TASK_LABELS[actor.task] ?? actor.task}</span>
              </div>
            </div>

            <div className="section-block">
              <div className="stat-row">
                <div className="stat-row-top">
                  <span>Salud</span>
                  <span>
                    {Math.ceil(actor.hp)} / {actor.maxHp}
                  </span>
                </div>
                <div className="stat-bar-track">
                  <div
                    className="stat-bar-fill"
                    style={{
                      width: `${Math.max(0, Math.min(100, (actor.hp / actor.maxHp) * 100))}%`,
                      backgroundColor: 'var(--accent-sage)',
                    }}
                  />
                </div>
              </div>

              <div className="stat-row">
                <div className="stat-row-top">
                  <span>Experiencia (Nivel {actor.level})</span>
                  <span>
                    {actor.xp} / {actor.level * 25} XP
                  </span>
                </div>
                <div className="stat-bar-track">
                  <div
                    className="stat-bar-fill"
                    style={{
                      width: `${Math.max(0, Math.min(100, (actor.xp / (actor.level * 25)) * 100))}%`,
                      backgroundColor: 'var(--accent-sky)',
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="kv-grid">
              <div className="kv-box">
                <span className="kv-label">Edad / Esperanza</span>
                <span className="kv-val">
                  {actor.age} / {actor.traits.includes('immortal') ? '∞' : `${actor.maxAge} a`}
                </span>
              </div>
              <div className="kv-box">
                <span className="kv-label">Nación</span>
                <span className="kv-val">
                  {actor.kingdomId > 0 ? world.kingdoms.get(actor.kingdomId)?.name ?? 'Nómada' : 'Salvaje'}
                </span>
              </div>
              <div className="kv-box">
                <span className="kv-label">Descendencia</span>
                <span className="kv-val">{actor.children} hijos</span>
              </div>
              <div className="kv-box">
                <span className="kv-label">Victorias</span>
                <span className="kv-val">{actor.kills} bajas</span>
              </div>
            </div>

            {isCivilizedSpecies(actor.species) && (
              <div className="section-block">
                <span className="section-heading">Equipamiento</span>
                <div className="kv-box" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Swords size={14} /> {WEAPON_NAMES[actor.weaponTier]}
                  </span>
                  <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>Nivel {actor.weaponTier}</span>
                </div>
              </div>
            )}

            <div className="section-block">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="section-heading">Rasgos ({actor.traits.length})</span>
                <button
                  id="toggle-trait-editor-btn"
                  className="save-load-btn"
                  onClick={() => setEditingTraits((v) => !v)}
                >
                  <SlidersHorizontal size={11} /> {editingTraits ? 'Cerrar editor' : 'Editar rasgos'}
                </button>
              </div>

              {editingTraits ? (
                <div className="traits-wrap">
                  {ALL_TRAITS.map((tid) => {
                    const meta = TRAITS[tid];
                    const has = actor.traits.includes(tid);
                    return (
                      <button
                        key={tid}
                        className="trait-pill"
                        style={{
                          opacity: has ? 1 : 0.42,
                          border: has ? `1px solid ${meta.color}` : '1px solid transparent',
                        }}
                        title={meta.desc}
                        onClick={() => {
                          world.toggleActorTrait(actor.id, tid);
                          onForceRefresh();
                        }}
                      >
                        <span style={{ width: 7, height: 7, borderRadius: '50%', backgroundColor: meta.color }} />
                        {meta.name}
                      </button>
                    );
                  })}
                </div>
              ) : actor.traits.length === 0 ? (
                <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>Sin rasgos especiales. Pulsa "Editar rasgos" para añadir cualquiera.</span>
              ) : (
                <div className="traits-wrap">
                  {actor.traits.map((tid) => {
                    const meta = TRAITS[tid];
                    return (
                      <span key={tid} className="trait-pill" title={meta.desc}>
                        <span style={{ width: 7, height: 7, borderRadius: '50%', backgroundColor: meta.color }} />
                        {meta.name}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="section-block" style={{ marginTop: 4 }}>
              <span className="section-heading">Cámara y Bendición</span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  className="secondary-action-btn"
                  onClick={() => {
                    onCenterCamera(actor.x, actor.y, 28);
                    onToggleFollow(actor.id);
                  }}
                >
                  <Compass size={14} />
                  {followActorId === actor.id ? 'Soltar cámara' : 'Seguir de cerca'}
                </button>
                <button
                  className="primary-action-btn"
                  onClick={() => {
                    actor.hp = actor.maxHp;
                    actor.hunger = 100;
                    actor.traits = actor.traits.filter((t) => t !== 'infected' && t !== 'madness' && t !== 'cursed');
                    if (!actor.traits.includes('blessed')) {
                      world.toggleActorTrait(actor.id, 'blessed');
                    }
                    onForceRefresh();
                  }}
                >
                  <Sparkles size={14} /> Bendecir
                </button>
              </div>
            </div>
          </>
        )}

        {mode === 'ecosystem' && floraStats && (
          <>
            <div className="section-block">
              <span className="section-heading">Razas, Fauna y Monstruos (clic para acercar)</span>
              <div className="eco-list">
                {ALL_SPECIES.map((sp) => {
                  const count = stats.speciesCounts[sp] ?? 0;
                  return (
                    <button
                      key={sp}
                      className="eco-row"
                      disabled={count === 0}
                      onClick={() => jumpToSpecies(sp)}
                    >
                      <span className="eco-row-name">{SPECIES_NAMES[sp]}</span>
                      <span className="eco-row-right">
                        <strong>{count}</strong>
                        {count > 0 && <Eye size={13} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="section-block">
              <span className="section-heading">Plantas y Árboles de Bioma</span>
              <div className="eco-list">
                {TREE_KINDS.map((kind) => {
                  const count = floraStats.trees[kind];
                  return (
                    <button
                      key={kind}
                      className="eco-row"
                      disabled={count === 0}
                      onClick={() => jumpToResource(ResourceType.Tree, kind)}
                    >
                      <span className="eco-row-name">{TREE_KIND_NAMES[kind]}</span>
                      <span className="eco-row-right">
                        <strong>{count}</strong>
                        {count > 0 && <Eye size={13} />}
                      </span>
                    </button>
                  );
                })}
                <button
                  className="eco-row"
                  disabled={floraStats.berries === 0}
                  onClick={() => jumpToResource(ResourceType.Berry)}
                >
                  <span className="eco-row-name">Arbustos de bayas</span>
                  <span className="eco-row-right">
                    <strong>{floraStats.berries}</strong>
                    {floraStats.berries > 0 && <Eye size={13} />}
                  </span>
                </button>
                <button
                  className="eco-row"
                  disabled={floraStats.wheat === 0}
                  onClick={() => jumpToResource(ResourceType.Wheat)}
                >
                  <span className="eco-row-name">Campos de trigo</span>
                  <span className="eco-row-right">
                    <strong>{floraStats.wheat}</strong>
                    {floraStats.wheat > 0 && <Eye size={13} />}
                  </span>
                </button>
              </div>
            </div>
          </>
        )}

        {mode === 'kingdoms' && (
          <div className="section-block">
            {kingdomsList.length === 0 ? (
              <p style={{ color: 'var(--ink-secondary)', fontSize: '0.82rem' }}>
                Aún no se han fundado naciones. Suelta Humanos, Elfos, Orcos o Enanos en tierra fértil.
              </p>
            ) : (
              kingdomsList.map((k) => {
                const king = k.kingId ? world.actors.find((a) => a.id === k.kingId) : undefined;
                const warIds = Object.entries(k.relations)
                  .filter(([oid, rel]) => rel === 'war' && world.kingdoms.has(Number(oid)))
                  .map(([oid]) => Number(oid));
                const warNames = warIds.map((id) => world.kingdoms.get(id)?.name).filter(Boolean);

                const findNearestRival = () => {
                  let bestId = 0;
                  let bestD = 99999;
                  world.kingdoms.forEach((other) => {
                    if (other.id === k.id || k.relations[other.id] === 'war') return;
                    const d = Math.hypot(other.capitalX - k.capitalX, other.capitalY - k.capitalY);
                    if (d < bestD) {
                      bestD = d;
                      bestId = other.id;
                    }
                  });
                  return bestId;
                };

                return (
                  <div
                    key={k.id}
                    className="list-item-card"
                    onClick={() => onCenterCamera(k.capitalX, k.capitalY, 16)}
                  >
                    <div className="kingdom-header">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="kingdom-swatch" style={{ backgroundColor: k.color }} />
                        <strong style={{ fontSize: '0.9rem' }}>{k.name}</strong>
                        <span className="save-badge">{RACE_META[k.race ?? 'human'].name}</span>
                      </div>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--ink-secondary)' }}>
                        {k.population} hab · ⚔ {k.soldiers ?? 0}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.73rem', color: 'var(--ink-muted)', fontStyle: 'italic' }}>
                      “{k.motto}” · {king ? `Monarca ${king.name}` : 'Consejo'}
                    </div>
                    <div style={{ display: 'flex', gap: 10, fontSize: '0.72rem', color: 'var(--ink-secondary)', flexWrap: 'wrap' }}>
                      <span>🗺️ {k.territoryTiles ?? 0} km²</span>
                      <span>🌾 {k.food}</span>
                      <span>🪵 {k.wood}</span>
                      <span>🪨 {k.stone}</span>
                      <span>🪙 {k.gold}</span>
                      {(k.warsWon ?? 0) > 0 && <span>🏆 {k.warsWon}</span>}
                    </div>
                    <div className="traits-wrap">
                      {k.techs.length === 0 ? (
                        <span style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>
                          Edad de Piedra (Ciencia {Math.floor(k.science)})
                        </span>
                      ) : (
                        k.techs.map((tid) => (
                          <span key={tid} className="trait-pill" style={{ fontSize: '0.66rem', padding: '2px 6px' }}>
                            {TECH_META[tid].name}
                          </span>
                        ))
                      )}
                    </div>
                    {warNames.length > 0 && (
                      <div style={{ fontSize: '0.72rem', color: 'var(--accent-ember)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Shield size={12} /> En guerra contra: {warNames.join(', ')}
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: 6, marginTop: 2, flexWrap: 'wrap' }} onClick={(e) => e.stopPropagation()}>
                      {kingdomsList.length >= 2 && (
                        <>
                          <button
                            className="save-load-btn"
                            style={{ backgroundColor: 'rgba(239, 100, 76, 0.2)', color: '#ff907d' }}
                            onClick={() => {
                              const rival = findNearestRival();
                              if (rival > 0) {
                                world.declareWar(k.id, rival);
                                onForceRefresh();
                              }
                            }}
                          >
                            <Swords size={11} /> Guerra
                          </button>
                          <button
                            className="save-load-btn"
                            style={{ backgroundColor: 'rgba(106, 209, 138, 0.18)', color: '#7ee09b' }}
                            onClick={() => {
                              const ally = findNearestRival();
                              if (ally > 0) {
                                world.makeAlliance(k.id, ally);
                                onForceRefresh();
                              }
                            }}
                          >
                            Alianza
                          </button>
                        </>
                      )}
                      {k.population >= 8 && (
                        <button
                          className="save-load-btn"
                          style={{ backgroundColor: 'rgba(245, 132, 59, 0.18)', color: '#ffb073' }}
                          onClick={() => {
                            world.triggerRebellion(k.id);
                            onForceRefresh();
                          }}
                        >
                          <Flame size={11} /> Rebelión
                        </button>
                      )}
                      {warIds.length > 0 && (
                        <button
                          className="save-load-btn"
                          onClick={() => {
                            warIds.forEach((oid) => world.makePeace(k.id, oid));
                            onForceRefresh();
                          }}
                        >
                          Paz
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {mode === 'genetics' && (
          <>
            <div className="kv-grid">
              <div className="kv-box">
                <span className="kv-label">Población Civilizada</span>
                <span className="kv-val">{stats.humans}</span>
              </div>
              <div className="kv-box">
                <span className="kv-label">Generación Máx.</span>
                <span className="kv-val">Gen {stats.maxGeneration}</span>
              </div>
            </div>

            <div className="section-block">
              <span className="section-heading">Frecuencia Genética en la Población</span>
              {HERITABLE_TRAITS.map((tid) => {
                const meta = TRAITS[tid];
                const count = stats.traitCounts[tid] ?? 0;
                const pct = stats.humans > 0 ? Math.round((count / stats.humans) * 100) : 0;
                return (
                  <div key={tid} className="stat-row" title={meta.desc}>
                    <div className="stat-row-top">
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: meta.color }} />
                        <strong style={{ color: 'var(--ink-primary)', fontWeight: 600 }}>{meta.name}</strong>
                      </span>
                      <span>
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="stat-bar-track">
                      <div className="stat-bar-fill" style={{ width: `${pct}%`, backgroundColor: meta.color }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="section-block">
              <span className="section-heading">Estados Especiales</span>
              <div className="kv-grid">
                <div className="kv-box">
                  <span className="kv-label">Bendecidos</span>
                  <span className="kv-val" style={{ color: 'var(--accent-amber)' }}>
                    <Heart size={12} style={{ display: 'inline', marginRight: 4 }} />
                    {stats.traitCounts.blessed ?? 0}
                  </span>
                </div>
                <div className="kv-box">
                  <span className="kv-label">Inmortales</span>
                  <span className="kv-val" style={{ color: '#ffe58f' }}>
                    {stats.traitCounts.immortal ?? 0}
                  </span>
                </div>
              </div>
            </div>
          </>
        )}

        {mode === 'chronicles' && (
          <>
            {renderHistoryChart()}
            <div className="section-block">
              <span className="section-heading">Acontecimientos</span>
              {world.chronicles.map((ev) => (
                <div
                  key={ev.id}
                  className="list-item-card"
                  onClick={() => onCenterCamera(ev.x, ev.y, 20)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="chronicle-year">Año {ev.year}</span>
                    <span style={{ fontSize: '0.68rem', color: 'var(--ink-muted)' }}>Ir al lugar →</span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-primary)' }}>{ev.text}</div>
                </div>
              ))}
            </div>
          </>
        )}

        {mode === 'world' && (
          <>
            <div className="section-block">
              <span className="section-heading">Guardar Partida</span>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="inline-name-input"
                  placeholder={`Mundo Año ${world.year}...`}
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  style={{ fontSize: '0.8rem', fontWeight: 500 }}
                />
                <button
                  id="save-slot-btn"
                  className="primary-action-btn"
                  style={{ whiteSpace: 'nowrap' }}
                  onClick={() => {
                    onSaveNamedSlot(saveName || `Planeta Año ${world.year}`);
                    setSaveName('');
                  }}
                >
                  <Save size={14} /> Guardar
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <button className="secondary-action-btn" onClick={onExportFile} id="export-world-btn">
                  <Download size={14} /> Exportar archivo
                </button>
                <button
                  className="secondary-action-btn"
                  onClick={() => fileInputRef.current?.click()}
                  id="import-world-btn"
                >
                  <Upload size={14} /> Importar archivo
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.aethel.json"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onImportFile(f);
                    e.target.value = '';
                  }}
                />
              </div>
              {saveFeedback && (
                <span style={{ fontSize: '0.76rem', color: 'var(--accent-sage)' }}>{saveFeedback}</span>
              )}
            </div>

            <div className="section-block">
              <span className="section-heading">Partidas Guardadas ({saves.length})</span>
              {saves.length === 0 ? (
                <p style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                  Todavía no hay partidas guardadas. Guarda arriba o espera al autoguardado automático.
                </p>
              ) : (
                <div className="save-slots-list">
                  {saves.map((s) => (
                    <div key={s.id} className="save-slot-card">
                      <img src={s.thumbnail} alt={s.name} className="save-thumb" />
                      <div className="save-slot-info">
                        <div className="save-slot-top">
                          <strong className="save-slot-name">{s.name}</strong>
                          {s.kind === 'auto' && <span className="save-badge">Auto</span>}
                          {s.kind === 'quick' && <span className="save-badge">Rápida</span>}
                        </div>
                        <div className="save-slot-meta">
                          Año {s.year} · {s.humans} hab · {s.width}×{s.height}
                        </div>
                        <div className="save-slot-date">{formatDate(s.updatedAt)}</div>
                        <div className="save-slot-actions">
                          <button className="save-load-btn" onClick={() => onLoadSlot(s.id)}>
                            <FolderOpen size={12} /> Cargar
                          </button>
                          <button
                            className="save-del-btn"
                            title="Eliminar partida"
                            onClick={() => onDeleteSlot(s.id)}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="section-block">
              <span className="section-heading">Rendimiento — Límite visible en pantalla</span>
              <p style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                Todas las personas siguen viviendo y simulándose, pero solo se dibujan hasta este máximo a la vez.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                {[
                  { val: 120, label: '120' },
                  { val: 250, label: '250' },
                  { val: 500, label: '500' },
                  { val: 0, label: 'Todo' },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    id={`vis-cap-${opt.val}`}
                    className={`size-pill ${maxVisibleActors === opt.val ? 'is-active' : ''}`}
                    style={{ alignItems: 'center', padding: '6px 4px' }}
                    onClick={() => onChangeMaxVisibleActors(opt.val)}
                  >
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="section-block">
              <span className="section-heading">Empezar Partida Nueva</span>
              <button
                id="new-900-zero-btn"
                className="primary-action-btn"
                onClick={() => {
                  const s = randomSeed();
                  setSeedInput(String(s));
                  onSelectMapSize('colossal');
                  onGenerateWorld('continents', 'colossal', s, true);
                }}
              >
                <Sparkles size={15} /> Nuevo 900×900 desde 0 (Sin Vida)
              </button>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: '0.78rem',
                  color: 'var(--ink-secondary)',
                  cursor: 'pointer',
                  padding: '6px 8px',
                  borderRadius: '8px',
                  backgroundColor: 'var(--surface-2)',
                }}
              >
                <input
                  type="checkbox"
                  checked={startFromZero}
                  onChange={(e) => setStartFromZero(e.target.checked)}
                />
                <span>Empezar desde 0 (sin personas ni animales)</span>
              </label>

              <span className="section-heading" style={{ marginTop: 4 }}>Tamaño del Planeta</span>
              <div className="size-pills">
                {(Object.keys(MAP_SIZES) as MapSizeId[]).map((sid) => {
                  const cfg = MAP_SIZES[sid];
                  return (
                    <button
                      key={sid}
                      id={`map-size-${sid}`}
                      className={`size-pill ${selectedMapSize === sid ? 'is-active' : ''}`}
                      onClick={() => onSelectMapSize(sid)}
                    >
                      <span>{cfg.label}</span>
                      <small>{cfg.width}×{cfg.height}</small>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <input
                  className="inline-name-input"
                  value={seedInput}
                  onChange={(e) => setSeedInput(e.target.value)}
                  placeholder="Semilla numérica"
                  aria-label="Semilla del planeta"
                  style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}
                />
                <button
                  className="secondary-action-btn"
                  title="Nueva semilla aleatoria"
                  onClick={() => setSeedInput(String(randomSeed()))}
                >
                  <Dices size={14} />
                </button>
              </div>

              <button
                id="random-world-btn"
                className="secondary-action-btn"
                onClick={() => {
                  const nonEmpty = MAP_PRESETS.filter((p) => p.id !== 'empty_ocean');
                  const pick = nonEmpty[Math.floor(Math.random() * nonEmpty.length)].id;
                  const s = randomSeed();
                  setSeedInput(String(s));
                  onGenerateWorld(pick, selectedMapSize, s, startFromZero);
                }}
              >
                <Dices size={15} /> Generar Planeta Aleatorio
              </button>

              <div className="preset-grid">
                {MAP_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    className="preset-btn"
                    onClick={() => {
                      const s = parsedSeed();
                      const nextS = s === world.seed ? randomSeed() : s;
                      setSeedInput(String(nextS));
                      onGenerateWorld(p.id, selectedMapSize, nextS, startFromZero);
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.84rem', color: 'var(--ink-primary)' }}>
                        {p.name}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                        {p.desc}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
