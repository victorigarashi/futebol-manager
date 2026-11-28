// 3D visual benchmark: Corinthians x São Paulo in the Lab (full match vs the bot, V6 like the
// competitions), keyboard play, FPS every second, renderer counters, broadcast screenshots.
//   node scripts/visual-bench.cjs <app> <outDir> <label> <gpu: intel|nvidia|swiftshader> [seconds]
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
(async () => {
  const [APP, out, label, gpu = "intel", secs = "70"] = process.argv.slice(2);
  fs.mkdirSync(out, { recursive: true });
  const args = gpu === "swiftshader" ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
    : ["--headless=new", "--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=gl"];
  const env = gpu === "nvidia" ? { ...process.env, __NV_PRIME_RENDER_OFFLOAD: "1", __GLX_VENDOR_LIBRARY_NAME: "nvidia" } : process.env;
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args, env });
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  await context.addInitScript(() => {
    localStorage.setItem("bm_match_experience", "3D"); localStorage.setItem("bm_lab_engine", "v6"); localStorage.setItem("bm_match_quality", "high");
    window.__frames = 0; const tick = () => { window.__frames += 1; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(APP + "#lab");
  const gpuName = await page.evaluate(() => { const g = document.createElement("canvas").getContext("webgl2"); const e = g && g.getExtension("WEBGL_debug_renderer_info"); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "?"; });
  await page.getByRole("radio", { name: /Partida completa/ }).first().click();
  await page.getByRole("combobox", { name: "Mandante" }).selectOption("COR");
  await page.getByRole("combobox", { name: "Visitante" }).selectOption("SAO");
  await page.getByRole("combobox", { name: /Motor/ }).selectOption("v6").catch(() => {});
  await page.getByRole("button", { name: /Jogar cenário/ }).click();
  await page.waitForFunction(() => window.__bmMatch && window.__bmMatch.view(), null, { timeout: 30000 });
  await page.waitForFunction(() => window.__bm3d, null, { timeout: 30000 }).catch(() => {});
  const fps = [], counters = [], shots = [];
  let last = await page.evaluate(() => window.__frames), lastT = Date.now(), n = 0, ended = null;
  const t0 = Date.now();
  while (Date.now() - t0 < Number(secs) * 1000) {
    await page.waitForTimeout(1000);
    const [frames, c, v] = await page.evaluate(() => [window.__frames, window.__bm3d, window.__bmMatch?.view?.()]);
    const now = Date.now();
    fps.push(((frames - last) * 1000) / (now - lastT)); last = frames; lastT = now;
    if (c) counters.push(c);
    n += 1;
    if (v?.your_turn && v.state === "DECISION") {
      if (shots.length < 3 && n % 2 === 0) { const f = path.join(out, `${label}-${gpu}-decisao-${shots.length + 1}.png`); await page.screenshot({ path: f }); shots.push(f); }
      const o = v.opportunity, i = o.roster.findIndex((p) => p.id === o.carrier), x = o.positions[i][0];
      const near = o.right === false ? x < 0.25 : x > 0.75;
      for (const k of (near || o.actions >= 3 ? ["5", "ArrowUp", "ArrowUp", "Enter"] : ["Tab", "Enter"])) { await page.keyboard.press(k); await page.waitForTimeout(80); }
    } else if (n % 12 === 0) {
      const f = path.join(out, `${label}-${gpu}-jogo-${n}.png`); await page.screenshot({ path: f }); shots.push(f);
    }
    if (v?.state === "FINISHED") { ended = { minute: v.minute, score: v.score }; break; }
  }
  const sorted = [...fps].sort((a, b) => a - b), q = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  const mean = (k) => counters.length ? Math.round(counters.reduce((s, c) => s + (c[k] || 0), 0) / counters.length * 100) / 100 : null;
  const report = { label, gpu, gpu_name: gpuName, viewport: "1600x900", seconds: fps.length,
    fps: { mean: Math.round(fps.reduce((a, b) => a + b, 0) / fps.length * 10) / 10, p50: Math.round(q(0.5) * 10) / 10, p5: Math.round(q(0.05) * 10) / 10, min: Math.round(sorted[0] * 10) / 10 },
    render: { triangles: mean("triangles"), draw_calls: mean("calls"), frame_ms_cpu: mean("frame_ms"), textures: counters.at(-1)?.textures, geometries: counters.at(-1)?.geometries, players: counters.at(-1)?.players, shadows: counters.at(-1)?.shadows, quality: counters.at(-1)?.quality },
    finished: ended, screenshots: shots.map((f) => path.basename(f)), page_errors: errors };
  fs.writeFileSync(path.join(out, `${label}-${gpu}.json`), JSON.stringify(report, null, 1));
  console.log(JSON.stringify(report));
  await browser.close();
})();
