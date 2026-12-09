// Mints a signed trip-session cookie value for a QA user, with the app's own session code (no password).
// Usage: node apps/api/dist/qa/mint.cjs <qa-login-email> [role]   (DATABASE_URL, SESSION_SECRET in the env)
// The app has no site-wide roles, so the role argument is accepted and ignored: every QA user owns their trip.
import { getPool } from "@scaffold/db";
import { assertQaEmail, mintQaSession } from "./member";

async function main() {
  const email = assertQaEmail(process.argv[2]);
  const { cookieValue } = await mintQaSession(email, "QA trip");
  process.stdout.write(`${cookieValue}\n`);
}

main()
  .then(() => getPool().end())
  .catch((err: unknown) => {
    console.error(`qa-mint: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
