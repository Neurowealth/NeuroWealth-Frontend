#!/usr/bin/env node
/**
 * Zero-dependency Next.js bundle-size budget checker.
 *
 * Inspects `.next/build-manifest.json`, `.next/app-build-manifest.json`, and
 * `.next/static/chunks/` after `yarn build`, computes gzipped sizes for shared
 * JS, per-route First Load JS, and total emitted client JS, and reports any
 * budget exceedances.
 *
 * Usage:
 *   node scripts/check-bundle-size.mjs [--strict] [--next-dir <path>]
 *
 * Environment overrides (gzipped KB):
 *   BUNDLE_BUDGET_SHARED_KB (default: 250)
 *   BUNDLE_BUDGET_ROUTE_KB  (default: 450)
 *   BUNDLE_BUDGET_TOTAL_KB  (default: 2500)
 *   BUNDLE_BUDGET_STRICT    ("true" to exit 1 on exceedances)
 */

import {
  appendFileSync,
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

export const DEFAULT_BUDGETS = {
  sharedKb: 250,
  routeKb: 450,
  totalKb: 2500,
};

function parsePositiveNumber(value, fallback) {
  if (value === undefined || value === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function readJsonIfExists(filePath) {
  if (!existsSync(filePath)) return null;
  return JSON.parse(readFileSync(filePath, "utf8"));
}

function collectJsFiles(dirPath, baseDir, acc = []) {
  if (!existsSync(dirPath)) return acc;
  for (const entry of readdirSync(dirPath)) {
    const fullPath = path.join(dirPath, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      collectJsFiles(fullPath, baseDir, acc);
    } else if (entry.endsWith(".js")) {
      acc.push(path.relative(baseDir, fullPath).split(path.sep).join("/"));
    }
  }
  return acc;
}

function isJsChunk(chunkPath) {
  return typeof chunkPath === "string" && chunkPath.endsWith(".js");
}

/**
 * Compute raw and gzipped byte sizes for shared, per-route, and total client JS.
 */
export function analyzeBundle(nextDir) {
  const buildManifest = readJsonIfExists(
    path.join(nextDir, "build-manifest.json")
  );
  const appBuildManifest = readJsonIfExists(
    path.join(nextDir, "app-build-manifest.json")
  );

  if (!buildManifest && !appBuildManifest) {
    throw new Error(
      `No Next.js build manifests found in "${nextDir}". Run "yarn build" first.`
    );
  }

  const sizeCache = new Map();
  const getChunkSize = (relChunkPath) => {
    const normalized = relChunkPath.replace(/^\/+/, "");
    if (sizeCache.has(normalized)) return sizeCache.get(normalized);

    const fullPath = path.join(nextDir, normalized);
    if (!existsSync(fullPath)) {
      const zero = { rawBytes: 0, gzipBytes: 0 };
      sizeCache.set(normalized, zero);
      return zero;
    }

    const buf = readFileSync(fullPath);
    const sizes = {
      rawBytes: buf.length,
      gzipBytes: gzipSync(buf).length,
    };
    sizeCache.set(normalized, sizes);
    return sizes;
  };

  const sumChunks = (chunkPaths) => {
    let rawBytes = 0;
    let gzipBytes = 0;
    for (const chunkPath of new Set(chunkPaths.filter(isJsChunk))) {
      const sizes = getChunkSize(chunkPath);
      rawBytes += sizes.rawBytes;
      gzipBytes += sizes.gzipBytes;
    }
    return { rawBytes, gzipBytes };
  };

  const sharedChunks = new Set(
    [
      ...(buildManifest?.rootMainFiles ?? []),
      ...(buildManifest?.polyfillFiles ?? []),
    ].filter(isJsChunk)
  );
  const shared = sumChunks([...sharedChunks]);

  const routeMap = new Map();

  if (appBuildManifest?.pages) {
    for (const [route, chunks] of Object.entries(appBuildManifest.pages)) {
      const merged = new Set([...sharedChunks, ...(chunks ?? [])]);
      routeMap.set(route, sumChunks([...merged]));
    }
  }

  if (buildManifest?.pages) {
    const appShellChunks = buildManifest.pages["/_app"] ?? [];
    for (const [route, chunks] of Object.entries(buildManifest.pages)) {
      if (route === "/_app" || route === "/_error") continue;
      if (routeMap.has(route)) continue;
      const merged = new Set([
        ...sharedChunks,
        ...appShellChunks,
        ...(chunks ?? []),
      ]);
      routeMap.set(route, sumChunks([...merged]));
    }
  }

  const routes = [...routeMap.entries()]
    .map(([route, sizes]) => ({ route, ...sizes }))
    .sort((a, b) => b.gzipBytes - a.gzipBytes || a.route.localeCompare(b.route));

  const allChunkFiles = collectJsFiles(
    path.join(nextDir, "static", "chunks"),
    nextDir
  );
  const total = sumChunks(allChunkFiles);

  return {
    shared,
    routes,
    total,
    chunkCount: allChunkFiles.length,
  };
}

export function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

/**
 * Evaluate computed bundle metrics against configured gzipped KB budgets.
 */
export function evaluateBudgets(report, budgets = DEFAULT_BUDGETS) {
  const violations = [];

  const sharedKb = report.shared.gzipBytes / 1024;
  if (sharedKb > budgets.sharedKb) {
    violations.push({
      scope: "shared",
      actualKb: sharedKb,
      budgetKb: budgets.sharedKb,
      message: `Shared First Load JS is ${sharedKb.toFixed(1)} KB gzipped (budget: ${budgets.sharedKb} KB)`,
    });
  }

  for (const entry of report.routes) {
    const routeKb = entry.gzipBytes / 1024;
    if (routeKb > budgets.routeKb) {
      violations.push({
        scope: `route:${entry.route}`,
        actualKb: routeKb,
        budgetKb: budgets.routeKb,
        message: `Route "${entry.route}" First Load JS is ${routeKb.toFixed(1)} KB gzipped (budget: ${budgets.routeKb} KB)`,
      });
    }
  }

  const totalKb = report.total.gzipBytes / 1024;
  if (totalKb > budgets.totalKb) {
    violations.push({
      scope: "total",
      actualKb: totalKb,
      budgetKb: budgets.totalKb,
      message: `Total client JS chunks are ${totalKb.toFixed(1)} KB gzipped (budget: ${budgets.totalKb} KB)`,
    });
  }

  return violations;
}

export function formatMarkdownSummary(report, budgets, violations) {
  const lines = [
    "### Bundle Size Report (gzipped)",
    "",
    "| Metric | Actual (gzip) | Raw | Budget (gzip) | Status |",
    "|--------|---------------|-----|---------------|--------|",
    `| Shared First Load JS | ${formatKb(report.shared.gzipBytes)} | ${formatKb(report.shared.rawBytes)} | ${budgets.sharedKb.toFixed(1)} KB | ${report.shared.gzipBytes / 1024 <= budgets.sharedKb ? "PASS" : "OVER"} |`,
    `| Total Client JS (${report.chunkCount} chunks) | ${formatKb(report.total.gzipBytes)} | ${formatKb(report.total.rawBytes)} | ${budgets.totalKb.toFixed(1)} KB | ${report.total.gzipBytes / 1024 <= budgets.totalKb ? "PASS" : "OVER"} |`,
    "",
  ];

  if (report.routes.length > 0) {
    lines.push(
      "#### Largest Routes (First Load JS)",
      "",
      "| Route | First Load JS (gzip) | Raw | Budget (gzip) | Status |",
      "|-------|----------------------|-----|---------------|--------|"
    );
    for (const entry of report.routes.slice(0, 10)) {
      const ok = entry.gzipBytes / 1024 <= budgets.routeKb;
      lines.push(
        `| \`${entry.route}\` | ${formatKb(entry.gzipBytes)} | ${formatKb(entry.rawBytes)} | ${budgets.routeKb.toFixed(1)} KB | ${ok ? "PASS" : "OVER"} |`
      );
    }
    lines.push("");
  }

  if (violations.length > 0) {
    lines.push(
      `> ${violations.length} bundle budget threshold(s) exceeded. Run \`yarn analyze\` locally to inspect chunk composition.`
    );
  } else {
    lines.push("> All bundle size budgets passed.");
  }

  return lines.join("\n") + "\n";
}

function parseCliArgs(argv) {
  let strict = process.env.BUNDLE_BUDGET_STRICT === "true";
  let nextDir = path.join(process.cwd(), ".next");

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--strict") {
      strict = true;
    } else if (arg === "--next-dir" && argv[i + 1]) {
      nextDir = path.resolve(argv[++i]);
    }
  }

  return { strict, nextDir };
}

function runCli() {
  const { strict, nextDir } = parseCliArgs(process.argv.slice(2));
  const budgets = {
    sharedKb: parsePositiveNumber(
      process.env.BUNDLE_BUDGET_SHARED_KB,
      DEFAULT_BUDGETS.sharedKb
    ),
    routeKb: parsePositiveNumber(
      process.env.BUNDLE_BUDGET_ROUTE_KB,
      DEFAULT_BUDGETS.routeKb
    ),
    totalKb: parsePositiveNumber(
      process.env.BUNDLE_BUDGET_TOTAL_KB,
      DEFAULT_BUDGETS.totalKb
    ),
  };

  const report = analyzeBundle(nextDir);
  const violations = evaluateBudgets(report, budgets);
  const isGitHubActions = process.env.GITHUB_ACTIONS === "true";

  console.log("Bundle Size Summary (gzipped):");
  console.log(
    `  Shared First Load JS : ${formatKb(report.shared.gzipBytes)} (budget: ${budgets.sharedKb} KB)`
  );
  console.log(
    `  Total Client JS      : ${formatKb(report.total.gzipBytes)} across ${report.chunkCount} chunks (budget: ${budgets.totalKb} KB)`
  );

  if (report.routes.length > 0) {
    console.log("  Top routes (First Load JS):");
    for (const entry of report.routes.slice(0, 10)) {
      const marker = entry.gzipBytes / 1024 > budgets.routeKb ? "OVER" : "OK";
      console.log(
        `    [${marker}] ${entry.route}: ${formatKb(entry.gzipBytes)} (budget: ${budgets.routeKb} KB)`
      );
    }
  }

  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      formatMarkdownSummary(report, budgets, violations)
    );
  }

  if (violations.length > 0) {
    const level = strict ? "error" : "warning";
    console.log("");
    for (const violation of violations) {
      if (isGitHubActions) {
        console.log(`::${level} title=Bundle size budget::${violation.message}`);
      } else {
        console.warn(`[${level.toUpperCase()}] ${violation.message}`);
      }
    }
    console.log(
      "\nTip: run `yarn analyze` locally to inspect `.next/analyze/` and identify large modules."
    );
    if (strict) {
      process.exit(1);
    }
  } else {
    console.log("\nAll bundle size budgets passed.");
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  runCli();
}
