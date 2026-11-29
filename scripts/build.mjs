import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { root, frontendAssets, repositoryAssets } from "./assets.mjs";

const assets = { ...frontendAssets(), ...repositoryAssets() };
const api = readFileSync(join(root, "backend/api.mjs"), "utf8");
const serve = readFileSync(join(root, "backend/static.mjs"), "utf8");
const worker = [
  api, serve, "const assets = " + JSON.stringify(assets) + ";",
  'export default { fetch(request) { return new URL(request.url).pathname.startsWith("/api/") ? quoteApi(request) : serveAsset(request, assets); } };'
].join("\n");
mkdirSync(join(root, "dist/server"), { recursive: true });
mkdirSync(join(root, "dist/.openai"), { recursive: true });
writeFileSync(join(root, "dist/server/index.js"), worker);
copyFileSync(join(root, ".openai/hosting.json"), join(root, "dist/.openai/hosting.json"));
console.log("Built dist/server/index.js with the quote API, frontend and read-only source repository.");
