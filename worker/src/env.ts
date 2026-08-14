export interface Env {
  /** Static assets binding (this project's React build), per wrangler.toml [assets]. */
  ASSETS: Fetcher;
  /** Real-provider adapter kill switch. Stays "off": no provider API key is configured in this deployment. */
  KILL_SWITCH: string;
  RATE_LIMIT_MAX_REQUESTS: string;
  RATE_LIMIT_WINDOW_SECONDS: string;
  MAX_BODY_BYTES: string;
}
