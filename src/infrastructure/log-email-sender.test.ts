import { describe, expect, it } from "vitest";
import { LogEmailSender } from "./log-email-sender";

describe("LogEmailSender (RF-14)", () => {
  it("writes the recipient, subject and text as a single log entry", async () => {
    const lines: string[] = [];
    const sender = new LogEmailSender((line) => lines.push(line));

    await sender.send({ to: "ana@example.com", subject: "Netflix se renueva", text: "Hola" });

    expect(lines).toEqual(["[email] to=ana@example.com subject=Netflix se renueva\nHola"]);
  });
});
