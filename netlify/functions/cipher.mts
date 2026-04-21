import { createRequire } from "node:module";

function jsonResponse(body, status = 200) {
  return Response.json(body, { status });
}

function getCipherModules() {
  const require = createRequire(import.meta.url);

  return {
    caesar: require("../../backend/ciphers/caesar"),
    polybius: require("../../backend/ciphers/polybius"),
    railfence: require("../../backend/ciphers/railFence"),
    transposition: require("../../backend/ciphers/transposition"),
    monoalphabetic: require("../../backend/ciphers/monoalphabetic"),
    playfair: require("../../backend/ciphers/playfair"),
    hill: require("../../backend/ciphers/hill"),
    vigenere: require("../../backend/ciphers/vigenere"),
    rowcolumntransposition: require("../../backend/ciphers/rowColumnTransposition"),
  };
}

function normalizeCipherType(cipherType) {
  return String(cipherType || "").toLowerCase();
}

function processKey(cipherType, key) {
  if (["caesar", "railfence"].includes(cipherType)) {
    return typeof key === "string" ? parseInt(key, 10) : key;
  }

  return key;
}

async function readPayload(req) {
  try {
    return await req.json();
  } catch {
    return {};
  }
}

export default async (req) => {
  const operation = new URL(req.url).pathname.replace("/", "");

  if (!["encrypt", "decrypt"].includes(operation)) {
    return jsonResponse({ error: "Route not found" }, 404);
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const body = await readPayload(req);
  const { cipherType, cipher_type, text, key } = body;
  const normalizedCipherType = normalizeCipherType(cipherType || cipher_type);
  const cipherModules = getCipherModules();

  if (!normalizedCipherType || !text) {
    return jsonResponse({ error: "Missing required fields: cipherType and text are required" }, 400);
  }

  if (typeof text !== "string") {
    return jsonResponse({ error: "Text must be a string" }, 400);
  }

  const cipherModule = cipherModules[normalizedCipherType];

  if (!cipherModule) {
    return jsonResponse({
      error: `Unsupported cipher type: ${cipherType || cipher_type}. Supported types: ${Object.keys(cipherModules).join(", ")}`,
    }, 400);
  }

  const requiresKey = normalizedCipherType !== "polybius";

  if (requiresKey && key === undefined) {
    return jsonResponse({ error: `Cipher type '${cipherType || cipher_type}' requires a key parameter` }, 400);
  }

  try {
    const processedKey = processKey(normalizedCipherType, key);
    const result = requiresKey
      ? cipherModule[operation](text, processedKey)
      : cipherModule[operation](text);

    return jsonResponse({
      success: true,
      cipherType: normalizedCipherType,
      originalText: operation === "encrypt" ? text : undefined,
      encryptedText: operation === "decrypt" ? text : undefined,
      result,
      key: key ?? null,
    });
  } catch (error) {
    return jsonResponse({
      error: `${operation === "encrypt" ? "Encryption" : "Decryption"} failed`,
      message: error instanceof Error ? error.message : "Unknown error",
    }, 500);
  }
};

export const config = {
  path: ["/encrypt", "/decrypt"],
};
