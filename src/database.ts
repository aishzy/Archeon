import Dexie, { type EntityTable } from "dexie";
// Side-effect import: provides Dexie.Cloud, which we then apply as an addon
// to the main database below. Sync itself only activates once
// CLOUD_DATABASE_URL is set and the user signs in from Settings → Sync.
import "dexie-cloud-addon";
import type { Collection } from "./collectionTypes";
import type { PageWidth, Typography } from "./workspacePreferences";

/**
 * Paste your database URL from the Dexie Cloud console here
 * (it looks like https://xxxxxxxx.dexie.org). Sync only activates
 * after the user signs in from Settings → Sync.
 */
const CLOUD_DATABASE_URL = "https://zavh4y0ie.dexie.cloud";

export interface Page {
  id: string;
  title: string;
  content: string;
  links: string[];
  /** Optional structured collection (table + board views). */
  collection?: Collection;
  folder?: string;
  tags?: string[];
  parentId?: string;
  icon?: string;
  /** Optional cover treatment id from PAGE_COVERS. */
  cover?: string;
  /** Per-page layout overrides; falls back to workspace preferences. */
  layout?: { width?: PageWidth; typography?: Typography };
  favorite?: boolean;
  archivedAt?: number;
  position?: { x: number; y: number };
  mobilePosition?: { x: number; y: number };
  graphPosition?: { x: number; y: number };
  order: number;
  createdAt: number;
  updatedAt: number;
}

class ArcheonDatabase extends Dexie {
  pages!: EntityTable<Page, "id">;

  constructor(name = "archeon", withCloud = false) {
    super(name, withCloud ? { addons: [Dexie.Cloud] } : undefined);
    this.version(1).stores({
      pages: "id, order, updatedAt",
    });
    // Cloud sync is opt-in: the app stays fully local and offline until the
    // user signs in via Settings → Sync. The demo database never syncs.
    if (withCloud && CLOUD_DATABASE_URL) {
      this.cloud.configure({
        databaseUrl: CLOUD_DATABASE_URL,
        requireAuth: false,
        customLoginGui: true,
      });
    }
  }
}

export const database = new ArcheonDatabase("archeon", true);

/**
 * A throwaway database for the "Explore Archeon" demo. Same schema as the
 * real workspace, but lives in its own IndexedDB database and is wiped clean
 * whenever a demo session starts or ends — the user's real pages are never
 * touched by anything done in demo mode.
 */
export const demoDatabase = new ArcheonDatabase("archeon-demo");

export function getPlainText(html: string) {
  return new DOMParser().parseFromString(html, "text/html").body.textContent?.toLowerCase() ?? "";
}

export const starterPages: Page[] = [
  {
    id: "home",
    title: "Home",
    order: 0,
    createdAt: 1,
    updatedAt: 4,
    links: ["atlas", "field-notes"],
    content: `<p>A little space for the things you want to remember. Start with a thought, then follow it wherever it leads.</p><h2>Today</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Write down one thing worth remembering</p></div></li><li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Take a short walk without your phone</p></div></li><li data-type="taskItem" data-checked="true"><label><input type="checkbox" checked="checked"><span></span></label><div><p>Make a little room to think</p></div></li></ul><p>Curious about how ideas connect? Visit <a href="page://atlas">Project Atlas</a> or explore your <a href="page://field-notes">field notes</a>.</p>`,
  },
  {
    id: "atlas",
    title: "Project Atlas",
    order: 1,
    createdAt: 2,
    updatedAt: 3,
    links: ["field-notes", "reading-list"],
    content: `<p><strong>A small project, with plenty of room to wander.</strong></p><p>Collect early thoughts here. The interesting part is often the space between ideas, so connect this page to your <a href="page://field-notes">field notes</a> and <a href="page://reading-list">reading list</a>.</p><h2>Next steps</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Sketch the simplest possible version</p></div></li><li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Gather a few useful references</p></div></li></ul>`,
  },
  {
    id: "field-notes",
    title: "Field Notes",
    order: 2,
    createdAt: 3,
    updatedAt: 2,
    links: ["home"],
    content: `<p>Quick observations, half-formed ideas, and details worth coming back to.</p><h2>On noticing</h2><p>A good note does not need to be finished. Give an idea a name, link it to somewhere it might belong, and let it grow later.</p><p>Related: <a href="page://home">Home</a>.</p>`,
  },
  {
    id: "reading-list",
    title: "Reading List",
    order: 3,
    createdAt: 4,
    updatedAt: 1,
    links: ["atlas"],
    content: `<p>Things to read, revisit, or pass along.</p><h2>Up next</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><label><input type="checkbox"><span></span></label><div><p>Add something that made you curious</p></div></li></ul><p>A reading list can be a map, too. See <a href="page://atlas">Project Atlas</a>.</p>`,
  },
];

