import { name, pitch } from "../docs/site.json";
import { type Board, createBoard } from "../src/index.js";
import type { Outcome, Ticket } from "../src/index.js";
import { memoryBoard } from "../test/memoryBoard.js";

const WORDS = {
  en: {
    name: name.en, pitch: pitch.en, nameLink: "README", api: "API",
    choose: "Choose a call to run on your practice board.",
    clock: "Show the date on the clock", dim: "Dim the screen after sunset",
    foot: "The real board needs a key, which stays on a server.",
    intro: "This board runs in your browser. Nothing is sent anywhere, and reloading the page resets the board.",
    board: "The board", who: "You are", title: "What is wanted?", add: "File it", call: "The call", answer: "The answer", docs: "Documentation",
    waiting: "waiting", held: "held by ", done: "done in ", dropped: "dropped", claim: "Claim", release: "Put back", ship: "Finish", drop: "Drop", reopen: "Reopen",
  },
  ja: {
    name: name.ja, pitch: pitch.ja, nameLink: "README", api: "API",
    choose: "練習用のボードで試す呼び出しを選んでください。",
    clock: "時計に日付を表示する", dim: "日が沈んだら画面を暗くする",
    foot: "本物のボードにはキーが必要で、キーはサーバーに置きます。",
    intro: "このボードはこのページの中だけで動きます。どこにも送信せず、再読み込みすると最初に戻ります。",
    board: "ボード", who: "操作する人", title: "してほしいこと", add: "登録する", call: "呼び出し", answer: "応答", docs: "ドキュメント",
    waiting: "未着手", held: "作業中：", done: "完了：", dropped: "見送り", claim: "引き受ける", release: "戻す", ship: "完了にする", drop: "見送る", reopen: "再開する",
  },
};

const $ = (id: string) => document.getElementById(id) as HTMLElement;
const words = () => WORDS[document.documentElement.lang === "ja" ? "ja" : "en"];
const server = memoryBoard();
const board: Board = createBoard({ project: server.project, token: server.token, fetch: server.fetch });
const samples = new Map<string, "clock" | "dim">();
function titleOf(ticket: Ticket) {
  const key = samples.get(ticket.id);
  return key ? words()[key] : ticket.title;
}

let who = "Ann";

let answer: () => unknown = () => null;
function showAnswer() {
  $("answer").textContent = JSON.stringify(answer(), null, 2);
}

async function act(call: string, write: () => Promise<Outcome<{ ticket: Ticket }>>): Promise<boolean> {
  const outcome = await write();
  $("call").textContent = `await board.${call};`;
  const { ok } = outcome;
  answer = () => ok ? { ok, ticket: brief(outcome.ticket) } : { ok, reason: outcome.reason, problems: outcome.problems, heldBy: outcome.heldBy };
  showAnswer();
  await draw();
  return ok;
}

function brief(ticket: Ticket) {
  const { shortId, status, claimedBy, heldNow, releasedIn } = ticket;
  return { shortId, title: titleOf(ticket), status, claimedBy, heldNow, releasedIn };
}

function button(label: string, call: string, write: () => Promise<Outcome<{ ticket: Ticket }>>): HTMLButtonElement {
  const made = document.createElement("button");
  made.type = "button";
  made.className = "fam-button";
  made.textContent = label;
  made.addEventListener("click", () => void act(call, write));
  return made;
}

async function draw(): Promise<void> {
  const say = words();
  for (const [id, text] of [["intro", say.intro], ["board-title", say.board], ["who-label", say.who], ["title-label", say.title], ["add", say.add], ["call-title", say.call], ["answer-title", say.answer]] as const) $(id).textContent = text;
  const rows = (await board.list()).map((ticket) => {
    const id = ticket.shortId ?? ticket.id;
    const row = document.createElement("li");
    const text = document.createElement("div");
    text.className = "words";
    const title = document.createElement("strong");
    title.textContent = titleOf(ticket);
    const state = { open: say.waiting, inProgress: `${say.held}${ticket.claimedBy}`, done: `${say.done}${ticket.releasedIn}`, dropped: say.dropped }[ticket.status];
    text.append(title, `${id} · ${state}`);
    row.append(text);
    const move = (label: string, status: "open" | "dropped") => button(label, `update("${id}", { status: "${status}" }, "${who}")`, () => board.update(id, { status }, who));
    if (ticket.status === "open" || ticket.status === "inProgress") {
      row.append(button(say.claim, `claim("${id}", "${who}")`, () => board.claim(id, who)));
      if (ticket.status === "inProgress") row.append(move(say.release, "open"));
      row.append(button(say.ship, `ship("${id}", { version: "1.0.0" }, "${who}")`, () => board.ship(id, { version: "1.0.0" }, who)), move(say.drop, "dropped"));
    }
    if (ticket.status === "dropped") row.append(move(say.reopen, "open"));
    return row;
  });
  $("tickets").replaceChildren(...rows);
}

for (const choice of document.querySelectorAll<HTMLButtonElement>("[data-who]")) {
  choice.addEventListener("click", () => {
    who = choice.dataset.who ?? who;
    for (const one of document.querySelectorAll("[data-who]")) one.setAttribute("aria-pressed", String(one === choice));
    void draw();
  });
}

$("new").addEventListener("submit", async (event) => {
  event.preventDefault();
  const field = $("title") as HTMLInputElement;
  const title = field.value;
  if (await act(`create({ title: ${JSON.stringify(title)} }, "${who}")`, () => board.create({ title }, who))) field.value = "";
});

declare function familyLanguage(options: { id: string; words: typeof WORDS; onChange: () => void }): void;
familyLanguage({ id: "sumilabu-client", words: WORDS, onChange: () => { showAnswer(); void draw(); } });

for (const [key, author] of [["clock", "Ann"], ["dim", "Ben"]] as const) {
  const sample = await board.create({ title: words()[key] }, author);
  if (sample.ok) samples.set(sample.ticket.id, key);
}
await board.claim("DEMO-2", "Ben");
const firstClaim = 'claim("DEMO-1", "Ann")';
const claimFirst = () => act(firstClaim, () => board.claim("DEMO-1", "Ann"));
await claimFirst();

function showBoard() {
  $("tab-try").click();
  $("tab-try").focus();
}

$("claim-call").textContent = `await board.${firstClaim};`;
$("claim-example").addEventListener("click", async () => {
  await claimFirst();
  showBoard();
});
$("list-example").addEventListener("click", async () => {
  $("call").textContent = $("list-example").textContent;
  const tickets = await board.list();
  answer = () => tickets.map(brief);
  showAnswer();
  showBoard();
});
