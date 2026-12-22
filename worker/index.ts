import handler from "vinext/server/fetch-handler";
import { duel } from "./duel";
import shell from "../game.html?raw";

export default {
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    const path = new URL(request.url).pathname;
    if (path === "/api/duel") {
      try {
        if (env.DB) return await duel(request, env.DB);
      } catch { /* do not log player tokens or signaling payloads */ }
      return Response.json({error: "network"}, {status: 503, headers: {"Cache-Control": "no-store"}});
    }
    if ((path === "/" || path === "/index.html") && ["GET", "HEAD"].includes(request.method)) {
      return new Response(request.method === "GET" ? shell : null, {headers: {
        "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache",
        "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff"
      }});
    }
    return handler.fetch(request, env, ctx);
  },
};
