import net from "node:net";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { dataPayload, encodeHeader, smtpConfigFromEnv, SmtpMailer } from "./smtp";

type Fake = { port: number; transcript: string[]; close: () => void };

function fakeSmtp(opts: { rejectRcpt?: boolean } = {}): Promise<Fake> {
  const transcript: string[] = [];
  const sockets = new Set<net.Socket>();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    let inData = false;
    let buf = "";
    const reply = (s: string) => socket.write(`${s}\r\n`);
    reply("220 fake ESMTP");
    socket.on("data", (chunk) => {
      buf += chunk.toString("utf8");
      let i: number;
      while (!inData && (i = buf.indexOf("\r\n")) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 2);
        transcript.push(line);
        if (line.startsWith("EHLO")) reply("250-fake\r\n250 AUTH PLAIN");
        else if (line.startsWith("AUTH PLAIN")) reply("235 ok");
        else if (line.startsWith("MAIL FROM")) reply("250 ok");
        else if (line.startsWith("RCPT TO")) reply(opts.rejectRcpt ? "550 no" : "250 ok");
        else if (line === "DATA") {
          inData = true;
          reply("354 go");
        } else if (line === "QUIT") reply("221 bye");
        else reply("500 unknown");
      }
      if (inData && buf.includes("\r\n.\r\n")) {
        transcript.push(buf.slice(0, buf.indexOf("\r\n.\r\n") + 2));
        buf = "";
        inData = false;
        reply("250 queued");
      }
    });
  });
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () =>
      resolve({
        port: (server.address() as AddressInfo).port,
        transcript,
        close: () => {
          sockets.forEach((s) => s.destroy());
          server.close();
        },
      }),
    ),
  );
}

describe("SMTP client", () => {
  let fake: Fake | null = null;
  afterEach(() => fake?.close());

  it("delivers a message with dot-stuffing, CRLF and an encoded subject", async () => {
    fake = await fakeSmtp();
    const mailer = new SmtpMailer({ host: "127.0.0.1", port: fake.port, secure: false, from: "trips@example.test" });
    await mailer.send({
      to: "ann@example.test",
      subject: "Rome: 2 new updates é",
      text: "line one\n.hidden dot\nCafé\n",
    });
    const t = fake.transcript;
    expect(t).toContain("MAIL FROM:<trips@example.test>");
    expect(t).toContain("RCPT TO:<ann@example.test>");
    expect(t).toContain("QUIT");
    const data = t.find((l) => l.includes("Subject:")) as string;
    expect(data).toMatch(/Subject: =\?UTF-8\?B\?/);
    expect(data).toContain("\r\n..hidden dot\r\n");
    expect(data).toContain("Caf=C3=A9");
    expect(data).toContain("Content-Type: text/plain; charset=utf-8");
  });

  it("authenticates with AUTH PLAIN when the config has credentials", async () => {
    fake = await fakeSmtp();
    const mailer = new SmtpMailer({
      host: "127.0.0.1",
      port: fake.port,
      secure: false,
      user: "u",
      pass: "p",
      from: "a@b.test",
    });
    await mailer.send({ to: "c@d.test", subject: "s", text: "t" });
    expect(fake.transcript).toContain(`AUTH PLAIN ${Buffer.from("\0u\0p").toString("base64")}`);
  });

  it("rejects when the server refuses the recipient", async () => {
    fake = await fakeSmtp({ rejectRcpt: true });
    const mailer = new SmtpMailer({ host: "127.0.0.1", port: fake.port, secure: false, from: "a@b.test" });
    await expect(mailer.send({ to: "c@d.test", subject: "s", text: "t" })).rejects.toThrow(/550/);
  });
});

describe("SMTP helpers", () => {
  it("parses SMTP_URL and the host/port fallback", () => {
    expect(smtpConfigFromEnv({ SMTP_URL: "smtps://me%40x.test:pw@mail.test" })).toMatchObject({
      host: "mail.test",
      port: 465,
      secure: true,
      user: "me@x.test",
      pass: "pw",
      from: "me@x.test",
    });
    expect(smtpConfigFromEnv({ SMTP_HOST: "mail.test", SMTP_PORT: "2525" })).toMatchObject({
      port: 2525,
      secure: false,
    });
    expect(smtpConfigFromEnv({})).toBeNull();
  });

  it("keeps ASCII subjects and dot-stuffs leading dots", () => {
    expect(encodeHeader("Plain")).toBe("Plain");
    expect(dataPayload("a\r\n.b\r\n")).toBe("a\r\n..b\r\n.\r\n");
  });
});
