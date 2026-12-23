import { type Board, type Outcome, type Ticket, type TicketDraft, createBoard, createTelemetry } from "@johnmorrisdotca/sumilabu-client";
import { diskCache, savedBoardKey } from "@johnmorrisdotca/sumilabu-client/node";

const board: Board = createBoard({ project: "my-app", token: savedBoardKey("my-app") ?? "", cache: diskCache() });
const draft: TicketDraft = { title: "Show the date on the clock", kind: "feature" };

export async function file(actor: string): Promise<Ticket> {
  const outcome: Outcome<{ ticket: Ticket }> = await board.create(draft, actor);
  if (!outcome.ok) throw new Error(`${outcome.reason}: ${outcome.problems.join(" ")}`);
  return outcome.ticket;
}

export const telemetry = createTelemetry({ project: "my-app", token: undefined, sourceId: "my-app-web", sourceType: "app" });

// @ts-expect-error A ticket is never moved to done: ship() does that, with the release.
export const wrong = () => board.update("MY-APP-12", { status: "done" }, "Ann");
