import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL(".", import.meta.url));
const dist = fileURLToPath(new URL("dist", import.meta.url));

type StaticAssetsModule = {
  prepareStaticAssets: (options: {
    projectRoot: string;
    outputDirectory: string;
    staticFiles: string[];
  }) => Promise<void>;
  STATIC_FILES: string[];
};

export default defineConfig({
  root,
  publicDir: false,
  plugins: [
    {
      name: "mihwar-phase-b-entry",
      transformIndexHtml: {
        order: "pre",
        handler(html) {
          return html.replace("</head>", '  <script type="module" src="/src/main.ts"></script>\n</head>');
        }
      }
    },
    {
      name: "mihwar-legacy-static-assets",
      apply: "build",
      async closeBundle() {
        const { prepareStaticAssets, STATIC_FILES } = require("./scripts/prepare-static-assets.cjs") as StaticAssetsModule;
        await prepareStaticAssets({
          projectRoot: root,
          outputDirectory: dist,
          staticFiles: STATIC_FILES.filter((file) => file !== "index.html")
        });
      }
    }
  ],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: fileURLToPath(new URL("index.html", import.meta.url))
    }
  },
  server: {
    host: "127.0.0.1",
    port: 4192,
    strictPort: true
  }
});