/** Deterministic ids keep the subject seed idempotent across sessions. */
let subjectStamp = 1_000;
function subjectPage(page: Omit<Page, "createdAt" | "updatedAt" | "order">): Page {
  const stamp = subjectStamp++;
  return { ...page, createdAt: stamp, updatedAt: stamp, order: stamp };
}

function taskList(items: { text: string; checked?: boolean }[]) {
  return `<ul data-type="taskList">${items
    .map(
      (item) =>
        `<li data-type="taskItem" data-checked="${item.checked ?? false}"><label><input type="checkbox"${
          item.checked ? ' checked="checked"' : ""
        }><span></span></label><div><p>${item.text}</p></div></li>`,
    )
    .join("")}</ul>`;
}

export const subjectPages: Page[] = [
  subjectPage({
    id: "coa",
    title: "Computer Organization & Architecture",
    icon: "🧩",
    links: ["os", "python-programming"],
    content: `<p>How computers are actually built, from transistors up to running programs.</p><h2>Layers of the machine</h2><ul><li>Logic gates and digital circuits</li><li>Instruction set architecture (ISA)</li><li>Microarchitecture and pipelining</li><li>Memory hierarchy and caching</li></ul><p>Architecture ideas show up everywhere: the <a href="page://os">Operating Systems</a> notes rely on interrupts and virtual memory, and understanding <a href="page://python-programming">Python</a> gets easier once you know what the interpreter is doing underneath.</p>`,
  }),
  subjectPage({
    id: "coa-isa",
    parentId: "coa",
    title: "Instruction Set Architecture",
    icon: "⚡",
    links: ["coa"],
    content: `<p>The contract between hardware and software.</p><h2>Key ideas</h2><ul><li>RISC vs. CISC design trade-offs</li><li>Instruction formats: R-type, I-type, J-type</li><li>Registers, addressing modes, and the program counter</li></ul>${taskList([
      { text: "Trace a load word instruction through the datapath" },
      { text: "Write a summary of RISC-V register conventions" },
    ])}<p>Part of <a href="page://coa">Computer Organization & Architecture</a>.</p>`,
  }),
  subjectPage({
    id: "coa-cache",
    parentId: "coa",
    title: "Cache & Memory Hierarchy",
    icon: "🗂️",
    links: ["coa", "os"],
    content: `<p>Why memory access speed dominates performance.</p><h2>Notes</h2><ul><li>Locality of reference: temporal and spatial</li><li>Direct-mapped vs. set-associative caches</li><li>Write policies: write-through vs. write-back</li></ul>${taskList([
      { text: "Compute hit/miss rates for a sample trace", checked: true },
      { text: "Derive average memory access time formulas" },
    ])}<p>The OS also manages memory — see <a href="page://os-virtual-memory">Virtual Memory</a> for the software side.</p>`,
  }),
  subjectPage({
    id: "coa-pipeline",
    parentId: "coa",
    title: "Pipelining & Hazards",
    icon: "🧠",
    links: ["coa"],
    content: `<p>Overlapping instruction execution to raise throughput.</p><h2>Hazard types</h2><ul><li>Structural hazards — resource conflicts</li><li>Data hazards — RAW, WAR, WAW</li><li>Control hazards — branches and jumps</li></ul><p>Fixes: forwarding, stalling, and branch prediction.</p>${taskList([
      { text: "Draw the 5-stage pipeline diagram with forwarding paths" },
    ])}<p>Back to <a href="page://coa">Computer Organization & Architecture</a>.</p>`,
  }),
  subjectPage({
    id: "discrete",
    title: "Discrete Structures",
    icon: "🧮",
    links: ["ml", "basics-of-software-engineering"],
    content: `<p>The math that computing is built on.</p><h2>Topics</h2><ul><li>Logic, proofs, and set theory</li><li>Combinatorics and counting</li><li>Graph theory and relations</li><li>Recurrence relations</li></ul><p>Graphs from this course map directly onto the workspace's <a href="page://home">graph view</a> ideas, and probability here underpins <a href="page://ml">Machine Learning</a>.</p>`,
  }),
  subjectPage({
    id: "discrete-graphs",
    parentId: "discrete",
    title: "Graph Theory",
    icon: "🔭",
    links: ["discrete", "coa"],
    content: `<p>Vertices, edges, and everything they model.</p><h2>Core concepts</h2><ul><li>Representations: adjacency list vs. matrix</li><li>Traversals: BFS and DFS</li><li>Shortest paths: Dijkstra's algorithm</li><li>Trees, spanning trees, and connectivity</li></ul>${taskList([
      { text: "Prove BFS finds shortest paths in unweighted graphs", checked: true },
      { text: "Practice Dijkstra on a 6-node example" },
    ])}<p>Connects back to <a href="page://discrete">Discrete Structures</a>; the same thinking appears in circuit design from <a href="page://coa">Computer Organization</a>.</p>`,
  }),
  subjectPage({
    id: "discrete-combinatorics",
    parentId: "discrete",
    title: "Combinatorics & Probability",
    icon: "📊",
    links: ["discrete", "ml"],
    content: `<p>Counting things, and what happens when you count randomly.</p><h2>Notes</h2><ul><li>Permutations, combinations, and the pigeonhole principle</li><li>Conditional probability and Bayes' theorem</li><li>Expected value and variance</li></ul>${taskList([
      { text: "Solve 10 practice problems on Bayes' theorem" },
    ])}<p>Probability is the backbone of <a href="page://ml">Machine Learning</a> — distributions and expectation show up everywhere in that course.</p>`,
  }),
  subjectPage({
    id: "ml",
    title: "Machine Learning",
    icon: "🤖",
    links: ["python-programming", "discrete"],
    content: `<p>Programs that improve with experience.</p><h2>Course map</h2><ul><li>Supervised, unsupervised, and reinforcement learning</li><li>Model evaluation and overfitting</li><li>Neural networks and deep learning</li></ul><p>Most assignments are in Python — keep <a href="page://python-programming">Python Programming</a> handy, and the probability background lives in <a href="page://discrete-combinatorics">Combinatorics & Probability</a>.</p>`,
  }),
  subjectPage({
    id: "ml-supervised",
    parentId: "ml",
    title: "Supervised Learning",
    icon: "🎯",
    links: ["ml"],
    content: `<p>Learning a mapping from labeled examples.</p><h2>Algorithms</h2><ul><li>Linear and logistic regression</li><li>Decision trees and random forests</li><li>Support vector machines</li><li>k-nearest neighbors</li></ul>${taskList([
      { text: "Implement linear regression from scratch in NumPy", checked: true },
      { text: "Compare bias-variance on the polynomial fit demo" },
    ])}<p>Part of <a href="page://ml">Machine Learning</a>.</p>`,
  }),
  subjectPage({
    id: "ml-neural",
    parentId: "ml",
    title: "Neural Networks",
    icon: "🧠",
    links: ["ml", "coa"],
    content: `<p>Stacked layers of learned transformations.</p><h2>Key ideas</h2><ul><li>Perceptrons and activation functions</li><li>Backpropagation and gradient descent</li><li>Regularization: dropout, weight decay</li></ul><p>Training networks is heavy on matrix math — from <a href="page://discrete">Discrete Structures</a> — and the GPU hardware story connects to <a href="page://coa-pipeline">Pipelining</a>.</p>${taskList([
      { text: "Derive backprop for a 2-layer network by hand" },
    ])}`,
  }),
  subjectPage({
    id: "python-programming",
    title: "Python Programming",
    icon: "🐍",
    links: ["ml", "basics-of-software-engineering"],
    content: `<p>Readable code, batteries included.</p><h2>Fundamentals</h2><ul><li>Variables, types, and control flow</li><li>Functions, modules, and packages</li><li>Comprehensions and generators</li><li>Classes and the object model</li></ul>${taskList([
      { text: "Rewrite a loop as a list comprehension" },
      { text: "Set up a virtualenv and install numpy + matplotlib", checked: true },
    ])}<p>Python is the main language for <a href="page://ml">Machine Learning</a>, and the engineering practices apply to any <a href="page://basics-of-software-engineering">software project</a>.</p>`,
  }),
  subjectPage({
    id: "python-data",
    parentId: "python-programming",
    title: "Data Structures in Python",
    icon: "🗂️",
    links: ["python-programming", "discrete"],
    content: `<p>Built-in types and how they behave.</p><h2>Notes</h2><ul><li>dict — hash tables, O(1) average lookup</li><li>list vs. tuple vs. set</li><li>collections: defaultdict, Counter, deque</li></ul>${taskList([
      { text: "Time list vs. deque pop(0) with timeit" },
    ])}<p>Big-O reasoning comes straight from <a href="page://discrete">Discrete Structures</a>. Parent: <a href="page://python-programming">Python Programming</a>.</p>`,
  }),
  subjectPage({
    id: "python-idioms",
    parentId: "python-programming",
    title: "Idiomatic Python",
    icon: "✨",
    links: ["python-programming"],
    content: `<p>Writing Python like a Pythonista.</p><h2>Style notes</h2><ul><li>The Zen of Python and PEP 8</li><li>Context managers and <code>with</code></li><li>unpacking, starred args, and f-strings</li><li><code>__enter__</code>/<code>__exit__</code> protocols</li></ul>${taskList([
      { text: "Refactor a script to use pathlib and f-strings" },
    ])}<p>Back to <a href="page://python-programming">Python Programming</a>.</p>`,
  }),
  subjectPage({
    id: "os",
    title: "Operating Systems",
    icon: "🖥️",
    links: ["coa", "python-programming"],
    content: `<p>The program that makes hardware usable: processes, memory, files, and concurrency.</p><h2>Big questions</h2><ul><li>What does the kernel actually do?</li><li>How does multitasking work?</li><li>Why can't two processes see each other's memory?</li></ul><p>OS concepts build directly on <a href="page://coa">Computer Organization & Architecture</a> — interrupts, caches, and the memory hierarchy.</p>${taskList([
      { text: "Explain the difference between a process and a thread" },
      { text: "Write a shell script that lists open file descriptors" },
    ])}`,
  }),
  subjectPage({
    id: "os-virtual-memory",
    parentId: "os",
    title: "Virtual Memory",
    icon: "🔒",
    links: ["os", "coa-cache"],
    content: `<p>Each process gets the illusion of its own private address space.</p><h2>Mechanisms</h2><ul><li>Paging and page tables</li><li>TLB as a cache for translations</li><li>Page replacement: FIFO, LRU, clock</li><li>Copy-on-write and fork()</li></ul>${taskList([
      { text: "Compute page table sizes for a 48-bit VA example" },
    ])}<p>The hardware side — TLBs and caching — is covered in <a href="page://coa-cache">Cache & Memory Hierarchy</a>. Parent: <a href="page://os">Operating Systems</a>.</p>`,
  }),
  subjectPage({
    id: "os-concurrency",
    parentId: "os",
    title: "Processes & Concurrency",
    icon: "⚡",
    links: ["os", "python-programming"],
    content: `<p>Doing many things at (almost) the same time.</p><h2>Notes</h2><ul><li>Process states and scheduling (round-robin, MLFQ)</li><li>Mutexes, semaphores, and deadlocks</li><li>Threads vs. processes; the GIL in Python</li></ul>${taskList([
      { text: "Reproduce a race condition and fix it with a lock", checked: true },
      { text: "Diagram the producer-consumer problem" },
    ])}<p>The GIL story ties into <a href="page://python-programming">Python Programming</a>. Parent: <a href="page://os">Operating Systems</a>.</p>`,
  }),
  subjectPage({
    id: "basics-of-software-engineering",
    title: "Basics of Software Engineering",
    icon: "🛠️",
    links: ["python-programming", "os"],
    content: `<p>Turning code that runs into software that lasts.</p><h2>Themes</h2><ul><li>Requirements, design, implementation, testing</li><li>Version control and code review</li><li>Agile vs. plan-driven processes</li></ul>${taskList([
      { text: "Write user stories for a small feature" },
      { text: "Practice a PR review on a teammate's branch" },
    ])}<p>Practices apply whatever the stack — see <a href="page://python-programming">Python Programming</a> for the language side.</p>`,
  }),
  subjectPage({
    id: "se-testing",
    parentId: "basics-of-software-engineering",
    title: "Testing & Quality",
    icon: "✅",
    links: ["basics-of-software-engineering"],
    content: `<p>Confidence in code comes from evidence.</p><h2>Notes</h2><ul><li>Unit, integration, and end-to-end tests</li><li>Test doubles: stubs, fakes, mocks</li><li>CI pipelines and coverage as a signal, not a goal</li></ul>${taskList([
      { text: "Write pytest tests for a small module", checked: true },
    ])}<p>Part of <a href="page://basics-of-software-engineering">Basics of Software Engineering</a>.</p>`,
  }),
  subjectPage({
    id: "se-design",
    parentId: "basics-of-software-engineering",
    title: "Design Patterns & Architecture",
    icon: "🧭",
    links: ["basics-of-software-engineering", "os"],
    content: `<p>Recurring solutions to recurring problems.</p><h2>Patterns to know</h2><ul><li>Creational: factory, singleton (and why to avoid it)</li><li>Structural: adapter, decorator, facade</li><li>Behavioral: observer, strategy</li></ul><p>Layering echoes how <a href="page://os">Operating Systems</a> separate kernel from user space — boundaries matter everywhere.</p>${taskList([
      { text: "Implement the observer pattern in Python" },
    ])}<p>Back to <a href="page://basics-of-software-engineering">Basics of Software Engineering</a>.</p>`,
  }),
  subjectPage({
    id: "db",
    title: "Database Systems",
    icon: "🗃️",
    links: ["os", "basics-of-software-engineering"],
    content: `<p>Reliable, queryable storage — the heart of most applications.</p><h2>Topics</h2><ul><li>Relational model and SQL</li><li>Normalization and constraints</li><li>Transactions and ACID</li><li>Indexing with B-trees</li></ul>${taskList([
      { text: "Write joins across three tables" },
      { text: "Explain isolation levels with an anomaly example" },
    ])}<p>Buffer pools reuse ideas from <a href="page://coa-cache">Cache & Memory Hierarchy</a>.</p>`,
  }),
  subjectPage({
    id: "db-sql",
    parentId: "db",
    title: "SQL Essentials",
    icon: "📝",
    links: ["db"],
    content: `<p>Declarative queries over tables.</p><h2>Notes</h2><ul><li>SELECT / FROM / WHERE / GROUP BY / HAVING</li><li>Joins: inner, left, right, full</li><li>Subqueries and window functions</li></ul>${taskList([
      { text: "Checkpoint: 20 practice queries on the sample schema", checked: true },
    ])}<p>Part of <a href="page://db">Database Systems</a>.</p>`,
  }),
  subjectPage({
    id: "db-transactions",
    parentId: "db",
    title: "Transactions & ACID",
    icon: "🔒",
    links: ["db", "os-concurrency"],
    content: `<p>Correctness under concurrency and crashes.</p><h2>Core ideas</h2><ul><li>Atomicity, consistency, isolation, durability</li><li>Two-phase locking and deadlocks</li><li>Write-ahead logging and recovery</li></ul><p>Locking overlaps with <a href="page://os-concurrency">Processes & Concurrency</a>. Parent: <a href="page://db">Database Systems</a>.</p>`,
  }),
  subjectPage({
    id: "networks",
    title: "Computer Networks",
    icon: "🌍",
    links: ["os", "coa"],
    content: `<p>Getting bytes from here to there, reliably.</p><h2>Layered view</h2><ul><li>Application: HTTP, DNS, TLS</li><li>Transport: TCP vs. UDP</li><li>Network: IP and routing</li><li>Link: Ethernet and Wi-Fi</li></ul>${taskList([
      { text: "Trace an HTTP request through the layers" },
    ])}<p>The end-to-end argument is a design principle shared with <a href="page://se-design">Design Patterns & Architecture</a>.</p>`,
  }),
  subjectPage({
    id: "networks-tcp",
    parentId: "networks",
    title: "TCP & Reliability",
    icon: "🔗",
    links: ["networks"],
    content: `<p>Reliable delivery over an unreliable network.</p><h2>Notes</h2><ul><li>Three-way handshake and teardown</li><li>Sequence numbers, ACKs, and retransmission</li><li>Congestion control: slow start, AIMD</li><li>Flow control with receive windows</li></ul>${taskList([
      { text: "Read a packet capture in Wireshark", checked: true },
    ])}<p>Part of <a href="page://networks">Computer Networks</a>.</p>`,
  }),
];
