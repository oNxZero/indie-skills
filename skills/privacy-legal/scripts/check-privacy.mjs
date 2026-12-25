#!/usr/bin/env node
// Fails the build when the code stores something on the visitor's device, or lets the browser
// contact a host, that the privacy policy does not name. Run it as "prebuild" in package.json.
// Fix the policy or the code, not this check.
//
// Configure the constants below for your project:
//   POLICY_FILE   file holding the policy text (both binding languages)
//   SECTIONS      how to cut each language's text out of that file
//   KEY_PATTERN   regex matching your own storage key names (prefix them, e.g. "app."). Plain keys
//                 ("sound") or keys held in a constant are missed unless this matches them; add a
//                 browser check that reads real storage too (see SKILL.md "Two checks, not one")
//   CSP_FILE      file containing your Content-Security-Policy
//   NAMED         host -> word that must appear in the policy (null = your own host)
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const DIRS = ["components", "pages", "app", "src", "util"];
const POLICY_FILE = "util/legalCopy.js";
const SECTIONS = (text) => {
  const p = text.slice(text.indexOf("export const PRIVACY"), text.indexOf("export const TERMS"));
  return { German: p.slice(0, p.indexOf("\n  en: [")), English: p.slice(p.indexOf("\n  en: [")) };
};
const KEY_PATTERN = /["'`](app[.-][A-Za-z0-9_.:-]*)/g;
const REMOVED_ONLY = new Set([]); // keys the code only deletes, never writes
const CSP_FILE = "next.config.js";
const NAMED = {
  "example.com": null,
  "challenges.cloudflare.com": "Turnstile",
};

const exists = (p) => { try { statSync(p); return true; } catch { return false; } };
function files(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { if (name !== "node_modules") out.push(...files(p)); }
    else if (/\.(js|jsx|mjs|ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

const langs = SECTIONS(readFileSync(join(ROOT, POLICY_FILE), "utf8"));
const problems = [];

for (const file of DIRS.map((d) => join(ROOT, d)).filter(exists).flatMap(files)) {
  const src = readFileSync(file, "utf8");
  if (!/localStorage|sessionStorage|indexedDB|document\.cookie/.test(src)) continue;
  for (const m of src.matchAll(KEY_PATTERN)) {
    const key = m[1].replace(/[.:]$/, "");
    if (REMOVED_ONLY.has(key)) continue;
    for (const [lang, text] of Object.entries(langs)) {
      if (!text.includes(key)) problems.push(`${file.replace(ROOT + "/", "")}: storage key "${key}" is not named in the ${lang} policy`);
    }
  }
}

const csp = (readFileSync(join(ROOT, CSP_FILE), "utf8").match(/default-src[^"`]+/) || [""])[0];
for (const host of new Set([...csp.matchAll(/https:\/\/([a-z0-9.-]+)/g)].map((m) => m[1]))) {
  if (!(host in NAMED)) { problems.push(`${CSP_FILE}: the CSP allows ${host}; name it in the policy and add it to NAMED`); continue; }
  const word = NAMED[host];
  if (!word) continue;
  for (const [lang, text] of Object.entries(langs)) {
    if (!text.includes(word)) problems.push(`${CSP_FILE}: ${host} (${word}) is not named in the ${lang} policy`);
  }
}

if (problems.length) {
  console.error("Privacy check failed:\n- " + [...new Set(problems)].join("\n- "));
  process.exit(1);
}
console.log("Privacy check passed: storage keys and outside hosts are all in the policy.");
