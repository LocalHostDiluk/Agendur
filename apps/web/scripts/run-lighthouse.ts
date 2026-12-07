import assert from "node:assert/strict";
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import lighthouse, { type SharedFlagsSettings } from "lighthouse";
import { setupLiveFixtures } from "./lh-live-fixtures";
import { startSupabaseStub } from "./lh-supabase-stub";

type FormFactor = "mobile" | "desktop";
interface RouteDef { path: string; auth: "none" | "populated" | "onboarding"; }
interface RunSample { score: number; fcpMs: number; lcpMs: number; tbtMs: number; cls: number; siMs: number; ttfbMs: number; transferKb: number; }
interface RouteReport extends RunSample { path: string; formFactor: FormFactor; runs: number; }

const WEB_DIR = join(import.meta.dir, "..");
const PORT = 3107;
const APP_ORIGIN = `http://127.0.0.1:${PORT}`;
const OUT_DIR = join(WEB_DIR, ".lighthouse");

function parseArg(name: string, fallback: string): string {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}

function ensureNodeShimEnv(extra: Record<string, string>): Record<string, string> {
  const env = { ...process.env, ...extra } as Record<string, string>;
  if (!Bun.which("node")) {
    const shimDir = "/tmp/agendur-node-shim";
    mkdirSync(shimDir, { recursive: true });
    if (!existsSync(join(shimDir, "node"))) symlinkSync(process.execPath, join(shimDir, "node"));
    env.PATH = `${shimDir}:${env.PATH ?? ""}`;
  }
  return env;
}

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 9223;
      srv.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

function collectChunkStats() {
  const chunksDir = join(WEB_DIR, ".next", "static");
  const files: { file: string; bytes: number }[] = [];
  const walk = (dir: string) => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (entry.endsWith(".js") || entry.endsWith(".css")) {
        files.push({ file: full.slice(chunksDir.length + 1), bytes: statSync(full).size });
      }
    }
  };
  walk(chunksDir);
  files.sort((a, b) => b.bytes - a.bytes);
  const sum = (ext: string) => +(files.filter((f) => f.file.endsWith(ext)).reduce((s, f) => s + f.bytes, 0) / 1024).toFixed(1);
  return { totalJsKb: sum(".js"), totalCssKb: sum(".css"), topFiles: files.slice(0, 15).map((f) => ({ ...f, kb: +(f.bytes / 1024).toFixed(1) })) };
}

async function waitReady(url: string) {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(url); if (r.ok || r.status < 500) return; } catch { /* retry */ }
    await Bun.sleep(250);
  }
  throw new Error(`Timeout waiting for ${url}`);
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

async function runSingleAudit(url: string, port: number, formFactor: FormFactor, cookie?: string): Promise<RunSample> {
  const desktopCfg = {
    formFactor: "desktop" as const,
    throttling: { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1, requestLatencyMs: 0, downloadThroughputKbps: 10240, uploadThroughputKbps: 5120 },
    screenEmulation: { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false },
    emulatedUserAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36",
  };
  const clearStorageTypes: SharedFlagsSettings["clearStorageTypes"] = ["file_systems", "shader_cache", "service_workers", "cache_storage", "cookies"];
  const config = {
    extends: "lighthouse:default",
    settings: {
      onlyCategories: ["performance"],
      clearStorageTypes,
      ...(formFactor === "desktop" ? desktopCfg : { formFactor: "mobile" as const }),
    },
  };
  const res = await lighthouse(url, { port, output: "json", logLevel: "error", extraHeaders: cookie ? { Cookie: cookie } : {} }, config);
  assert.ok(res?.lhr, `Empty LHR for ${url}`);
  const finalPath = new URL(res.lhr.finalDisplayedUrl).pathname;
  const targetPath = new URL(url).pathname;
  assert.equal(finalPath, targetPath, `Redirected ${targetPath} -> ${finalPath}`);
  const a = res.lhr.audits;
  const num = (id: string) => Math.round(a[id]?.numericValue ?? 0);
  return {
    score: Math.round((res.lhr.categories.performance?.score ?? 0) * 100),
    fcpMs: num("first-contentful-paint"),
    lcpMs: num("largest-contentful-paint"),
    tbtMs: num("total-blocking-time"),
    cls: +(a["cumulative-layout-shift"]?.numericValue ?? 0).toFixed(3),
    siMs: num("speed-index"),
    ttfbMs: num("server-response-time"),
    transferKb: +((a["total-byte-weight"]?.numericValue ?? 0) / 1024).toFixed(1),
  };
}

