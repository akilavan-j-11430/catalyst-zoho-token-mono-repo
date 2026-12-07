import { CatalystLogOutput } from "@repo/logger/catalyst-log-output";
import { Logger } from "@repo/logger/logger";
import { app } from "@/app";
import { env } from "@/env";

// Before the first line is written, which is the first request: configure throws after it.
Logger.configure({ timeZone: env.optional("TZ"), output: CatalystLogOutput });

const logger = Logger.for("server");

/** The port proxy/src/index.ts sends /api to locally. */
const LOCAL_PORT = 8000;

const port =
  process.env["X_ZOHO_CATALYST_LISTEN_PORT"] ?? process.env["PORT"] ?? String(LOCAL_PORT);

const server = app.listen(Number(port), () => {
  logger.info(`Listening on port ${port}`);
});

async function shutDown(signal: string): Promise<void> {
  logger.info(`${signal} received, shutting down`);
  server.close();
  await CatalystLogOutput.flush();
  process.exit(0);
}

process.once("SIGTERM", () => void shutDown("SIGTERM"));
process.once("SIGINT", () => void shutDown("SIGINT"));
