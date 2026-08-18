#!/usr/bin/env node

const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright-core");
const sharp = require("sharp");

const rootDir = path.resolve(__dirname, "..");

const PAGE_READY_TIMEOUT = 30000;
const PAGE_MIN_TEXT_LENGTH = 1;
const PAGE_STABLE_WAIT = 2500;
const MAX_SINGLE_VIEWPORT_HEIGHT = 16000;

const config = {
  alipayProject: path.join(rootDir, "unpackage/dist/build/mp-alipay"),
  webProject: path.join(rootDir, "unpackage/dist/build/web"),
  outputDir: path.join(rootDir, "screenshots/web"),
  base: "/web/",
  port: 9002,
  chromeExecutable: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  viewport: { width: 390, height: 900 },
  background: "#f8f8f8"
};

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

async function pathExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function getAlipayPages(config) {
  const appJsonPath = path.join(config.alipayProject, "app.json");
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

function getContentType(filePath) {
  switch (path.extname(filePath).toLowerCase()) {
    case ".html":
      return "text/html; charset=utf-8";
    case ".js":
      return "text/javascript; charset=utf-8";
    case ".css":
      return "text/css; charset=utf-8";
    case ".json":
      return "application/json; charset=utf-8";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".svg":
      return "image/svg+xml";
    case ".webp":
      return "image/webp";
    case ".woff":
      return "font/woff";
    case ".woff2":
      return "font/woff2";
    case ".ttf":
      return "font/ttf";
    default:
      return "application/octet-stream";
  }
}

async function sendFile(response, filePath) {
  try {
    const content = await fs.readFile(filePath);
    response.writeHead(200, { "content-type": getContentType(filePath) });
    response.end(content);
  } catch {
    response.writeHead(404);
    response.end("Not found");
  }
}

function startStaticServer(config) {
  const webRoot = config.webProject;
  const base = config.base.startsWith("/") ? config.base : `/${config.base}`;
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  const indexPath = path.join(webRoot, "index.html");

  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url, `http://${request.headers.host}`);
    let pathname = decodeURIComponent(url.pathname);

    if (pathname === "/") {
      response.writeHead(302, { location: normalizedBase });
      response.end();
      return;
    }

    if (pathname.startsWith(normalizedBase)) {
      pathname = pathname.slice(normalizedBase.length);
    } else {
      pathname = pathname.replace(/^\/+/, "");
    }

    let filePath = path.resolve(webRoot, pathname || "index.html");
    if (!filePath.startsWith(webRoot)) {
      response.writeHead(403);
      response.end("Forbidden");
      return;
    }

    if (!(await pathExists(filePath))) {
      filePath = indexPath;
    }

    const stat = await fs.stat(filePath).catch(() => null);
    if (stat?.isDirectory()) filePath = path.join(filePath, "index.html");

    await sendFile(response, filePath);
  });

  return new Promise((resolve, reject) => {
    const tryListen = (port, attemptsLeft) => {
      server.once("error", (error) => {
        if (error.code === "EADDRINUSE" && attemptsLeft > 0) {
          tryListen(port + 1, attemptsLeft - 1);
          return;
        }
        reject(error);
      });
      server.listen(port, "127.0.0.1", () => resolve({ server, port }));
    };

    tryListen(config.port, 10);
  });
}

