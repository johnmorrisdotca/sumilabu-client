import { mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { diskCache, savedBoardKey } from "../src/node.js";

const folder = () => mkdtempSync(join(tmpdir(), "sumilabu-client-test-"));
const BOARD = "no-such-board-for-tests";

test("a key is the first line of the project's file", () => {
  const SUMILABU_BOARD_KEY_DIR = folder();
  writeFileSync(join(SUMILABU_BOARD_KEY_DIR, BOARD), "\n  the-key  \r\nsomething else\n");
  expect(savedBoardKey(BOARD, { SUMILABU_BOARD_KEY_DIR })).toBe("the-key");
  expect(savedBoardKey("no-such-board-either", { SUMILABU_BOARD_KEY_DIR })).toBeNull();
  expect(savedBoardKey(`../${BOARD}`, { SUMILABU_BOARD_KEY_DIR })).toBeNull();
});

test("answers are kept where only you can read them", () => {
  const SUMILABU_BOARD_CACHE_DIR = join(folder(), "cache");
  const cache = diskCache({ SUMILABU_BOARD_CACHE_DIR });
  const url = "https://api.sumilabu.com/api/v1/projects/demo/tickets";
  expect(cache?.get("demo", url)).toBeNull();
  cache?.put("demo", url, { etag: '"1"', body: { tickets: [] } });
  expect(cache?.get("demo", url)).toEqual({ etag: '"1"', body: { tickets: [] } });
  expect(cache?.get("demo", `${url}?unfinished=1`)).toBeNull();
  const [file] = readdirSync(join(SUMILABU_BOARD_CACHE_DIR, "demo"));
  expect(statSync(join(SUMILABU_BOARD_CACHE_DIR, "demo", file as string)).mode & 0o777).toBe(0o600);
  expect(JSON.parse(readFileSync(join(SUMILABU_BOARD_CACHE_DIR, "demo", file as string), "utf8")).url).toBe(url);
  cache?.put("../demo", url, { etag: '"1"', body: {} });
  expect(cache?.get("../demo", url)).toBeNull();
});

test("the cache can be turned off, and a folder it cannot use is no error", () => {
  expect(diskCache({ SUMILABU_BOARD_CACHE: "off" })).toBeNull();
  const SUMILABU_BOARD_CACHE_DIR = folder();
  mkdirSync(join(SUMILABU_BOARD_CACHE_DIR, "demo"));
  writeFileSync(join(SUMILABU_BOARD_CACHE_DIR, "file"), "");
  expect(() => diskCache({ SUMILABU_BOARD_CACHE_DIR: join(SUMILABU_BOARD_CACHE_DIR, "file") })?.put("demo", "https://a", { etag: "1", body: 1 })).not.toThrow();
});
