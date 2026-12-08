import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Apple,
  ArrowRight,
  Check,
  ChevronDown,
  CloudOff,
  Download,
  GitFork,
  GraduationCap,
  HardDrive,
  Link2,
  Monitor,
  Moon,
  Package,
  Search,
  Smartphone,
  Sparkles,
  Sun,
  Terminal,
} from "lucide-react";
import Bands from "./BackgroundArt";
import LandingGraphDemo, { clusterColors, clusterColorsLight } from "./LandingGraphDemo";

interface LandingPageProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  /** "Explore Archeon" — quick demo session. */
  onEnter: () => void;
  /** "Get Started" — set up a real workspace (fresh or with sample pages). */
  onGetStarted: () => void;
  /** Returning user: re-open the workspace that already exists on this device. */
  onResume?: () => void;
  onSignUp: () => void;
  onSignIn: () => void;
}

/** Reveal children softly when scrolled into view. Immediately visible with reduced motion. */
function Reveal({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
          }
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.15 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`landing-reveal ${visible ? "landing-reveal-visible" : ""}`}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}

const features = [
  {
    icon: HardDrive,
    kicker: "01",
    title: "Local-First & Offline-Ready",
    body: "Every note is stored on your device the moment you write it. No cloud, no account, no internet required — open Archeon anywhere and keep working.",
  },
  {
    icon: GitFork,
    kicker: "02",
    title: "Connected Thinking",
    body: "Connect notes, discover relationships, and visualize how your ideas evolve through an interactive knowledge graph that updates as you write.",
  },
  {
    icon: GraduationCap,
    kicker: "03",
    title: "Learning Workspace",
    body: "Bring your research, study materials, and personal insights together in one environment designed for continuous learning.",
  },
];

const localFirstPoints = [
  {
    icon: CloudOff,
    title: "Works with zero internet",
    body: "The whole workspace — editor, graph, search — runs locally in a tiny embedded database on your device.",
  },
  {
    icon: HardDrive,
    title: "Your data stays yours",
    body: "Notes are saved to device storage only. Nothing is uploaded, nothing is tracked, nothing leaves your machine.",
  },
  {
    icon: Link2,
    title: "Sync only if you want it",
    body: "Sign in is entirely optional — just an email and a login code when you want your workspace on your other devices. No passwords, no forms.",
  },
];

const steps = [
  {
    number: "01",
    title: "Capture",
    body: "Collect your ideas, notes, and discoveries in one place.",
  },
  {
    number: "02",
    title: "Connect",
    body: "Link related concepts and build meaningful relationships between ideas.",
  },
  {
    number: "03",
    title: "Understand",
    body: "Turn scattered information into a connected system of knowledge.",
  },
];

type Platform = "windows" | "macos" | "linux" | "unknown";

function detectPlatform(): Platform {
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("win")) return "windows";
  if (ua.includes("mac")) return "macos";
  if (ua.includes("linux") && !ua.includes("android")) return "linux";
  return "unknown";
}

const platformLabels: Record<Platform, string> = {
  windows: "Windows",
  macos: "macOS",
  linux: "Linux",
  unknown: "Download",
};

interface DownloadTarget {
  id: string;
  label: string;
  format: string;
  note: string;
  href: string;
}

/**
 * Installer download links. Point these at your published release artifacts
 * (e.g. a GitHub Releases page) once binaries are uploaded; until then they
 * open the releases page so visitors can grab whatever is published.
 */
const releaseBase = "https://github.com/aishzy/Archeon/releases/latest/download";
const releasesPage = "https://github.com/aishzy/Archeon/releases";

