#!/usr/bin/env node

const { spawn } = require("node:child_process");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright-core");
const sharp = require("sharp");

const rootDir = path.resolve(__dirname, "..");

const PAGE_READY_TIMEOUT = 30000;
const PAGE_MIN_TEXT_LENGTH = 1;
const PAGE_STABLE_WAIT = 2500;
const CONTENT_TILE_HEIGHT = 2000;

const config = {
  project: path.join(rootDir, "unpackage/dist/build/mp-alipay"), // 支付宝小程序产物路径
  outputDir: path.join(rootDir, "screenshots/mp-alipay"), // 截图输出路径
  minidevOutput: path.join(rootDir, ".tmp/minidev-mp-alipay"), // minidev 编译输出路径
  appId: "touristappid",
  devServerPort: 3456,
  chromeExecutable: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  viewport: { width: 1280, height: 900 },
  phone: { width: 390, background: "#f8f8f8" },
  crop: {
    screenX: 32,
    screenWidth: 361,
    navigation: { top: 100, height: 41 }
  }
};

const stripAnsi = (text) =>
  text.replace(/\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~])/g, "");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function formatDuration(ms) {
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)}s`;

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.round(seconds % 60);
  return `${minutes}m ${remainingSeconds}s`;
}

const safeName = (text) =>
  text.replace(/^\//, "").replace(/\/+/g, "-").replace(/[^a-zA-Z0-9._-]+/g, "-");

const joinPagePath = (...parts) =>
  parts.filter(Boolean).join("/").replace(/\/+/g, "/").replace(/^\//, "");

const normalizePagePath = (pagePath) => pagePath.replace(/^\//, "");

function filterRequestedPages(pages) {
  const requestedPages = process.argv.slice(2).map(normalizePagePath);
  if (requestedPages.length === 0) return pages;

  const pageSet = new Set(pages.map(normalizePagePath));
  const missingPages = requestedPages.filter((pagePath) => !pageSet.has(pagePath));
  if (missingPages.length > 0) {
    throw new Error(`Pages not found in app.json: ${missingPages.join(", ")}`);
  }

  return requestedPages;
}

async function getAlipayPages(config) {
  const appJsonPath = path.join(config.project, "app.json");
  const app = JSON.parse(await fs.readFile(appJsonPath, "utf8"));
  const tabBarPages = new Set(
    [...(app.tabBar?.items ?? []), ...(app.tabBar?.list ?? [])]
      .map((item) => item.pagePath)
      .filter(Boolean)
  );
  const mainPages = app.pages ?? [];
  const subPackagePages = (app.subPackages ?? []).flatMap((subPackage) =>
    (subPackage.pages ?? []).map((pagePath) => joinPagePath(subPackage.root, pagePath))
  );

  const pages = [...new Set([...mainPages, ...subPackagePages])]
    .filter((pagePath) => !tabBarPages.has(pagePath))
    .filter((pagePath) => !pagePath.startsWith("pages/tabBar/"));
  return filterRequestedPages(pages);
}

function startMinidev(config) {
  const child = spawn(
    "npx",
    [
      "minidev",
      "dev",
      "--project",
      config.project,
      "--output",
      config.minidevOutput,
      "--app-id",
      config.appId,
      "--port",
      String(config.devServerPort),
      "--no-auto-push",
      "--no-auto-open"
    ],
    {
      cwd: rootDir,
      stdio: ["pipe", "pipe", "pipe"],
      detached: process.platform !== "win32"
    }
  );

  const output = { text: "" };
  const collect = (chunk) => {
    output.text += stripAnsi(String(chunk));
  };
  child.stdout.on("data", collect);
  child.stderr.on("data", collect);

  return { child, output };
}

async function stopMinidev(child) {
  if (child.exitCode !== null) return;

  const kill = (signal) => {
    try {
      if (process.platform !== "win32") process.kill(-child.pid, signal);
      else child.kill(signal);
    } catch (error) {
      if (error.code !== "ESRCH") throw error;
    }
  };

  child.stdin.end();
  kill("SIGINT");
  await sleep(3000);
  if (child.exitCode === null) kill("SIGTERM");
  await sleep(1000);
}

async function cleanupMinidevOutput(config) {
  try {
    await fs.rm(config.minidevOutput, { recursive: true, force: true });
  } catch (error) {
    console.warn(`failed to cleanup ${path.relative(rootDir, config.minidevOutput)}: ${error.message}`);
  }
}

async function waitForOutput(output, predicate, timeout, description, from = 0) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeout) {
    const result = predicate(output.text.slice(from));
    if (result) return result;
    await sleep(300);
  }

  throw new Error(`Timed out waiting for ${description}`);
}

async function waitForMinidevReady(output) {
  await waitForOutput(
    output,
    (text) => text.includes("可以继续执行以下命令"),
    180000,
    "minidev ready"
  );
}

async function getWebUrl(child, output, pagePath) {
  const start = output.text.length;
  child.stdin.write(`web --page ${pagePath}\n`);

  return waitForOutput(
    output,
    (text) => {
      const matches = Array.from(text.matchAll(/bundled:\s*['"]([^'"]+)['"]/g));
      return matches.at(-1)?.[1];
    },
    90000,
    `web url for ${pagePath}`,
    start
  );
}

async function getAppFrame(page, pagePath) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < 30000) {
    const exact = page.frames().find((frame) => frame.url().includes(`index.html#${pagePath}`));
    const fallback = page.frames().find((frame) => /\/index\.html#/.test(frame.url()));
    if (exact || fallback) return exact || fallback;
    await sleep(300);
  }

  throw new Error(`Cannot find app iframe: ${pagePath}`);
}

