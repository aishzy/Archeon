import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  ChevronDown,
  GitFork,
  GraduationCap,
  Layers,
  Link2,
  Moon,
  Search,
  Sparkles,
  Sun,
} from "lucide-react";
import Bands from "./BackgroundArt";

interface LandingPageProps {
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onEnter: () => void;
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
    icon: Layers,
    kicker: "01",
    title: "Structured Knowledge",
    body: "Organize your thoughts into a flexible workspace. Create notes, manage projects, and structure your knowledge without unnecessary complexity.",
  },
  {
    icon: GitFork,
    kicker: "02",
    title: "Connected Thinking",
    body: "Connect notes, discover relationships, and visualize how your ideas evolve through an interconnected knowledge graph.",
  },
  {
    icon: GraduationCap,
    kicker: "03",
    title: "Learning Workspace",
    body: "Bring your research, study materials, and personal insights together in one environment designed for continuous learning.",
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

function LandingPage({ theme, onToggleTheme, onEnter, onSignUp, onSignIn }: LandingPageProps) {
  const year = useMemo(() => new Date().getFullYear(), []);

  return (
    <div className="landing-page">
      <Bands className="landing-bg landing-bg-hero" animated />
      <div className="landing-bg-fade" aria-hidden="true" />

      <a className="skip-link" href="#landing-main">Skip to content</a>      <header className="landing-header">
        <a className="landing-brand" href="#top" aria-label="Archeon home">
          <span className="landing-brand-mark" aria-hidden="true" />
          <span className="landing-brand-name">Archeon</span>
        </a>
        <nav className="landing-header-nav" aria-label="Landing">
          <a href="#features">Features</a>
          <a href="#how-it-works">How It Works</a>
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
          <button type="button" className="landing-primary-button" onClick={onSignUp}>
            Get Started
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
              <button type="button" className="landing-primary-button landing-cta-large" onClick={onEnter}>
                Explore Archeon
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              <a className="landing-outline-button landing-cta-large" href="#how-it-works">
                See How It Works
              </a>
            </div>
          </div>
          <a className="landing-scroll-cue" href="#showcase" aria-label="Scroll to product showcase">
            <span>Scroll</span>
            <ChevronDown size={16} aria-hidden="true" />
          </a>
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

        {/* ============ Final CTA ============ */}
        <section className="landing-final-cta-section">
          <Bands className="landing-bg landing-bg-final" animated variant="final" />
          <Reveal>
            <h2>Your next idea starts here.</h2>
            <p>Build your knowledge. Connect your thinking. Discover what you can create.</p>
            <button type="button" className="landing-primary-button landing-cta-large" onClick={onEnter}>
              Start Exploring Archeon
              <ArrowRight size={16} aria-hidden="true" />
            </button>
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
            </p>
          </Reveal>
        </footer>
      </main>
    </div>
  );
}

export default LandingPage;
