import { test } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { scanDir, loadAgent } from "../index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURES = join(__dirname, "fixtures", "agents");

test("scanDir finds all .md files", async () => {
  const files = await scanDir(FIXTURES);
  const names = files.map((f) => f.name).sort();
  assert.deepEqual(names, [
    "basic",
    "explicit-id",
    "no-frontmatter",
    "no-tools",
    "with-bash",
  ]);
});

test("scanDir returns empty for missing directory", async () => {
  const files = await scanDir(join(FIXTURES, "does-not-exist"));
  assert.deepEqual(files, []);
});

test("loadAgent on basic fixture", async () => {
  const { name, config } = await loadAgent({
    name: "basic",
    path: join(FIXTURES, "basic.md"),
  });
  assert.equal(name, "basic");
  assert.equal(config.mode, "all");
  assert.equal(config.model, "anthropic/claude-sonnet-4-6");
  assert.equal(config.permission.edit, "deny");
  assert.match(config.prompt, /code reviewer/);
});

test("loadAgent on no-frontmatter still works", async () => {
  const { name, config } = await loadAgent({
    name: "no-frontmatter",
    path: join(FIXTURES, "no-frontmatter.md"),
  });
  assert.equal(name, "no-frontmatter");
  assert.equal(config.mode, "all");
  assert.equal(config.description, "");
  assert.match(config.prompt, /plain markdown/);
});