async function waitForPageReady(frame, pagePath) {
  const startedAt = Date.now();
  let lastState = null;

  while (Date.now() - startedAt < PAGE_READY_TIMEOUT) {
    lastState = await frame.evaluate(() => ({
      textLength: document.body?.innerText?.trim().length ?? 0,
      childElementCount: document.body?.childElementCount ?? 0,
      scrollHeight: document.documentElement.scrollHeight
    }));

    if (
      lastState.childElementCount > 0 &&
      (lastState.textLength >= PAGE_MIN_TEXT_LENGTH || lastState.scrollHeight > 0)
    ) {
      return;
    }
    await sleep(300);
  }

  throw new Error(`Page not ready: ${pagePath}, ${JSON.stringify(lastState)}`);
}

async function captureContent(browser, frame, config, filePath) {
  const snapshot = await frame.evaluate(({ width, background }) => {
    const clone = document.documentElement.cloneNode(true);
    clone.querySelectorAll("script,noscript").forEach((node) => node.remove());

    const style = document.createElement("style");
    style.textContent = `
      html,body{
        margin:0!important;
        width:${width}px!important;
        overflow:visible!important;
        background:${background}!important;
      }
      *{box-sizing:border-box}
    `;
    clone.querySelector("head").appendChild(style);

    return {
      html: `<!doctype html>${clone.outerHTML}`,
      height: document.documentElement.scrollHeight
    };
  }, config.phone);

  const pageHeight = Math.max(1, Math.ceil(snapshot.height));
  const page = await browser.newPage({
    viewport: {
      width: config.phone.width,
      height: Math.min(pageHeight, CONTENT_TILE_HEIGHT)
    },
    deviceScaleFactor: 1
  });

  try {
    await page.setContent(snapshot.html, { waitUntil: "domcontentloaded" });
    try {
      await page.screenshot({ path: filePath, fullPage: true });
    } catch {
      await captureContentByTiles(page, filePath, {
        width: config.phone.width,
        height: pageHeight,
        background: config.phone.background
      });
    }
  } finally {
    await page.close();
  }
}

async function captureContentByTiles(page, filePath, { width, height, background }) {
  const tiles = [];

  for (let top = 0; top < height; top += CONTENT_TILE_HEIGHT) {
    const tileHeight = Math.min(CONTENT_TILE_HEIGHT, height - top);
    await page.evaluate((scrollTop) => window.scrollTo(0, scrollTop), top);
    await page.waitForTimeout(100);
    tiles.push({
      input: await page.screenshot({
        type: "png",
        clip: { x: 0, y: 0, width, height: tileHeight }
      }),
      left: 0,
      top
    });
  }

  await sharp({
    create: {
      width,
      height,
      channels: 4,
      background
    }
  })
    .composite(tiles)
    .png()
    .toFile(filePath);
}

