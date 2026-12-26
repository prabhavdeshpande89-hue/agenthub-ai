// Public read-only actions shared by AgentHub AI through bridge/action-bridge.html.
// Runs in a hidden iframe on AgentHub AI's origin with NO access to the main app's
// localStorage keys, visitor logs, or API keys.

import { parseHocon } from "../runtime/hocon.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";

const SEED_CATALOG_URL = new URL("../seed-catalog.json", import.meta.url).href;

async function loadPublicCatalog() {
  try {
    const resp = await fetch(SEED_CATALOG_URL, { cache: "no-store", credentials: "omit" });
    if (!resp.ok) return [];
    const data = await resp.json();
    return Array.isArray(data?.agents) ? data.agents : [];
  } catch {
    return [];
  }
}

export function registerActions(actions) {
  actions.register({
    name: "get_hub_state",
    description: "Read public AgentHub AI catalog counts, spec profile, and runtime limits. Public read-only data.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["*"],
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: async () => {
      const agents = await loadPublicCatalog();
      return {
        platform: "AgentHub AI",
        specProfile: "MVP Profile 0.3",
        publicCatalogCount: agents.length,
        bridgeDeclaredCount: agents.filter((a) => a.sharesBridge).length,
        note: "Curated public catalog only; visitor-local registrations are never shared across origins.",
      };
    },
  });

  actions.register({
    name: "search_registry",
    description: "Search AgentHub AI's public curated catalog of Open Agentic Web networks. Read-only.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["*"],
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        query: {
          type: "string",
          maxLength: 120,
          description: "Optional keyword matching name, description, capability, or tag.",
        },
      },
    },
    execute: async (args) => {
      const agents = await loadPublicCatalog();
      const q = String(args.query || "").trim().toLowerCase();
      const matches = agents.filter((a) => {
        if (!q) return true;
        return (
          String(a.name || "").toLowerCase().includes(q) ||
          String(a.description || "").toLowerCase().includes(q) ||
          (a.capabilities || []).some((c) => String(c).toLowerCase().includes(q)) ||
          (a.tags || []).some((t) => String(t).toLowerCase().includes(q))
        );
      });
      return {
        totalMatches: matches.length,
        results: matches.slice(0, 10),
      };
    },
  });

  actions.register({
    name: "get_network_details",
    description: "Retrieve public metadata for one entry in AgentHub AI's curated catalog.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["*"],
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["identifier"],
      properties: {
        identifier: {
          type: "string",
          minLength: 1,
          maxLength: 120,
        },
      },
    },
    execute: async (args) => {
      const agents = await loadPublicCatalog();
      const needle = String(args.identifier || "").trim().toLowerCase();
      const match = agents.find(
        (a) =>
          String(a.id || "").toLowerCase() === needle ||
          String(a.networkName || "").toLowerCase() === needle ||
          String(a.name || "").toLowerCase() === needle,
      );
      if (!match) return { ok: false, reason: `No public catalog entry matching "${args.identifier}".` };
      return { ok: true, network: match };
    },
  });

  actions.register({
    name: "validate_spec",
    description: "Validate raw JSON or HOCON text against MVP Profile 0.3 structural rules using the official runtime parser.",
    effect: "read",
    availability: "bridge",
    callerOrigins: ["*"],
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["specText"],
      properties: {
        specText: {
          type: "string",
          maxLength: 40000,
        },
      },
    },
    execute: async (args) => {
      try {
        const parsed = parseHocon(String(args.specText || ""));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          return { ok: false, reason: "Top-level document must be an object." };
        }
        if (Array.isArray(parsed.tools)) {
          const res = validateNetwork(new AgentNetwork(parsed, "bridge_check"));
          return {
            ok: true,
            errors: res.errors || [],
            warnings: res.warnings || [],
            cliOnlyNote: "Run conformance/check_site.mjs for CORS, redirects, and P1–P6 browser checks.",
          };
        }
        if (Array.isArray(parsed.networks)) {
          const valid = parsed.networks.length > 0 && parsed.networks.every((n) => n?.name && n?.front_man && n?.hocon);
          return {
            ok: true,
            validManifestNetworks: valid,
            networkCount: parsed.networks.length,
          };
        }
        return { ok: false, reason: "Input must contain either networks[] (manifest) or tools[] (network)." };
      } catch (err) {
        return { ok: false, reason: `Parse/validation error: ${err.message}` };
      }
    },
  });
}
