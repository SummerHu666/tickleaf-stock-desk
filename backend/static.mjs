export function serveAsset(request, assets) {
  if (!["GET", "HEAD"].includes(request.method)) return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  const path = new URL(request.url).pathname;
  const entry = Object.hasOwn(assets, path) && assets[path];
  if (!entry) return new Response("Not found", { status: 404 });
  const [type, value, encoding] = entry;
  const body = request.method === "HEAD" ? null :
    encoding === "base64" ? Uint8Array.from(atob(value), c => c.charCodeAt(0)) : value;
  return new Response(body, { headers: { "Content-Type": type, "X-Content-Type-Options": "nosniff" } });
}
