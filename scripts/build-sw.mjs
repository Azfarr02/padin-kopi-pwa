import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";

// Explicit allowlist: never precache private routes or generated Next.js pages.
const files = [
  "offline.html",
  "icons/icon-192.png",
  "icons/icon-512.png",
];

const entries = await Promise.all(
  files.map(async (file) => ({
    url: `/${file}`,
    revision: createHash("sha256")
      .update(await readFile(new URL(`../public/${file}`, import.meta.url)))
      .digest("hex"),
  }))
);

await build({
  entryPoints: ["scripts/pwa-worker.mjs"],
  outfile: "public/sw.js",
  bundle: true,
  minify: true,
  platform: "browser",
  format: "iife",
  target: ["safari16.4", "chrome100", "firefox100"],
  define: {
    "self.__SW_MANIFEST": JSON.stringify(entries),
    "process.env.NODE_ENV": '"production"',
  },
});

console.log("PWA service worker generated.");
