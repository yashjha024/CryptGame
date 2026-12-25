import webHandler from "../backend/lib/webHandler.js";

// Vercel Function behind POST /encrypt (see the rewrites in vercel.json).
export default {
  fetch(request) {
    return webHandler.handleWebRequest(request, {
      operation: "encrypt",
      ip: request.headers.get("x-vercel-forwarded-for"),
    });
  },
};
