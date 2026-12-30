#!/usr/bin/env node
/**
 * Stamp a build version into a staged site (default docs/).
 * Writes version.json, records the version in index.html and appends ?v=<version>
 * to every local asset reference in the staged HTML, CSS and JS.
 * Sources under web/ stay unstamped. Re-running replaces an earlier stamp.
 *
 *   node scripts/stamp_version.mjs [siteDir] [version]
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dir = path.resolve(process.argv[2] || path.join(ROOT, "docs"));
if (dir === path.join(ROOT, "web")) throw new Error("stamp the staged site, not web/");

const now = new Date();
function defaultVersion() {
  // docs/ is built before it is committed, so HEAD alone can repeat across builds.
  const stamp = now.toISOString().replace(/\D/g, "").slice(0, 14);
  try {
    const sha = execFileSync("git", ["rev-parse", "--short=7", "HEAD"], { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    return `${sha}-${stamp}`;
  } catch {
    return stamp;
  }
}
const version = process.argv[3] || process.env.SITE_VERSION || defaultVersion();
if (!/^[\w.-]+$/.test(version) || version === "dev") throw new Error(`bad version: ${version}`);

const EXT = "(?:m?js|css|wasm|json|webmanifest|hdr|exr|jpe?g|png|webp|avif|gif|svg|ico|ktx2|bin|glb|gltf|woff2?|mp3|wav|ogg)";
const ASSET = new RegExp(`\\.${EXT}(?:\\?v=[\\w.-]+)?$`, "i");
const isLocal = (u) => u && !/^(?:[a-z][\w+.-]*:|\/\/|#)/i.test(u) && !/(^|\/)version\.json$/.test(u);
const stamp = (u) => (isLocal(u) ? `${u.replace(/\?v=[\w.-]+$/, "")}?v=${version}` : u);
const stampAsset = (u) => (ASSET.test(u) ? stamp(u) : u);

const META = /(<meta name="vu-version" content=")[^"]*(")/;

function stampHtml(src) {
  if (!META.test(src)) throw new Error('index.html lacks <meta name="vu-version">');
  return src
    .replace(META, `$1${version}$2`)
    .replace(/(<(?:script|link|img|source|audio|video|iframe)\b[^>]*?\s(?:src|href)=")([^"]+)(")/g, (_, a, u, b) => a + stamp(u) + b);
}

function stampCss(src) {
  return src
    .replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/g, (_, q, u) => `url(${q}${stamp(u)}${q})`)
    .replace(/(@import\s+)(["'])([^"']+)\2/g, (_, a, q, u) => a + q + stamp(u) + q);
}

function stampJs(src) {
  const Q = `(["'\`])`;
  return src
    // Static imports, re-exports and dynamic import().
    .replace(/(\b(?:from|import)\s*\(?\s*)(["'`])(\.{1,2}\/[^"'`\s]+)\2/g, (_, a, q, u) => a + q + stampAsset(u) + q)
    // new URL("data/x.json", import.meta.url) and new URL(`data/${name}`, import.meta.url).
    // Directory bases ("tex/") stay bare; the file names built from them are stamped below.
    .replace(new RegExp(`(new URL\\(\\s*)${Q}([^"'\`\\s]+)\\2(\\s*,\\s*import\\.meta\\.url)`, "g"),
      (_, a, q, u, b) => a + q + (u.endsWith("/") ? u : stamp(u)) + q + b)
    // Direct fetch("data/x.json") and new Worker("w.js").
    .replace(new RegExp(`(\\b(?:fetch|new (?:Shared)?Worker)\\(\\s*)${Q}([^"'\`\\s]+)\\2`, "g"),
      (_, a, q, u) => a + q + stampAsset(u) + q)
    // File names assembled in template literals: `${base}${n}.jpg`.
    .replace(/`((?:\$\{[^}`]*\}|[\w./-])+\.[a-z0-9]+(?:\?v=[\w.-]+)?)`/gi,
      (m, u) => (u.includes("${") ? `\`${stampAsset(u)}\`` : m));
}

const edit = (file, fn) => {
  const p = path.join(dir, file);
  const before = fs.readFileSync(p, "utf8");
  const after = fn(before);
  if (after !== before) fs.writeFileSync(p, after);
};

for (const f of fs.readdirSync(dir)) {
  if (f.endsWith(".html")) edit(f, stampHtml);
  else if (f.endsWith(".css")) edit(f, stampCss);
  else if (/\.m?js$/.test(f)) edit(f, stampJs);
}
fs.writeFileSync(path.join(dir, "version.json"), `${JSON.stringify({ version, built: now.toISOString() }, null, 2)}\n`);
console.log(`Stamped ${path.relative(ROOT, dir) || "."} with version ${version}`);
