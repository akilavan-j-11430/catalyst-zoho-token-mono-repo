import { defineEnv } from "@repo/env/define-env";

/**
 * Every environment variable this server reads. Requiredness is expressed at the call site -
 * `env.get` for one that must be set, `env.optional` for one with a fallback - so a key
 * appears here exactly once either way.
 */
type ServerEnv = {
  /** Timezone for log timestamps. Falls back to the logger's own default. */
  TZ: string;
};

export const env = defineEnv<ServerEnv>();
