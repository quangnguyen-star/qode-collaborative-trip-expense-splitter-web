import net from "node:net";
import tls from "node:tls";
import { randomUUID } from "node:crypto";
import type { Mailer, MailMessage } from "./mailer";

export type SmtpConfig = {
  host: string;
  port: number;
  /** Implicit TLS (port 465 or smtps://). Otherwise STARTTLS is used when the server offers it. */
  secure: boolean;
  user?: string;
  pass?: string;
  from: string;
  timeoutMs?: number;
};

const LOOPBACK = new Set(["localhost", "127.0.0.1", "::1"]);

/** Builds the config from SMTP_URL, or SMTP_HOST/SMTP_PORT; null when neither is set. */
export function smtpConfigFromEnv(env: NodeJS.ProcessEnv): SmtpConfig | null {
  let host = env.SMTP_HOST ?? "";
  let port = Number(env.SMTP_PORT) || 0;
  let secure = false;
  let user: string | undefined;
  let pass: string | undefined;
  if (env.SMTP_URL) {
    let url: URL;
    try {
      url = new URL(env.SMTP_URL);
    } catch {
      return null;
    }
    host = url.hostname.replace(/^\[|\]$/g, "");
    secure = url.protocol === "smtps:";
    port = Number(url.port) || (secure ? 465 : 587);
    if (url.username) user = decodeURIComponent(url.username);
    if (url.password) pass = decodeURIComponent(url.password);
  }
  if (!host) return null;
  if (!port) port = 587;
  if (port === 465) secure = true;
  const from =
    env.SMTP_FROM || (user?.includes("@") ? user : `no-reply@${LOOPBACK.has(host) ? "localhost" : host}`);
  return { host, port, secure, user, pass, from };
}

export class SmtpError extends Error {}

/** Header value safe for a subject: RFC 2047 encoded words when it is not plain ASCII. */
export function encodeHeader(value: string): string {
  const clean = value.replace(/[\r\n]+/g, " ");
  if (/^[\x20-\x7e]*$/.test(clean)) return clean;
  const words: string[] = [];
  let current = "";
  for (const ch of clean) {
    if (Buffer.byteLength(current + ch) > 42) {
      words.push(current);
      current = "";
    }
    current += ch;
  }
  if (current) words.push(current);
  return words.map((w) => `=?UTF-8?B?${Buffer.from(w).toString("base64")}?=`).join("\r\n ");
}

/** Quoted-printable (RFC 2045) with CRLF line breaks and soft wraps at 76 columns. */
export function encodeQuotedPrintable(text: string): string {
  const lines = text.replace(/\r\n|\r/g, "\n").split("\n");
  const out: string[] = [];
  for (const line of lines) {
    const bytes = Buffer.from(line, "utf8");
    const tokens: string[] = [];
    bytes.forEach((b, i) => {
      const edge = i === bytes.length - 1;
      const literal = (b >= 33 && b <= 126 && b !== 61) || ((b === 32 || b === 9) && !edge);
      tokens.push(literal ? String.fromCharCode(b) : `=${b.toString(16).toUpperCase().padStart(2, "0")}`);
    });
    let row = "";
    for (const t of tokens) {
      if (row.length + t.length > 75) {
        out.push(`${row}=`);
        row = "";
      }
      row += t;
    }
    out.push(row);
  }
  return out.join("\r\n");
}

