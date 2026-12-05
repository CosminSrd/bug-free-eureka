import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Cloud as CloudIcon,
  Crown,
  Dna,
  Globe,
  Leaf,
  Map as MapIcon,
  Maximize2,
  Pause,
  Play,
  Save,
  Scale,
  Sparkles,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CATEGORIES, GOD_TOOLS } from './components/toolsConfig';
import { SideDrawer } from './components/SideDrawer';
import type { DrawerMode } from './components/SideDrawer';
import { sound } from './engine/audio';
import { DETAIL_ZOOM, PlanetRenderer } from './engine/renderer';
import type { CameraState } from './engine/renderer';
import {
  deleteSave,
  exportWorldToFile,
  importWorldFromFile,
  listSaves,
  loadGame,
  saveGame,
} from './engine/storage';
import {
  MAP_SIZES,
  RESOURCE_NAMES,
  ResourceType,
  TERRAIN_NAMES,
  TREE_KIND_NAMES,
  WORLD_AGES,
  treeKindForTerrain,
} from './engine/types';
import type {
  GodToolId,
  MapPreset,
  MapSizeId,
  SaveMeta,
  ToolCategory,
  WorldSnapshotStats,
} from './engine/types';
import { PlanetWorld, randomSeed } from './engine/world';

const BRUSH_SIZES = [1, 2, 4, 7];
const MIN_ZOOM = 0.65;
const MAX_ZOOM = 64;
const MINIMAP_W = 192;
const MINIMAP_H = 120;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<PlanetWorld | null>(null);
  const rendererRef = useRef<PlanetRenderer | null>(null);

  if (!worldRef.current) {
    const cfg = MAP_SIZES.large;
    worldRef.current = new PlanetWorld({ width: cfg.width, height: cfg.height, preset: 'continents' });
  }
  if (!rendererRef.current) {
    rendererRef.current = new PlanetRenderer(worldRef.current);
  }

  const camRef = useRef<CameraState>({
    x: worldRef.current.width / 2,
    y: worldRef.current.height / 2,
    zoom: 6.5,
  });

  const [simSpeed, setSimSpeed] = useState<number>(1);
  const [activeCategory, setActiveCategory] = useState<ToolCategory>('inspect');
  const [activeTool, setActiveTool] = useState<GodToolId>('inspect');
  const [brushRadius, setBrushRadius] = useState<number>(2);
  const [drawerMode, setDrawerMode] = useState<DrawerMode>(null);
  const [selectedActorId, setSelectedActorId] = useState<number | null>(null);
  const [followActorId, setFollowActorId] = useState<number | null>(null);
  const [showBorders, setShowBorders] = useState<boolean>(true);
  const [showClouds, setShowClouds] = useState<boolean>(true);
  const [maxVisibleActors, setMaxVisibleActors] = useState<number>(250);
  const [muted, setMuted] = useState<boolean>(false);
  const [selectedMapSize, setSelectedMapSize] = useState<MapSizeId>('large');
  const [saves, setSaves] = useState<SaveMeta[]>([]);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [zoomDisplay, setZoomDisplay] = useState<number>(Math.round(camRef.current.zoom));
  const [isGrabbing, setIsGrabbing] = useState<boolean>(false);
  const [panModifierHeld, setPanModifierHeld] = useState<boolean>(false);
  const [, setUiTick] = useState<number>(0);

  const [stats, setStats] = useState<WorldSnapshotStats>(() => worldRef.current!.getSnapshotStats());

  const hoverReadoutRef = useRef<HTMLDivElement | null>(null);
  const perfBadgeRef = useRef<HTMLSpanElement | null>(null);
  const panModifierRef = useRef(false);
  const panVelRef = useRef({ vx: 0, vy: 0, lastMoveMs: 0 });
  const simSpeedRef = useRef(simSpeed);
  simSpeedRef.current = simSpeed;
  const activeToolRef = useRef(activeTool);
  activeToolRef.current = activeTool;
  const brushRadiusRef = useRef(brushRadius);
  brushRadiusRef.current = brushRadius;
  const selectedActorRef = useRef(selectedActorId);
  selectedActorRef.current = selectedActorId;
  const followActorRef = useRef(followActorId);
  followActorRef.current = followActorId;
  const showBordersRef = useRef(showBorders);
  showBordersRef.current = showBorders;
  const showCloudsRef = useRef(showClouds);
  showCloudsRef.current = showClouds;
  const maxVisibleActorsRef = useRef(maxVisibleActors);
  maxVisibleActorsRef.current = maxVisibleActors;

  const hoverTileRef = useRef<{ x: number; y: number } | null>(null);
  const minimapDragRef = useRef(false);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStateRef = useRef<{ dist: number; midX: number; midY: number } | null>(null);
  const pointerStateRef = useRef({
    isDown: false,
    isPanning: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
    lastSpawnMs: 0,
  });

  const keysRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((msg: string) => {
    setSaveFeedback(msg);
    setTimeout(() => setSaveFeedback((prev) => (prev === msg ? null : prev)), 2800);
  }, []);

  const refreshSaves = useCallback(async () => {
    const list = await listSaves();
    setSaves(list);
  }, []);

  const formatZoom = (z: number) => (z < 10 ? Number(z.toFixed(1)) : Math.round(z));

  const fitMapToScreen = useCallback((w: PlanetWorld) => {
    const fitX = (window.innerWidth * 0.94) / w.width;
    const fitY = (window.innerHeight * 0.8) / w.height;
    const z = Math.max(MIN_ZOOM, Math.min(14, Math.min(fitX, fitY)));
    camRef.current = { x: w.width / 2, y: w.height / 2, zoom: z };
    setZoomDisplay(formatZoom(z));
    setFollowActorId(null);
  }, []);

  const clampCamera = useCallback(() => {
    const w = worldRef.current;
    if (!w) return;
    camRef.current.x = Math.max(0, Math.min(w.width, camRef.current.x));
    camRef.current.y = Math.max(0, Math.min(w.height, camRef.current.y));
  }, []);

  const setZoom = useCallback((nextZoom: number) => {
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
    camRef.current.zoom = clamped;
    setZoomDisplay(formatZoom(clamped));
  }, []);

  const centerCamera = useCallback((x: number, y: number, zoom?: number) => {
    camRef.current.x = x;
    camRef.current.y = y;
    if (zoom !== undefined) {
      const z = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
      camRef.current.zoom = z;
      setZoomDisplay(formatZoom(z));
    }
    clampCamera();
    setFollowActorId(null);
  }, [clampCamera]);

  const replaceWorld = useCallback(
    (nextWorld: PlanetWorld) => {
      worldRef.current = nextWorld;
      rendererRef.current = new PlanetRenderer(nextWorld);
      setSelectedActorId(null);
      setFollowActorId(null);
      fitMapToScreen(nextWorld);
      setStats(nextWorld.getSnapshotStats());
    },
    [fitMapToScreen]
  );

  const handleQuickSave = useCallback(async () => {
    const w = worldRef.current;
    const r = rendererRef.current;
    if (!w || !r) return;
    const thumb = r.makeThumbnail(w);
    await saveGame(w, thumb, { id: 'quicksave', name: `Guardado rápido (Año ${w.year})`, kind: 'quick' });
    await refreshSaves();
    showToast('Partida guardada.');
  }, [refreshSaves, showToast]);

  // Load saved list on mount + periodic autosave every 60s
  useEffect(() => {
    refreshSaves();
    const timer = window.setInterval(async () => {
      const w = worldRef.current;
      const r = rendererRef.current;
      if (!w || !r || w.tickCount < 60) return;
      try {
        const thumb = r.makeThumbnail(w);
        await saveGame(w, thumb, { id: 'autosave', name: `Autoguardado (Año ${w.year})`, kind: 'auto' });
        refreshSaves();
      } catch {
        // Ignore storage quota issues silently
      }
    }, 60000);
    return () => window.clearInterval(timer);
  }, [refreshSaves]);

  const screenToWorld = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { wx: 0, wy: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = camRef.current;
    const wx = (sx - rect.width / 2) / cam.zoom + cam.x;
    const wy = (sy - rect.height / 2) / cam.zoom + cam.y;
    return { wx, wy };
  }, []);

  // Main Simulation & Render Loop
  useEffect(() => {
    let animId = 0;
    let uiCounter = 0;
    let fpsFrames = 0;
    let fpsStart = performance.now();

    if (worldRef.current) fitMapToScreen(worldRef.current);

    const loop = () => {
      const canvas = canvasRef.current;
      const world = worldRef.current;
      const renderer = rendererRef.current;
      if (canvas && world && renderer) {
        if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
          canvas.width = window.innerWidth;
          canvas.height = window.innerHeight;
        }

        // Smooth keyboard camera pan (WASD / Arrows, Shift = 2x faster)
        const keys = keysRef.current;
        const speedMul = keys.has('shift') ? 2.2 : 1;
        const panStep = (15 * speedMul) / camRef.current.zoom;
        let panned = false;
        if (keys.has('w') || keys.has('arrowup')) {
          camRef.current.y -= panStep;
          panned = true;
        }
        if (keys.has('s') || keys.has('arrowdown')) {
          camRef.current.y += panStep;
          panned = true;
        }
        if (keys.has('a') || keys.has('arrowleft')) {
          camRef.current.x -= panStep;
          panned = true;
        }
        if (keys.has('d') || keys.has('arrowright')) {
          camRef.current.x += panStep;
          panned = true;
        }
        if (panned) {
          clampCamera();
          if (followActorRef.current !== null) setFollowActorId(null);
        }

        // Simulation steps with 10ms frame budget so x20 never stalls 60fps camera/UI
        const steps = simSpeedRef.current;
        if (steps > 0) {
          const simStart = performance.now();
          for (let s = 0; s < steps; s++) {
            world.step();
            if (s > 0 && performance.now() - simStart > 10) break;
          }
        }

        // Follow tracked actor smoothly or apply smooth pan inertia
        if (followActorRef.current !== null) {
          const target = world.actors.find((a) => a.id === followActorRef.current);
          if (target) {
            camRef.current.x += (target.x - camRef.current.x) * 0.18;
            camRef.current.y += (target.y - camRef.current.y) * 0.18;
          } else {
            setFollowActorId(null);
          }
        } else if (!pointerStateRef.current.isDown) {
          const vel = panVelRef.current;
          if (Math.abs(vel.vx) > 0.015 || Math.abs(vel.vy) > 0.015) {
            camRef.current.x += vel.vx;
            camRef.current.y += vel.vy;
            vel.vx *= 0.84;
            vel.vy *= 0.84;
            clampCamera();
          } else if (vel.vx !== 0 || vel.vy !== 0) {
            vel.vx = 0;
            vel.vy = 0;
          }
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderer.render(ctx, canvas.width, canvas.height, world, camRef.current, {
            selectedActorId: selectedActorRef.current,
            hoverTile: hoverTileRef.current,
            activeTool: activeToolRef.current,
            brushRadius: brushRadiusRef.current,
            showKingdomBorders: showBordersRef.current,
            showClouds: showCloudsRef.current,
            maxVisibleActors: maxVisibleActorsRef.current,
            suppressBrush: panModifierRef.current,
          });
        }

        // Render minimap every 4 frames
        if (uiCounter % 4 === 0 && minimapRef.current) {
          const mctx = minimapRef.current.getContext('2d');
          if (mctx) {
            renderer.renderMinimap(mctx, MINIMAP_W, MINIMAP_H, world, camRef.current, canvas.width, canvas.height);
          }
        }

        fpsFrames++;
        const now = performance.now();
        if (now - fpsStart >= 500) {
          const fps = Math.round((fpsFrames * 1000) / (now - fpsStart));
          if (perfBadgeRef.current) {
            const capNote =
              renderer.lastInViewActors > renderer.lastDrawnActors
                ? ` · ${renderer.lastDrawnActors}/${renderer.lastInViewActors} vis`
                : '';
            perfBadgeRef.current.textContent = `${fps} FPS${capNote}`;
          }
          fpsFrames = 0;
          fpsStart = now;
        }

        uiCounter++;
        if (uiCounter % 15 === 0) {
          setStats(world.getSnapshotStats());
        }
      }
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [clampCamera, fitMapToScreen]);

  // Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === 'Control' || e.key === 'Meta') {
        if (!panModifierRef.current) {
          panModifierRef.current = true;
          setPanModifierHeld(true);
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleQuickSave();
        return;
      }
      const k = e.key.toLowerCase();
      keysRef.current.add(k);
      if (k === ' ') {
        e.preventDefault();
        setSimSpeed((prev) => (prev === 0 ? 1 : 0));
      } else if (k === '1') setSimSpeed(1);
      else if (k === '2') setSimSpeed(3);
      else if (k === '3') setSimSpeed(8);
      else if (k === '4') setSimSpeed(20);
      else if (k === '+' || k === '=') setZoom(camRef.current.zoom * 1.25);
      else if (k === '-') setZoom(camRef.current.zoom / 1.25);
      else if (k === '[') {
        setBrushRadius((prev) => {
          const idx = BRUSH_SIZES.indexOf(prev);
          return BRUSH_SIZES[Math.max(0, idx - 1)];
        });
      } else if (k === ']') {
        setBrushRadius((prev) => {
          const idx = BRUSH_SIZES.indexOf(prev);
          return BRUSH_SIZES[Math.min(BRUSH_SIZES.length - 1, idx + 1)];
        });
      } else if (k === '0' && worldRef.current) fitMapToScreen(worldRef.current);
      else if (k === 'escape' || k === 'm') {
        setActiveCategory('inspect');
        setActiveTool('inspect');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
      if (e.key === 'Control' || e.key === 'Meta') {
        panModifierRef.current = false;
        setPanModifierHeld(false);
      }
    };
    const onBlur = () => {
      keysRef.current.clear();
      panModifierRef.current = false;
      setPanModifierHeld(false);
      panVelRef.current.vx = 0;
      panVelRef.current.vy = 0;
      pointerStateRef.current.isDown = false;
      pointerStateRef.current.isPanning = false;
      activePointersRef.current.clear();
      pinchStateRef.current = null;
      worldRef.current?.releaseGrabbedActors();
      setIsGrabbing(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [fitMapToScreen, handleQuickSave, setZoom]);

  // Non-passive smooth wheel handler: 2-finger trackpad swipe pans, mouse wheel & pinch zoom!
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      // Trackpad 2-finger horizontal/diagonal swipe -> pan camera smoothly
      if (!e.ctrlKey && Math.abs(e.deltaX) > 1) {
        if (followActorRef.current !== null) setFollowActorId(null);
        camRef.current.x += e.deltaX / camRef.current.zoom;
        camRef.current.y += e.deltaY / camRef.current.zoom;
        clampCamera();
        return;
      }
      // Mouse wheel or trackpad pinch -> zoom toward cursor
      const before = screenToWorld(e.clientX, e.clientY);
      const rawDelta = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY;
      const factor = Math.max(0.76, Math.min(1.32, Math.exp(-rawDelta * 0.0022)));
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, camRef.current.zoom * factor));
      camRef.current.zoom = nextZoom;
      const after = screenToWorld(e.clientX, e.clientY);
      camRef.current.x += before.wx - after.wx;
      camRef.current.y += before.wy - after.wy;
      clampCamera();
      setZoomDisplay(formatZoom(nextZoom));
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [clampCamera, screenToWorld]);

  const tryInspectAt = (wx: number, wy: number) => {
    const world = worldRef.current!;
    const candidates = world.queryNearbyActors(wx, wy, Math.max(1.8, 18 / camRef.current.zoom));
    let best = null;
    let bestD = 999;
    for (const c of candidates) {
      const d = Math.hypot(c.x - wx, c.y - wy);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    if (best) {
      setSelectedActorId(best.id);
      setDrawerMode('actor');
      return true;
    }
    return false;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Two-finger touch -> enter pinch-zoom + two-finger pan
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      pinchStateRef.current = {
        dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
      };
      pointerStateRef.current.isPanning = true;
      pointerStateRef.current.moved = true;
      return;
    }

    const p = pointerStateRef.current;
    p.isDown = true;
    p.startX = e.clientX;
    p.startY = e.clientY;
    p.lastX = e.clientX;
    p.lastY = e.clientY;
    p.moved = false;

    const shouldPan =
      e.button === 1 ||
      e.button === 2 ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      e.altKey ||
      panModifierRef.current ||
      activeTool === 'inspect';

    panVelRef.current.vx = 0;
    panVelRef.current.vy = 0;

    if (shouldPan) {
      p.isPanning = true;
      setIsGrabbing(true);
      return;
    }

    p.isPanning = false;
    const { wx, wy } = screenToWorld(e.clientX, e.clientY);
    if (activeTool === 'magnet') {
      worldRef.current!.grabActorsAt(wx, wy, brushRadius);
      setIsGrabbing(true);
      return;
    }
    worldRef.current!.applyGodTool(activeTool, wx, wy, brushRadius);
    p.lastSpawnMs = performance.now();
    setStats(worldRef.current!.getSnapshotStats());
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Recover immediately if mouse button was released outside window
    if (e.pointerType === 'mouse' && e.buttons === 0 && pointerStateRef.current.isDown) {
      pointerStateRef.current.isDown = false;
      pointerStateRef.current.isPanning = false;
      activePointersRef.current.clear();
      worldRef.current?.releaseGrabbedActors();
      setIsGrabbing(false);
    }

    // Update multi-touch pointer position
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Handle two-finger pinch-to-zoom & pan
    if (activePointersRef.current.size === 2 && pinchStateRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;

      const prev = pinchStateRef.current;
      const panDx = midX - prev.midX;
      const panDy = midY - prev.midY;
      camRef.current.x -= panDx / camRef.current.zoom;
      camRef.current.y -= panDy / camRef.current.zoom;

      if (prev.dist > 10 && dist > 10) {
        const before = screenToWorld(midX, midY);
        const factor = dist / prev.dist;
        const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, camRef.current.zoom * factor));
        camRef.current.zoom = nextZoom;
        const after = screenToWorld(midX, midY);
        camRef.current.x += before.wx - after.wx;
        camRef.current.y += before.wy - after.wy;
        setZoomDisplay(formatZoom(nextZoom));
      }

      clampCamera();
      if (followActorRef.current !== null) setFollowActorId(null);
      pinchStateRef.current = { dist, midX, midY };
      return;
    }

    const p = pointerStateRef.current;

    // Fast path when panning (or holding Ctrl while dragging): incremental delta + smooth inertia!
    if (p.isDown && (p.isPanning || e.ctrlKey || e.metaKey || panModifierRef.current)) {
      if (!p.isPanning) {
        p.isPanning = true;
        setIsGrabbing(true);
      }
      const stepX = e.clientX - p.lastX;
      const stepY = e.clientY - p.lastY;
      p.lastX = e.clientX;
      p.lastY = e.clientY;
      if (!p.moved && Math.hypot(e.clientX - p.startX, e.clientY - p.startY) > 4) {
        p.moved = true;
      }
      if (followActorRef.current !== null) setFollowActorId(null);
      const dx = -stepX / camRef.current.zoom;
      const dy = -stepY / camRef.current.zoom;
      camRef.current.x += dx;
      camRef.current.y += dy;
      panVelRef.current.vx = panVelRef.current.vx * 0.45 + dx * 0.55;
      panVelRef.current.vy = panVelRef.current.vy * 0.45 + dy * 0.55;
      panVelRef.current.lastMoveMs = performance.now();
      clampCamera();
      return;
    }

    const { wx, wy } = screenToWorld(e.clientX, e.clientY);
    const world = worldRef.current!;

    if (p.isDown && activeTool === 'magnet') {
      world.moveGrabbedActors(wx, wy);
      return;
    }

    const tx = Math.floor(wx);
    const ty = Math.floor(wy);

    // Update hover readout directly on DOM (zero React re-renders!)
    if (world.inBounds(tx, ty)) {
      hoverTileRef.current = { x: tx, y: ty };
      if (hoverReadoutRef.current) {
        const idx = world.idx(tx, ty);
        const t = world.terrain[idx];
        const res = world.resources[idx];
        let label = TERRAIN_NAMES[t] ?? '';
        if (res === ResourceType.Tree) {
          label += ` · ${TREE_KIND_NAMES[treeKindForTerrain(t)]}`;
        } else if (res !== ResourceType.None) {
          label += ` · ${RESOURCE_NAMES[res]}`;
        }
        const kid = world.territory[idx];
        if (kid > 0) {
          const k = world.kingdoms.get(kid);
          if (k) label += ` (${k.name})`;
        }
        hoverReadoutRef.current.textContent = label;
        hoverReadoutRef.current.style.opacity = '1';
      }
    } else {
      hoverTileRef.current = null;
      if (hoverReadoutRef.current) hoverReadoutRef.current.style.opacity = '0';
    }

    if (!p.isDown) return;

    if (!p.moved && Math.hypot(e.clientX - p.startX, e.clientY - p.startY) > 4) {
      p.moved = true;
    }

    const toolDef = GOD_TOOLS.find((t) => t.id === activeTool);
    if (toolDef?.continuous) {
      world.applyGodTool(activeTool, wx, wy, brushRadius);
    } else if (
      (activeTool === 'spawn_human' ||
        activeTool === 'spawn_elf' ||
        activeTool === 'spawn_orc' ||
        activeTool === 'spawn_dwarf' ||
        activeTool === 'spawn_sheep' ||
        activeTool === 'spawn_deer' ||
        activeTool === 'spawn_wolf' ||
        activeTool === 'spawn_bear' ||
        activeTool === 'spawn_fish' ||
        activeTool === 'spawn_mage' ||
        activeTool === 'spawn_skeleton' ||
        activeTool === 'spawn_demon' ||
        activeTool === 'plague_zombie') &&
      performance.now() - p.lastSpawnMs > 115
    ) {
      world.applyGodTool(activeTool, wx, wy, brushRadius);
      p.lastSpawnMs = performance.now();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStateRef.current = null;
    }

    const p = pointerStateRef.current;
    if (p.isDown && activeTool === 'magnet') {
      worldRef.current?.releaseGrabbedActors();
    }
    if (p.isDown && !p.moved && (activeTool === 'inspect' || e.button === 2)) {
      const { wx, wy } = screenToWorld(e.clientX, e.clientY);
      tryInspectAt(wx, wy);
    }
    if (activePointersRef.current.size === 0) {
      if (performance.now() - panVelRef.current.lastMoveMs > 80) {
        panVelRef.current.vx = 0;
        panVelRef.current.vy = 0;
      }
      p.isDown = false;
      p.isPanning = false;
      setIsGrabbing(false);
    }
  };

  const panFromMinimap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = minimapRef.current;
    const world = worldRef.current;
    if (!canvas || !world) return;
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    camRef.current.x = nx * world.width;
    camRef.current.y = ny * world.height;
    clampCamera();
    if (followActorRef.current !== null) setFollowActorId(null);
  };

  const currentToolDef = GOD_TOOLS.find((t) => t.id === activeTool)!;
  const visibleTools = GOD_TOOLS.filter((t) => t.category === activeCategory);
  const latestChronicle = worldRef.current.chronicles[0];

  const toggleDrawer = (target: DrawerMode) => {
    setDrawerMode((prev) => (prev === target ? null : target));
  };

  const isDetailZoom = zoomDisplay >= DETAIL_ZOOM;
  const canvasCursor = isGrabbing
    ? 'grabbing'
    : activeTool === 'inspect' || panModifierHeld
    ? 'grab'
    : 'crosshair';

  return (
    <main className="world-shell">
      <canvas
        ref={canvasRef}
        id="planet-canvas"
        className="world-canvas"
        style={{ cursor: canvasCursor }}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      />

      {/* Top HUD Bar */}
      <header className="top-hud">
        <div className="brand-cluster hud-panel">
          <div>
            <h1 className="brand-title">Aethel</h1>
            <div className="brand-subtitle">
              {worldRef.current.width}×{worldRef.current.height} · <span ref={perfBadgeRef} id="perf-fps-badge">60 FPS</span>
            </div>
          </div>

          <div className="world-metrics">
            <div className="metric-chip" title="Año actual de la simulación">
              Año <strong>{stats.year}</strong>
            </div>
            <button
              id="hud-age-chip"
              className="age-chip"
              onClick={() => toggleDrawer('laws')}
              title={`Era actual: ${WORLD_AGES[stats.age].name} — ${WORLD_AGES[stats.age].desc}. Clic para cambiar.`}
            >
              <span className="age-dot" style={{ backgroundColor: WORLD_AGES[stats.age].color }} />
              <span>{WORLD_AGES[stats.age].name}</span>
            </button>
            <div className="metric-chip" title="Población civilizada viva (Humanos, Elfos, Orcos y Enanos)">
              Pob <strong>{stats.humans}</strong>
            </div>
            <div className="metric-chip" title="Animales salvajes vivos">
              Fauna <strong>{stats.animals}</strong>
            </div>
            <div className="metric-chip" title="Reinos fundados activos">
              Reinos <strong>{stats.kingdoms}</strong>
            </div>
          </div>
        </div>

        {/* Speed Controls */}
        <div className="time-controls hud-panel" role="group" aria-label="Velocidad del tiempo">
          <button
            id="speed-pause-btn"
            className={`speed-btn ${simSpeed === 0 ? 'is-active' : ''}`}
            onClick={() => setSimSpeed((s) => (s === 0 ? 1 : 0))}
            title="Pausar / Reanudar (Espacio)"
          >
            {simSpeed === 0 ? <Play size={14} /> : <Pause size={14} />}
          </button>
          {[1, 3, 8, 20].map((spd) => (
            <button
              key={spd}
              id={`speed-${spd}-btn`}
              className={`speed-btn ${simSpeed === spd ? 'is-active' : ''}`}
              onClick={() => setSimSpeed(spd)}
              title={`Velocidad x${spd}`}
            >
              x{spd}
            </button>
          ))}
        </div>

        {/* World Panels & Toggles */}
        <div className="action-cluster hud-panel">
          <button
            id="open-laws-btn"
            className={`icon-btn ${drawerMode === 'laws' ? 'is-active' : ''}`}
            onClick={() => toggleDrawer('laws')}
            title="Leyes del Mundo y Edades"
          >
            <Scale size={15} />
            <span>Leyes</span>
          </button>
          <button
            id="open-kingdoms-btn"
            className={`icon-btn ${drawerMode === 'kingdoms' ? 'is-active' : ''}`}
            onClick={() => toggleDrawer('kingdoms')}
            title="Ver Civilizaciones y Diplomacia"
          >
            <Crown size={15} />
            <span>Reinos</span>
          </button>
          <button
            id="open-ecosystem-btn"
            className={`icon-btn ${drawerMode === 'ecosystem' ? 'is-active' : ''}`}
            onClick={() => toggleDrawer('ecosystem')}
            title="Explorar Humanos, Animales y Plantas de cerca"
          >
            <Leaf size={15} />
            <span>Vida</span>
          </button>
          <button
            id="open-genetics-btn"
            className={`icon-btn ${drawerMode === 'genetics' ? 'is-active' : ''}`}
            onClick={() => toggleDrawer('genetics')}
            title="Ver Evolución Genética"
          >
            <Dna size={15} />
            <span>ADN</span>
          </button>
          <button
            id="open-chronicles-btn"
            className={`icon-btn ${drawerMode === 'chronicles' ? 'is-active' : ''}`}
            onClick={() => toggleDrawer('chronicles')}
            title="Libro de Crónicas"
          >
            <BookOpen size={15} />
            <span>Crónicas</span>
          </button>
          <button
            id="open-world-btn"
            className={`icon-btn ${drawerMode === 'world' ? 'is-active' : ''}`}
            onClick={() => toggleDrawer('world')}
            title="Guardar partida o generar nuevo planeta"
          >
            <Globe size={15} />
            <span>Mundo</span>
          </button>
          <button
            id="quick-new-zero-btn"
            className="icon-btn"
            onClick={() => {
              const cfg = MAP_SIZES.colossal;
              setSelectedMapSize('colossal');
              const next = new PlanetWorld({
                width: cfg.width,
                height: cfg.height,
                preset: 'continents',
                seed: randomSeed(),
                emptyLife: true,
              });
              replaceWorld(next);
              showToast('Planeta 900×900 virgen listo desde 0 (sin personas ni animales).');
            }}
            title="Crear al instante un planeta gigante 900×900 vacío (sin personas ni animales)"
          >
            <Sparkles size={15} />
            <span>Desde 0</span>
          </button>

          <div className="hud-divider" />

          <button
            id="quick-save-btn"
            className="icon-btn"
            onClick={handleQuickSave}
            title="Guardado rápido (Ctrl+S)"
          >
            <Save size={15} />
          </button>
          <button
            id="toggle-borders-btn"
            className={`icon-btn ${showBorders ? 'is-active' : ''}`}
            onClick={() => setShowBorders((b) => !b)}
            title="Mostrar/ocultar fronteras de reinos"
          >
            <MapIcon size={15} />
          </button>
          <button
            id="toggle-clouds-btn"
            className={`icon-btn ${showClouds ? 'is-active' : ''}`}
            onClick={() => setShowClouds((c) => !c)}
            title="Mostrar/ocultar nubes"
          >
            <CloudIcon size={15} />
          </button>
          <button
            id="toggle-sound-btn"
            className="icon-btn"
            onClick={() => {
              sound.muted = !muted;
              setMuted(!muted);
            }}
            title={muted ? 'Activar sonido' : 'Silenciar sonido'}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
        </div>
      </header>

      {/* Live Chronicle Pill */}
      {latestChronicle && (
        <button
          id="latest-chronicle-pill"
          className="chronicle-toast hud-panel"
          onClick={() => {
            centerCamera(latestChronicle.x, latestChronicle.y, 22);
            setDrawerMode('chronicles');
          }}
          title="Haz clic para ir al lugar del suceso"
        >
          <span className="chronicle-year">Año {latestChronicle.year}</span>
          <span>{latestChronicle.text}</span>
        </button>
      )}

      {/* Quick Save Floating Toast */}
      {saveFeedback && drawerMode !== 'world' && (
        <div className="save-toast hud-panel">{saveFeedback}</div>
      )}

      {/* Side Inspector / Analytics / Saves Drawer */}
      <SideDrawer
        mode={drawerMode}
        world={worldRef.current}
        stats={stats}
        selectedActorId={selectedActorId}
        followActorId={followActorId}
        saves={saves}
        selectedMapSize={selectedMapSize}
        onSelectMapSize={setSelectedMapSize}
        maxVisibleActors={maxVisibleActors}
        onChangeMaxVisibleActors={setMaxVisibleActors}
        onClose={() => setDrawerMode(null)}
        onCenterCamera={centerCamera}
        onSelectActor={(id, zoomClose) => {
          setSelectedActorId(id);
          setDrawerMode('actor');
          const a = worldRef.current?.actors.find((x) => x.id === id);
          if (a && zoomClose) {
            centerCamera(a.x, a.y, 30);
            setFollowActorId(id);
          }
        }}
        onToggleFollow={(id) => setFollowActorId((prev) => (prev === id ? null : id))}
        onGenerateWorld={(preset: MapPreset, sizeId: MapSizeId, seed?: number, emptyLife?: boolean) => {
          const cfg = MAP_SIZES[sizeId];
          const next = new PlanetWorld({
            width: cfg.width,
            height: cfg.height,
            preset,
            seed: seed ?? randomSeed(),
            emptyLife: Boolean(emptyLife),
          });
          replaceWorld(next);
          showToast(
            emptyLife
              ? `Planeta ${cfg.label} (${cfg.width}×${cfg.height}) listo desde 0.`
              : `Nuevo planeta ${cfg.label} (${cfg.width}×${cfg.height}) generado.`
          );
        }}
        onSaveNamedSlot={async (name) => {
          const w = worldRef.current!;
          const r = rendererRef.current!;
          const thumb = r.makeThumbnail(w);
          await saveGame(w, thumb, { name, kind: 'manual' });
          await refreshSaves();
          showToast(`Partida "${name}" guardada.`);
        }}
        onLoadSlot={async (id) => {
          const res = await loadGame(id);
          if (res) {
            replaceWorld(res.world);
            showToast(`Partida "${res.meta.name}" cargada.`);
          } else {
            showToast('No se pudo cargar la partida.');
          }
        }}
        onDeleteSlot={async (id) => {
          await deleteSave(id);
          await refreshSaves();
          showToast('Partida eliminada.');
        }}
        onExportFile={() => {
          exportWorldToFile(worldRef.current!);
          showToast('Archivo .aethel.json descargado.');
        }}
        onImportFile={async (file) => {
          const imported = await importWorldFromFile(file);
          if (imported) {
            replaceWorld(imported);
            const thumb = rendererRef.current!.makeThumbnail(imported);
            await saveGame(imported, thumb, {
              name: file.name.replace(/\.aethel\.json$|\.json$/i, ''),
              kind: 'import',
            });
            await refreshSaves();
            showToast('Planeta importado con éxito.');
          } else {
            showToast('Archivo de partida no válido.');
          }
        }}
        saveFeedback={saveFeedback}
        onForceRefresh={() => setUiTick((t) => t + 1)}
      />

      {/* Bottom-Left Minimap + Zoom Controls + Tile Hover Readout */}
      <div className="minimap-cluster">
        <div
          ref={hoverReadoutRef}
          className="hover-readout hud-panel"
          style={{ opacity: 0, transition: 'opacity 0.12s ease' }}
        />
        <div className="minimap-panel hud-panel">
          <canvas
            ref={minimapRef}
            id="planet-minimap"
            width={MINIMAP_W}
            height={MINIMAP_H}
            className="minimap-canvas"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              minimapDragRef.current = true;
              panFromMinimap(e);
            }}
            onPointerMove={(e) => {
              if (minimapDragRef.current) panFromMinimap(e);
            }}
            onPointerUp={() => {
              minimapDragRef.current = false;
            }}
          />
          <div className="zoom-bar">
            <button
              id="zoom-out-btn"
              className="zoom-btn"
              onClick={() => setZoom(camRef.current.zoom / 1.35)}
              title="Alejar (-)"
            >
              <ZoomOut size={13} />
            </button>
            <span className="zoom-readout" title="Acércate más para ver plantas, animales y humanos en detalle">
              {zoomDisplay}x {isDetailZoom ? '· Detalle' : ''}
            </span>
            <button
              id="zoom-in-btn"
              className="zoom-btn"
              onClick={() => setZoom(camRef.current.zoom * 1.35)}
              title="Acercar (+)"
            >
              <ZoomIn size={13} />
            </button>
            <button
              id="zoom-fit-btn"
              className="zoom-btn"
              onClick={() => fitMapToScreen(worldRef.current!)}
              title="Ver planeta completo (0)"
            >
              <Maximize2 size={12} />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom God Powers Dock */}
      <section className="powers-dock-wrapper" aria-label="Poderes Divinos">
        <div className="powers-subbar hud-panel">
          <div className="active-tool-readout">
            <strong>{currentToolDef.label}:</strong>
            <span>{currentToolDef.desc}</span>
          </div>

          {activeTool !== 'inspect' &&
            activeTool !== 'world_peace' &&
            activeTool !== 'infinity_coin' &&
            activeTool !== 'spark_war' &&
            activeTool !== 'rebellion_spark' && (
            <div className="brush-group">
              <span className="brush-label">Radio</span>
              {BRUSH_SIZES.map((sz, i) => (
                <button
                  key={sz}
                  id={`brush-size-${sz}`}
                  className={`brush-dot-btn ${brushRadius === sz ? 'is-active' : ''}`}
                  onClick={() => setBrushRadius(sz)}
                  title={`Tamaño de pincel ${sz}`}
                >
                  <span
                    style={{
                      width: 4 + i * 3,
                      height: 4 + i * 3,
                      borderRadius: '50%',
                      backgroundColor: 'currentColor',
                    }}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="powers-dock hud-panel">
          <div className="category-tabs" role="tablist">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                id={`cat-tab-${cat.id}`}
                role="tab"
                aria-selected={activeCategory === cat.id}
                className={`cat-tab ${activeCategory === cat.id ? 'is-active' : ''}`}
                onClick={() => {
                  setActiveCategory(cat.id);
                  const firstInCat = GOD_TOOLS.find((t) => t.category === cat.id);
                  if (firstInCat) setActiveTool(firstInCat.id);
                }}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="tools-row">
            {visibleTools.map((tool) => {
              const Icon = tool.icon;
              const isSelected = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  id={`god-tool-${tool.id}`}
                  className={`tool-card ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => setActiveTool(tool.id)}
                  title={tool.desc}
                >
                  <Icon size={18} strokeWidth={2} />
                  <span className="tool-label">{tool.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
}
