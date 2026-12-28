// Builds the demo into ./site. The practice board is the tests' own, so nothing on the page talks to a server.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { FAMILY_SCRIPT, familyFooter, familyHeader, withFamilyTabs } from "@johnmorrisdotca/kazoku-ui/family-template";
import { build } from "esbuild";

rmSync("site", { recursive: true, force: true });
mkdirSync("site");
const id = "sumilabu-client";
const cards = "cards/";
const { credits } = JSON.parse(readFileSync("docs/site.json", "utf8"));
const header = familyHeader({ id, links: [{ href: "docs/", say: "docs" }, { href: "api.html", say: "api" }] })
  .replace("#the-name", "#readme");
const footer = familyFooter({ id, credits: credits.en, creditsJa: credits.ja, creditsHref: credits.href, cards });
const page = readFileSync("demo/index.html", "utf8")
  .replace("<!--family:header-->", () => header)
  .replace("<!--family:footer-->", () => footer)
  .replace("<!--family:script-->", () => `<script>${FAMILY_SCRIPT}</script>`);
writeFileSync("site/index.html", withFamilyTabs(page, { id, cards, docs: "docs/", api: "api.html" }));
cpSync("demo/demo.css", "site/demo.css");
cpSync("demo/cards", "site/cards", { recursive: true });
await build({ entryPoints: ["demo/demo.ts"], bundle: true, format: "esm", target: "es2022", minify: true, charset: "utf8", outdir: "site", logLevel: "warning", define: { "process.env": "{}" } });
writeFileSync("site/.nojekyll", "");
