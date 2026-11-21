import { build } from "esbuild";
import { cpSync, mkdirSync } from "node:fs";
mkdirSync("dist", { recursive: true });
await build({ entryPoints: ["src/demo.ts"], bundle: true, format: "iife", outdir: "dist", target: "chrome120" });
cpSync("index.html", "dist/index.html");
