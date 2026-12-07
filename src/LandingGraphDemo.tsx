import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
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
import { MousePointer2 } from "lucide-react";

type LiveNode = SimulationNodeDatum & {
  id: string;
  title: string;
  cluster: string;
  r: number;
  vx0: number;
  vy0: number;
};

type LiveLink = SimulationLinkDatum<LiveNode>;

export const clusterColors: Record<string, string> = {
  research: "#42d9ff",
  learning: "#6fa8e8",
  projects: "#b79df0",
  journal: "#e8b46a",
};

/** Deepened variants that stay readable on a white canvas. */
export const clusterColorsLight: Record<string, string> = {
  research: "#0284c7",
  learning: "#2563eb",
  projects: "#7c3aed",
  journal: "#b45309",
};

export type GraphTheme = "light" | "dark";

const darkPalette = {
  clusters: clusterColors,
  clusterFallback: "#6fa8e8",
  linkRgb: "88, 116, 160",
  linkActive: "rgba(66, 217, 255, 0.75)",
  labelFocused: "#eaf2ff",
  labelIdle: "#93a3ba",
};

const lightPalette = {
  clusters: clusterColorsLight,
  clusterFallback: "#2563eb",
  linkRgb: "30, 46, 72",
  linkActive: "rgba(14, 165, 233, 0.85)",
  labelFocused: "#17243a",
  labelIdle: "#5a6a82",
};

const dummyPages = [
  { id: "semantic-web", title: "Semantic Web", cluster: "research", links: ["graph-theory", "rdf", "ontologies"], r: 9 },
  { id: "graph-theory", title: "Graph Theory", cluster: "research", links: ["semantic-web", "combinatorics"], r: 7 },
  { id: "rdf", title: "RDF Triples", cluster: "research", links: ["ontologies"], r: 6 },
  { id: "ontologies", title: "Ontologies", cluster: "research", links: ["rdf"], r: 6 },
  { id: "combinatorics", title: "Combinatorics", cluster: "learning", links: ["probability"], r: 6 },
  { id: "probability", title: "Probability", cluster: "learning", links: ["bayes"], r: 6 },
  { id: "bayes", title: "Bayesian Thinking", cluster: "learning", links: ["probability"], r: 6.5 },
  { id: "distributed", title: "Distributed Systems", cluster: "research", links: ["consensus", "networks"], r: 8 },
  { id: "consensus", title: "Consensus", cluster: "research", links: ["distributed"], r: 6 },
  { id: "networks", title: "Computer Networks", cluster: "learning", links: ["distributed"], r: 6.5 },
  { id: "atlas", title: "Project Atlas", cluster: "projects", links: ["field-notes", "reading-list"], r: 9 },
  { id: "field-notes", title: "Field Notes", cluster: "journal", links: ["semantic-web", "bayes"], r: 7 },
  { id: "reading-list", title: "Reading List", cluster: "journal", links: ["zettelkasten"], r: 6.5 },
  { id: "zettelkasten", title: "Zettelkasten", cluster: "learning", links: ["reading-list", "semantic-web"], r: 8 },
  { id: "memory", title: "Spaced Repetition", cluster: "learning", links: ["zettelkasten"], r: 6 },
];

