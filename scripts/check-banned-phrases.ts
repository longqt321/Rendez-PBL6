import { Glob } from "bun";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

interface BannedConfig {
  phrases: string[];
}

const repoRoot = path.resolve(import.meta.dir, "..");
const configPath = path.join(repoRoot, "docs", "banned-phrases.json");
const config = JSON.parse(readFileSync(configPath, "utf8")) as BannedConfig;
const scanRoots = [
  "frontend/src/features",
  "frontend/src/components",
  "frontend/src/stores",
];
const glob = new Glob("**/*.{ts,tsx}");

const violations: string[] = [];

for (const relativeRoot of scanRoots) {
  const absoluteRoot = path.join(repoRoot, relativeRoot);
  if (!existsSync(absoluteRoot)) {
    continue;
  }
  for (const relativeFile of glob.scanSync({ cwd: absoluteRoot })) {
    if (relativeFile.includes(".test.") || relativeFile.includes(".spec.")) {
      continue;
    }
    const fullPath = path.join(absoluteRoot, relativeFile);
    const lines = readFileSync(fullPath, "utf8").split("\n");
    for (let idx = 0; idx < lines.length; idx += 1) {
      const line = lines[idx] ?? "";
      for (const phrase of config.phrases) {
        if (line.includes(phrase)) {
          violations.push(
            `${relativeRoot}/${relativeFile}:${idx + 1}: forbidden phrase "${phrase}"`,
          );
        }
      }
    }
  }
}

if (violations.length > 0) {
  console.error(violations.join("\n"));
  process.exit(1);
}

console.log(`check:banned passed (${config.phrases.length} phrases checked)`);
