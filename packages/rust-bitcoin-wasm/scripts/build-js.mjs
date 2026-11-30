import { cp } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../", import.meta.url));
await build({
  absWorkingDir: root,
  entryPoints: ["src/index.ts"],
  outdir: "dist",
  format: "esm",
  platform: "node",
  target: "node24",
  sourcemap: true,
});
await cp(
  new URL("../src/wasm/", import.meta.url),
  new URL("../dist/wasm/", import.meta.url),
  { recursive: true },
);