function withAlpha(hex: string, alpha: number) {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

/** A self-running, hoverable replica of Archeon's knowledge graph, seeded with dummy pages. */
export default function LandingGraphDemo({ theme = "dark" }: { theme?: GraphTheme }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const nodesRef = useRef<LiveNode[]>([]);
  const linksRef = useRef<LiveLink[]>([]);
  const simulationRef = useRef<Simulation<LiveNode, LiveLink> | null>(null);
  const dimensionsRef = useRef({ width: 0, height: 0, ratio: 1 });
  const rafRef = useRef(0);
  const timeRef = useRef(0);
  const hoverRef = useRef<string | null>(null);
  const focusIdRef = useRef<string | null>(null);
  const themeRef = useRef<GraphTheme>(theme);
  const reducedMotion = useReducedMotion();
  const [hovered, setHovered] = useState<string | null>(null);

  themeRef.current = theme;

  const stats = useMemo(() => {
    const titles = new Set(dummyPages.map((page) => page.title));
    const linkCount = dummyPages.reduce((sum, page) => sum + page.links.length, 0);
    return { pages: titles.size, links: linkCount, clusters: Object.keys(clusterColors).length };
  }, []);

  // Build the dummy dataset once.
  useEffect(() => {
    const nodes: LiveNode[] = dummyPages.map((page, index) => {
      const angle = (index / dummyPages.length) * Math.PI * 2;
      const radius = 90 + (index % 3) * 34;
      return {
        id: page.id,
        title: page.title,
        cluster: page.cluster,
        r: page.r,
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
        vx0: Math.cos(angle) * 0.22,
        vy0: Math.sin(angle) * 0.22,
      };
    });
    const nodesById = new Map(nodes.map((node) => [node.id, node]));
    const links: LiveLink[] = [];
    for (const page of dummyPages) {
      for (const target of page.links) {
        const source = nodesById.get(page.id);
        const linkTarget = nodesById.get(target);
        if (source && linkTarget) links.push({ source, target: linkTarget });
      }
    }
    nodesRef.current = nodes;
    linksRef.current = links;
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { width, height, ratio } = dimensionsRef.current;
    if (width === 0 || height === 0) return;
    const time = timeRef.current;

    ctx.save();
    ctx.scale(ratio, ratio);
    ctx.clearRect(0, 0, width, height);
    ctx.translate(width / 2, height / 2);

    const activePalette = themeRef.current === "light" ? lightPalette : darkPalette;

    const focusId = focusIdRef.current;
    const focusSet = new Set<string>();
    if (focusId) {
      focusSet.add(focusId);
      for (const link of linksRef.current) {
        const sourceId = typeof link.source === "object" ? link.source.id : String(link.source);
        const targetId = typeof link.target === "object" ? link.target.id : String(link.target);
        if (sourceId === focusId) focusSet.add(targetId);
        if (targetId === focusId) focusSet.add(sourceId);
      }
    }

    // Links
    for (const link of linksRef.current) {
      const source = link.source as LiveNode;
      const target = link.target as LiveNode;
      const sourceId = source.id;
      const targetId = target.id;
      const focused =
        (focusId !== null && (sourceId === focusId || targetId === focusId)) || hoverRef.current === sourceId || hoverRef.current === targetId;
      const glow = 0.5 + 0.5 * Math.sin(time * 2 + (source.x ?? 0) * 0.05 + (target.y ?? 0) * 0.05);
      ctx.beginPath();
      ctx.moveTo(source.x ?? 0, source.y ?? 0);
      ctx.lineTo(target.x ?? 0, target.y ?? 0);
      ctx.strokeStyle = focused
        ? activePalette.linkActive
        : `rgba(${activePalette.linkRgb}, ${0.18 + 0.1 * glow})`;
      ctx.lineWidth = focused ? 1.4 : 1;
      ctx.stroke();
    }

    // Nodes
    for (const node of nodesRef.current) {
      const nodeColor = activePalette.clusters[node.cluster] ?? activePalette.clusterFallback;
      const x = node.x ?? 0;
      const y = node.y ?? 0;
      const focused = focusId === node.id || hoverRef.current === node.id;
      const inFocusSet = focusSet.has(node.id);
      const pulse = 0.5 + 0.5 * Math.sin(time * 1.4 + (node.x ?? 0) * 0.08);
      const alpha = focusId && !inFocusSet ? 0.35 : 1;

      // halo
      ctx.beginPath();
      ctx.arc(x, y, node.r + 5 + (focused ? 3 : 0) + pulse * 1.6, 0, Math.PI * 2);
      ctx.fillStyle = withAlpha(nodeColor, focused ? 0.18 : 0.09);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, y, focused ? node.r + 1.5 : node.r, 0, Math.PI * 2);
      ctx.fillStyle = nodeColor;
      ctx.globalAlpha = alpha;
      ctx.fill();
      ctx.globalAlpha = 1;

      if (focused) {
        ctx.beginPath();
        ctx.arc(x, y, node.r + 1.5, 0, Math.PI * 2);
        ctx.strokeStyle = nodeColor;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Label
      const showLabel = focused || node.r >= 7 || hoverRef.current === node.id;
      if (showLabel) {
        ctx.font = `500 ${focused ? 10.5 : 9.5}px ui-sans-serif, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = focused ? activePalette.labelFocused : activePalette.labelIdle;
        ctx.globalAlpha = focusId && !inFocusSet ? 0.4 : 1;
        ctx.fillText(node.title, x, y + node.r + 5);
        ctx.globalAlpha = 1;
      }
    }

    ctx.restore();
  }, []);

  // Resize + simulation + render loop.
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const measure = () => {
      const rect = wrap.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      if (rect.width === 0 || rect.height === 0) return;
      dimensionsRef.current = { width: rect.width, height: rect.height, ratio };
      canvas.width = Math.round(rect.width * ratio);
      canvas.height = Math.round(rect.height * ratio);
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
    };
    measure();

    const simulation = forceSimulation<LiveNode, LiveLink>(nodesRef.current)
      .force("charge", forceManyBody<LiveNode>().strength(-150))
      .force("link", forceLink<LiveNode, LiveLink>(linksRef.current).distance(52).strength(0.14))
      .force("collide", forceCollide<LiveNode>().radius((node) => node.r + 12))
      .force("x", forceX(0).strength(0.055))
      .force("y", forceY(0).strength(0.055))
      .alphaDecay(0)
      .stop();
    simulationRef.current = simulation;

    const loop = () => {
      timeRef.current += 1 / 60;
      // Gentle drift so the demo always feels alive.
      if (!reducedMotion) {
        for (const node of nodesRef.current) {
          node.vx = (node.vx ?? 0) + Math.cos(timeRef.current * 0.5 + (node.y ?? 0) * 0.01) * 0.03;
          node.vy = (node.vy ?? 0) + Math.sin(timeRef.current * 0.4 + (node.x ?? 0) * 0.01) * 0.03;
        }
        simulation.tick(1);
      }
      draw();
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);

    const resizeObserver = new ResizeObserver(() => {
      measure();
    });
    resizeObserver.observe(wrap);

    return () => {
      cancelAnimationFrame(rafRef.current);
      resizeObserver.disconnect();
      simulation.stop();
      simulationRef.current = null;
    };
  }, [draw, reducedMotion]);
  // Pointer hover handling with node hit-testing.
  const onPointerMove = useCallback((event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const { width, height } = dimensionsRef.current;
    const x = event.clientX - rect.left - width / 2;
    const y = event.clientY - rect.top - height / 2;
    let hit: string | null = null;
    for (const node of nodesRef.current) {
      const dx = (node.x ?? 0) - x;
      const dy = (node.y ?? 0) - y;
      if (dx * dx + dy * dy <= (node.r + 7) ** 2) {
        hit = node.id;
        break;
      }
    }
    hoverRef.current = hit;
    focusIdRef.current = hit;
    setHovered(hit);
    canvas.style.cursor = hit ? "pointer" : "default";
  }, []);

  const onPointerLeave = useCallback(() => {
    hoverRef.current = null;
    focusIdRef.current = null;
    setHovered(null);
    if (canvasRef.current) canvasRef.current.style.cursor = "default";
  }, []);

  const hoveredTitle = hovered ? dummyPages.find((page) => page.id === hovered)?.title : null;

  return (
    <div className="landing-graph-demo" ref={wrapRef}>
      <span className="landing-graph-demo-label">LIVE GRAPH VIEW</span>
      <canvas
        ref={canvasRef}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        aria-label={`Animated knowledge graph demo: ${stats.pages} example pages and ${stats.links} connections between them`}
        role="img"
      />
      {hoveredTitle ? (
        <span className="landing-graph-demo-tip">
          <MousePointer2 size={10} aria-hidden="true" />
          {hoveredTitle}
        </span>
      ) : (
        <span className="landing-graph-demo-hint">Hover a node to explore connections</span>
      )}
      <div className="landing-graph-stats">
        <div className="landing-graph-stat">
          <span className="landing-graph-stat-value">{stats.pages}</span>
          <span className="landing-graph-stat-name">Pages</span>
        </div>
        <div className="landing-graph-stat">
          <span className="landing-graph-stat-value">{stats.links}</span>
          <span className="landing-graph-stat-name">Links</span>
        </div>
        <div className="landing-graph-stat">
          <span className="landing-graph-stat-value">{stats.clusters}</span>
          <span className="landing-graph-stat-name">Clusters</span>
        </div>
      </div>
    </div>
  );
}