const downloadTargets: Record<Platform, DownloadTarget[]> = {
  windows: [
    { id: "exe", label: "Windows", format: "Installer — .exe", note: "Windows 10/11, 64-bit", href: `${releaseBase}/Archeon_0.2.0_x64-setup.exe` },
    { id: "msi", label: "MSI", format: "Package — .msi", note: "For enterprise deployment", href: `${releaseBase}/Archeon_0.2.0_x64_en-US.msi` },
  ],
  macos: [
    { id: "dmg-aarch", label: "macOS", format: "Apple Silicon — .dmg", note: "M1/M2/M3/M4 Macs", href: `${releaseBase}/Archeon_0.2.0_aarch64.dmg` },
    { id: "dmg-x64", label: "macOS", format: "Intel — .dmg", note: "Intel-based Macs", href: `${releaseBase}/Archeon_0.2.0_x64.dmg` },
  ],
  linux: [
    { id: "appimage", label: "AppImage", format: "Portable — no install", note: "Runs on most distributions", href: `${releaseBase}/Archeon_0.2.0_amd64.AppImage` },
    { id: "deb", label: "Debian / Ubuntu", format: "Package — .deb", note: "apt-based distributions", href: `${releaseBase}/Archeon_0.2.0_amd64.deb` },
    { id: "rpm", label: "Fedora / RHEL", format: "Package — .rpm", note: "dnf/yum-based distributions", href: `${releaseBase}/Archeon-0.2.0-1.x86_64.rpm` },
  ],
  unknown: [
    { id: "releases", label: "All downloads", format: "Releases page", note: "Windows, macOS & Linux builds", href: releasesPage },
  ],
};

