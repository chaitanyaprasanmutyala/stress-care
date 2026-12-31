import { build } from "vite";
import { readFileSync, writeFileSync } from "node:fs";
import { extname } from "node:path";

const { output } = await build({
  build: {
    write: false,
    assetsInlineLimit: Infinity,
    modulePreload: false,
    rolldownOptions: { output: { codeSplitting: false } },
    chunkSizeWarningLimit: 1800,
  },
});
const mime = { ".webp": "image/webp", ".svg": "image/svg+xml" };
function embed(url) {
  const data = readFileSync("public" + url.replace(/^\./, ""));
  return "data:" + mime[extname(url)] + ";base64," + data.toString("base64");
}
const scripts = output.filter((o) => o.type === "chunk");
if (scripts.length !== 1) throw new Error("Expected one JS bundle");
const css = output.find((o) => o.fileName.endsWith(".css")).source;
const js = scripts[0].code.replace(/<\/script/gi, "<\\/script");
const licenses = ["Caveat", "NunitoSans"]
  .map((name) => readFileSync("public/" + name + "-LICENSE.txt", "utf8"))
  .join("\n");
const html = readFileSync("index.html", "utf8")
  .replace(
    "</head>",
    () => "<style>" + css + "</style>\n<!--\n" + licenses + "\n-->\n</head>",
  )
  .replace(
    /<script[^>]*src="\/src\/main.tsx"><\/script>/,
    () => '<script type="module">' + js + "</script>",
  )
  .replace(
    /\.?\/(lotus\.svg|lake\.webp|flowers\.webp|activities\.webp|more\.webp|grain\.svg)/g,
    embed,
  );
writeFileSync(process.argv[2] || "dist/STRESSCARE.html", html);
