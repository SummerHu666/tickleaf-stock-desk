import { mkdirSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "esbuild";
import { root, frontendAssets, repositoryAssets } from "./assets.mjs";

const assets = { ...frontendAssets(), ...repositoryAssets() };
mkdirSync(join(root, "dist/server"), { recursive: true });
mkdirSync(join(root, "dist/.openai"), { recursive: true });
await build({
  stdin: { contents: 'import { makeWorker } from "./backend/worker.mjs"; export default makeWorker(' + JSON.stringify(assets) + ');',
    resolveDir: root, sourcefile: "worker-entry.mjs" },
  bundle: true, format: "esm", platform: "neutral", conditions: ["workerd"],
  external: ["node:*", "@napi-rs/canvas", "pdfjs-dist"],
  outfile: join(root, "dist/server/index.js"),
});
copyFileSync(join(root, ".openai/hosting.json"), join(root, "dist/.openai/hosting.json"));
console.log("Built dist/server/index.js with the quote API, frontend and read-only source repository.");
