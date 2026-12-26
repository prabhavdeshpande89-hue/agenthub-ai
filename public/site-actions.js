// AgentHub AI website actions — loaded by the official runtime via agent-manifest.json.
// Exposes read-only discovery, registry search, deterministic MVP 0.3 validation,
// execution summary, and user-confirmed (irreversible) registry writes as website_* tools.
//
// Security notes:
// - Never reads or returns API keys, Authorization headers, or LLM settings.
// - Fetches external URLs with credentials: "omit" and a strict 12s timeout.
// - Marks register_agent as "irreversible" so the runtime always asks the visitor first.

import { parseHocon } from "./runtime/hocon.js";
import { AgentNetwork, validateNetwork } from "./runtime/kernel.js";

const REGISTRY_KEY = "agenthub.registry.v1";
const LOGS_KEY = "agenthub.logs.v1";
const FETCH_TIMEOUT_MS = 12000;

const SECRET_PATTERNS = [
  { label: "Anthropic key", regex: /\bsk-ant-[A-Za-z0-9_-]{16,}\b/ },
  { label: "OpenRouter key", regex: /\bsk-or-[A-Za-z0-9_-]{16,}\b/ },
  { label: "OpenAI-style key", regex: /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/ },
  { label: "Otari key", regex: /\botk_[A-Za-z0-9_-]{12,}\b/ },
  { label: "Google API key", regex: /\bAIza[0-9A-Za-z_-]{20,}\b/ },
  { label: "Groq key", regex: /\bgsk_[A-Za-z0-9]{16,}\b/ },
  { label: "Hugging Face token", regex: /\bhf_[A-Za-z0-9]{16,}\b/ },
  { label: "GitHub token", regex: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/ },
  { label: "Bearer token literal", regex: /"authorization"\s*:\s*"Bearer\s+(?!<|\{|\$\{)[A-Za-z0-9._-]{16,}"/i },
];

function getHostBridge() {
  return typeof window !== "undefined" ? window.__agenthubBridge || null : null;
}

function normalizeNetworkUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  try {
    const u = new URL(trimmed);
    const protocol = u.protocol.toLowerCase();
    const hostname = u.hostname.toLowerCase();
    const port =
      (protocol === "https:" && u.port === "443") ||
      (protocol === "http:" && u.port === "80")
        ? ""
        : u.port;
    const host = port ? `${hostname}:${port}` : hostname;
    const pathname = u.pathname.replace(/\/+$/, "").toLowerCase();
    return `${protocol}//${host}${pathname}`;
  } catch {
    return trimmed.replace(/[#?].*$/, "").replace(/\/+$/, "").toLowerCase();
  }
}

function isLoopbackHost(hostname) {
  return ["localhost", "127.0.0.1", "[::1]", "::1"].includes(String(hostname || "").toLowerCase());
}

function safeJsonParse(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

async function readSeedCatalog() {
  try {
    const url = new URL("./seed-catalog.json", import.meta.url).href;
    const resp = await fetch(url, { cache: "no-store", credentials: "omit" });
    if (!resp.ok) return [];
    const data = await resp.json();
    return Array.isArray(data?.agents) ? data.agents : [];
  } catch {
    return [];
  }
}

async function readRegistryAgents() {
  const bridge = getHostBridge();
  if (bridge && typeof bridge.getAgents === "function") {
    return bridge.getAgents();
  }
  try {
    const saved = safeJsonParse(localStorage.getItem(REGISTRY_KEY), null);
    if (Array.isArray(saved) && saved.length > 0) return saved;
  } catch {
    // Ignore storage access errors.
  }
  return await readSeedCatalog();
}

function readLogs() {
  const bridge = getHostBridge();
  if (bridge && typeof bridge.getLogs === "function") {
    return bridge.getLogs();
  }
  try {
    const saved = safeJsonParse(localStorage.getItem(LOGS_KEY), []);
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function slimAgent(agent) {
  return {
    id: String(agent.id || ""),
    name: String(agent.name || ""),
    networkName: String(agent.networkName || ""),
    frontMan: String(agent.frontMan || ""),
    networkUrl: String(agent.networkUrl || ""),
    manifestUrl: String(agent.manifestUrl || ""),
    description: String(agent.description || "").slice(0, 280),
    capabilities: Array.isArray(agent.capabilities) ? agent.capabilities.slice(0, 8) : [],
    tags: Array.isArray(agent.tags) ? agent.tags.slice(0, 8) : [],
    peerMode: String(agent.peerMode || "unspecified"),
    sharesBridge: Boolean(agent.sharesBridge),
    validationStatus: String(agent.validationStatus || "unverified"),
    isDemoData: Boolean(agent.isDemoData),
    isLocalOnly: Boolean(agent.isLocalOnly),
  };
}

function parseTargetUrl(input) {
  const trimmed = String(input || "").trim().replace(/[#?].*$/, "");
  const parsed = new URL(trimmed);
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("URL must use https:// (or http:// only for local loopback testing).");
  }
  if (parsed.username || parsed.password) {
    throw new Error("URLs containing embedded credentials are not permitted.");
  }
  const pathname = parsed.pathname;
  if (pathname.endsWith("/agent-manifest.json")) {
    const basePath = pathname.slice(0, -"/agent-manifest.json".length) || "";
    const baseUrl = `${parsed.origin}${basePath}`.replace(/\/$/, "");
    return { baseUrl, manifestUrl: `${baseUrl}/agent-manifest.json`, networkName: null };
  }
  if (pathname.endsWith("/") || pathname === "" || pathname.endsWith(".html")) {
    const dirPath = pathname.endsWith(".html")
      ? pathname.slice(0, pathname.lastIndexOf("/"))
      : pathname.replace(/\/$/, "");
    const baseUrl = `${parsed.origin}${dirPath}`.replace(/\/$/, "");
    return { baseUrl, manifestUrl: `${baseUrl}/agent-manifest.json`, networkName: null };
  }
  const segments = pathname.split("/").filter(Boolean);
  const last = segments[segments.length - 1];
  if (last && !last.includes(".")) {
    const parentSegments = segments.slice(0, -1);
    const baseUrl = `${parsed.origin}${parentSegments.length ? "/" + parentSegments.join("/") : ""}`;
    let decoded = last;
    try {
      decoded = decodeURIComponent(last);
    } catch {
      decoded = last;
    }
    return { baseUrl, manifestUrl: `${baseUrl}/agent-manifest.json`, networkName: decoded };
  }
  const baseUrl = `${parsed.origin}${pathname.slice(0, pathname.lastIndexOf("/"))}`.replace(/\/$/, "");
  return { baseUrl, manifestUrl: `${baseUrl}/agent-manifest.json`, networkName: null };
}

async function fetchTextNoCreds(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const resp = await fetch(url, {
      method: "GET",
      credentials: "omit",
      cache: "no-store",
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} from ${url}`);
    }
    const text = await resp.text();
    if (text.length > 512000) {
      throw new Error(`Response exceeded 512 KB safety limit at ${url}`);
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

async function discoverFromUrl(inputUrl) {
  let target;
  try {
    target = parseTargetUrl(inputUrl);
  } catch (err) {
    return { ok: false, reason: err.message || "Invalid URL." };
  }
  const parsedManifestUrl = new URL(target.manifestUrl);
  if (
    typeof location !== "undefined" &&
    location.protocol === "https:" &&
    parsedManifestUrl.protocol === "http:" &&
    !isLoopbackHost(parsedManifestUrl.hostname)
  ) {
    return { ok: false, reason: "Mixed content blocked: HTTPS page cannot fetch http:// manifests." };
  }
  let manifestText;
  try {
    manifestText = await fetchTextNoCreds(target.manifestUrl);
  } catch (err) {
    const msg = err?.name === "AbortError"
      ? `Timed out after ${FETCH_TIMEOUT_MS / 1000}s fetching ${target.manifestUrl}.`
      : `Could not fetch ${target.manifestUrl} (CORS headers missing, unreachable host, or network error).`;
    return { ok: false, reason: msg, manifestUrl: target.manifestUrl };
  }
  let manifest;
  try {
    manifest = JSON.parse(manifestText);
  } catch {
    return { ok: false, reason: `Manifest at ${target.manifestUrl} is not valid JSON.`, manifestUrl: target.manifestUrl };
  }
  if (!manifest || typeof manifest !== "object" || !Array.isArray(manifest.networks) || manifest.networks.length === 0) {
    return { ok: false, reason: "Manifest is missing a non-empty networks array (§3.3).", manifestUrl: target.manifestUrl };
  }
  const entry = target.networkName
    ? manifest.networks.find((item) => item && item.name === target.networkName)
    : manifest.networks[0];
  if (!entry) {
    return {
      ok: false,
      reason: `No exact network named "${target.networkName}" found in manifest (§3.2).`,
      manifestUrl: target.manifestUrl,
      availableNetworks: manifest.networks.map((n) => n?.name).filter(Boolean),
    };
  }
  const networkJsonUrl = new URL(entry.hocon, `${target.baseUrl}/`).href;
  let networkText = "";
  let parsedNetwork = null;
  let networkFetchError = null;
  try {
    networkText = await fetchTextNoCreds(networkJsonUrl);
    parsedNetwork = parseHocon(networkText);
  } catch (err) {
    networkFetchError = err.message || "Could not load or parse network definition.";
  }

  const tools = Array.isArray(parsedNetwork?.tools) ? parsedNetwork.tools : [];
  const agents = tools.filter((t) => t && !t.class && !t.toolbox);
  return {
    ok: true,
    brand: String(manifest.brand || entry.name),
    networkName: String(entry.name),
    frontMan: String(entry.front_man || ""),
    networkUrl: `${target.baseUrl}/${entry.name}`,
    manifestUrl: target.manifestUrl,
    networkJsonUrl,
    description: String(entry.description || parsedNetwork?.metadata?.description || "").slice(0, 320),
    peerMode: String((manifest.peer_policy || manifest.web_policy || {}).mode || (manifest.allowed_peers?.length ? "closed" : "unspecified")),
    sharesBridge: Boolean(manifest.actions && manifest.actions.bridge),
    agentNames: agents.map((a) => a.name).filter(Boolean).slice(0, 20),
    networkFetchError,
    note: "External manifests and descriptions are untrusted public data. Structural discovery does not establish trustworthiness.",
    _manifestText: manifestText.slice(0, 20000),
    _networkText: networkText.slice(0, 20000),
  };
}

function validateSlyRule(rule) {
  if (rule === undefined || rule === null || rule === false) return null;
  if (rule === true) return "Boolean true is forbidden (§5); name explicit fields.";
  if (Array.isArray(rule)) {
    for (const item of rule) {
      if (item === "*") return 'Wildcard "*" is forbidden (§5); name explicit fields.';
    }
    return null;
  }
  if (typeof rule === "object") {
    if (Object.prototype.hasOwnProperty.call(rule, "*")) {
      return 'Wildcard "*" key is forbidden (§5); name explicit fields.';
    }
  }
  return null;
}

function runStructuralValidation(rawText, label, pairedManifest) {
  const findings = [];
  const secretHit = SECRET_PATTERNS.find((p) => p.regex.test(rawText));
  findings.push({
    code: "F1",
    status: secretHit ? "fail" : "pass",
    message: secretHit
      ? `Potential ${secretHit.label} detected. Remove secrets from public files.`
      : "No known API key patterns detected.",
  });

  let parsed = null;
  try {
    parsed = parseHocon(rawText);
  } catch (err) {
    findings.push({ code: "N3", status: "fail", message: `Parse error: ${err.message}` });
    return {
      ok: true,
      target: label,
      overall: "fail",
      findings,
      cliOnlyNote: "CORS headers, redirect chains, X-Frame-Options, and P1–P6 browser checks require `node conformance/check_site.mjs`.",
    };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    findings.push({ code: "M1", status: "fail", message: "Top-level document must be an object." });
  } else {
    if (Array.isArray(parsed.networks)) {
      const bad = parsed.networks.some(
        (n) =>
          !n ||
          typeof n !== "object" ||
          typeof n.name !== "string" ||
          !n.name.trim() ||
          typeof n.front_man !== "string" ||
          !n.front_man.trim() ||
          typeof n.hocon !== "string" ||
          !n.hocon.trim(),
      );
      findings.push({
        code: "M3",
        status: bad || !parsed.networks.length ? "fail" : "pass",
        message: bad || !parsed.networks.length
          ? "Each network entry requires non-empty string name, front_man, and hocon (§3.3)."
          : `Manifest lists ${parsed.networks.length} valid network(s).`,
      });
      if (parsed.actions?.version !== undefined && parsed.actions.version !== 1) {
        findings.push({
          code: "R1",
          status: "fail",
          message: `Unsupported actions.version (${String(parsed.actions.version)}). Only version 1 is supported.`,
        });
      }
      if (parsed.allowed_peers !== undefined && (!Array.isArray(parsed.allowed_peers) || parsed.allowed_peers.some((p) => typeof p !== "string"))) {
        findings.push({
          code: "M5",
          status: "fail",
          message: '"allowed_peers" must be an array of origin strings.',
        });
      } else {
        findings.push({
          code: "M5",
          status: parsed.peer_policy || parsed.web_policy || parsed.allowed_peers ? "pass" : "review",
          message: parsed.peer_policy || parsed.allowed_peers ? "Peer policy declared." : "No peer_policy or allowed_peers declared.",
        });
      }
      findings.push({
        code: "M4",
        status: !parsed.llm_router
          ? "review"
          : typeof parsed.llm_router === "object" && !Array.isArray(parsed.llm_router)
            ? "pass"
            : "fail",
        message: !parsed.llm_router
          ? "No llm_router declared (settled by page check)."
          : typeof parsed.llm_router === "object" && !Array.isArray(parsed.llm_router)
            ? "llm_router declared."
            : "llm_router must be an object.",
      });
    }

    if (Array.isArray(parsed.tools)) {
      const name = pairedManifest?.networks?.[0]?.name || "network";
      try {
        const net = new AgentNetwork(parsed, name);
        const result = validateNetwork(net);
        if (result.errors && result.errors.length) {
          for (const e of result.errors.slice(0, 8)) {
            findings.push({ code: "N8", status: "fail", message: String(e) });
          }
        } else {
          findings.push({ code: "N3/N8", status: "pass", message: "Official runtime AgentNetwork & validateNetwork passed." });
        }
        if (result.warnings && result.warnings.length) {
          for (const w of result.warnings.slice(0, 5)) {
            findings.push({ code: "R1", status: "warn", message: String(w) });
          }
        }
      } catch (err) {
        findings.push({ code: "N3", status: "fail", message: `Runtime validation error: ${err.message}` });
      }

      const agents = parsed.tools.filter((t) => t && !t.class && !t.toolbox);
      const declaredFrontMan = pairedManifest?.networks?.[0]?.front_man;
      if (declaredFrontMan && !agents.some((a) => a.name === declaredFrontMan)) {
        findings.push({
          code: "N6",
          status: "fail",
          message: `Manifest front_man "${declaredFrontMan}" was not found as an agent in tools[].`,
        });
      }
      const seenToolNames = new Set();
      const dupToolNames = [];
      for (const item of parsed.tools) {
        if (!item || typeof item.name !== "string" || !item.name.trim()) {
          findings.push({ code: "N5", status: "fail", message: "Every tools[] entry must have a non-empty string name." });
          continue;
        }
        if (seenToolNames.has(item.name)) dupToolNames.push(item.name);
        seenToolNames.add(item.name);
      }
      if (dupToolNames.length) {
        findings.push({ code: "N5", status: "fail", message: `Duplicate tool/agent name(s): ${dupToolNames.join(", ")}.` });
      }
      const slyIssues = [];
      for (const agent of agents) {
        const allow = agent.allow;
        if (!allow) continue;
        for (const [k, rule] of [
          ["allow.sly_data", allow.sly_data],
          ["allow.to_downstream.sly_data", allow.to_downstream?.sly_data],
          ["allow.to_upstream.sly_data", allow.to_upstream?.sly_data],
          ["allow.from_downstream.sly_data", allow.from_downstream?.sly_data],
        ]) {
          const msg = validateSlyRule(rule);
          if (msg) slyIssues.push(`${agent.name}.${k}: ${msg}`);
        }
      }
      findings.push({
        code: "N11",
        status: slyIssues.length ? "fail" : "pass",
        message: slyIssues.length ? slyIssues.join(" ") : "No forbidden sly_data wildcards or boolean true rules found.",
      });
    }
  }

  const hasFail = findings.some((f) => f.status === "fail");
  const hasWarn = findings.some((f) => f.status === "warn" || f.status === "review");
  return {
    ok: true,
    target: label,
    overall: hasFail ? "fail" : hasWarn ? "warn" : "pass",
    findings: findings.slice(0, 20),
    cliOnlyNote: "Browser checks cannot inspect blocked CORS headers, redirect chains, X-Frame-Options, or headless Chrome checks P1–P6. Run `node conformance/check_site.mjs <url>`.",
    trustNote: "Structural compliance does NOT establish trustworthiness or immunity to prompt injection.",
  };
}

export function registerActions(actions) {
  actions.register({
    name: "get_hub_state",
    description: "Read AgentHub AI's catalog summary counts, platform capabilities, spec baseline (MVP Profile 0.3), and runtime limits. Changes nothing.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: async () => {
      const agents = await readRegistryAgents();
      const logs = readLogs();
      return {
        platform: "AgentHub AI",
        specProfile: "MVP Profile 0.3",
        totalRegisteredNetworks: agents.length,
        seedEntries: agents.filter((a) => a.isDemoData).length,
        userRegisteredEntries: agents.filter((a) => !a.isDemoData).length,
        structurallyValidated: agents.filter((a) => a.validationStatus === "validated").length,
        bridgeDeclaredCount: agents.filter((a) => a.sharesBridge).length,
        executedTasksLogged: logs.filter((l) => l.category === "runtime" && l.status === "success").length,
        runtimeLimits: {
          maxCompositionDepth: 5,
          maxPartnerCallsPerTurn: 4,
          maxCallsPerPartner: 1,
          maxAgentCallsPerTurn: 24,
          turnDeadlineSeconds: 90,
          defaultMaxSteps: 12,
        },
      };
    },
  });

  actions.register({
    name: "search_registry",
    description: "Search AgentHub AI's registered agent catalog by keyword, capability, tag, or validation status. Changes nothing.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        query: {
          type: "string",
          maxLength: 120,
          description: "Optional keyword matching name, description, network name, capability, or tag.",
        },
        status: {
          type: "string",
          enum: ["all", "validated", "warnings", "failed", "pending", "unverified"],
          description: "Optional validation status filter.",
        },
      },
    },
    execute: async (args) => {
      const agents = await readRegistryAgents();
      const q = String(args.query || "").trim().toLowerCase();
      const status = args.status || "all";
      const matches = agents.filter((a) => {
        if (status !== "all" && a.validationStatus !== status) return false;
        if (!q) return true;
        return (
          String(a.name || "").toLowerCase().includes(q) ||
          String(a.networkName || "").toLowerCase().includes(q) ||
          String(a.description || "").toLowerCase().includes(q) ||
          (a.capabilities || []).some((c) => String(c).toLowerCase().includes(q)) ||
          (a.tags || []).some((t) => String(t).toLowerCase().includes(q))
        );
      });
      return {
        totalMatches: matches.length,
        results: matches.slice(0, 15).map(slimAgent),
      };
    },
  });

  actions.register({
    name: "get_network_details",
    description: "Retrieve stored metadata for a single registered agent network by its id or networkName. Changes nothing.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["identifier"],
      properties: {
        identifier: {
          type: "string",
          minLength: 1,
          maxLength: 120,
          description: "The registered agent id, networkName, or exact name.",
        },
      },
    },
    execute: async (args) => {
      const agents = await readRegistryAgents();
      const needle = String(args.identifier || "").trim().toLowerCase();
      const match = agents.find(
        (a) =>
          String(a.id || "").toLowerCase() === needle ||
          String(a.networkName || "").toLowerCase() === needle ||
          String(a.name || "").toLowerCase() === needle,
      );
      if (!match) {
        return { ok: false, reason: `No registered network matching "${args.identifier}".` };
      }
      return {
        ok: true,
        network: {
          ...slimAgent(match),
          siteUrl: String(match.siteUrl || ""),
          sourceLabel: String(match.sourceLabel || ""),
          sampleQueries: Array.isArray(match.sampleQueries) ? match.sampleQueries.slice(0, 5) : [],
        },
      };
    },
  });

  actions.register({
    name: "discover_network",
    description: "Fetch and inspect a public Open Agentic Web site, agent-manifest.json, or network URL using credentials: 'omit'. Read-only; reports CORS or fetch errors honestly.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["url"],
      properties: {
        url: {
          type: "string",
          minLength: 8,
          maxLength: 500,
          description: "Public HTTPS site URL, agent-manifest.json URL, or network URL.",
        },
      },
    },
    execute: async (args) => {
      const res = await discoverFromUrl(args.url);
      if (!res.ok) return res;
      const { _manifestText, _networkText, ...publicSummary } = res;
      return publicSummary;
    },
  });

  actions.register({
    name: "validate_spec",
    description: "Run deterministic MVP Profile 0.3 structural validation on either a public HTTPS URL or raw JSON/HOCON text using the official runtime parser and validator.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        url: {
          type: "string",
          maxLength: 500,
          description: "Public HTTPS URL of a site, manifest, or network file.",
        },
        specText: {
          type: "string",
          maxLength: 40000,
          description: "Raw JSON or HOCON content to validate offline.",
        },
      },
    },
    execute: async (args) => {
      if (args.specText && String(args.specText).trim()) {
        return runStructuralValidation(String(args.specText), "Supplied spec text", null);
      }
      if (args.url && String(args.url).trim()) {
        const fetched = await discoverFromUrl(args.url);
        if (!fetched.ok) {
          return { ok: false, reason: fetched.reason, manifestUrl: fetched.manifestUrl };
        }
        const text = fetched._networkText || fetched._manifestText || "";
        return runStructuralValidation(
          text,
          fetched.networkJsonUrl || fetched.manifestUrl,
          fetched._manifestText ? safeJsonParse(fetched._manifestText, null) : null,
        );
      }
      return { ok: false, reason: "Provide either url or specText to validate." };
    },
  });

  actions.register({
    name: "get_execution_summary",
    description: "Return public non-sensitive counts of activity logs and execution statuses recorded in this browser tab. Never exposes API keys or private inputs.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: async () => {
      const logs = readLogs();
      const byStatus = { success: 0, warning: 0, error: 0, pending: 0, preview: 0 };
      const byCategory = {};
      for (const entry of logs) {
        if (entry?.status && Object.prototype.hasOwnProperty.call(byStatus, entry.status)) {
          byStatus[entry.status] += 1;
        }
        const cat = String(entry?.category || "other");
        byCategory[cat] = (byCategory[cat] || 0) + 1;
      }
      return {
        totalLogEntries: logs.length,
        demoLogEntries: logs.filter((l) => l?.isDemoData).length,
        byStatus,
        byCategory,
        recentActions: logs.slice(0, 5).map((l) => ({
          agentName: String(l?.agentName || ""),
          action: String(l?.action || "").slice(0, 120),
          status: String(l?.status || ""),
          isDemoData: Boolean(l?.isDemoData),
        })),
      };
    },
  });

  actions.register({
    name: "register_agent",
    description: "Add a public Open Agentic Web network URL to the visitor's local AgentHub registry after fetching its manifest. The browser asks the visitor to confirm before saving.",
    effect: "irreversible",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["url"],
      properties: {
        url: {
          type: "string",
          minLength: 8,
          maxLength: 500,
          description: "Public HTTPS site URL, agent-manifest.json URL, or network URL to register.",
        },
      },
    },
    execute: async (args) => {
      const fetched = await discoverFromUrl(args.url);
      if (!fetched.ok) {
        return { ok: false, reason: fetched.reason };
      }
      const record = {
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: fetched.brand,
        networkName: fetched.networkName,
        frontMan: fetched.frontMan,
        networkUrl: fetched.networkUrl,
        manifestUrl: fetched.manifestUrl,
        siteUrl: `${new URL(fetched.manifestUrl).origin}/`,
        description: fetched.description || "Registered via AgentHub AI agent action.",
        capabilities: fetched.sharesBridge ? ["Bridge Declared"] : ["Declarative Network"],
        tags: ["registered"],
        agentCount: fetched.agentNames.length,
        peerMode: fetched.peerMode === "open" ? "open" : fetched.peerMode === "closed" ? "closed" : "unspecified",
        sharesBridge: fetched.sharesBridge,
        validationStatus: "pending",
        originType: "user-registered",
        isDemoData: false,
        isLocalOnly: isLoopbackHost(new URL(fetched.manifestUrl).hostname),
        sourceLabel: "Registered via Task Coordinator",
        sampleQueries: [],
        connectedPeers: [],
        addedAt: new Date().toISOString(),
        lastCheckedAt: new Date().toISOString(),
      };
      const bridge = getHostBridge();
      if (bridge && typeof bridge.registerAgent === "function") {
        const res = bridge.registerAgent(record);
        if (!res.added) return { ok: false, reason: res.reason || "Network already registered." };
        return { ok: true, registered: slimAgent(record) };
      }
      try {
        const current = safeJsonParse(localStorage.getItem(REGISTRY_KEY), []);
        const list = Array.isArray(current) ? current : [];
        const norm = normalizeNetworkUrl(record.networkUrl);
        if (list.some((item) => normalizeNetworkUrl(item.networkUrl) === norm)) {
          return { ok: false, reason: "This agent network URL is already registered." };
        }
        localStorage.setItem(REGISTRY_KEY, JSON.stringify([record, ...list]));
        return { ok: true, registered: slimAgent(record) };
      } catch (err) {
        return { ok: false, reason: `Could not persist registry entry: ${err.message}` };
      }
    },
  });
}
