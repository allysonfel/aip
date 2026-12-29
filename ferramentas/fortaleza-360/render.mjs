// node render.mjs <pasta-www> <saida> <formato> <w> <h> <t0> <t1> <fps>
// Desenha os quadros no Chrome (GPU) e grava JPEGs numerados em <saida>.
import { chromium } from "playwright-core";
import fs from "fs";
import http from "http";
import path from "path";
const [, , www, saida, formato, w, h, t0, t1, fps] = process.argv;
fs.mkdirSync(saida, { recursive: true });
const srv = http.createServer((q, r) => { const f = path.join(www, q.url === "/" ? "index.html" : q.url.split("?")[0].slice(1)); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.end(fs.readFileSync(f)); }).listen(8368);
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERR", e.message));
p.on("console", (m) => m.type() === "error" && !m.text().includes("404") && console.log("ERRO", m.text().slice(0, 300)));
await p.goto("http://localhost:8368/");
await p.waitForFunction(() => window.pronto);
const passo = 1 / +fps;
let n = 0;
for (let t = +t0; t < +t1 - 1e-6; t += passo) {
  const url = await p.evaluate(([t, f, w, h]) => window.quadro(t, f, w, h), [t, formato, +w, +h]);
  fs.writeFileSync(path.join(saida, `q${String(n).padStart(4, "0")}.jpg`), Buffer.from(url.split(",")[1], "base64"));
  n++;
  if (n % 30 === 0) console.log(`${n} quadros (t=${t.toFixed(2)})`);
}
await b.close();
srv.close();
