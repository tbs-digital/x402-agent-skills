// Run before the first push: node tests/tools/prepublish.mjs
// Exits 1 while the repository still holds a placeholder or lacks the fields a published plugin needs.
// It is not part of `node --test`: it is meant to fail until the repository has its public address.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../helpers/mock.mjs";

const problems = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if ([".git", "node_modules"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else {
      const rel = path.relative(ROOT, full);
      if (rel === "tests/tools/prepublish.mjs" || rel === "MAINTAINING.md") continue;
      fs.readFileSync(full, "utf8").split("\n").forEach((line, i) => {
        if (/\bOWNER\b/.test(line)) problems.push(`${rel}:${i + 1} placeholder OWNER`);
      });
    }
  }
};
walk(ROOT);
const plugin = JSON.parse(fs.readFileSync(path.join(ROOT, ".claude-plugin", "plugin.json"), "utf8"));
if (!plugin.repository) problems.push(".claude-plugin/plugin.json has no repository field");
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("prepublish: ok");
