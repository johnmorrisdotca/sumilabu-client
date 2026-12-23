import { boardFromEnv } from "@johnmorrisdotca/sumilabu-client";

const board = boardFromEnv("my-app");
if (!board) throw new Error("Set SUMILABU_BOARD_TOKEN.");

const filed = await board.create({ title: "Show the date on the clock" }, "Ann");
if (!filed.ok) throw new Error(filed.problems.join(" "));

const claimed = await board.claim(filed.ticket.id, "Ann");
console.log(claimed.ok ? `${claimed.ticket.shortId} is yours` : claimed.problems.join(" "));

const second = await board.claim(filed.ticket.id, "Ben");
console.log(second.ok ? "taken twice" : second.problems.join(" "));
