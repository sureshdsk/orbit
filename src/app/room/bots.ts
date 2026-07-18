import type { Attendee, JoinField, RoomConfig } from "../../shared/schema";
import { PET_SPECIES } from "../../shared/schema";

interface MockPerson {
  name: string;
  role: string;
  company: string;
  email: string;
  location: string;
  timezone: string;
  industry: string;
  focus: string;
  skills: string[];
  offering: string;
  goal: string;
  linkedin: string;
  github: string;
  website: string;
}

const PEOPLE: MockPerson[] = [
  {
    name: "Maya Chen",
    role: "Product Designer",
    company: "Northstar Labs",
    email: "maya.chen@northstarlabs.example",
    location: "San Francisco",
    timezone: "Pacific Time",
    industry: "Developer tools",
    focus: "Design systems",
    skills: ["Figma", "Prototyping", "Design systems"],
    offering: "Can review product flows and visual systems",
    goal: "Find a frontend partner for a demo sprint",
    linkedin: "maya-chen-product",
    github: "mayachen",
    website: "maya-chen.design",
  },
  {
    name: "Arjun Patel",
    role: "Founding Engineer",
    company: "SignalForge",
    email: "arjun@signalforge.example",
    location: "Bengaluru",
    timezone: "India Standard Time",
    industry: "Collaboration software",
    focus: "Realtime collaboration",
    skills: ["TypeScript", "WebSockets", "Cloudflare Workers"],
    offering: "Can pair on realtime architecture",
    goal: "Compare notes on WebSocket reliability",
    linkedin: "arjun-patel-engineering",
    github: "arjunpatel",
    website: "signalforge.dev",
  },
  {
    name: "Elena Rossi",
    role: "Community Lead",
    company: "Open Atlas",
    email: "elena@openatlas.example",
    location: "Berlin",
    timezone: "Central European Time",
    industry: "Open source",
    focus: "Developer events",
    skills: ["Community programs", "Workshops", "Content strategy"],
    offering: "Can help shape community launch plans",
    goal: "Meet teams running small-group workshops",
    linkedin: "elena-rossi-community",
    github: "elenarossi",
    website: "openatlas.community",
  },
  {
    name: "Noah Williams",
    role: "ML Engineer",
    company: "FieldKit AI",
    email: "noah@fieldkit.example",
    location: "Austin",
    timezone: "Central Time",
    industry: "Applied AI",
    focus: "Agent evaluation",
    skills: ["Python", "Evals", "RAG"],
    offering: "Can share an evaluation rubric",
    goal: "Trade ideas on practical eval workflows",
    linkedin: "noah-williams-ml",
    github: "noahw-ai",
    website: "fieldkit.ai",
  },
  {
    name: "Priya Nair",
    role: "Startup Founder",
    company: "CareLoop",
    email: "priya@careloop.example",
    location: "Mumbai",
    timezone: "India Standard Time",
    industry: "Healthcare operations",
    focus: "Health operations",
    skills: ["Customer discovery", "Healthcare ops", "Fundraising"],
    offering: "Can give feedback on early B2B pitches",
    goal: "Find design feedback for an onboarding flow",
    linkedin: "priya-nair-founder",
    github: "priyanair",
    website: "careloop.health",
  },
  {
    name: "Jon Bell",
    role: "Platform PM",
    company: "OrbitOps",
    email: "jon@orbitops.example",
    location: "Toronto",
    timezone: "Eastern Time",
    industry: "Cloud infrastructure",
    focus: "Cloud workflows",
    skills: ["Roadmapping", "Platform APIs", "Customer interviews"],
    offering: "Can pressure-test platform positioning",
    goal: "Talk to teams moving from prototypes to production",
    linkedin: "jon-bell-platform",
    github: "jonbell",
    website: "orbitops.io",
  },
  {
    name: "Fatima Alami",
    role: "Security Engineer",
    company: "LedgerWorks",
    email: "fatima@ledgerworks.example",
    location: "London",
    timezone: "Greenwich Mean Time",
    industry: "Fintech",
    focus: "AppSec reviews",
    skills: ["Threat modeling", "OAuth", "Secure code review"],
    offering: "Can help spot auth and data exposure risks",
    goal: "Swap lightweight security review checklists",
    linkedin: "fatima-alami-security",
    github: "fatalami",
    website: "ledgerworks.security",
  },
  {
    name: "Mateo Garcia",
    role: "Growth Marketer",
    company: "BrightDesk",
    email: "mateo@brightdesk.example",
    location: "Mexico City",
    timezone: "Central Time",
    industry: "SaaS",
    focus: "Launch campaigns",
    skills: ["Lifecycle email", "Positioning", "Analytics"],
    offering: "Can review landing pages and launch copy",
    goal: "Find examples of high-converting invite flows",
    linkedin: "mateo-garcia-growth",
    github: "mateogrowth",
    website: "brightdesk.app",
  },
  {
    name: "Ava Thompson",
    role: "UX Researcher",
    company: "Maple Studio",
    email: "ava@maplestudio.example",
    location: "Seattle",
    timezone: "Pacific Time",
    industry: "Product research",
    focus: "Remote interviews",
    skills: ["Interview guides", "Research synthesis", "Usability tests"],
    offering: "Can help write a five-question test script",
    goal: "Recruit users for a hallway usability test",
    linkedin: "ava-thompson-uxr",
    github: "avathompson",
    website: "maplestudio.research",
  },
  {
    name: "Kenji Sato",
    role: "Backend Engineer",
    company: "Kumo Stack",
    email: "kenji@kumostack.example",
    location: "Tokyo",
    timezone: "Japan Standard Time",
    industry: "Data platforms",
    focus: "Distributed storage",
    skills: ["Go", "SQLite", "Distributed systems"],
    offering: "Can help reason about storage tradeoffs",
    goal: "Discuss Durable Object data modeling",
    linkedin: "kenji-sato-backend",
    github: "kenjisato",
    website: "kumostack.dev",
  },
  {
    name: "Lina Haddad",
    role: "Partnerships Manager",
    company: "CivicGrid",
    email: "lina@civicgrid.example",
    location: "Dubai",
    timezone: "Gulf Standard Time",
    industry: "Govtech",
    focus: "Public-sector pilots",
    skills: ["Partnerships", "Pilots", "Procurement"],
    offering: "Can explain procurement pilot constraints",
    goal: "Meet builders with procurement experience",
    linkedin: "lina-haddad-partnerships",
    github: "linahaddad",
    website: "civicgrid.org",
  },
  {
    name: "Sam Okafor",
    role: "Data Analyst",
    company: "MarketPulse",
    email: "sam@marketpulse.example",
    location: "Lagos",
    timezone: "West Africa Time",
    industry: "Market research",
    focus: "User segmentation",
    skills: ["SQL", "Dashboards", "Cohort analysis"],
    offering: "Can help define useful activation metrics",
    goal: "Compare analytics setups for live communities",
    linkedin: "sam-okafor-data",
    github: "samokafor",
    website: "marketpulse.africa",
  },
  {
    name: "Iris Kim",
    role: "Design Engineer",
    company: "TinyFrame",
    email: "iris@tinyframe.example",
    location: "Seoul",
    timezone: "Korea Standard Time",
    industry: "Creative tooling",
    focus: "Motion systems",
    skills: ["React", "CSS animation", "Design engineering"],
    offering: "Can add motion polish to prototypes",
    goal: "Pair on polished UI prototypes",
    linkedin: "iris-kim-design-engineer",
    github: "iriskim",
    website: "tinyframe.studio",
  },
  {
    name: "Diego Morales",
    role: "DevRel Engineer",
    company: "Launchpad Cloud",
    email: "diego@launchpadcloud.example",
    location: "Madrid",
    timezone: "Central European Time",
    industry: "Cloud platforms",
    focus: "Sample apps",
    skills: ["Docs", "Demos", "Workshops"],
    offering: "Can turn rough code into teachable examples",
    goal: "Find maintainers for a workshop repo",
    linkedin: "diego-morales-devrel",
    github: "diegomorales",
    website: "launchpadcloud.dev",
  },
];

