/**
 * Cipher API for serverless hosts, written against standard Request/Response.
 * Used by the Netlify Function (netlify/functions/cipher.mts) and the Vercel
 * Functions (api/*.mjs), so both enforce the same limits and origin policy.
 * No npm dependencies.
 */
const {
  LIMITS,
  ERROR_CODES,
  PRODUCTION_ORIGIN,
  RATE_LIMIT_MESSAGE,
  errorBody,
  handleCipherRequest,
  parseOriginList,
  isOriginAllowed,
  createFixedWindowLimiter,
} = require("./cipherApi");

const BASE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

class BodyTooLargeError extends Error {}

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return Response.json(body, { status, headers: { ...BASE_HEADERS, ...extraHeaders } });
}

function allowedOriginsFor(req) {
  // Same-origin requests (the deployed site or deploy previews calling their
  // own function) are always allowed; extra origins come from the
  // CORS_ALLOWED_ORIGINS environment variable. No wildcard.
  return [new URL(req.url).origin, PRODUCTION_ORIGIN, ...parseOriginList(process.env.CORS_ALLOWED_ORIGINS)];
}

function corsHeaders(origin) {
  return origin ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" } : {};
}

// Reads the body while enforcing the byte limit, without buffering more than
// LIMITS.MAX_BODY_BYTES plus one chunk.
async function readBodyText(req) {
  const declaredLength = Number(req.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > LIMITS.MAX_BODY_BYTES) {
    throw new BodyTooLargeError();
  }
  if (!req.body) return "";

  const reader = req.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > LIMITS.MAX_BODY_BYTES) {
      await reader.cancel();
      throw new BodyTooLargeError();
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

// Best-effort, per-instance limiter. Serverless instances do not share memory,
// so this is not a global limit; use the host's own rate limiting for that.
const consumeRateLimit = createFixedWindowLimiter();

/**
 * @param {Request} req
 * @param {{ operation: string, ip?: string | null }} options
 * @returns {Promise<Response>}
 */
async function handleWebRequest(req, { operation, ip }) {
  if (!["encrypt", "decrypt"].includes(operation)) {
    return jsonResponse(errorBody(ERROR_CODES.NOT_FOUND, "Route not found"), 404);
  }

  const origin = req.headers.get("origin");
  if (!isOriginAllowed(origin, allowedOriginsFor(req))) {
    return jsonResponse(errorBody(ERROR_CODES.ORIGIN_NOT_ALLOWED, "Origin not allowed"), 403);
  }
  const cors = corsHeaders(origin);

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        ...BASE_HEADERS,
        ...cors,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "600",
      },
    });
  }

  if (req.method !== "POST") {
    return jsonResponse(errorBody(ERROR_CODES.METHOD_NOT_ALLOWED, "Method not allowed"), 405, {
      ...cors,
      Allow: "POST, OPTIONS",
    });
  }

  const limit = consumeRateLimit(ip || "unknown");
  if (!limit.allowed) {
    return jsonResponse(errorBody(ERROR_CODES.RATE_LIMITED, RATE_LIMIT_MESSAGE), 429, {
      ...cors,
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  let body;
  try {
    const raw = await readBodyText(req);
    body = JSON.parse(raw);
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      return jsonResponse(
        errorBody(ERROR_CODES.PAYLOAD_TOO_LARGE, `Request body exceeds ${LIMITS.MAX_BODY_BYTES} bytes`),
        413,
        cors,
      );
    }
    return jsonResponse(errorBody(ERROR_CODES.INVALID_JSON, "Request body must be valid JSON"), 400, cors);
  }

  const { status, body: responseBody } = handleCipherRequest(operation, body);
  return jsonResponse(responseBody, status, cors);
}

module.exports = { handleWebRequest };
