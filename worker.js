// Cloudflare Worker - sits between the app and your existing relay backend.
// The app sends NO key at all. This worker holds the secret and injects
// X-Relay-Key itself before forwarding to your real backend - your existing
// backend is untouched, still protected exactly as it is today.
//
// Deploy: Cloudflare dashboard > Workers & Pages > Create Worker > paste this.
// Then: Settings > Variables and Secrets > add:
//   UPSTREAM_RELAY_URL = https://your-existing-relay-backend.com   (no trailing slash)
//   RELAY_API_KEY      = <the key your existing backend requires>  (encrypt it)
//   FEATURE_ENABLED    = true   (set to "false" anytime to instantly disable everything)

export default {
  async fetch(request, env) {
    // ---- KILL SWITCH ----
    // Flip this in the dashboard anytime to turn off search + playback for
    // every user instantly, no app update needed.
    if (env.FEATURE_ENABLED === "false") {
      return new Response(
        JSON.stringify({ error: "Service temporarily unavailable" }),
        { status: 503, headers: { "Content-Type": "application/json" } }
      );
    }

    const url = new URL(request.url);

    // Only allow the two routes the app actually calls - anything else 404s.
    if (url.pathname !== "/search" && url.pathname !== "/resolve") {
      return new Response("Not found", { status: 404 });
    }

    // Forward the same path + query params to your real backend, adding
    // the secret key server-side (never sent by the app).
    const upstreamUrl = new URL(url.pathname + url.search, env.UPSTREAM_RELAY_URL);

    const upstreamResponse = await fetch(upstreamUrl.toString(), {
      headers: { "X-Relay-Key": env.RELAY_API_KEY }
    });

    const body = await upstreamResponse.text();
    return new Response(body, {
      status: upstreamResponse.status,
      headers: { "Content-Type": upstreamResponse.headers.get("Content-Type") || "application/json" }
    });
  }
};