async function waitForPageReady(page, pagePath) {
  const startedAt = Date.now();
  let lastState = null;

  while (Date.now() - startedAt < PAGE_READY_TIMEOUT) {
    lastState = await page.evaluate(() => ({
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

async function getPageMetrics(page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const body = document.body;
    const documentHeight = Math.max(
      doc?.scrollHeight ?? 0,
      doc?.offsetHeight ?? 0,
      doc?.clientHeight ?? 0,
      body?.scrollHeight ?? 0,
      body?.offsetHeight ?? 0,
      body?.clientHeight ?? 0,
      window.innerHeight
    );

    let contentHeight = documentHeight;
    const importantSelectors = [
      "#app",
      "uni-app",
      "uni-content",
      "uni-main",
      "uni-page",
      "uni-page-wrapper",
      "uni-page-body"
    ];

    const isVisibleForScreenshot = (element) => {
      const style = window.getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return (
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        Number(style.opacity) !== 0 &&
        rect.width > 0 &&
        rect.height > 0 &&
        rect.bottom > 0
      );
    };

    for (const selector of importantSelectors) {
      for (const element of document.querySelectorAll(selector)) {
        if (!isVisibleForScreenshot(element)) continue;
        const rect = element.getBoundingClientRect();
        contentHeight = Math.max(
          contentHeight,
          rect.top + window.scrollY + element.scrollHeight,
          rect.bottom + window.scrollY
        );
      }
    }

    let scrollContainerHeight = documentHeight;
    for (const element of document.querySelectorAll("*")) {
      if (!isVisibleForScreenshot(element)) continue;
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);
      const canScroll = /(auto|scroll|hidden)/.test(style.overflowY);
      if (!canScroll || element.scrollHeight <= element.clientHeight + 20) continue;

      scrollContainerHeight = Math.max(
        scrollContainerHeight,
        rect.top + window.scrollY + element.scrollHeight
      );
    }

    return {
      documentHeight: Math.ceil(documentHeight),
      contentHeight: Math.ceil(contentHeight),
      scrollContainerHeight: Math.ceil(scrollContainerHeight),
      viewportHeight: window.innerHeight
    };
  });
}

async function expandInternalScrollForScreenshot(page) {
  await page.addStyleTag({
    content: `
      html,
      body,
      #app,
      uni-app,
      uni-content,
      uni-main,
      uni-page,
      uni-page-wrapper,
      uni-page-body {
        overflow: visible !important;
      }

      uni-page-wrapper,
      uni-page-body {
        height: auto !important;
        max-height: none !important;
      }
    `
  });
}

async function prepareLongPageForScreenshot(page) {
  await page.evaluate(() => window.scrollTo(0, 0));
  let metrics = await getPageMetrics(page);

  if (
    metrics.scrollContainerHeight > metrics.documentHeight + 20 ||
    metrics.contentHeight > metrics.documentHeight + 20
  ) {
    await expandInternalScrollForScreenshot(page);
    await page.waitForTimeout(300);
    metrics = await getPageMetrics(page);
  }

  return Math.max(metrics.documentHeight, metrics.contentHeight, metrics.scrollContainerHeight);
}

async function ensureLongScreenshot(page, outputPath, expectedHeight, config) {
  const imageInfo = await sharp(outputPath).metadata();
  const capturedHeight = imageInfo.height ?? 0;

  if (expectedHeight <= config.viewport.height + 20 || capturedHeight > config.viewport.height + 20) {
    return;
  }

  const viewportHeight = Math.min(Math.ceil(expectedHeight), MAX_SINGLE_VIEWPORT_HEIGHT);
  await page.setViewportSize({
    width: config.viewport.width,
    height: viewportHeight
  });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);
  await page.screenshot({
    path: outputPath,
    fullPage: expectedHeight > MAX_SINGLE_VIEWPORT_HEIGHT,
    omitBackground: false
  });
}

async function screenshotPage(browser, url, pagePath, config) {
  const outputPath = path.join(config.outputDir, `${safeName(pagePath)}.png`);
  const page = await browser.newPage({
    viewport: config.viewport,
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true
  });

  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
    await waitForPageReady(page, pagePath);
    await page.waitForTimeout(PAGE_STABLE_WAIT);
    const expectedHeight = await prepareLongPageForScreenshot(page);
    await page.screenshot({
      path: outputPath,
      fullPage: true,
      omitBackground: false
    });
    await ensureLongScreenshot(page, outputPath, expectedHeight, config);
    return outputPath;
  } finally {
    await page.close();
  }
}

async function main() {
  const startedAt = Date.now();

  const indexPath = path.join(config.webProject, "index.html");
  if (!(await pathExists(indexPath))) {
    throw new Error(`Web project not found: ${indexPath}`);
  }

  await fs.mkdir(config.outputDir, { recursive: true });
  config.pages = await getAlipayPages(config);

  const { server, port } = await startStaticServer(config);
  let browser;

  try {
    browser = await chromium.launch({
      headless: true,
      executablePath: config.chromeExecutable
    });

    const basePath = config.base.startsWith("/") ? config.base : `/${config.base}`;
    const normalizedBase = basePath.endsWith("/") ? basePath : `${basePath}/`;
    const origin = `http://127.0.0.1:${port}`;
    const failures = [];

    console.log(`serving ${config.webProject} at ${origin}${normalizedBase}`);
    console.log(`capturing ${config.pages.length} pages`);

    for (const pagePath of config.pages) {
      const pageStartedAt = Date.now();
      console.log(`capturing ${pagePath}`);
      try {
        const url = `${origin}${normalizedBase}#/${pagePath.replace(/^\//, "")}`;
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
    await new Promise((resolve) => server.close(resolve));
    console.log(`finished in ${formatDuration(Date.now() - startedAt)}`);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
