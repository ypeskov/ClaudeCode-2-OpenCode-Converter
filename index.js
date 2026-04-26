import { readdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, extname, join } from "node:path";

const MODEL_ALIASES = {
  sonnet: "anthropic/claude-sonnet-4-6",
  opus: "anthropic/claude-opus-4-7",
  haiku: "anthropic/claude-haiku-4-5",
};

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

export function parseFrontmatter(text) {
  const m = FRONTMATTER_RE.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta = parseSimpleYaml(m[1]);
  return { meta, body: m[2] || "" };
}

function parseSimpleYaml(src) {
  const out = {};
  for (const rawLine of src.split(/\r?\n/)) {
    const line = rawLine.replace(/\s+$/, "");
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (key) out[key] = value;
  }
  return out;
}

export function convert(meta, body) {
  /** @type {Record<string, any>} */
  const agent = {
    description: meta.description || "",
    mode: "all",
    prompt: (body || "").trim(),
  };

  const model = resolveModel(meta.model);
  if (model) agent.model = model;

  const toolConfig = toolsToConfig(meta.tools);
  if (toolConfig.tools) agent.tools = toolConfig.tools;
  if (toolConfig.permission) agent.permission = toolConfig.permission;

  return agent;
}

function resolveModel(raw) {
  if (!raw || raw === "inherit") return null;
  const trimmed = raw.trim();
  if (MODEL_ALIASES[trimmed]) return MODEL_ALIASES[trimmed];
  if (trimmed.includes("/")) return trimmed;
  if (trimmed.startsWith("claude-")) return "anthropic/" + trimmed;
  return trimmed;
}

const CC_TO_OC_TOOL = {
  Read: "read",
  Write: "write",
  Edit: "edit",
  Bash: "bash",
  Grep: "grep",
  Glob: "glob",
  WebFetch: "webfetch",
  WebSearch: "websearch",
  Task: "task",
  TodoWrite: "todowrite",
  NotebookEdit: "notebookedit",
};

function toolsToConfig(raw) {
  if (raw == null || raw === "") return { tools: null, permission: null };

  if (raw === "*") {
    return {
      tools: null,
      permission: { edit: "allow", bash: "allow", webfetch: "allow" },
    };
  }

  const listed = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const tools = {};
  for (const ccName of Object.keys(CC_TO_OC_TOOL)) {
    tools[CC_TO_OC_TOOL[ccName]] = listed.includes(ccName);
  }

  const permission = {
    edit: tools.edit || tools.write ? "allow" : "deny",
    bash: tools.bash ? "allow" : "deny",
    webfetch: tools.webfetch || tools.websearch ? "allow" : "deny",
  };

  return { tools, permission };
}

export async function scanDir(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (err) {
    if (err.code === "ENOENT") return [];
    throw err;
  }
  return entries
    .filter((e) => e.isFile() && extname(e.name) === ".md")
    .map((e) => ({
      name: basename(e.name, ".md"),
      path: join(dir, e.name),
    }));
}

export async function loadAgent(file) {
  const text = await readFile(file.path, "utf8");
  const { meta, body } = parseFrontmatter(text);
  return { name: file.name, config: convert(meta, body) };
}

export async function collectAgents(projectDir) {
  const userDir = join(homedir(), ".claude", "agents");
  const projectAgentDir = projectDir
    ? join(projectDir, ".claude", "agents")
    : null;

  const userFiles = await scanDir(userDir);
  const projectFiles = projectAgentDir ? await scanDir(projectAgentDir) : [];

  const byName = new Map();
  for (const f of userFiles) byName.set(f.name, f);
  for (const f of projectFiles) byName.set(f.name, f);

  const result = {};
  for (const file of byName.values()) {
    try {
      const { name, config } = await loadAgent(file);
      result[name] = config;
    } catch (err) {
      console.warn("[cc-agents] failed to load " + file.path + ": " + err.message);
    }
  }
  return result;
}

export const Plugin = async (input) => {
  const directory = input && input.directory;
  return {
    config: async (config) => {
      try {
        const ccAgents = await collectAgents(directory);
        const existing = config.agent || {};
        config.agent = { ...ccAgents, ...existing };
      } catch (err) {
        console.warn("[cc-agents] failed to load CC agents: " + err.message);
      }
    },
  };
};

export default Plugin;
