"use strict";

const assert = require("node:assert/strict");
const { mkdtemp, mkdir, readFile, rm, writeFile } = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { prepareStaticAssets } = require("./prepare-static-assets.cjs");

test("builds static output without deleting existing public or build files", async (t) => {
  const projectRoot = await mkdtemp(path.join(os.tmpdir(), "mihwar-build-test-"));
  t.after(() => rm(projectRoot, { recursive: true, force: true }));

  await Promise.all([
    mkdir(path.join(projectRoot, "assets"), { recursive: true }),
    mkdir(path.join(projectRoot, "public"), { recursive: true }),
    mkdir(path.join(projectRoot, "node_modules/adhan/lib/bundles"), { recursive: true }),
    mkdir(path.join(projectRoot, "build-output"), { recursive: true })
  ]);
  await Promise.all([
    writeFile(path.join(projectRoot, "index.html"), "fixture page"),
    writeFile(path.join(projectRoot, "assets/fixture.svg"), "<svg />"),
    writeFile(path.join(projectRoot, "public/user-file.txt"), "preserve public"),
    writeFile(path.join(projectRoot, "build-output/user-file.txt"), "preserve output"),
    writeFile(
      path.join(projectRoot, "node_modules/adhan/lib/bundles/adhan.umd.min.js"),
      "fixture library"
    ),
    writeFile(path.join(projectRoot, "node_modules/adhan/LICENSE"), "fixture license")
  ]);

  await prepareStaticAssets({ projectRoot, staticFiles: ["index.html"] });

  assert.equal(await readFile(path.join(projectRoot, "public/user-file.txt"), "utf8"), "preserve public");
  assert.equal(await readFile(path.join(projectRoot, "build-output/user-file.txt"), "utf8"), "preserve output");
  assert.equal(await readFile(path.join(projectRoot, "build-output/index.html"), "utf8"), "fixture page");
  assert.equal(await readFile(path.join(projectRoot, "build-output/assets/fixture.svg"), "utf8"), "<svg />");
  const supabaseBundle = await readFile(path.join(projectRoot, "build-output/vendor/supabase.umd.js"), "utf8");
  assert.match(supabaseBundle, /createClient/);
  assert.equal(
    await readFile(path.join(projectRoot, "build-output/vendor/adhan.umd.min.js"), "utf8"),
    "fixture library"
  );
  assert.equal(
    await readFile(path.join(projectRoot, "build-output/vendor/ADHAN-LICENSE.txt"), "utf8"),
    "fixture license"
  );
});
