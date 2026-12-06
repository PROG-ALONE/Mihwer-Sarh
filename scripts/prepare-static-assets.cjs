"use strict";

const { copyFile, cp, mkdir, mkdtemp, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { dirname, resolve } = require("node:path");
const { build } = require("esbuild");

const OUTPUT_DIRECTORY = "build-output";

const STATIC_FILES = [
  "index.html",
  "sarh-link.html",
  "style.css",
  "roadmap.css",
  "living.css",
  "paths-lab.css",
  "organizer.css",
  "cards.css",
  "journey-world.css",
  "immersive-journey.css",
  "auth.css",
  "tracker-theme.css",
  "mihwar-app.css",
  "tracker-plus.css",
  "activity-studio.css",
  "scroll-gesture.js",
  "system-log.js",
  "frontend/api-client.js",
  "frontend/data-validation.js",
  "frontend/time-zone.js",
  "frontend/live-prayer-service.js",
  "frontend/daily-live-prayer.js",
  "frontend/worship-schedule.js",
  "frontend/daily-worship.js",
  "frontend/paged-request.js",
  "frontend/task-repository.js",
  "frontend/day-sources.js",
  "frontend/prayer-summary.js",
  "frontend/daily-summary.js",
  "frontend/live-tracker.js",
  "frontend/module-records.js",
  "frontend/development-mode.js",
  "frontend/auth.js",
  "frontend/sarh-link.js",
  "frontend/task-slice.js",
  "frontend/owner-panel.js",
  "app.js",
  "extended-validation.js",
  "progress-contract.js",
  "progress-adapters.js",
  "progress-engine.js",
  "journey-timeline.js",
  "celestial.js",
  "task-priority.js",
  "station-task-archive.js",
  "living.js",
  "extended-lifecycle.js",
  "habit-engine.js",
  "paths-lab.js",
  "organizer.js",
  "habit-ui.js",
  "recurring-tasks.js",
  "progress-heatmap.js",
  "immersive-journey.js"
];

async function waitForAll(tasks) {
  const results = await Promise.allSettled(tasks);
  const failure = results.find(result => result.status === "rejected");
  if (failure) throw failure.reason;
}

async function prepareStaticAssets({
  projectRoot = resolve(__dirname, ".."),
  outputDirectory = resolve(projectRoot, OUTPUT_DIRECTORY),
  staticFiles = STATIC_FILES
} = {}) {
  const stagingDirectory = await mkdtemp(resolve(tmpdir(), "mihwar-static-build-"));
  try {
    await waitForAll([
      ...staticFiles.map(async (file) => {
        const destination = resolve(stagingDirectory, file);
        await mkdir(dirname(destination), { recursive: true });
        await copyFile(resolve(projectRoot, file), destination);
      }),
      cp(
        resolve(projectRoot, "assets"),
        resolve(stagingDirectory, "assets"),
        { recursive: true }
      ),
      (async () => {
        const vendorDirectory = resolve(stagingDirectory, "vendor");
        await mkdir(vendorDirectory, { recursive: true });
        await waitForAll([
          build({
            entryPoints: [resolve(__dirname, "../frontend/supabase-sdk-entry.js")],
            outfile: resolve(vendorDirectory, "supabase.umd.js"),
            bundle: true,
            format: "iife",
            platform: "browser",
            target: ["es2020"]
          }),
          copyFile(
            resolve(projectRoot, "node_modules/adhan/lib/bundles/adhan.umd.min.js"),
            resolve(vendorDirectory, "adhan.umd.min.js")
          ),
          copyFile(
            resolve(projectRoot, "node_modules/adhan/LICENSE"),
            resolve(vendorDirectory, "ADHAN-LICENSE.txt")
          )
        ]);
      })()
    ]);

    await mkdir(outputDirectory, { recursive: true });
    await cp(stagingDirectory, outputDirectory, { recursive: true, force: true });
    console.log(`Prepared Vercel static output in ${OUTPUT_DIRECTORY}/.`);
  } finally {
    await rm(stagingDirectory, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 100
    });
  }
}

if (require.main === module) {
  prepareStaticAssets().catch((error) => {
    console.error("Could not prepare static assets:", error);
    process.exitCode = 1;
  });
}

module.exports = { prepareStaticAssets, STATIC_FILES };