async function main() {
  const mode = parseArg("mode", "stub") as "stub" | "live";
  const label = parseArg("label", "baseline");
  const runs = Number(parseArg("runs", process.env.LH_RUNS || (mode === "live" ? "2" : "3")));
  mkdirSync(OUT_DIR, { recursive: true });
  const env = ensureNodeShimEnv(
    mode === "stub"
      ? { NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54329", NEXT_PUBLIC_SUPABASE_ANON_KEY: "lh-anon", SUPABASE_SERVICE_ROLE_KEY: "lh-srv", UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "", SENTRY_DSN: "", NEXT_PUBLIC_SENTRY_DSN: "", NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY: "1x00000000000000000000AA", CLOUDFLARE_TURNSTILE_SECRET_KEY: "1x00000000000000000000000000000000AA" }
      : {},
  );
  const buildProc = Bun.spawnSync(["bun", "run", "build"], { cwd: WEB_DIR, env, stdout: "inherit", stderr: "inherit" });
  assert.equal(buildProc.exitCode, 0, "next build failed");
  const chunkStats = collectChunkStats();
  const stub = mode === "stub" ? startSupabaseStub(54329) : null;
  let server = Bun.spawn(["bun", "run", "start", "-H", "127.0.0.1", "-p", String(PORT)], { cwd: WEB_DIR, env, stdout: "inherit", stderr: "inherit" });
  let cleanupLive: (() => Promise<void>) | null = null;
  const chromePort = await getFreePort();
  const profileDir = `/tmp/agendur-lh-chrome-${Date.now()}`;
  const homeDir = "/tmp/agendur-lh-home";
  mkdirSync(join(homeDir, ".config"), { recursive: true });
  mkdirSync(join(homeDir, ".cache"), { recursive: true });
  const rawChrome = chromium.executablePath();
  const hsPath = rawChrome.replace(/\/chromium-(\d+)\/chrome-linux64\/chrome$/, "/chromium_headless_shell-$1/chrome-headless-shell-linux64/chrome-headless-shell");
  const chromeBin = existsSync(hsPath) ? hsPath : rawChrome;
  const chromeEnv = { ...env, HOME: homeDir, XDG_CONFIG_HOME: join(homeDir, ".config"), XDG_CACHE_HOME: join(homeDir, ".cache") };
  const chrome = Bun.spawn([chromeBin, "--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", `--remote-debugging-port=${chromePort}`, `--user-data-dir=${profileDir}`], { env: chromeEnv, stdout: "ignore", stderr: "ignore" });
  try {
    await Promise.all([waitReady(`${APP_ORIGIN}/login`), waitReady(`http://127.0.0.1:${chromePort}/json/version`)]);
    let populatedCookie = "";
    let onboardingCookie = "";
    let publicSlug = "demo-lh";
    if (mode === "stub") {
      const loginCookie = async (email: string) => {
        const r = await fetch(`${APP_ORIGIN}/api/auth/login`, { method: "POST", headers: { Origin: APP_ORIGIN, "Content-Type": "application/json" }, body: JSON.stringify({ email, password: "lh-password" }) });
        assert.equal(r.status, 200, `Stub login failed for ${email}`);
        return r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
      };
      [populatedCookie, onboardingCookie] = await Promise.all([loginCookie("owner-populated@lh.local"), loginCookie("owner-onboarding@lh.local")]);
    } else {
      const live = await setupLiveFixtures(APP_ORIGIN);
      populatedCookie = live.populatedCookie;
      onboardingCookie = live.onboardingCookie;
      publicSlug = live.publicSlug;
      cleanupLive = live.cleanup;
    }
    writeFileSync(join(OUT_DIR, "auth-headers.json"), JSON.stringify({ Cookie: populatedCookie }, null, 2));
    writeFileSync(join(OUT_DIR, "onboarding-headers.json"), JSON.stringify({ Cookie: onboardingCookie }, null, 2));

    const routes: RouteDef[] = [
      { path: "/", auth: "none" }, { path: "/beneficios", auth: "none" }, { path: "/login", auth: "none" }, { path: "/register", auth: "none" }, { path: `/reserva/${publicSlug}`, auth: "none" },
      { path: "/dashboard", auth: "populated" }, { path: "/agendas", auth: "populated" }, { path: "/sucursales", auth: "populated" }, { path: "/personal", auth: "populated" },
      { path: "/configuracion", auth: "populated" }, { path: "/pagos", auth: "populated" }, { path: "/reportes", auth: "populated" }, { path: "/onboarding", auth: "onboarding" },
    ];
    const cookieFor = (auth: RouteDef["auth"]) => (auth === "populated" ? populatedCookie : auth === "onboarding" ? onboardingCookie : undefined);
    for (const r of routes) {
      const c = cookieFor(r.auth);
      const res = await fetch(`${APP_ORIGIN}${r.path}`, { headers: c ? { Cookie: c } : undefined, redirect: "manual" });
      assert.equal(res.status, 200, `Smoke Gate failed for ${r.path}: HTTP ${res.status}`);
    }
    const results: RouteReport[] = [];
    for (const formFactor of ["mobile", "desktop"] as const) {
      if (formFactor === "desktop") {
        if (mode === "stub") {
          server.kill(); await server.exited;
          server = Bun.spawn(["bun", "run", "start", "-H", "127.0.0.1", "-p", String(PORT)], { cwd: WEB_DIR, env, stdout: "inherit", stderr: "inherit" });
          await waitReady(`${APP_ORIGIN}/login`);
        } else {
          process.stdout.write("Waiting 62s for Upstash rate-limit window reset before Desktop live pass...\n");
          await Bun.sleep(62_000);
        }
      }
      for (const r of routes) {
        const samples: RunSample[] = [];
        for (let i = 0; i < runs; i++) samples.push(await runSingleAudit(`${APP_ORIGIN}${r.path}`, chromePort, formFactor, cookieFor(r.auth)));
        const med: RouteReport = {
          path: r.path, formFactor, runs,
          score: Math.round(median(samples.map((s) => s.score))), fcpMs: Math.round(median(samples.map((s) => s.fcpMs))),
          lcpMs: Math.round(median(samples.map((s) => s.lcpMs))), tbtMs: Math.round(median(samples.map((s) => s.tbtMs))),
          cls: +median(samples.map((s) => s.cls)).toFixed(3), siMs: Math.round(median(samples.map((s) => s.siMs))),
          ttfbMs: Math.round(median(samples.map((s) => s.ttfbMs))), transferKb: +median(samples.map((s) => s.transferKb)).toFixed(1),
        };
        results.push(med);
        process.stdout.write(`[${mode}/${formFactor}] ${r.path} -> Score ${med.score} | LCP ${med.lcpMs}ms | TBT ${med.tbtMs}ms | CLS ${med.cls} | ${med.transferKb}KB\n`);
      }
    }
    writeFileSync(join(OUT_DIR, `${label}-${mode}.json`), JSON.stringify({ label, mode, createdAt: new Date().toISOString(), chunkStats, results }, null, 2));
  } finally {
    if (cleanupLive) await cleanupLive();
    chrome.kill();
    server.kill();
    stub?.stop(true);
    rmSync(profileDir, { recursive: true, force: true });
  }
}

await main();