async function crop(source, area, config) {
  return sharp(source)
    .extract({
      left: config.crop.screenX,
      top: area.top,
      width: config.crop.screenWidth,
      height: area.height
    })
    .resize({ width: config.phone.width })
    .png()
    .toBuffer();
}

async function composeLongImage(viewportPath, contentPath, outputPath, config) {
  const header = await crop(viewportPath, config.crop.navigation, config);
  const content = await sharp(contentPath).resize({ width: config.phone.width }).png().toBuffer();

  const [headerInfo, contentInfo] = await Promise.all([
    sharp(header).metadata(),
    sharp(content).metadata()
  ]);
  const composites = [
    { input: header, left: 0, top: 0 },
    { input: content, left: 0, top: headerInfo.height }
  ];
  let height = headerInfo.height + contentInfo.height;

  await sharp({
    create: {
      width: config.phone.width,
      height,
      channels: 4,
      background: config.phone.background
    }
  })
    .composite(composites)
    .png()
    .toFile(outputPath);
}

async function captureViewport(page, filePath) {
  try {
    await page.screenshot({ path: filePath, fullPage: false });
    return true;
  } catch (error) {
    await page.waitForTimeout(1000);
    try {
      await page.screenshot({ path: filePath, fullPage: false });
      return true;
    } catch {
      return false;
    }
  }
}

async function screenshotPage(browser, url, pagePath, config) {
  const name = safeName(pagePath);
  const viewportPath = path.join(config.outputDir, `${name}.viewport.png`);
  const contentPath = path.join(config.outputDir, `${name}.content.png`);
  const outputPath = path.join(config.outputDir, `${name}.png`);

  const page = await browser.newPage({
    viewport: config.viewport,
    deviceScaleFactor: 1
  });

  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });

    const frame = await getAppFrame(page, pagePath);
    await waitForPageReady(frame, pagePath);
    await page.waitForTimeout(PAGE_STABLE_WAIT);

    const hasViewport = await captureViewport(page, viewportPath);
    await captureContent(browser, frame, config, contentPath);
    if (hasViewport) {
      await composeLongImage(viewportPath, contentPath, outputPath, config);
    } else {
      await sharp(contentPath).resize({ width: config.phone.width }).png().toFile(outputPath);
    }

    await fs.rm(viewportPath, { force: true });
    await fs.rm(contentPath, { force: true });

    return outputPath;
  } finally {
    await page.close();
  }
}

async function main() {
  const startedAt = Date.now();

  await fs.mkdir(config.outputDir, { recursive: true });
  config.pages = await getAlipayPages(config);

  const minidev = startMinidev(config);
  let browser;

  try {
    await waitForMinidevReady(minidev.output);

    browser = await chromium.launch({
      headless: true,
      executablePath: config.chromeExecutable
    });

    const failures = [];

    console.log(`capturing ${config.pages.length} pages`);
    for (const pagePath of config.pages) {
      const pageStartedAt = Date.now();
      console.log(`capturing ${pagePath}`);
      try {
        const url = await getWebUrl(minidev.child, minidev.output, pagePath);
        const filePath = await screenshotPage(browser, url, pagePath, config);
        console.log(`saved ${path.relative(rootDir, filePath)} in ${formatDuration(Date.now() - pageStartedAt)}`);
      } catch (error) {
        failures.push({ pagePath, message: error.message });
        console.error(`failed ${pagePath} in ${formatDuration(Date.now() - pageStartedAt)}: ${error.message}`);
      }
    }

    if (failures.length > 0) {
      console.error(`failed ${failures.length} pages`);
      for (const failure of failures) {
        console.error(`${failure.pagePath}: ${failure.message}`);
      }
      process.exitCode = 1;
    }
  } finally {
    if (browser) await browser.close();
    await stopMinidev(minidev.child);
    await cleanupMinidevOutput(config);
    console.log(`finished in ${formatDuration(Date.now() - startedAt)}`);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
