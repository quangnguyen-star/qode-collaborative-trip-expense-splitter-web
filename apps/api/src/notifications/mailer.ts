export type MailMessage = { to: string; subject: string; text: string };

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

/** In-memory Mailer for tests: records every message instead of sending it. */
export class FakeMailer implements Mailer {
  readonly sent: MailMessage[] = [];
  failWith: Error | null = null;

  async send(message: MailMessage): Promise<void> {
    if (this.failWith) throw this.failWith;
    this.sent.push(message);
  }

  clear() {
    this.sent.length = 0;
  }
}

let override: Mailer | null = null;
let cached: Mailer | null = null;

/** Tests inject a fake; pass null to go back to the env-configured mailer. */
export function setMailer(mailer: Mailer | null) {
  override = mailer;
}

/** The configured Mailer, or null when no SMTP is configured. */
export async function getMailer(): Promise<Mailer | null> {
  if (override) return override;
  if (cached) return cached;
  const { smtpConfigFromEnv, SmtpMailer } = await import("./smtp");
  const config = smtpConfigFromEnv(process.env);
  if (!config) return null;
  cached = new SmtpMailer(config);
  return cached;
}
