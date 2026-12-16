// Falls back to localhost for dev; production sets SITE_URL in fly.toml.
export const SITE_URL = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