/** The full RFC 5322 message, CRLF line endings. */
export function buildMessage(from: string, msg: MailMessage, now = new Date()): string {
  const domain = from.split("@")[1] ?? "localhost";
  const headers = [
    `From: ${from}`,
    `To: ${msg.to}`,
    `Subject: ${encodeHeader(msg.subject)}`,
    `Date: ${now.toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: <${randomUUID()}@${domain}>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: quoted-printable",
  ];
  return `${headers.join("\r\n")}\r\n\r\n${encodeQuotedPrintable(msg.text)}\r\n`;
}

/** Dot-stuffs the message and appends the DATA terminator. */
export function dataPayload(message: string): string {
  const body = message.replace(/\r?\n/g, "\r\n").replace(/^\./gm, "..");
  return `${body.endsWith("\r\n") ? body : `${body}\r\n`}.\r\n`;
}

type Reply = { code: number; lines: string[] };

/** Reads SMTP replies (possibly multi-line) from a socket that can be swapped for a TLS one. */
class Conn {
  private socket!: net.Socket;
  private buf = "";
  private lines: string[] = [];
  private waiter: { resolve: (r: Reply) => void; reject: (e: Error) => void } | null = null;
  private failure: Error | null = null;
  private onData = (chunk: Buffer) => {
    this.buf += chunk.toString("utf8");
    let i: number;
    while ((i = this.buf.indexOf("\n")) >= 0) {
      this.lines.push(this.buf.slice(0, i).replace(/\r$/, ""));
      this.buf = this.buf.slice(i + 1);
    }
    this.flush();
  };

  attach(socket: net.Socket) {
    this.socket = socket;
    socket.on("data", this.onData);
    socket.on("error", (e) => this.fail(e));
    socket.on("close", () => this.fail(new SmtpError("connection closed")));
  }

  detach(): net.Socket {
    this.socket.removeListener("data", this.onData);
    return this.socket;
  }

  private fail(e: Error) {
    this.failure ??= e;
    if (this.waiter) {
      const w = this.waiter;
      this.waiter = null;
      w.reject(e);
    }
  }

  private flush() {
    if (!this.waiter) return;
    const last = this.lines[this.lines.length - 1];
    if (last === undefined || !/^\d{3}( |$)/.test(last)) return;
    const lines = this.lines;
    this.lines = [];
    const w = this.waiter;
    this.waiter = null;
    w.resolve({ code: Number(last.slice(0, 3)), lines: lines.map((l) => l.slice(4)) });
  }

  read(): Promise<Reply> {
    if (this.failure && this.lines.length === 0) return Promise.reject(this.failure);
    return new Promise((resolve, reject) => {
      this.waiter = { resolve, reject };
      this.flush();
    });
  }

  write(data: string) {
    this.socket.write(data);
  }

  async command(line: string, expect: number[]): Promise<Reply> {
    this.write(`${line}\r\n`);
    return this.expect(await this.read(), expect);
  }

  expect(reply: Reply, expect: number[]): Reply {
    if (!expect.includes(reply.code)) throw new SmtpError(`unexpected SMTP reply ${reply.code}`);
    return reply;
  }

  destroy() {
    this.socket?.destroy();
  }
}

const address = (a: string) => `<${a.replace(/[<>\r\n]/g, "")}>`;
const bareAddress = (a: string) => (/<([^>]+)>/.exec(a)?.[1] ?? a).trim();

export class SmtpMailer implements Mailer {
  constructor(private readonly config: SmtpConfig) {}

  async send(msg: MailMessage): Promise<void> {
    const { host, port, secure, user, pass, from } = this.config;
    const timeoutMs = this.config.timeoutMs ?? 30_000;
    const conn = new Conn();
    const run = async () => {
      const socket = await new Promise<net.Socket>((resolve, reject) => {
        const s: net.Socket = secure
          ? tls.connect({ host, port, servername: net.isIP(host) ? undefined : host }, () => resolve(s))
          : net.connect({ host, port }, () => resolve(s));
        s.once("error", reject);
      });
      let encrypted = secure;
      conn.attach(socket);
      conn.expect(await conn.read(), [220]);
      let ehlo = await conn.command(`EHLO ${LOOPBACK.has(host) ? "localhost" : "trip-planner"}`, [250]);
      if (!encrypted && ehlo.lines.some((l) => /^STARTTLS$/i.test(l))) {
        await conn.command("STARTTLS", [220]);
        const plain = conn.detach();
        const upgraded = tls.connect({ socket: plain, servername: net.isIP(host) ? undefined : host });
        await new Promise<void>((resolve, reject) => {
          upgraded.once("secureConnect", resolve);
          upgraded.once("error", reject);
        });
        conn.attach(upgraded);
        encrypted = true;
        ehlo = await conn.command("EHLO trip-planner", [250]);
      }
      if (user !== undefined && pass !== undefined) {
        if (!encrypted && !LOOPBACK.has(host)) throw new SmtpError("refusing to send credentials without TLS");
        const mechs = ehlo.lines.find((l) => /^AUTH\s/i.test(l))?.toUpperCase() ?? "AUTH PLAIN";
        if (mechs.includes("PLAIN")) {
          const token = Buffer.from(`\0${user}\0${pass}`).toString("base64");
          await conn.command(`AUTH PLAIN ${token}`, [235]);
        } else {
          await conn.command("AUTH LOGIN", [334]);
          await conn.command(Buffer.from(user).toString("base64"), [334]);
          await conn.command(Buffer.from(pass).toString("base64"), [235]);
        }
      }
      await conn.command(`MAIL FROM:${address(bareAddress(from))}`, [250]);
      await conn.command(`RCPT TO:${address(bareAddress(msg.to))}`, [250, 251]);
      await conn.command("DATA", [354]);
      conn.write(dataPayload(buildMessage(from, msg)));
      conn.expect(await conn.read(), [250]);
      try {
        await conn.command("QUIT", [221]);
      } catch {
        // the message is accepted; a server that drops the line after DATA is fine
      }
    };
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        run(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new SmtpError("SMTP timeout")), timeoutMs);
        }),
      ]);
    } finally {
      clearTimeout(timer);
      conn.destroy();
    }
  }
}
