import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import type { ReadCache, ReadCacheEntry } from "./board.js";

type Env = Record<string, string | undefined>;

const SAFE_NAME = /^[a-z0-9][a-z0-9-]*$/i;

/**
 * A project's board key as this computer keeps it: on a Mac the keychain item `sumilabu board <project>`, then the first
 * line of the file `~/.config/sumilabu-board/<project>` (or of the folder `SUMILABU_BOARD_KEY_DIR` names). `null` when
 * there is none. The key is returned and never printed.
 * @param project The project whose key to look for.
 * @param env The values to read. `process.env` unless given.
 * @returns The key, or `null`.
 * @example
 * ```ts no-run
 * import { savedBoardKey } from "@johnmorrisdotca/sumilabu-client/node";
 *
 * const token = savedBoardKey("my-app");
 * console.log(token ? "There is a key." : "There is no key.");
 * ```
 */
export function savedBoardKey(project: string, env: Env = process.env): string | null {
  if (!SAFE_NAME.test(project)) return null;
  if (process.platform === "darwin") {
    try {
      const key = execFileSync("security", ["find-generic-password", "-s", `sumilabu board ${project}`, "-w"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
      if (key) return key;
    } catch {
      // Not in the keychain: the file is asked next.
    }
  }
  try {
    const file = readFileSync(join(env.SUMILABU_BOARD_KEY_DIR?.trim() || join(homedir(), ".config", "sumilabu-board"), project), "utf8");
    return file.split("\n").map((line) => line.trim()).find(Boolean) ?? null;
  } catch {
    return null;
  }
}

/**
 * Keeps the board's answers in `~/.cache/sumilabu-board`, readable by you only, so that a command run again is answered
 * with a 304. `SUMILABU_BOARD_CACHE_DIR` names another folder and `SUMILABU_BOARD_CACHE=off` answers `null`: no cache.
 * @param env The values to read. `process.env` unless given.
 * @returns The cache, or `null` when it is turned off.
 * @example
 * ```ts
 * import { diskCache } from "@johnmorrisdotca/sumilabu-client/node";
 *
 * console.log(diskCache({ SUMILABU_BOARD_CACHE: "off" }));
 * ```
 */
export function diskCache(env: Env = process.env): ReadCache | null {
  if (env.SUMILABU_BOARD_CACHE?.trim().toLowerCase() === "off") return null;
  const root = env.SUMILABU_BOARD_CACHE_DIR?.trim() || join(env.XDG_CACHE_HOME?.trim() || join(homedir(), ".cache"), "sumilabu-board");
  const fileFor = (project: string, url: string) => join(root, project, `${createHash("sha256").update(url).digest("hex").slice(0, 32)}.json`);
  return {
    get(project, url) {
      if (!SAFE_NAME.test(project)) return null;
      try {
        const saved = JSON.parse(readFileSync(fileFor(project, url), "utf8")) as ReadCacheEntry & { url?: string };
        return saved.url === url && typeof saved.etag === "string" ? { etag: saved.etag, body: saved.body } : null;
      } catch {
        return null;
      }
    },
    put(project, url, entry) {
      if (!SAFE_NAME.test(project)) return;
      try {
        const file = fileFor(project, url);
        mkdirSync(join(root, project), { recursive: true, mode: 0o700 });
        writeFileSync(`${file}.${process.pid}`, JSON.stringify({ url, ...entry }), { mode: 0o600 });
        renameSync(`${file}.${process.pid}`, file);
      } catch {
        // A full or read-only disk: the answer is still used, only not kept.
      }
    },
  };
}
