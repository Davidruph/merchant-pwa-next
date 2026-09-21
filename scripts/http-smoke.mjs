import { spawn } from "node:child_process";
import assert from "node:assert/strict";
const port = 3197;
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "--port", String(port)],
  { stdio: ["ignore", "pipe", "pipe"] }
);
let output = "";
server.stdout.on("data", (chunk) => {
  output += chunk;
});
server.stderr.on("data", (chunk) => {
  output += chunk;
});
try {
  for (let i = 0; i < 100 && !output.includes("Ready in"); i++) {
    if (server.exitCode !== null)
      throw new Error("Test server exited before startup.");
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.match(output, /Ready in/);
  for (const path of [
    "/merchant",
    "/merchant?view=orders",
    "/onboarding",
    "/merchant/export",
    "/legal/accept", "/dashboard", "/orders", "/orders/new", "/customers", "/settings/team"
  ]) {
    const response = await fetch(`http://localhost:${port}${path}`, {
      redirect: "manual"
    });
    assert.equal(response.status, 307, path);
    assert.equal(
      new URL(response.headers.get("location"), `http://localhost:${port}`)
        .pathname,
      "/login",
      path
    );
    assert.match(response.headers.get("cache-control"), /no-store/);
    console.log(`PASS signed-out redirect: ${path}`);
  }
  const landing = await fetch(`http://localhost:${port}/`);
  assert.equal(landing.status, 200);
  const landingHtml = await landing.text();
  assert.match(landingHtml, /Kanti/);
  assert.match(landingHtml, /Less wahala/);
  assert.match(landingHtml, /how-it-works/);
  assert.doesNotMatch(landingHtml, /Online payments are currently simulated/);
  assert.match(landingHtml, /All rights reserved/);
  assert.match(landingHtml, /Essential only/);
  assert.doesNotMatch(
    landingHtml,
    /<script[^>]+src=["'][^"']*(?:insights\/script|vercel-scripts)/
  );
  console.log("PASS landing footer and essential-only default");
  for (const [path, heading] of [
    ["/terms", "Terms &amp; conditions"],
    ["/privacy", "Privacy notice"]
  ]) {
    const response = await fetch(`http://localhost:${port}${path}`);
    assert.equal(response.status, 200);
    assert.ok((await response.text()).includes(heading));
    console.log(`PASS public legal page: ${path}`);
  }
  const login = await fetch(`http://localhost:${port}/login`);
  assert.equal(login.status, 200);
  assert.match(await login.text(), /Send sign-in code/);
  console.log("PASS login form renders");
  const manifest=await fetch(`http://localhost:${port}/manifest.webmanifest`);
  const app=await manifest.json();assert.equal(app.name,'Kanti');assert.equal(app.display,'standalone');assert.equal(app.start_url,'/dashboard');
  for(const icon of app.icons)assert.equal((await fetch(`http://localhost:${port}${icon.src}`)).status,200);
  const worker=await fetch(`http://localhost:${port}/sw.js`);assert.equal(worker.status,200);assert.match(worker.headers.get('cache-control'),/no-store/);
  assert.equal((await fetch(`http://localhost:${port}/offline.html`)).status,200);
  console.log('PASS manifest, icons, service worker and offline page');
  const cancelled = await fetch(
    `http://localhost:${port}/auth/callback?error=access_denied`,
    { redirect: "manual" }
  );
  assert.equal(cancelled.status, 307);
  assert.match(cancelled.headers.get("location"), /\/login\?error=oauth$/);
  console.log("PASS OAuth cancellation redirect");
  const invalid = await fetch(`http://localhost:${port}/o/not-a-token`);
  assert.match(await invalid.text(), /This record isn’t available/);
  console.log("PASS invalid public token shows not-found screen");
} finally {
  server.kill("SIGTERM");
}
