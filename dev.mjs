import { context } from "esbuild";
import { createServer } from "node:http";

const port = Number.parseInt(process.env.PORT || "5500", 10);
const build = await context({
  entryPoints: ["src/index.js"],
  bundle: true,
  format: "esm",
  sourcemap: "inline",
  write: false,
});

async function getBundle() {
  const result = await build.rebuild();
  return result.outputFiles[0].text;
}

createServer(async (request, response) => {
  const path = new URL(request.url || "/", `http://${request.headers.host}`).pathname;
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Cache-Control", "no-store");

  if (request.method === "OPTIONS") {
    response.writeHead(204, { "Access-Control-Allow-Methods": "GET, OPTIONS" });
    response.end();
    return;
  }

  if (path === "/bundle.js") {
    try {
      const bundle = await getBundle();
      response.writeHead(200, { "Content-Type": "application/javascript" });
      response.end(bundle);
    } catch (error) {
      console.error("[dev] The build failed.", error);
      response.writeHead(500, { "Content-Type": "text/plain" });
      response.end(`The local build failed. ${error.message}`);
    }
    return;
  }

  response.writeHead(404);
  response.end("Not found");
}).listen(port, "127.0.0.1", () => {
  console.log(`The local bundle is at http://127.0.0.1:${port}/bundle.js`);
});