function LandingPage({ theme, onToggleTheme, onEnter, onGetStarted, onResume, onSignUp, onSignIn }: LandingPageProps) {
  const year = useMemo(() => new Date().getFullYear(), []);
  const [platform] = useState<Platform>(() => detectPlatform());
  const [selectedPlatform, setSelectedPlatform] = useState<Platform>(() => detectPlatform());

  const activeTargets = downloadTargets[selectedPlatform];
  const knownPlatform = selectedPlatform !== "unknown";

  return (
    <div className="landing-page">
      <Bands className="landing-bg landing-bg-hero" animated theme={theme} />
      <div className="landing-bg-fade" aria-hidden="true" />

      <a className="skip-link" href="#landing-main">Skip to content</a>      <header className="landing-header">
        <a className="landing-brand" href="#top" aria-label="Archeon home">
          <span className="landing-brand-mark" aria-hidden="true" />
          <span className="landing-brand-name">Archeon</span>
        </a>
        <nav className="landing-header-nav" aria-label="Landing">
          <a href="#features">Features</a>
          <a href="#graph-demo">Graph View</a>
          <a href="#how-it-works">How It Works</a>
          <a href="#download">Download</a>
          <a href="#about">About</a>
        </nav>
        <div className="landing-header-actions">
          <button
            type="button"
            className="landing-icon-ghost"
            onClick={onToggleTheme}
            aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
            aria-pressed={theme === "dark"}
            title={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
          >
            {theme === "light" ? <Moon size={15} /> : <Sun size={15} />}
          </button>
          <button type="button" className="landing-ghost-button" onClick={onSignIn}>
            Sign in
          </button>
          <button type="button" className="landing-primary-button" onClick={onResume ?? onGetStarted}>
            {onResume ? "Open your workspace" : "Get Started"}
          </button>
        </div>
      </header>

      <main id="landing-main" tabIndex={-1} className="landing-main">
        {/* ============ Hero ============ */}
        <section className="landing-hero" aria-labelledby="landing-hero-title">
          <div className="landing-hero-inner">
            <p className="landing-hero-eyebrow">
              <Sparkles size={13} aria-hidden="true" />
              <span>YOUR KNOWLEDGE, CONNECTED</span>
            </p>
            <h1 id="landing-hero-title" className="landing-hero-title">
              Think deeper.
              <br />
              <span className="landing-hero-gradient">Connect everything.</span>
            </h1>
            <p className="landing-hero-subtitle">
              Your ideas deserve more than scattered notes. Archeon brings your knowledge,
              learning, and projects into one connected workspace.
            </p>
            <div className="landing-hero-cta">
              <button type="button" className="landing-primary-button landing-cta-large" onClick={onResume ?? onGetStarted}>
                {onResume ? "Open your workspace" : "Get Started"}
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              {onResume ? (
                <button type="button" className="landing-outline-button landing-cta-large" onClick={onGetStarted}>
                  Start a new workspace
                </button>
              ) : null}
              <button type="button" className="landing-outline-button landing-cta-large" onClick={onEnter}>
                <Sparkles size={16} aria-hidden="true" />
                Explore Archeon — live demo
              </button>
              <a className="landing-ghost-button landing-cta-large" href="#download">
                <Download size={16} aria-hidden="true" />
                Download for {platformLabels[platform]}
              </a>
            </div>
            <ul className="landing-hero-points">
              <li><Check size={12} aria-hidden="true" /> Free forever</li>
              <li><Check size={12} aria-hidden="true" /> Works fully offline</li>
              <li><Check size={12} aria-hidden="true" /> Your notes stay on your device</li>
            </ul>
          </div>
          <a className="landing-scroll-cue" href="#showcase" aria-label="Scroll to product showcase">
            <span>Scroll</span>
            <ChevronDown size={16} aria-hidden="true" />
          </a>
        </section>

        {/* ============ Local-first strip ============ */}
        <section className="landing-local-strip" aria-label="How your data is stored">
          <div className="landing-local-strip-grid">
            {localFirstPoints.map(({ icon: Icon, title, body }, index) => (
              <Reveal key={title} delay={index * 110}>
                <div className="landing-local-point">
                  <span className="landing-local-point-icon"><Icon size={15} aria-hidden="true" /></span>
                  <div className="landing-local-point-copy">
                    <strong>{title}</strong>
                    <span>{body}</span>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal delay={80}>
            <div className="landing-local-strip-note">
              <CloudOff size={13} aria-hidden="true" />
              <span>
                Sign in <em>only</em> when you want to sync your workspace across devices —
                everything else works locally, forever.
              </span>
              <button type="button" className="landing-inline-link" onClick={onSignUp}>
                Enable sync
              </button>
            </div>
          </Reveal>
        </section>

        {/* ============ Product showcase ============ */}
        <section id="showcase" className="landing-section landing-showcase">
          <Reveal>
            <h2 className="landing-section-title">Your thoughts, finally connected.</h2>
            <p className="landing-section-subtitle">
              Build a personal knowledge system where every note has a place, every idea has
              context, and every connection creates new possibilities.
            </p>
          </Reveal>

          <Reveal delay={120}>
            <div
              className="landing-window"
              role="img"
              aria-label="Preview of the Archeon workspace showing a sidebar with workspaces and notes, a rich-text editor with linked references, and a knowledge graph"
            >
              <div className="landing-window-bar">
                <span className="landing-window-dot" /><span className="landing-window-dot" /><span className="landing-window-dot" />
                <span className="landing-window-title">archeon — knowledge base</span>
              </div>
              <div className="landing-window-body">
                <div className="landing-window-sidebar">
                  <div className="landing-window-brand">
                    <span className="landing-brand-mark" aria-hidden="true" />
                    Archeon
                  </div>
                  <div className="landing-window-search">
                    <Search size={10} aria-hidden="true" />
                    <span>Search notes…</span>
                  </div>
                  <div className="landing-window-section">WORKSPACES</div>
                  <div className="landing-window-nav-item landing-window-nav-active">
                    <span className="landing-window-tree-dot" />
                    Research
                  </div>
                  <div className="landing-window-nav-item"><span className="landing-window-tree-dot" />Projects</div>
                  <div className="landing-window-section">RESEARCH</div>
                  <div className="landing-window-page"><span className="landing-window-indent" />Graph Theory</div>
                  <div className="landing-window-page landing-window-page-active"><span className="landing-window-indent" />Semantic Web</div>
                  <div className="landing-window-page"><span className="landing-window-indent" />Zettelkasten</div>
                  <div className="landing-window-page"><span className="landing-window-indent" />Distributed Systems</div>
                </div>
                <div className="landing-window-editor">
                  <div className="landing-window-heading">Semantic Web</div>
                  <div className="landing-window-block landing-window-h2">Key concepts</div>
                  <div className="landing-window-block landing-window-text">
                    Linked data describes entities and their relationships in a machine-readable graph.
                  </div>
                  <div className="landing-window-block landing-window-check">
                    <span className="landing-window-checkbox" />Review RDF triple model
                  </div>
                  <div className="landing-window-block landing-window-check">
                    <span className="landing-window-checkbox landing-window-checkbox-on" />
                    <s>Summarize ontology basics</s>
                  </div>
                  <div className="landing-window-block landing-window-text landing-window-linked">
                    <Link2 size={10} aria-hidden="true" />
                    Linked to <span className="landing-window-link-label">Graph Theory</span>
                    and <span className="landing-window-link-label">Zettelkasten</span>
                  </div>
                  <div className="landing-window-divider" />
                  <div className="landing-window-block landing-window-quote">
                    "Knowledge compounds when notes connect."
                  </div>
                  <div className="landing-window-backlinks">
                    <span className="landing-window-backlinks-label">LINKED REFERENCES</span>
                    <span className="landing-window-backlink"><Link2 size={9} aria-hidden="true" />Graph Theory</span>
                    <span className="landing-window-backlink"><Link2 size={9} aria-hidden="true" />Zettelkasten</span>
                  </div>
                </div>
                <div className="landing-window-graph" aria-hidden="true">
                  <span className="landing-window-graph-label">KNOWLEDGE GRAPH</span>
                  <svg viewBox="0 0 220 200">
                    <g className="landing-graph-drift">
                      <line x1="55" y1="60" x2="105" y2="42" />
                      <line x1="55" y1="60" x2="70" y2="112" />
                      <line x1="105" y1="42" x2="150" y2="80" />
                      <line x1="105" y1="42" x2="140" y2="26" />
                      <line x1="70" y1="112" x2="150" y2="80" />
                      <line x1="150" y1="80" x2="180" y2="122" />
                      <line x1="150" y1="80" x2="60" y2="156" />
                      <line x1="180" y1="122" x2="90" y2="176" />
                      <line x1="140" y1="26" x2="70" y2="112" />
                      <circle className="landing-node landing-node-core" cx="105" cy="42" r="5" />
                      <circle className="landing-node" cx="55" cy="60" r="3" />
                      <circle className="landing-node" cx="70" cy="112" r="3.6" />
                      <circle className="landing-node landing-node-dim" cx="150" cy="80" r="3" />
                      <circle className="landing-node" cx="140" cy="26" r="2.4" />
                      <circle className="landing-node landing-node-dim" cx="180" cy="122" r="3" />
                      <circle className="landing-node" cx="60" cy="156" r="2.6" />
                      <circle className="landing-node" cx="90" cy="176" r="2.4" />
                    </g>
                  </svg>
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* ============ Live graph demo ============ */}
        <section id="graph-demo" className="landing-section landing-graph-section">
          <Reveal>
            <h2 className="landing-section-title">See your knowledge take shape.</h2>
            <p className="landing-section-subtitle">
              This is the real graph engine, running live in your browser. Every page becomes
              a node; every link becomes a connection. Hover around — it responds.
            </p>
          </Reveal>
          <Reveal delay={120}>
            <div className="landing-graph-frame">
              <div className="landing-graph-frame-bar">
                <span className="landing-window-dot" /><span className="landing-window-dot" /><span className="landing-window-dot" />
                <span className="landing-graph-frame-title">archeon — graph view</span>
              </div>
              <LandingGraphDemo theme={theme} />
            </div>
          </Reveal>
          <Reveal delay={160}>
            <div className="landing-graph-legend">
              {Object.entries({ Research: "research", Learning: "learning", Projects: "projects", Journal: "journal" }).map(([label, key]) => (
                <span key={key} className="landing-graph-legend-item">
                  <span className="landing-graph-legend-dot" style={{ background: theme === "light" ? clusterColorsLight[key] : clusterColors[key] }} />
                  {label}
                </span>
              ))}
            </div>
          </Reveal>
        </section>

        {/* ============ Core features ============ */}
        <section id="features" className="landing-section">
          <Reveal>
            <h2 className="landing-section-title">One workspace, three superpowers</h2>
            <p className="landing-section-subtitle">
              Archeon combines the structure of a workspace with the connective tissue of a
              knowledge graph.
            </p>
          </Reveal>
          <div className="landing-feature-grid">
            {features.map(({ icon: Icon, kicker, title, body }, index) => (
              <Reveal key={title} delay={index * 110}>
                <article className="landing-feature-card">
                  <div className="landing-feature-top">
                    <span className="landing-feature-kicker">{kicker}</span>
                    <span className="landing-feature-icon"><Icon size={17} aria-hidden="true" /></span>
                  </div>
                  <h3>{title}</h3>
                  <p>{body}</p>
                  <div className="landing-feature-visual" aria-hidden="true">
                    {index === 0 && (
                      <div className="landing-visual-stack">
                        <span /><span /><span />
                      </div>
                    )}
                    {index === 1 && (
                      <svg viewBox="0 0 120 48" className="landing-visual-graph">
                        <line x1="12" y1="34" x2="40" y2="14" /><line x1="40" y1="14" x2="72" y2="30" />
                        <line x1="72" y1="30" x2="104" y2="12" /><line x1="12" y1="34" x2="72" y2="30" />
                        <circle cx="12" cy="34" r="3" /><circle cx="40" cy="14" r="3.5" />
                        <circle cx="72" cy="30" r="3" /><circle cx="104" cy="12" r="2.5" />
                      </svg>
                    )}
                    {index === 2 && (
                      <div className="landing-visual-spine">
                        <span className="landing-spine-dot landing-spine-dot-active" />
                        <span className="landing-spine-line" />
                        <span className="landing-spine-dot" />
                        <span className="landing-spine-line" />
                        <span className="landing-spine-dot" />
                      </div>
                    )}
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </section>

        {/* ============ How it works ============ */}
        <section id="how-it-works" className="landing-section">
          <Reveal>
            <h2 className="landing-section-title">How it works</h2>
            <p className="landing-section-subtitle">
              Three steps between a scattered mind and a connected one.
            </p>
          </Reveal>
          <ol className="landing-steps">
            {steps.map((step, index) => (
              <Reveal key={step.number} delay={index * 110}>
                <li className="landing-step">
                  <span className="landing-step-number">{step.number}</span>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                  {index < steps.length - 1 && (
                    <span className="landing-step-arrow" aria-hidden="true">
                      <ArrowRight size={16} />
                    </span>
                  )}
                </li>
              </Reveal>
            ))}
          </ol>
        </section>

        {/* ============ Download / Install ============ */}
        <section id="download" className="landing-section landing-download">
          <Reveal>
            <p className="landing-download-eyebrow">
              <Package size={13} aria-hidden="true" />
              <span>INSTALL ANYWHERE</span>
            </p>
            <h2 className="landing-section-title">Take Archeon everywhere.</h2>
            <p className="landing-section-subtitle">
              A native app for your desktop — same workspace, same local-first notes, one
              tiny installer. No account, no cloud, works completely offline.
            </p>
          </Reveal>

          <Reveal delay={120}>
            <div className="landing-download-grid">
              {activeTargets.map((target) => (
                <a key={target.id} className="landing-download-card" href={target.href}>
                  <span className="landing-download-card-icon">
                    {target.id.includes("exe") || target.id.includes("msi") ? (
                      <Monitor size={18} aria-hidden="true" />
                    ) : target.id.startsWith("dmg") ? (
                      <Apple size={18} aria-hidden="true" />
                    ) : (
                      <Package size={18} aria-hidden="true" />
                    )}
                  </span>
                  <span className="landing-download-card-body">
                    <span className="landing-download-card-title">{target.label}</span>
                    <span className="landing-download-card-format">{target.format}</span>
                    <span className="landing-download-card-note">{target.note}</span>
                  </span>
                  <Download size={15} className="landing-download-card-arrow" aria-hidden="true" />
                </a>
              ))}
            </div>

            <div className="landing-download-meta">
              <div className="landing-download-os-row" role="tablist" aria-label="Choose your platform">
                {(["windows", "macos", "linux"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    className="landing-download-os-pill"
                    data-active={selectedPlatform === p ? "true" : "false"}
                    onClick={() => setSelectedPlatform(p)}
                    aria-pressed={selectedPlatform === p}
                  >
                    {p === "windows" ? <Monitor size={12} aria-hidden="true" /> : p === "macos" ? <Apple size={12} aria-hidden="true" /> : <Terminal size={12} aria-hidden="true" />}
                    {platformLabels[p]}
                  </button>
                ))}
              </div>
              <p className="landing-download-fine">
                Version 0.2.0 — about 4 MB installers (AppImage ~100 MB). Data lives on your
                device, separate from any browser. Also runs in any modern browser — no
                install needed.{" "}
                <a href={releasesPage} target="_blank" rel="noreferrer">All releases</a>
                {knownPlatform && (
                  <>
                    {" · "}
                    <a href="#download" onClick={() => setSelectedPlatform(platform)}>Show only my platform</a>
                  </>
                )}
              </p>
              <div className="landing-download-badges">
                <span className="landing-download-badge"><Check size={11} aria-hidden="true" /> Offline-ready</span>
                <span className="landing-download-badge"><Check size={11} aria-hidden="true" /> Local-first</span>
                <span className="landing-download-badge"><Check size={11} aria-hidden="true" /> No account required</span>
              </div>
            </div>
          </Reveal>

          <Reveal delay={180}>
            <div className="landing-download-mobile">
              <Smartphone size={16} aria-hidden="true" />
              <p>
                On mobile? Archeon's web app works in your browser today — use{" "}
                <strong>Explore Archeon</strong> above, or add it to your home screen for an
                app-like experience. Native mobile builds are on the roadmap.
              </p>
            </div>
          </Reveal>
        </section>

        {/* ============ Final CTA ============ */}
        <section className="landing-final-cta-section">
          <Bands className="landing-bg landing-bg-final" animated variant="final" theme={theme} />
          <Reveal>
            <h2>Your next idea starts here.</h2>
            <p>Build your knowledge. Connect your thinking. Discover what you can create.</p>
            <div className="landing-final-cta-row">
              <button type="button" className="landing-primary-button landing-cta-large landing-cta-row-btn" onClick={onResume ?? onGetStarted}>
                {onResume ? "Open your workspace" : "Start your workspace"}
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              {onResume ? (
                <button type="button" className="landing-outline-button landing-cta-large landing-cta-row-btn" onClick={onGetStarted}>
                  Start a new workspace
                </button>
              ) : null}
              <button type="button" className="landing-outline-button landing-cta-large landing-cta-row-btn" onClick={onEnter}>
                <Sparkles size={16} aria-hidden="true" />
                Try the live demo
              </button>
              <a className="landing-ghost-button landing-cta-large landing-cta-row-btn" href="#download">
                <Download size={16} aria-hidden="true" />
                Download the app
              </a>
            </div>
          </Reveal>
        </section>

        {/* ============ Footer / About ============ */}
        <footer id="about" className="landing-footer">
          <Reveal>
            <div className="landing-footer-brand">
              <span className="landing-brand-mark" aria-hidden="true" />
              Archeon
            </div>
            <p>
              A local-first knowledge environment for students, developers, researchers, and
              curious minds — inspired by the flexibility of Notion and the connected thinking
              of Obsidian. Built for the IlmuCode Hackathon.
            </p>
            <p className="landing-footer-fine">
              © {year} Archeon — your notes stay on your device. Free prototype, no account required.
              <span className="landing-footer-links">
                <a href={releasesPage} target="_blank" rel="noreferrer">Releases</a>
              </span>
            </p>
          </Reveal>
        </footer>
      </main>
    </div>
  );
}

export default LandingPage;
