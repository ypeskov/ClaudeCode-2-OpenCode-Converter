# opencode-cc-agents

OpenCode plugin that loads Claude Code agents from `~/.claude/agents/` (and `<project>/.claude/agents/`) at startup, converting them in memory to OpenCode's agent schema. No files are written, no symlinks, no on-disk migration.

## Install

Copy `index.js` to your OpenCode plugins directory:

```sh
mkdir -p ~/.config/opencode/plugins
cp index.js ~/.config/opencode/plugins/cc-agents.mjs
```

The `.mjs` extension is important — without it OpenCode's Bun-based plugin loader can fail to resolve paths because `~/.config/opencode/plugins/` has no `package.json` declaring `"type": "module"`.

Restart OpenCode. Your CC agents will appear in the subagent list.

## What gets converted

| Claude Code field | OpenCode field | Notes |
| --- | --- | --- |
| filename `foo.md` | agent name `foo` | OC ignores the `name:` field, uses filename |
| `description: ...` | `description: ...` | passes through |
| markdown body after frontmatter | `prompt: ...` | system prompt for the subagent |
| `tools: Read, Grep, Bash` | `tools: { read: true, grep: true, bash: true, ... }` + `permission: { ... }` | see mapping below |
| `tools: "*"` | omit `tools`, allow all permissions | wildcard |
| `model: sonnet` / `opus` / `haiku` | `model: anthropic/claude-...` | hardcoded alias table |
| `model: inherit` | (omitted) | OC uses default subagent model |
| `model: claude-haiku-4-5` | `model: anthropic/claude-haiku-4-5` | bare claude-* gets `anthropic/` prefix |
| `model: provider/id` | passes through | already qualified |
| — | `mode: all` | always set; `subagent` would hide them from `/agents`, `all` makes them both selectable and delegatable |

### Tools → permission mapping

CC tool names map to OC `tools` keys 1:1 (lowercased): `Read`→`read`, `Edit`→`edit`, `Write`→`write`, `Bash`→`bash`, `Grep`→`grep`, `Glob`→`glob`, `WebFetch`→`webfetch`, `WebSearch`→`websearch`, `Task`→`task`, `TodoWrite`→`todowrite`, `NotebookEdit`→`notebookedit`. Listed CC tools become `true`, others `false`.

`permission` block is derived from the same list:

| CC tool present | OC permission |
| --- | --- |
| `Edit` or `Write` | `edit: allow` (else `deny`) |
| `Bash` | `bash: allow` (else `deny`) |
| `WebFetch` or `WebSearch` | `webfetch: allow` (else `deny`) |

If `tools` is missing entirely from frontmatter, neither `tools` nor `permission` is emitted — OC uses its own defaults.

## Precedence

Project-level `<cwd>/.claude/agents/*.md` overrides user-level `~/.claude/agents/*.md` by basename, mirroring Claude Code's own resolution.

OpenCode's own `~/.config/opencode/agent/*.md` files take precedence over anything this plugin returns — if you have `code-reviewer` in both places, the OC-native one wins. To replace a CC agent's converted form, drop a real OC agent with the same filename.

## Model alias table

Hardcoded in `index.js` (`MODEL_ALIASES`). Edit if you want different routing:

```js
const MODEL_ALIASES = {
  sonnet: "anthropic/claude-sonnet-4-6",
  opus:   "anthropic/claude-opus-4-7",
  haiku:  "anthropic/claude-haiku-4-5",
};
```

## What is NOT ported

- Slash commands from `.claude/commands/`
- Hooks
- Skills
- MCP servers configured in CC
- Hot-reload on file changes (restart OC to pick up new agents)
- Exact tool-by-tool permissions (CC's tool list and OC's permission keys are not 1:1)

## How it works

Uses the OpenCode plugin `config` hook (`@opencode-ai/plugin` `Hooks.config`), which receives the live config object and lets the plugin mutate `config.agent`. CC-derived agents are merged in such that any pre-existing OpenCode agent with the same name wins.

## Limitations

- Frontmatter parser is intentionally minimal — only `key: value` and quoted strings. Nested objects, multiline scalars (`|`, `>`) and YAML lists (`- item`) are not supported. Files using them will skip those fields.
- Restart OpenCode to pick up changes (no hot-reload).

## Tests

```sh
npm test
```

Runs 20 unit tests against fixtures in `test/fixtures/agents/`.

## License

MIT
