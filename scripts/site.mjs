// Builds the demo into ./site. The practice board is the tests' own, so nothing on the page talks to a server.
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

rmSync("site", { recursive: true, force: true });
mkdirSync("site");
for (const file of ["index.html", "demo.css"]) cpSync(`demo/${file}`, `site/${file}`);
await build({ entryPoints: ["demo/demo.ts"], bundle: true, format: "esm", target: "es2022", minify: true, charset: "utf8", outdir: "site", logLevel: "warning", define: { "process.env": "{}" } });
writeFileSync("site/.nojekyll", "");
