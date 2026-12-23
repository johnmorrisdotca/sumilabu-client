import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { diskCache, savedBoardKey } from "../src/node.js";

const folder = () => mkdtempSync(join(tmpdir(), "sumilabu-client-test-"));
const BOARD = "no-such-board-for-tests";
const { platform } = process;
const pretend = (value: string) => Object.defineProperty(process, "platform", { value });

afterEach(() => {
  pretend(platform);
  vi.unstubAllEnvs();
});

test("a key is the first line of the project's file", () => {
  const SUMILABU_BOARD_KEY_DIR = folder();
  writeFileSync(join(SUMILABU_BOARD_KEY_DIR, BOARD), "\n  the-key  \r\nsomething else\n");
  expect(savedBoardKey(BOARD, { SUMILABU_BOARD_KEY_DIR })).toBe("the-key");
  expect(savedBoardKey("no-such-board-either", { SUMILABU_BOARD_KEY_DIR })).toBeNull();
  expect(savedBoardKey(`../${BOARD}`, { SUMILABU_BOARD_KEY_DIR })).toBeNull();
});

test("on a Mac the keychain is asked first, and nowhere else", () => {
  const bin = folder();
  writeFileSync(join(bin, "security"), `#!/bin/sh\n[ "$3" = "sumilabu board ${BOARD}" ] && echo keychain-key || exit 44\n`);
  chmodSync(join(bin, "security"), 0o755);
  vi.stubEnv("PATH", `${bin}${delimiter}${process.env.PATH}`);
  const SUMILABU_BOARD_KEY_DIR = folder();
  for (const name of [BOARD, "only-in-a-file"]) writeFileSync(join(SUMILABU_BOARD_KEY_DIR, name), "file-key");
  pretend("darwin");
  expect(savedBoardKey(BOARD, { SUMILABU_BOARD_KEY_DIR })).toBe("keychain-key");
  expect(savedBoardKey("only-in-a-file", { SUMILABU_BOARD_KEY_DIR })).toBe("file-key");
  pretend("linux");
  expect(savedBoardKey(BOARD, { SUMILABU_BOARD_KEY_DIR })).toBe("file-key");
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
