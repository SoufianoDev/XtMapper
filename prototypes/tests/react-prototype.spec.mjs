import assert from "node:assert/strict";
import { chromium } from "playwright";

const BASE_URL = process.env.PROTOTYPE_URL || "http://127.0.0.1:4173/";
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", error => errors.push(error.message));

try {
  await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
  await page.getByText("XtMapper Workbench").waitFor();

  const appFrame = page.frameLocator("iframe");
  await appFrame.getByRole("heading", { name: "Status" }).waitFor();
  await page.locator(".workbench-controls select").first().selectOption("samples");
  await appFrame.getByText("Call of Duty: Mobile").first().waitFor();

  const previewDeviceSelect = page.getByRole("combobox", { name: "Preview device" });
  await previewDeviceSelect.selectOption("samsung-s24");
  await page.getByTestId("device-frame").waitFor();
  await page.getByRole("button", { name: "Rotate device" }).click();
  await page.getByText(/780 × 360 CSS px · landscape/).waitFor();

  await previewDeviceSelect.selectOption("galaxy-tab-s7");
  await page.getByText(/1280 × 800 CSS px · landscape/).waitFor();
  const tabletFit = await page.waitForFunction(() => {
    const frame = document.querySelector(".wb-device-shell");
    const stage = document.querySelector(".wb-preview-stage");
    if (!frame || !stage) return false;
    const box = frame.getBoundingClientRect();
    const bounds = stage.getBoundingClientRect();
    return box.left >= bounds.left - 2 && box.right <= bounds.right + 2 &&
      box.top >= bounds.top - 2 && box.bottom <= bounds.bottom + 2;
  }, null, { timeout: 5000 }).then(() => true).catch(async () => {
    const geometry = await page.evaluate(() => {
      const frame = document.querySelector(".wb-device-shell");
      const stage = document.querySelector(".wb-preview-stage");
      const details = (element) => {
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
          left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom,
          width: rect.width, height: rect.height,
          offsetWidth: element.offsetWidth, offsetHeight: element.offsetHeight,
          transform: style.transform
        };
      };
      return {
        viewport: { width: innerWidth, height: innerHeight },
        frame: details(frame),
        stage: details(stage),
        documentWidth: document.documentElement.scrollWidth,
        stageContent: stage ? { clientWidth: stage.clientWidth, clientHeight: stage.clientHeight } : null
      };
    });
    console.error("TABLET_FRAME_GEOMETRY", JSON.stringify(geometry));
    return false;
  });
  assert.equal(tabletFit, true, "The tablet frame should fit within the preview stage.");

  await page.setViewportSize({ width: 375, height: 812 });
  await page.waitForTimeout(150);
  const mobileLayout = await page.evaluate(() => ({
    viewportWidth: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    frameFits: (() => {
      const frame = document.querySelector(".wb-device-shell");
      const stage = document.querySelector(".wb-preview-stage");
      if (!frame || !stage) return false;
      const box = frame.getBoundingClientRect();
      const bounds = stage.getBoundingClientRect();
      return box.left >= bounds.left - 1 && box.right <= bounds.right + 1 &&
        box.top >= bounds.top - 1 && box.bottom <= bounds.bottom + 1;
    })()
  }));
  assert.ok(mobileLayout.documentWidth <= mobileLayout.viewportWidth, "The Workbench must not overflow horizontally on a narrow phone.");
  assert.equal(mobileLayout.frameFits, true, "The device frame must remain inside the stage on a narrow phone.");

  await page.setViewportSize({ width: 1440, height: 1000 });
  const touchReady = await appFrame.locator("#app").evaluate(() => window.__xtmapperTouchPreviewReady === true);
  assert.equal(touchReady, true, "Touch Preview should initialize in the React activity iframe.");
  const frameBox = await page.locator("iframe").boundingBox();
  assert.ok(frameBox, "The app preview iframe should have a visible frame.");
  await page.mouse.move(frameBox.x + frameBox.width / 2, frameBox.y + 85);
  const cursorVisible = await appFrame.locator("#app").evaluate(() => window.__xtmapperTouchPreview?.cursorVisible === true);
  assert.equal(cursorVisible, true, "Touch Preview should display its mouse cursor overlay.");

  await page.locator(".workbench-controls select").first().selectOption("empty");
  const pickerOutcome = page.locator(".workbench-controls select").nth(3);
  await pickerOutcome.selectOption("failure");
  await page.getByRole("button", { name: "Open picker" }).click();
  await appFrame.getByRole("dialog", { name: "Add a game" }).waitFor();
  await appFrame.getByText(/Could not discover sample apps/).waitFor();
  await appFrame.getByRole("button", { name: "Retry" }).click();
  await pickerOutcome.selectOption("success");
  await appFrame.locator(".app-picker-row").first().waitFor();
  await appFrame.getByRole("button", { name: "Close app picker" }).click();

  await page.goto(new URL("activities/MainActivity.html", BASE_URL).toString(), { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Status" }).waitFor();

  await page.getByRole("button", { name: "Profiles" }).click();
  await page.getByRole("heading", { name: "Profiles" }).waitFor();
  await page.getByRole("button", { name: "Add game" }).click();
  page.once("dialog", dialog => dialog.accept("Prototype QA profile"));
  await page.getByRole("button", { name: /Call of Duty: Mobile/ }).click();
  await page.getByText("Prototype QA profile").waitFor();

  await page.getByRole("button", { name: "Edit keymap" }).click();
  await page.getByRole("dialog", { name: /Prototype QA profile/ }).waitFor();
  await page.getByRole("button", { name: "Key", exact: true }).click();
  await page.getByRole("button", { name: "Save keymap" }).click();
  await page.getByText("Keymap saved in browser storage.").waitFor();

  await page.getByRole("button", { name: "Virtual Desktop" }).click();
  await page.getByRole("button", { name: "Open Virtual Desktop" }).click();
  await page.locator(".virtual-desktop").waitFor();
  await page.getByRole("button", { name: /Call of Duty: Mobile/ }).first().click();

  const gameWindow = page.getByRole("region", { name: "Call of Duty: Mobile window" });
  await gameWindow.waitFor();
  await gameWindow.getByRole("button", { name: "Minimize window" }).click();
  await page.getByRole("button", { name: /Call of Duty: Mobile/ }).last().click();
  await gameWindow.waitFor();

  await page.getByRole("button", { name: "Exit Virtual Desktop" }).first().click();
  await page.getByRole("heading", { name: "Virtual Desktop", exact: true }).waitFor();
  assert.deepEqual(errors, [], "The prototype raised browser page errors.");
  process.stdout.write("React prototype smoke tests passed.\n");
} finally {
  await browser.close();
}
