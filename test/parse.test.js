import { test } from "node:test";
import assert from "node:assert/strict";
import { parseFrontmatter } from "../index.js";

test("parses standard frontmatter", () => {
  const input = "---\nname: foo\ndescription: bar baz\ntools: Read, Grep\nmodel: sonnet\n---\nBody here.\n";
  const { meta, body } = parseFrontmatter(input);
  assert.equal(meta.name, "foo");
  assert.equal(meta.description, "bar baz");
  assert.equal(meta.tools, "Read, Grep");
  assert.equal(meta.model, "sonnet");
  assert.equal(body.trim(), "Body here.");
});

test("returns empty meta when no frontmatter", () => {
  const input = "Just plain markdown.\n";
  const { meta, body } = parseFrontmatter(input);
  assert.deepEqual(meta, {});
  assert.equal(body, input);
});

test("strips quotes from quoted values", () => {
  const input = "---\ntools: \"*\"\ndescription: 'hello world'\n---\n";
  const { meta } = parseFrontmatter(input);
  assert.equal(meta.tools, "*");
  assert.equal(meta.description, "hello world");
});

test("ignores comments and blank lines", () => {
  const input = "---\n# this is a comment\n\nname: foo\n---\n";
  const { meta } = parseFrontmatter(input);
  assert.deepEqual(meta, { name: "foo" });
});

test("handles CRLF line endings", () => {
  const input = "---\r\nname: foo\r\n---\r\nbody\r\n";
  const { meta, body } = parseFrontmatter(input);
  assert.equal(meta.name, "foo");
  assert.equal(body.trim(), "body");
});

test("description containing colon keeps everything after first colon", () => {
  const input = "---\ndescription: Reviews code: full pipeline\n---\n";
  const { meta } = parseFrontmatter(input);
  assert.equal(meta.description, "Reviews code: full pipeline");
});
