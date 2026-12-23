import path from "node:path";
import react from "@vitejs/plugin-react";
import { runnerImport, type AliasOptions, type Plugin, type Rollup } from "vite";
import { site, siteMeta } from "../src/content/site";
import { publicImages } from "./public-images";

const ROOT = '<div id="root"></div>';
const NO_ROOM = "\0no-room";

/** The 3D room's own file and everything it needs, so the browser can fetch them while it reads the page. */
function roomFiles(bundle: Rollup.OutputBundle) {
  const room = Object.values(bundle).find((f) => f.type === "chunk" && f.facadeModuleId?.endsWith("/mindscape/Room.tsx"));
  if (!room) throw new Error("The 3D room is not in a file of its own, so it can't be fetched early");
  const files = new Set([room.fileName]);
  for (const name of files) {
    const file = bundle[name];
    if (file?.type === "chunk") file.imports.forEach((i) => files.add(i));
  }
  return [...files];
}

/**
 * GitHub Pages only serves files, so without this the page is empty until the JavaScript has run,
 * which is all that many search engines and link previews ever see. While building, this puts the
 * real home page (heading, menu and "My world, in words") into the HTML, plus the description,
 * official address and link-preview picture from src/content/site.ts. The browser then swaps in
 * the live page, which looks the same. The 3D room itself is never loaded here.
 */
export function staticHome(alias: AliasOptions): Plugin {
  let base = "/", publicDir = "";
  return {
    name: "mindscape-static-home",
    apply: "build",
    configResolved(config) {
      base = config.base;
      publicDir = config.publicDir;
    },
    transformIndexHtml: {
      order: "post",
      async handler(html, { bundle }) {
        if (!html.includes(ROOT)) throw new Error(`pages/index.html must contain ${ROOT}`);
        const { module } = await runnerImport<{ renderHome: () => string }>(
          path.resolve(__dirname, "../pages/static-home.tsx"),
          {
            base,
            publicDir,
            logLevel: "error",
            plugins: [
              {
                name: "mindscape-no-room",
                enforce: "pre",
                resolveId: (source) => (source === "@/components/mindscape/Room" ? NO_ROOM : undefined),
                load: (id) => (id === NO_ROOM ? "export default () => null;" : undefined),
              },
              react(),
              publicImages(),
            ],
            resolve: { alias },
          },
        );
        return {
          html: html.replace(ROOT, () => `<div id="root">${module.renderHome()}</div>`),
          tags: [
            ...siteMeta.map((attrs) => ({ tag: "meta", attrs: { ...attrs }, injectTo: "head" as const })),
            { tag: "link", attrs: { rel: "canonical", href: site.url }, injectTo: "head" as const },
            ...roomFiles(bundle ?? {})
              .filter((file) => !html.includes(file))
              .map((file) => ({ tag: "link", attrs: { rel: "modulepreload", fetchpriority: "low", crossorigin: true, href: base + file }, injectTo: "head" as const })),
          ],
        };
      },
    },
  };
}
