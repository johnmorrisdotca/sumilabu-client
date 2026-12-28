import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "vitest";

const standard = (await import(new URL("../scripts/check-standard.mjs", import.meta.url).href)) as { STANDARD_VERSION: string; standardProblems(root: string): string[] };

const RECORDED = { version: "2026-12-28", sha256: "92606382af40e00e2bc7066de3eea9b834cdf6882caa6e28d7f483fb122b8da4" };

test("the check is kazoku-ui's, byte for byte", () => {
  assert.equal(standard.STANDARD_VERSION, RECORDED.version);
  assert.equal(createHash("sha256").update(readFileSync("scripts/check-standard.mjs")).digest("hex"), RECORDED.sha256);
});

test("the package has every item of the list", () => {
  assert.deepEqual(standard.standardProblems("."), []);
});

test("the citation carries the package's version and keywords", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { version: string; keywords: string[] };
  const citation = readFileSync("CITATION.cff", "utf8");
  assert.match(citation, new RegExp(`^version: ${pkg.version.replaceAll(".", "\\.")}$`, "m"));
  assert.deepEqual([...(citation.split("keywords:")[1] ?? "").matchAll(/^ {2}- "(.+)"$/gm)].map(([, word]) => word), pkg.keywords);
});
