import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type Simulation,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from "d3-force";
import { Eye, EyeOff, Pause, Play, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import type { Page } from "./database";

type GraphNode = SimulationNodeDatum & {
  id: string;
  title: string;
  folder: string;
  tags: string[];
  color: string;
  degree: number;
};

type GraphLink = SimulationLinkDatum<GraphNode> & {
  id: string;
};

type ViewTransform = { x: number; y: number; scale: number };
type Point = { x: number; y: number };
type PointerDrag = {
  id: string | null;
  start: Point;
  origin: Point;
  moved: boolean;
};
type CanvasEvent = { currentTarget: HTMLCanvasElement; clientX: number; clientY: number };

const folderPaletteDark = ["#7b9ca4", "#8798a6", "#a18f81", "#839686", "#9187a0", "#9d9a77"];
const folderPaletteLight = ["#4a90d9", "#7a6fd0", "#c98a5a", "#5aa87a", "#b06bb5", "#b5a44a"];
const graphTheme = {
  light: {
    background: "#f7f9fc",
    linkActive: "#2870c9",
    linkIdle: "#a8b6c7",
    labelFocused: "#2c3e57",
    labelIdle: "#5c6b80",
    palette: folderPaletteLight,
  },
  dark: {
    background: "#0b0d0f",
    linkActive: "#91a5a8",
    linkIdle: "#596167",
    labelFocused: "#c5d0cf",
    labelIdle: "#9ca6a6",
    palette: folderPaletteDark,
  },
} as const;

export type GraphTheme = keyof typeof graphTheme;

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(preference.matches);
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  return reduced;
}

function nodePosition(node: GraphNode): Point {
  return { x: node.x ?? 0, y: node.y ?? 0 };
}

function linkEndpoint(endpoint: string | number | GraphNode, nodesById: Map<string, GraphNode>) {
  return typeof endpoint === "string" || typeof endpoint === "number"
    ? nodesById.get(String(endpoint))
    : endpoint;
}