const COLORS = ["#0f380f", "#306230", "#8bac0f", "#9bbc0f"];

/** Deterministic pseudo-random in [0,1) from an integer seed (no Math.random,
 * so dev rooms are reproducible across reloads). */
function rand(seed: number): number {
  const x = Math.sin(seed * 999.19) * 43758.5453;
  return x - Math.floor(x);
}

function pick<T>(arr: readonly T[], seed: number): T {
  return arr[Math.floor(rand(seed) * arr.length)];
}

/** Fabricate a plausible answer for one field so filters have data to bite on. */
function fakeAnswer(field: JoinField, person: MockPerson, seed: number): string | string[] {
  if (field.options && field.options.length > 0) {
    if (field.type === "multiselect") {
      return pickMany(field.options, seed);
    }
    return pick(field.options, seed);
  }
  if (field.type === "url") return fakeUrl(field, person);
  return fakeText(field, person);
}

function pickMany(options: readonly string[], seed: number): string[] {
  const first = pick(options, seed);
  const second = pick(options, seed + 7);
  return [first, second].filter((v, i, a) => a.indexOf(v) === i);
}

function fakeUrl(field: JoinField, person: MockPerson): string {
  const key = fieldKey(field);
  if (key.includes("github")) return `https://github.com/${person.github}`;
  if (key.includes("website") || key.includes("portfolio")) return `https://${person.website}`;
  return `https://linkedin.com/in/${person.linkedin}`;
}

function fakeText(field: JoinField, person: MockPerson): string {
  const key = fieldKey(field);
  if (key.includes("email")) return person.email;
  if (key.includes("role") || key.includes("title")) return person.role;
  if (key.includes("company") || key.includes("org")) return person.company;
  if (key.includes("location") || key.includes("city")) return person.location;
  if (key.includes("time") || key.includes("zone")) return person.timezone;
  if (key.includes("industry") || key.includes("sector")) return person.industry;
  if (key.includes("skill") || key.includes("stack")) return person.skills.join(", ");
  if (key.includes("offer") || key.includes("help")) return person.offering;
  if (key.includes("interest") || key.includes("focus")) return person.focus;
  if (key.includes("goal") || key.includes("looking")) return person.goal;
  if (key.includes("bio") || key.includes("intro")) {
    return `${person.role} at ${person.company}, focused on ${person.focus.toLowerCase()}.`;
  }
  return `${person.focus} · ${person.location}`;
}

function fieldKey(field: JoinField): string {
  return `${field.key} ${field.label}`.toLowerCase();
}

/**
 * Build `count` fake attendees whose answers respect the room schema, so the
 * dev room is populated and filtering/clustering can be exercised in one tab.
 */
export function makeBots(config: RoomConfig, count = 14): Attendee[] {
  return Array.from({ length: count }, (_, i) => {
    const person = PEOPLE[i % PEOPLE.length];
    const answers: Record<string, string | string[]> = {};
    for (const field of config.joinSchema) {
      answers[field.key] = fakeAnswer(field, person, i * 31 + field.key.length);
    }
    return {
      id: `bot-${i}`,
      displayName: person.name,
      avatar: { species: pick(PET_SPECIES, i * 3), color: pick(COLORS, i * 5) },
      answers,
      joinedAt: i,
    } satisfies Attendee;
  });
}
