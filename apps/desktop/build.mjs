import { build } from "esbuild";
import { cpSync, mkdirSync } from "node:fs";
mkdirSync("dist", { recursive: true });
await build({ entryPoints: ["src/main.ts", "src/preload.ts"], bundle: true, platform: "node", format: "cjs", outdir: "dist", external: ["electron"] });
await build({ entryPoints: ["src/renderer.ts"], bundle: true, format: "iife", outdir: "dist", target: "chrome120" });
cpSync("static", "dist", { recursive: true });
