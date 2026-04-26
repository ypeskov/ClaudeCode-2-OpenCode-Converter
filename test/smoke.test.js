import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { collectAgents, Plugin } from "../index.js";

test("collectAgents on a fake project dir returns expected agents", async () => {
  const projectRoot = join(tmpdir(), "cc-agents-smoke-" + Date.now());
  const agentsDir = join(projectRoot, ".claude", "agents");
  await mkdir(agentsDir, { recursive: true });
  await writeFile(
    join(agentsDir, "alpha.md"),
    "---\ndescription: alpha agent\ntools: Read, Bash\nmodel: sonnet\n---\nalpha body\n",
  );
  await writeFile(
    join(agentsDir, "beta.md"),
    "---\ndescription: beta agent\nmodel: inherit\n---\nbeta body\n",
  );

  try {
    const result = await collectAgents(projectRoot);
    const names = Object.keys(result).sort();
    assert.ok(names.includes("alpha"));
    assert.ok(names.includes("beta"));
    assert.equal(result.alpha.mode, "all");
    assert.equal(result.alpha.model, "anthropic/claude-sonnet-4-6");
    assert.equal(result.alpha.permission.bash, "allow");
    assert.equal(result.alpha.prompt, "alpha body");
    assert.equal(result.beta.model, undefined);
    assert.equal(result.beta.permission, undefined);
    assert.equal(result.beta.prompt, "beta body");
  } finally {
    await rm(projectRoot, { recursive: true, force: true });
  }
});

test("Plugin.config mutates config.agent in place", async () => {
  const projectRoot = join(tmpdir(), "cc-agents-mutate-" + Date.now());
  const agentsDir = join(projectRoot, ".claude", "agents");
  await mkdir(agentsDir, { recursive: true });
  await writeFile(
    join(agentsDir, "gamma.md"),
    "---\ndescription: gamma\n---\ngamma body\n",
  );

  try {
    const plugin = await Plugin({ directory: projectRoot });
    assert.equal(typeof plugin.config, "function");

    const config = { agent: { existing: { description: "do not touch" } } };
    const ret = await plugin.config(config);
    assert.equal(ret, undefined);
    assert.ok(config.agent.gamma);
    assert.equal(config.agent.gamma.prompt, "gamma body");
    assert.equal(config.agent.existing.description, "do not touch");
  } finally {
    await rm(projectRoot, { recursive: true, force: true });
  }
});

test("Plugin.config does not crash on empty config and missing CC dir", async () => {
  const plugin = await Plugin({ directory: "/nonexistent/path" });
  const config = {};
  await plugin.config(config);
  assert.ok(config.agent === undefined || typeof config.agent === "object");
});