export default function KnowledgeGraph({
  pages,
  onOpenPage,
  onPositionChange,
  activeId,
  theme = "dark",
}: {
  pages: Page[];
  onOpenPage: (id: string) => void;
  onPositionChange: (id: string, position: Point) => void;
  activeId: string | null;
  theme?: GraphTheme;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simulationRef = useRef<Simulation<GraphNode, GraphLink> | null>(null);
  const nodesRef = useRef<GraphNode[]>([]);
  const linksRef = useRef<GraphLink[]>([]);
  const positionsRef = useRef(new Map<string, Point>());
  const dimensionsRef = useRef({ width: 0, height: 0, ratio: 1 });
  const transformRef = useRef<ViewTransform>({ x: 0, y: 0, scale: 1 });
  const visibleIdsRef = useRef(new Set<string>());
  const hoveredIdRef = useRef<string | null>(null);
  const fitPendingRef = useRef(false);
  const pointerPositionsRef = useRef(new Map<number, Point>());
  const dragRef = useRef<PointerDrag | null>(null);
  const pinchRef = useRef<{ distance: number; midpoint: Point; transform: ViewTransform; world: Point } | null>(null);
  const revealTimerRef = useRef<number | null>(null);
  const revealIndexRef = useRef(0);
  const previousFilteredCountRef = useRef(0);
  const revealingRef = useRef(false);
  const keyboardFocusIdRef = useRef<string | null>(activeId);
  const reducedMotion = usePrefersReducedMotion();
  const [filterMode, setFilterMode] = useState<"folder" | "tag">("folder");
  const [filterValue, setFilterValue] = useState("");
  const [labelsVisible, setLabelsVisible] = useState(true);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(pages.length);
  const [revealing, setRevealing] = useState(false);
  const [keyboardIndex, setKeyboardIndex] = useState(() => Math.max(0, pages.findIndex((page) => page.id === activeId)));
  const themeRef = useRef(theme);
  themeRef.current = theme;

  const folders = useMemo(
    () => [...new Set(pages.map((page) => page.folder?.trim() || (page.id === "home" ? "Home" : "Unfiled")))].sort(),
    [pages],
  );
  const tags = useMemo(() => [...new Set(pages.flatMap((page) => page.tags ?? []))].sort(), [pages]);
  const filterOptions = filterMode === "folder" ? folders : tags;
  const filteredPages = useMemo(() => pages.filter((page) => {
    if (!filterValue) return true;
    return filterMode === "folder"
      ? (page.folder?.trim() || (page.id === "home" ? "Home" : "Unfiled")) === filterValue
      : (page.tags ?? []).includes(filterValue);
  }), [filterMode, filterValue, pages]);
  const filteredLinkCount = useMemo(() => {
    const ids = new Set(filteredPages.map((page) => page.id));
    return filteredPages.reduce((count, page) => count + page.links.filter((id) => ids.has(id) && id !== page.id).length, 0);
  }, [filteredPages]);

  const visibleIds = useMemo(
    () => new Set(filteredPages.slice(0, visibleCount).map((page) => page.id)),
    [filteredPages, visibleCount],
  );
  visibleIdsRef.current = visibleIds;
  hoveredIdRef.current = hoveredId;
  revealingRef.current = revealing;
  const keyboardFocusedPage = filteredPages[Math.min(keyboardIndex, Math.max(filteredPages.length - 1, 0))];
  keyboardFocusIdRef.current = keyboardFocusedPage?.id ?? activeId;

  const palette = graphTheme[theme].palette;

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const { width, height, ratio } = dimensionsRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || width <= 0 || height <= 0) return;

    if (
      fitPendingRef.current
      && nodesRef.current.length > 0
      && (simulationRef.current === null || simulationRef.current.alpha() < 0.05)
    ) {
      const positions = nodesRef.current.map(nodePosition);
      const minX = Math.min(...positions.map((point) => point.x));
      const maxX = Math.max(...positions.map((point) => point.x));
      const minY = Math.min(...positions.map((point) => point.y));
      const maxY = Math.max(...positions.map((point) => point.y));
      const spanX = Math.max(maxX - minX, 70);
      const spanY = Math.max(maxY - minY, 70);
      transformRef.current = {
        scale: clamp(Math.min((width - 72) / spanX, (height - 72) / spanY), 0.35, 1.25),
        x: 0,
        y: 0,
      };
      fitPendingRef.current = false;
    }

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.fillStyle = graphTheme[themeRef.current].background;
    context.fillRect(0, 0, width, height);

    const { x: offsetX, y: offsetY, scale } = transformRef.current;
    const screenPoint = (node: GraphNode): Point => ({
      x: width / 2 + offsetX + (node.x ?? 0) * scale,
      y: height / 2 + offsetY + (node.y ?? 0) * scale,
    });
    const nodesById = new Map(nodesRef.current.map((node) => [node.id, node]));
    const visibleIdsCurrent = visibleIdsRef.current;
    const focusId = hoveredIdRef.current ?? keyboardFocusIdRef.current ?? activeId;
    const neighbors = new Set<string>();

    if (focusId) {
      linksRef.current.forEach((link) => {
        const source = linkEndpoint(link.source, nodesById);
        const target = linkEndpoint(link.target, nodesById);
        if (!source || !target) return;
        if (source.id === focusId) neighbors.add(target.id);
        if (target.id === focusId) neighbors.add(source.id);
      });
    }

    context.lineWidth = 0.7;
    linksRef.current.forEach((link, index) => {
      const source = linkEndpoint(link.source, nodesById);
      const target = linkEndpoint(link.target, nodesById);
      if (!source || !target || !visibleIdsCurrent.has(source.id) || !visibleIdsCurrent.has(target.id)) return;
      const from = screenPoint(source);
      const to = screenPoint(target);
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const length = Math.max(Math.hypot(dx, dy), 1);
      const curve = index % 2 === 0 ? 3 : -3;
      const activeLink = source.id === focusId || target.id === focusId;
      context.beginPath();
      context.moveTo(from.x, from.y);
      context.quadraticCurveTo(
        (from.x + to.x) / 2 - (dy / length) * curve,
        (from.y + to.y) / 2 + (dx / length) * curve,
        to.x,
        to.y,
      );
      context.strokeStyle = activeLink ? graphTheme[themeRef.current].linkActive : graphTheme[themeRef.current].linkIdle;
      context.globalAlpha = focusId ? (activeLink ? 0.52 : 0.11) : 0.24;
      context.stroke();
    });

    nodesRef.current.forEach((node) => {
      if (!visibleIdsCurrent.has(node.id)) return;
      const point = screenPoint(node);
      const isFocused = node.id === focusId;
      const isNeighbor = neighbors.has(node.id);
      const dimmed = Boolean(focusId) && !isFocused && !isNeighbor;
      const radius = node.id === activeId ? 3.6 : 2.8;

      context.globalAlpha = dimmed ? 0.3 : 1;
      context.beginPath();
      context.arc(point.x, point.y, radius + (isFocused ? 4 : 2), 0, Math.PI * 2);
      context.fillStyle = node.color;
      context.globalAlpha *= isFocused ? 0.18 : isNeighbor ? 0.12 : 0.07;
      context.fill();

      context.globalAlpha = dimmed ? 0.42 : 1;
      context.beginPath();
      context.arc(point.x, point.y, radius, 0, Math.PI * 2);
      context.fillStyle = node.color;
      context.fill();
      if (isFocused) {
        context.beginPath();
        context.arc(point.x, point.y, radius + 3.2, 0, Math.PI * 2);
        context.strokeStyle = node.color;
        context.globalAlpha = 0.48;
        context.lineWidth = 0.75;
        context.stroke();
      }
    });

    if (labelsVisible) {
      const labelCandidates = nodesRef.current
        .filter((node) => visibleIdsCurrent.has(node.id))
        .sort((a, b) => {
          const aPriority = a.id === focusId ? 2 : neighbors.has(a.id) ? 1 : 0;
          const bPriority = b.id === focusId ? 2 : neighbors.has(b.id) ? 1 : 0;
          return bPriority - aPriority || b.degree - a.degree;
        });
      const labelGrid = new Map<string, Array<{ left: number; right: number; top: number; bottom: number }>>();
      const labelCellSize = 96;
      const zoomAlpha = clamp((scale - 0.28) / 0.62, 0, 1) * 0.72;
      context.font = "11px Inter, ui-sans-serif, system-ui, sans-serif";
      context.textBaseline = "middle";
      context.textAlign = "left";
      labelCandidates.forEach((node) => {
        if (zoomAlpha < 0.06) return;
        const point = screenPoint(node);
        const textWidth = Math.min(context.measureText(node.title).width, 150);
        const left = point.x + 8;
        const top = point.y - 7;
        const bounds = { left, right: left + textWidth, top, bottom: top + 14 };
        const xStart = Math.floor(bounds.left / labelCellSize);
        const xEnd = Math.floor(bounds.right / labelCellSize);
        const yStart = Math.floor(bounds.top / labelCellSize);
        const yEnd = Math.floor(bounds.bottom / labelCellSize);
        let overlaps = false;
        for (let x = xStart; x <= xEnd && !overlaps; x += 1) {
          for (let y = yStart; y <= yEnd && !overlaps; y += 1) {
            overlaps = (labelGrid.get(`${x}:${y}`) ?? []).some((other) =>
              bounds.left < other.right + 5 && bounds.right + 5 > other.left
              && bounds.top < other.bottom + 3 && bounds.bottom + 3 > other.top,
            );
          }
        }
        const priority = node.id === focusId || neighbors.has(node.id);
        const alpha = zoomAlpha * (overlaps && !priority ? 0.2 : 1) * (priority ? 1 : 0.78);
        if (alpha < 0.06) return;
        for (let x = xStart; x <= xEnd; x += 1) {
          for (let y = yStart; y <= yEnd; y += 1) {
            const key = `${x}:${y}`;
            const cell = labelGrid.get(key) ?? [];
            cell.push(bounds);
            labelGrid.set(key, cell);
          }
        }
        context.globalAlpha = alpha;
        context.fillStyle = node.id === focusId ? graphTheme[themeRef.current].labelFocused : graphTheme[themeRef.current].labelIdle;
        context.fillText(node.title, left, point.y, 150);
      });
    }

    context.globalAlpha = 1;
  }, [activeId, labelsVisible, theme]);

  const drawRef = useRef(draw);
  drawRef.current = draw;

  const fitGraph = useCallback(() => {
    fitPendingRef.current = true;
    drawRef.current();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = canvas?.parentElement;
    if (!canvas || !container) return;
    const resize = () => {
      const bounds = container.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      dimensionsRef.current = { width: bounds.width, height: bounds.height, ratio };
      canvas.width = Math.round(bounds.width * ratio);
      canvas.height = Math.round(bounds.height * ratio);
      fitPendingRef.current = true;
      drawRef.current();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const foldersInView = [...new Set(filteredPages.map((page) => page.folder?.trim() || (page.id === "home" ? "Home" : "Unfiled")))].sort();
    const folderColors = new Map(foldersInView.map((folder, index) => [folder, palette[index % palette.length]]));
    const degree = new Map(filteredPages.map((page) => [page.id, 0]));
    const pageIds = new Set(filteredPages.map((page) => page.id));
    const graphLinks: GraphLink[] = [];

    filteredPages.forEach((page) => {
      page.links.forEach((targetId) => {
        if (!pageIds.has(targetId) || targetId === page.id) return;
        graphLinks.push({ id: `${page.id}->${targetId}`, source: page.id, target: targetId });
        degree.set(page.id, (degree.get(page.id) ?? 0) + 1);
        degree.set(targetId, (degree.get(targetId) ?? 0) + 1);
      });
    });

    const previous = positionsRef.current;
    const graphNodes: GraphNode[] = filteredPages.map((page, index) => {
      const folder = page.folder?.trim() || (page.id === "home" ? "Home" : "Unfiled");
      const oldPosition = previous.get(page.id);
      const angle = index * Math.PI * (3 - Math.sqrt(5));
      const radius = 46 * Math.sqrt(index + 1);
      return {
        id: page.id,
        title: page.title || "Untitled",
        folder,
        tags: page.tags ?? [],
        color: folderColors.get(folder) ?? palette[0],
        degree: degree.get(page.id) ?? 0,
        x: oldPosition?.x ?? page.graphPosition?.x ?? Math.cos(angle) * radius,
        y: oldPosition?.y ?? page.graphPosition?.y ?? Math.sin(angle) * radius,
      };
    });

    positionsRef.current = new Map(
      [...previous.entries()].filter(([id]) => pages.some((page) => page.id === id)),
    );
    nodesRef.current = graphNodes;
    linksRef.current = graphLinks;
    fitPendingRef.current = true;

    const linkForce = forceLink<GraphNode, GraphLink>(graphLinks)
      .id((node) => node.id)
      .distance(190)
      .strength(0.34);
    const simulation = forceSimulation<GraphNode>(graphNodes)
      .force("link", linkForce)
      .force("charge", forceManyBody<GraphNode>().strength(-320).distanceMax(500))
      .force("center", forceCenter<GraphNode>(0, 0).strength(0.018))
      .force("x", forceX<GraphNode>(0).strength(0.012))
      .force("y", forceY<GraphNode>(0).strength(0.012))
      .force("collide", forceCollide<GraphNode>(13).strength(0.7))
      .velocityDecay(0.42)
      .alpha(0.86);

    if (reducedMotion) {
      simulation.stop().tick(180);
      graphNodes.forEach((node) => positionsRef.current.set(node.id, nodePosition(node)));
    } else {
      let idlePhase = 0;
      simulation
        .alphaTarget(0.0025)
        .force("idle", (alpha) => {
          if (alpha > 0.02) return;
          idlePhase += 0.012;
          graphNodes.forEach((node, index) => {
            node.vx = (node.vx ?? 0) + Math.sin(idlePhase + index * 2.1) * 0.00035;
            node.vy = (node.vy ?? 0) + Math.cos(idlePhase + index * 1.7) * 0.00035;
          });
        })
        .on("tick", () => {
          graphNodes.forEach((node) => positionsRef.current.set(node.id, nodePosition(node)));
          drawRef.current();
        });
    }

    simulationRef.current = simulation;
    drawRef.current();
    return () => {
      simulation.stop();
      if (simulationRef.current === simulation) simulationRef.current = null;
    };
  }, [filteredPages, pages, palette, reducedMotion]);

  useEffect(() => {
    const nextCount = filteredPages.length;
    const previousCount = previousFilteredCountRef.current;
    setVisibleCount((current) => revealingRef.current
      ? Math.min(current, nextCount)
      : current >= previousCount ? nextCount : Math.min(current, nextCount));
    revealIndexRef.current = Math.min(revealIndexRef.current, nextCount);
    previousFilteredCountRef.current = nextCount;
  }, [filteredPages.length]);

  useEffect(() => {
    if (!revealing) return;
    const nextPage = () => {
      const next = revealIndexRef.current + 1;
      revealIndexRef.current = next;
      setVisibleCount(next);
      if (next >= filteredPages.length) {
        if (revealTimerRef.current !== null) window.clearInterval(revealTimerRef.current);
        revealTimerRef.current = null;
        setRevealing(false);
      }
    };
    revealTimerRef.current = window.setInterval(nextPage, reducedMotion ? 80 : 420);
    return () => {
      if (revealTimerRef.current !== null) window.clearInterval(revealTimerRef.current);
      revealTimerRef.current = null;
    };
  }, [filteredPages.length, reducedMotion, revealing]);

  useEffect(() => () => {
    if (revealTimerRef.current !== null) window.clearInterval(revealTimerRef.current);
  }, []);

  useEffect(() => {
    drawRef.current();
  }, [activeId, hoveredId, keyboardIndex, labelsVisible, visibleIds]);

  const pointerPoint = (event: CanvasEvent): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const nodeAt = (point: Point) => {
    const { width, height } = dimensionsRef.current;
    const { x, y, scale } = transformRef.current;
    const worldX = (point.x - width / 2 - x) / scale;
    const worldY = (point.y - height / 2 - y) / scale;
    let hit: GraphNode | null = null;
    let distance = 12 / scale;
    for (const node of nodesRef.current) {
      if (!visibleIdsRef.current.has(node.id)) continue;
      const dx = (node.x ?? 0) - worldX;
      const dy = (node.y ?? 0) - worldY;
      const candidateDistance = Math.hypot(dx, dy);
      if (candidateDistance < distance) {
        hit = node;
        distance = candidateDistance;
      }
    }
    return hit;
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const point = pointerPoint(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.style.cursor = "grabbing";
    fitPendingRef.current = false;
    pointerPositionsRef.current.set(event.pointerId, point);
    if (pointerPositionsRef.current.size > 1) {
      const points = [...pointerPositionsRef.current.values()];
      const midpoint = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
      const { width, height } = dimensionsRef.current;
      const transform = { ...transformRef.current };
      pinchRef.current = {
        distance: Math.max(Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y), 1),
        midpoint,
        transform,
        world: {
          x: (midpoint.x - width / 2 - transform.x) / transform.scale,
          y: (midpoint.y - height / 2 - transform.y) / transform.scale,
        },
      };
      dragRef.current = null;
      return;
    }
    const node = nodeAt(point);
    const { x, y } = transformRef.current;
    dragRef.current = { id: node?.id ?? null, start: point, origin: { x, y }, moved: false };
    const nextHoveredId = node?.id ?? null;
    hoveredIdRef.current = nextHoveredId;
    setHoveredId(nextHoveredId);
    drawRef.current();
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const point = pointerPoint(event);
    if (pointerPositionsRef.current.has(event.pointerId)) pointerPositionsRef.current.set(event.pointerId, point);
    if (pointerPositionsRef.current.size > 1 && pinchRef.current) {
      const points = [...pointerPositionsRef.current.values()];
      const midpoint = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
      const distance = Math.max(Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y), 1);
      const width = dimensionsRef.current.width;
      const height = dimensionsRef.current.height;
      const scale = clamp(pinchRef.current.transform.scale * distance / pinchRef.current.distance, 0.3, 3.2);
      transformRef.current = {
        scale,
        x: midpoint.x - width / 2 - pinchRef.current.world.x * scale,
        y: midpoint.y - height / 2 - pinchRef.current.world.y * scale,
      };
      drawRef.current();
      return;
    }

    const drag = dragRef.current;
    if (drag && pointerPositionsRef.current.has(event.pointerId)) {
      const deltaX = point.x - drag.start.x;
      const deltaY = point.y - drag.start.y;
      if (Math.hypot(deltaX, deltaY) > 3) drag.moved = true;
      if (drag.id) {
        const node = nodesRef.current.find((item) => item.id === drag.id);
        if (node) {
          const { width, height } = dimensionsRef.current;
          const { x, y, scale } = transformRef.current;
          node.x = (point.x - width / 2 - x) / scale;
          node.y = (point.y - height / 2 - y) / scale;
          node.fx = node.x;
          node.fy = node.y;
          node.vx = 0;
          node.vy = 0;
          positionsRef.current.set(node.id, nodePosition(node));
          if (!reducedMotion) simulationRef.current?.alpha(0.16).restart();
        }
      } else {
        transformRef.current = { ...transformRef.current, x: drag.origin.x + deltaX, y: drag.origin.y + deltaY };
      }
      drawRef.current();
      return;
    }

    const hovered = nodeAt(point)?.id ?? null;
    event.currentTarget.style.cursor = hovered ? "pointer" : "grab";
    if (hovered !== hoveredIdRef.current) {
      hoveredIdRef.current = hovered;
      setHoveredId(hovered);
      drawRef.current();
    }
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLCanvasElement>, cancelled = false) => {
    const point = pointerPoint(event);
    const drag = dragRef.current;
    if (!cancelled && drag?.id && !drag.moved && pointerPositionsRef.current.size === 1) onOpenPage(drag.id);
    pointerPositionsRef.current.delete(event.pointerId);
    if (drag?.id) {
      const node = nodesRef.current.find((item) => item.id === drag.id);
      if (node) {
        node.fx = null;
        node.fy = null;
      }
    }
    if (drag?.id && drag.moved) {
      const node = nodesRef.current.find((item) => item.id === drag.id);
      if (node) onPositionChange(node.id, nodePosition(node));
    }
    dragRef.current = null;
    pinchRef.current = null;
    if (pointerPositionsRef.current.size === 1) {
      const [remainingId, remainingPoint] = [...pointerPositionsRef.current.entries()][0];
      pointerPositionsRef.current.set(remainingId, remainingPoint);
      dragRef.current = {
        id: null,
        start: remainingPoint,
        origin: { x: transformRef.current.x, y: transformRef.current.y },
        moved: true,
      };
    }
    event.currentTarget.style.cursor = nodeAt(point) ? "pointer" : "grab";
    drawRef.current();
  };

  const zoomAt = (point: Point, amount: number) => {
    const { width, height } = dimensionsRef.current;
    const transform = transformRef.current;
    fitPendingRef.current = false;
    const nextScale = clamp(transform.scale * amount, 0.3, 3.2);
    const world = {
      x: (point.x - width / 2 - transform.x) / transform.scale,
      y: (point.y - height / 2 - transform.y) / transform.scale,
    };
    transformRef.current = {
      scale: nextScale,
      x: point.x - width / 2 - world.x * nextScale,
      y: point.y - height / 2 - world.y * nextScale,
    };
    drawRef.current();
  };

  const startReveal = () => {
    if (filteredPages.length === 0) return;
    if (reducedMotion) {
      revealIndexRef.current = filteredPages.length;
      setVisibleCount(filteredPages.length);
      setRevealing(false);
      return;
    }
    if (visibleCount >= filteredPages.length) {
      revealIndexRef.current = 0;
      setVisibleCount(0);
    } else {
      revealIndexRef.current = visibleCount;
    }
    setRevealing(true);
  };

  const pauseReveal = () => {
    setRevealing(false);
    if (revealTimerRef.current !== null) window.clearInterval(revealTimerRef.current);
    revealTimerRef.current = null;
  };

  const resetReveal = () => {
    pauseReveal();
    revealIndexRef.current = 0;
    setVisibleCount(0);
  };

  return (
    <main className="knowledge-graph" aria-label="Knowledge graph">
      <canvas
        ref={canvasRef}
        className="knowledge-graph-canvas"
        role="application"
        aria-label={`Interactive knowledge graph with ${filteredPages.length} pages. Drag points to move them, drag the background to pan, and scroll or pinch to zoom.`}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={(event) => onPointerUp(event, true)}
        onPointerLeave={() => {
          if (pointerPositionsRef.current.size === 0) {
            hoveredIdRef.current = null;
            setHoveredId(null);
          }
        }}
        onWheel={(event) => {
          event.preventDefault();
          const point = pointerPoint(event);
          zoomAt(point, Math.exp(-event.deltaY * 0.0012));
        }}
        aria-describedby={filteredPages.length ? "knowledge-graph-pages" : undefined}
        onKeyDown={(event) => {
          const { width, height } = dimensionsRef.current;
          if (event.key === "+" || event.key === "=") {
            event.preventDefault();
            zoomAt({ x: width / 2, y: height / 2 }, 1.18);
          } else if (event.key === "-") {
            event.preventDefault();
            zoomAt({ x: width / 2, y: height / 2 }, 1 / 1.18);
          }
          else if (event.key === "Enter" && keyboardFocusedPage) {
            event.preventDefault();
            onOpenPage(keyboardFocusedPage.id);
          } else if (event.key.startsWith("Arrow") && event.shiftKey) {
            event.preventDefault();
            const amount = 58;
            const transform = transformRef.current;
            fitPendingRef.current = false;
            transformRef.current = {
              ...transform,
              x: transform.x + (event.key === "ArrowLeft" ? amount : event.key === "ArrowRight" ? -amount : 0),
              y: transform.y + (event.key === "ArrowUp" ? amount : event.key === "ArrowDown" ? -amount : 0),
            };
            drawRef.current();
          } else if (event.key.startsWith("Arrow") && filteredPages.length > 0) {
            event.preventDefault();
            const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
            setKeyboardIndex((current) =>
              (Math.min(current, filteredPages.length - 1) + step + filteredPages.length) % filteredPages.length,
            );
          }
        }}
      />
      {filteredPages.length === 0 ? (
        <div className="knowledge-graph-empty" role="status">
          {pages.length === 0 ? "Create a page to begin your knowledge graph." : "No pages match this filter."}
        </div>
      ) : (
        <>
          <div className="knowledge-graph-toolbar" role="group" aria-label="Graph controls">
            <label>
              <span className="sr-only">Filter by</span>
              <select
                aria-label="Filter by"
                value={filterMode}
                onChange={(event) => {
                  setFilterMode(event.target.value as "folder" | "tag");
                  setFilterValue("");
                }}
              >
                <option value="folder">Folder</option>
                <option value="tag">Tag</option>
              </select>
            </label>
            <label>
              <span className="sr-only">Select filter</span>
              <select
                aria-label={`Select ${filterMode}`}
                value={filterValue}
                onChange={(event) => setFilterValue(event.target.value)}
                disabled={filterOptions.length === 0}
              >
                <option value="">{filterMode === "folder" ? "All folders" : "All tags"}</option>
                {filterOptions.map((option) => <option value={option} key={option}>{option}</option>)}
              </select>
            </label>
            <button
              type="button"
              aria-label={labelsVisible ? "Hide labels" : "Show labels"}
              title={labelsVisible ? "Hide labels" : "Show labels"}
              aria-pressed={labelsVisible}
              onClick={() => setLabelsVisible((visible) => !visible)}
            >
              {labelsVisible ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
            <span className="knowledge-graph-divider" aria-hidden="true" />
            <button type="button" aria-label="Start reveal" title="Start reveal" onClick={startReveal} disabled={revealing}>
              <Play size={14} />
            </button>
            <button type="button" aria-label="Pause reveal" title="Pause reveal" onClick={pauseReveal} disabled={!revealing}>
              <Pause size={14} />
            </button>
            <button type="button" aria-label="Reset reveal" title="Reset reveal" onClick={resetReveal}>
              <RotateCcw size={14} />
            </button>
            <span className="knowledge-graph-divider" aria-hidden="true" />
            <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => zoomAt({ x: dimensionsRef.current.width / 2, y: dimensionsRef.current.height / 2 }, 1 / 1.2)}>
              <ZoomOut size={14} />
            </button>
            <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => zoomAt({ x: dimensionsRef.current.width / 2, y: dimensionsRef.current.height / 2 }, 1.2)}>
              <ZoomIn size={14} />
            </button>
            <button type="button" aria-label="Reset graph view" title="Reset graph view" onClick={fitGraph}>
              <RotateCcw size={14} />
            </button>
          </div>
          {visibleCount < filteredPages.length && (
            <span className="knowledge-graph-progress" role="status">{Math.min(visibleCount, filteredPages.length)} / {filteredPages.length}</span>
          )}
          {(visibleCount === 0 || filteredLinkCount === 0) && (
            <span className="knowledge-graph-hint">
              {visibleCount === 0 ? "Start reveal to show pages" : "No links in this view"}
            </span>
          )}
          <ul className="knowledge-graph-accessible-list" id="knowledge-graph-pages" aria-label="Pages in graph">
            {filteredPages.map((page) => (
              <li key={page.id}>{page.title || "Untitled"}</li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
