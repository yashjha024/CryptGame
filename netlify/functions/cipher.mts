import { createRequire } from "node:module";

// Shared handler (CommonJS, no npm dependencies). Shipped with the function
// through `included_files` in netlify.toml.
const require = createRequire(import.meta.url);
const { handleWebRequest } = require("../../backend/lib/webHandler");

export default async (req, context) =>
  handleWebRequest(req, {
    operation: new URL(req.url).pathname.replace(/^\/+/, ""),
    ip: context?.ip || req.headers.get("x-nf-client-connection-ip"),
  });

export const config = {
  path: ["/encrypt", "/decrypt"],
  // Platform-enforced limit per client IP and domain (Netlify code-based rate
  // limiting; blocked requests receive HTTP 429 from Netlify's edge). Rules are
  // validated at deploy time; confirm acceptance in the deploy log.
  // Netlify parses this object statically, so values must be literals. They
  // mirror RATE_LIMIT in backend/lib/cipherApi.js (a test checks they match).
  rateLimit: {
    windowLimit: 120,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};
