import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  Crown,
  Dices,
  Dna,
  Download,
  Eye,
  FolderOpen,
  Globe,
  Heart,
  Leaf,
  Save,
  Shield,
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
  HERITABLE_TRAITS,
  MAP_PRESETS,
  MAP_SIZES,
  ResourceType,
  SPECIES_NAMES,
  TECH_META,
  TRAITS,
  TREE_KIND_NAMES,
} from '../engine/types';
import type {
  Actor,
  Kingdom,
  MapPreset,
  MapSizeId,
  SaveMeta,
  Species,
  TreeKind,
  WorldSnapshotStats,
} from '../engine/types';
import { PlanetWorld, randomSeed } from '../engine/world';

export type DrawerMode = 'actor' | 'kingdoms' | 'ecosystem' | 'genetics' | 'chronicles' | 'world' | null;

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

const TREE_KINDS: TreeKind[] = ['oak', 'pine', 'palm', 'cactus'];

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
              <BookOpen size={16} /> Libro de Crónicas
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
        {mode === 'actor' && !actor && (
          <div className="section-block">
            <p style={{ color: 'var(--ink-secondary)', fontSize: '0.84rem' }}>
              Haz clic sobre cualquier humano, barco, animal o criatura en el mapa para examinar sus genes, historia y seguirlo de cerca.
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
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                <span>
                  {actor.species === 'human'
                    ? `${actor.role === 'king' ? 'Monarca' : actor.role === 'warrior' ? 'Guerrero' : 'Colono'} · Gen ${actor.generation}`
                    : `${SPECIES_NAMES[actor.species]} · Gen ${actor.generation}`}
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
                  <span>Saciedad / Nutrición</span>
                  <span>{Math.round(actor.hunger)}%</span>
                </div>
                <div className="stat-bar-track">
                  <div
                    className="stat-bar-fill"
                    style={{
                      width: `${Math.max(0, Math.min(100, actor.hunger))}%`,
                      backgroundColor: 'var(--accent-amber)',
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="kv-grid">
              <div className="kv-box">
                <span className="kv-label">Edad / Esperanza</span>
                <span className="kv-val">
                  {actor.age} / {actor.maxAge} a
                </span>
              </div>
              <div className="kv-box">
                <span className="kv-label">Reino</span>
                <span className="kv-val">
                  {actor.kingdomId > 0 ? world.kingdoms.get(actor.kingdomId)?.name ?? 'Nómada' : 'Salvaje'}
                </span>
              </div>
              <div className="kv-box">
                <span className="kv-label">Descendencia</span>
                <span className="kv-val">{actor.children} crías</span>
              </div>
              <div className="kv-box">
                <span className="kv-label">Victorias</span>
                <span className="kv-val">{actor.kills} bajas</span>
              </div>
            </div>

            {actor.species === 'human' && (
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
              <span className="section-heading">Rasgos y Genética ({actor.traits.length})</span>
              {actor.traits.length === 0 ? (
                <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>Sin mutaciones especiales.</span>
              ) : (
                <div className="traits-wrap">
                  {actor.traits.map((tid) => {
                    const meta = TRAITS[tid];
                    return (
                      <span key={tid} className="trait-pill" title={meta.desc}>
                        <span
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            backgroundColor: meta.color,
                          }}
                        />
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
                    actor.traits = actor.traits.filter((t) => t !== 'infected');
                    if (!actor.traits.includes('blessed')) {
                      actor.traits.push('blessed');
                      actor.maxHp = Math.round(actor.maxHp * 1.25);
                      actor.hp = actor.maxHp;
                    }
                    world.emitBurst(actor.x, actor.y, '#ffd666', 14);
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
              <span className="section-heading">Fauna y Habitantes (clic para ver de cerca)</span>
              <div className="eco-list">
                {ALL_SPECIES.map((sp) => {
                  const count = stats.speciesCounts[sp] ?? 0;
                  return (
                    <button
                      key={sp}
                      className="eco-row"
                      disabled={count === 0}
                      onClick={() => jumpToSpecies(sp)}
                      title={count > 0 ? `Acercar cámara a un ${SPECIES_NAMES[sp]}` : 'No hay ejemplares vivos'}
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
              <span className="section-heading">Plantas y Árboles (clic para acercar)</span>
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

            <div className="section-block">
              <span className="section-heading">Minerales del Planeta</span>
              <div className="kv-grid">
                <button className="kv-box kv-clickable" onClick={() => jumpToResource(ResourceType.Stone)}>
                  <span className="kv-label">Piedra</span>
                  <span className="kv-val">{floraStats.stone}</span>
                </button>
                <button className="kv-box kv-clickable" onClick={() => jumpToResource(ResourceType.Iron)}>
                  <span className="kv-label">Hierro</span>
                  <span className="kv-val">{floraStats.iron}</span>
                </button>
                <button className="kv-box kv-clickable" onClick={() => jumpToResource(ResourceType.Gold)}>
                  <span className="kv-label">Oro</span>
                  <span className="kv-val">{floraStats.gold}</span>
                </button>
                <button className="kv-box kv-clickable" onClick={() => jumpToResource(ResourceType.AstralOre)}>
                  <span className="kv-label">Mineral Astral</span>
                  <span className="kv-val" style={{ color: 'var(--accent-sky)' }}>{floraStats.astral}</span>
                </button>
              </div>
            </div>
          </>
        )}

        {mode === 'kingdoms' && (
          <div className="section-block">
            {kingdomsList.length === 0 ? (
              <p style={{ color: 'var(--ink-secondary)', fontSize: '0.82rem' }}>
                Aún no se han fundado naciones. Suelta algunos humanos en tierra fértil y espera unos instantes a que enciendan su primera hoguera.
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
                    {kingdomsList.length >= 2 && (
                      <div style={{ display: 'flex', gap: 6, marginTop: 2, flexWrap: 'wrap' }} onClick={(e) => e.stopPropagation()}>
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
                    )}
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
                <span className="kv-label">Población Humana</span>
                <span className="kv-val">{stats.humans}</span>
              </div>
              <div className="kv-box">
                <span className="kv-label">Generación Máx.</span>
                <span className="kv-val">Gen {stats.maxGeneration}</span>
              </div>
            </div>

            <div className="section-block">
              <span className="section-heading">Frecuencia Genética en la Población</span>
              <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                Los hijos heredan rasgos de sus padres y mutan naturalmente. El frío, los depredadores y las plagas seleccionan a los más aptos.
              </p>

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
                  <span className="kv-label">Infectados</span>
                  <span className="kv-val" style={{ color: 'var(--accent-ember)' }}>
                    {stats.traitCounts.infected ?? 0}
                  </span>
                </div>
              </div>
            </div>
          </>
        )}

        {mode === 'chronicles' && (
          <div className="section-block">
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
        )}

        {mode === 'world' && (
          <>
            {/* Save current game */}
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

            {/* Saved Slots List */}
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

            {/* Performance: Visible Entities Cap */}
            <div className="section-block">
              <span className="section-heading">Rendimiento — Límite visible en pantalla</span>
              <p style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                Todas las personas siguen viviendo y simulándose, pero solo se dibujan hasta este máximo a la vez (priorizando reyes, favoritos, barcos y batallas).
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

            {/* World Generator: Size, Seed, Random & Presets */}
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
