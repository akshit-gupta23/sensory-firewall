import { build } from "esbuild";
import { cpSync, mkdirSync, rmSync } from "node:fs";

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist", { recursive: true });
await build({
  entryPoints: { content: "src/content.ts", background: "src/background.ts", popup: "src/popup.ts" },
  bundle: true, outdir: "dist", format: "iife", target: "chrome120", logLevel: "info",
});
cpSync("static", "dist", { recursive: true });
