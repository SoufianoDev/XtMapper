import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";

const BASE_URL = process.env.PROTOTYPE_URL || "http://127.0.0.1:4173/";
const MOCKUP_FIXTURE = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="900" viewBox="0 0 420 900"><defs><mask id="screen-cutout"><rect width="420" height="900" fill="white"/><rect x="15" y="14" width="346" height="771" rx="31" fill="black"/></mask></defs><rect x="5" y="5" width="410" height="890" rx="44" fill="#16191f" stroke="#69717d" stroke-width="10" mask="url(#screen-cutout)"/></svg>`;
let mockupShouldFail = false;
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
const screenshotDir = join(process.cwd(), "test-results", "visual-review");
mkdirSync(screenshotDir, { recursive: true });
const saveScreenshot = async name => {
  await page.evaluate(() => {
    const hideTouchPreviewCursor = (documentNode) => {
      documentNode?.querySelectorAll(".touch-preview-cursor-layer, .touch-preview-cursor")
        .forEach(element => {
          element.style.setProperty("visibility", "hidden", "important");
        });
    };
    hideTouchPreviewCursor(document);
    document.querySelectorAll("iframe").forEach(frame => {
      try {
        hideTouchPreviewCursor(frame.contentDocument);
      } catch {
        // Cross-origin frames are outside this same-origin prototype test.
      }
    });
  });
  await page.screenshot({
    path: join(screenshotDir, name),
    animations: "disabled"
  });
};
page.on("pageerror", error => errors.push(error.message));

try {
  await page.route("https://www.webmobilefirst.com/img/mockups/**", async route => {
    if (mockupShouldFail) {
      await route.abort("failed");
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "image/svg+xml",
      body: MOCKUP_FIXTURE
    });
  });

  await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
  await page.getByText("XtMapper Workbench").waitFor();

  const appFrame = page.frameLocator("iframe");
  await appFrame.getByRole("heading", { name: "Status" }).waitFor();
  await page.locator(".workbench-controls select").first().selectOption("samples");
  await appFrame.getByText("Call of Duty: Mobile").first().waitFor();

  const previewDeviceSelect = page.getByRole("combobox", { name: "Preview device" });
  await page.locator(".wb-frame-image").waitFor({ state: "visible" });
  const initialMockupLoaded = await page.waitForFunction(() => {
    const image = document.querySelector(".wb-frame-image");
    return image?.complete && image.naturalWidth > 0 && image.naturalHeight > 0;
  }, null, { timeout: 5000 }).then(() => true).catch(() => false);
  assert.equal(initialMockupLoaded, true, "The selected device mockup should render when its image is available.");
  const desktopPreviewFit = await page.waitForFunction(() => {
    const stage = document.querySelector(".wb-preview-stage");
    const frame = document.querySelector(".wb-device-shell");
    if (!stage || !frame) return false;
    const stageRect = stage.getBoundingClientRect();
    const frameRect = frame.getBoundingClientRect();
    return stageRect.top >= -1 &&
      stageRect.bottom <= window.innerHeight + 1 &&
      frameRect.left >= stageRect.left - 2 &&
      frameRect.right <= stageRect.right + 2 &&
      frameRect.top >= stageRect.top - 2 &&
      frameRect.bottom <= stageRect.bottom + 2;
  }, null, { timeout: 5000 }).then(() => true).catch(async () => {
    console.error("DESKTOP_PREVIEW_GEOMETRY", await page.evaluate(() => {
      const describe = selector => {
        const element = document.querySelector(selector);
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height };
      };
      return { viewport: { width: innerWidth, height: innerHeight }, stage: describe(".wb-preview-stage"), frame: describe(".wb-device-shell") };
    }));
    return false;
  });
  assert.equal(desktopPreviewFit, true,
    "The full Workbench device frame must fit inside the visible desktop preview stage.");
  await saveScreenshot("workbench-desktop-1440x1000.png");

  const availableDeviceIds = await previewDeviceSelect.locator("option").evaluateAll(options =>
    options.map(option => option.value).filter(value => value && value !== "custom")
  );
  assert.ok(availableDeviceIds.length >= 25,
    "The Workbench should expose the complete multi-brand phone/tablet catalogue.");
  for (const deviceId of availableDeviceIds) {
    mockupShouldFail = false;
    await previewDeviceSelect.selectOption(deviceId);
    await page.locator(".wb-frame-image").waitFor({ state: "visible" });
    const frameReady = await page.waitForFunction(() => {
      const image = document.querySelector(".wb-frame-image");
      return image?.complete && image.naturalWidth > 0 && image.naturalHeight > 0;
    }, null, { timeout: 5000 }).then(() => true).catch(() => false);
    assert.equal(frameReady, true, "Device artwork should load for " + deviceId + ".");
    const fitsStage = await page.evaluate(() => {
      const frame = document.querySelector(".wb-device-shell");
      const stage = document.querySelector(".wb-preview-stage");
      if (!frame || !stage) return false;
      const frameRect = frame.getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      return frameRect.left >= stageRect.left - 2 &&
        frameRect.right <= stageRect.right + 2 &&
        frameRect.top >= stageRect.top - 2 &&
        frameRect.bottom <= stageRect.bottom + 2;
    });
    assert.equal(fitsStage, true, "Device frame should remain inside the Workbench stage for " + deviceId + ".");
  }
  await previewDeviceSelect.selectOption("google-pixel-10-pro");
  await page.locator(".wb-frame-image").waitFor({ state: "visible" });
  mockupShouldFail = true;

  await appFrame.locator("#app").evaluate(() => {
    window.__xtmapperFrameContinuityMarker = "same-activity-document";
  });
  mockupShouldFail = true;
  await previewDeviceSelect.selectOption("samsung-s24");
  await page.getByTestId("device-frame").waitFor();
  await page.locator('[data-testid="device-frame"][data-frame-fallback="asset-unavailable"]').waitFor();
  const frameContinuity = await appFrame.locator("#app").evaluate(() =>
    window.__xtmapperFrameContinuityMarker
  );
  assert.equal(frameContinuity, "same-activity-document",
    "The embedded Activity must not reload when a mockup image fails and CSS fallback is used.");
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
  await previewDeviceSelect.selectOption("samsung-s24");
  await page.getByText(/780 × 360 CSS px · landscape/).waitFor();
  await page.getByRole("button", { name: "Rotate device" }).click();
  await page.getByText(/360 × 780 CSS px · portrait/).waitFor();
  await saveScreenshot("workbench-mobile-375x812.png");

  await page.setViewportSize({ width: 1440, height: 1000 });
  const promptValues = ["1200", "800"];
  const handleCustomViewportPrompt = async dialog => {
    assert.equal(dialog.type(), "prompt");
    const nextValue = promptValues.shift();
    assert.ok(nextValue, "Unexpected extra custom viewport prompt.");
    await dialog.accept(nextValue);
    if (promptValues.length === 0) page.off("dialog", handleCustomViewportPrompt);
  };
  page.on("dialog", handleCustomViewportPrompt);
  await previewDeviceSelect.selectOption("custom");
  await page.getByText(/1200 × 800 CSS px · landscape/).waitFor();
  const savedCustomViewport = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("xtmapper.device-preview.state.v1"))
  );
  assert.deepEqual(savedCustomViewport.customViewport, { width: 800, height: 1200 },
    "Custom landscape viewports should persist in portrait-normalized dimensions.");
  assert.equal(savedCustomViewport.orientation, "landscape");
  const cssLandscapeFrameClass = await page.locator(".wb-device-shell").getAttribute("class");
  assert.match(cssLandscapeFrameClass, /wb-device-shell--landscape/,
    "CSS fallback frames should reflect landscape orientation.");
  await previewDeviceSelect.selectOption("samsung-s24");
  await page.getByText(/780 × 360 CSS px · landscape/).waitFor();
  await page.getByRole("button", { name: "Rotate device" }).click();
  await page.getByText(/360 × 780 CSS px · portrait/).waitFor();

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
  const desktopVisualState = await page.evaluate(() => {
    const title = document.querySelector(".page-title");
    const hero = document.querySelector(".status-hero");
    return {
      viewportWidth: innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      fontFamily: getComputedStyle(document.body).fontFamily,
      titleSize: Number.parseFloat(getComputedStyle(title).fontSize),
      heroRadius: getComputedStyle(hero).borderTopLeftRadius
    };
  });
  assert.ok(desktopVisualState.documentWidth <= desktopVisualState.viewportWidth,
    "Main Activity must not overflow horizontally on desktop: " + JSON.stringify(desktopVisualState));
  assert.match(desktopVisualState.fontFamily, /Roboto|system-ui|sans-serif/i,
    "Main Activity must use the shared sans-serif typography.");
  assert.ok(desktopVisualState.titleSize >= 24,
    "Page titles must use the shared heading scale.");
  assert.notEqual(desktopVisualState.heroRadius, "0px",
    "Status cards must use the shared rounded card treatment.");
  await saveScreenshot("main-activity-desktop-1440x1000.png");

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

  await page.setViewportSize({ width: 390, height: 844 });
  const profileCard = page.locator(".profile-card").filter({ hasText: "Prototype QA profile" }).first();
  page.once("dialog", dialog => dialog.accept());
  await profileCard.getByRole("button", { name: "Launch", exact: true }).click();
  await page.locator(".virtual-desktop").waitFor();

  const gameWindow = page.getByRole("region", { name: "Call of Duty: Mobile window" });
  await gameWindow.waitFor();
  await saveScreenshot("virtual-desktop-mobile-390x844.png");
  const fitsWorkspace = () => page.evaluate(() => {
    const windowElement = document.querySelector(".desktop-window");
    const workspace = document.querySelector(".desktop-workspace");
    if (!windowElement || !workspace) return false;
    const frame = windowElement.getBoundingClientRect();
    const area = workspace.getBoundingClientRect();
    return frame.left >= area.left - 1 && frame.top >= area.top - 1 &&
      frame.right <= area.right + 1 && frame.bottom <= area.bottom + 1;
  });
  assert.equal(await fitsWorkspace(), true,
    "A profile launched directly into Virtual Desktop must fit the measured mobile workspace.");

  await page.setViewportSize({ width: 320, height: 640 });
  const resizedWorkspaceFit = await page.waitForFunction(() => {
    const windowElement = document.querySelector(".desktop-window");
    const workspace = document.querySelector(".desktop-workspace");
    if (!windowElement || !workspace) return false;
    const frame = windowElement.getBoundingClientRect();
    const area = workspace.getBoundingClientRect();
    return frame.left >= area.left - 1 && frame.top >= area.top - 1 &&
      frame.right <= area.right + 1 && frame.bottom <= area.bottom + 1;
  }, null, { timeout: 5000 }).then(() => true).catch(async () => {
    const geometry = await page.evaluate(() => {
      const windowElement = document.querySelector(".desktop-window");
      const workspace = document.querySelector(".desktop-workspace");
      const describe = element => {
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
          left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom,
          width: rect.width, height: rect.height,
          offsetWidth: element.offsetWidth, offsetHeight: element.offsetHeight,
          minWidth: style.minWidth, minHeight: style.minHeight,
          maxWidth: style.maxWidth, maxHeight: style.maxHeight,
          position: style.position, transform: style.transform
        };
      };
      return {
        viewport: { width: innerWidth, height: innerHeight },
        document: { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight },
        workspace: describe(workspace),
        window: describe(windowElement)
      };
    });
    console.error("VIRTUAL_DESKTOP_RESIZE_GEOMETRY", JSON.stringify(geometry));
    return false;
  });
  assert.equal(resizedWorkspaceFit, true,
    "Existing Virtual Desktop windows must be clamped when the browser viewport shrinks.");
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    "Virtual Desktop must not create horizontal page overflow on a narrow phone.");

  await gameWindow.getByRole("button", { name: "Minimize window" }).click();
  await gameWindow.waitFor({ state: "detached" });
  await page.locator(".taskbar-window").filter({ hasText: "Call of Duty: Mobile" }).click();
  await gameWindow.waitFor();

  await gameWindow.getByRole("button", { name: "Minimize window" }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.getByRole("button", { name: /Call of Duty: Mobile/ }).first().click();
  await gameWindow.waitFor();
  assert.equal(await page.locator(".desktop-window").count(), 1,
    "Launching a minimized app again must restore its existing window, not create a duplicate.");

  await page.getByRole("button", { name: "Exit Virtual Desktop" }).click();
  await page.getByRole("heading", { name: "Profiles", exact: true }).waitFor();

  await page.getByRole("button", { name: "Virtual Desktop", exact: true }).click();
  await page.getByRole("heading", { name: "Virtual Desktop", exact: true }).waitFor();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("button", { name: "Open Virtual Desktop" }).click();
  await page.locator(".virtual-desktop").waitFor();
  await page.locator(".desktop-workspace").waitFor();
  await page.getByRole("button", { name: /Call of Duty: Mobile/ }).first().click();
  const manualGameWindow = page.getByRole("region", { name: "Call of Duty: Mobile window" });
  await manualGameWindow.waitFor();
  const desktopWindowSize = await manualGameWindow.boundingBox();
  assert.ok(desktopWindowSize && desktopWindowSize.width >= 500,
    "A window launched in the desktop workspace should use a desktop-sized default width.");
  await saveScreenshot("virtual-desktop-desktop-1440x1000.png");

  const titlebar = manualGameWindow.locator(".desktop-window-titlebar");
  const titlebarBox = await titlebar.boundingBox();
  assert.ok(titlebarBox, "The Virtual Desktop titlebar should be visible.");
  const initialWindowBox = await manualGameWindow.boundingBox();
  await page.mouse.move(titlebarBox.x + titlebarBox.width / 2, titlebarBox.y + titlebarBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(titlebarBox.x + titlebarBox.width / 2 + 48, titlebarBox.y + titlebarBox.height / 2 + 32);
  await page.mouse.up();
  const movedWindowBox = await manualGameWindow.boundingBox();
  assert.ok(movedWindowBox && initialWindowBox && movedWindowBox.x > initialWindowBox.x,
    "Dragging the titlebar should move the window.");

  const resizeHandle = manualGameWindow.getByRole("button", { name: "Resize window" });
  const resizeBox = await resizeHandle.boundingBox();
  assert.ok(resizeBox, "The window resize handle should be visible.");
  const beforeResize = await manualGameWindow.boundingBox();
  await page.mouse.move(resizeBox.x + resizeBox.width / 2, resizeBox.y + resizeBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(resizeBox.x + resizeBox.width / 2 + 48, resizeBox.y + resizeBox.height / 2 + 36);
  await page.mouse.up();
  const afterResize = await manualGameWindow.boundingBox();
  assert.ok(afterResize && beforeResize &&
    afterResize.width > beforeResize.width && afterResize.height > beforeResize.height,
    "Dragging the resize handle should enlarge the window.");

  await manualGameWindow.getByRole("button", { name: "Maximize window" }).click();
  const maximizedFit = await page.evaluate(() => {
    const windowElement = document.querySelector(".desktop-window");
    const workspace = document.querySelector(".desktop-workspace");
    if (!windowElement || !workspace) return false;
    const frame = windowElement.getBoundingClientRect();
    const area = workspace.getBoundingClientRect();
    return Math.abs(frame.left - area.left) < 1 && Math.abs(frame.top - area.top) < 1 &&
      Math.abs(frame.width - area.width) < 1 && Math.abs(frame.height - area.height) < 1;
  });
  assert.equal(maximizedFit, true, "Maximize should fill the Virtual Desktop workspace.");
  await manualGameWindow.getByRole("button", { name: "Restore window" }).click();

  await manualGameWindow.getByRole("button", { name: "Toggle fullscreen" }).click();
  await manualGameWindow.evaluate(element => {
    if (!element.classList.contains("fullscreen")) throw new Error("Fullscreen state was not applied.");
  });
  await page.keyboard.press("Escape");
  await manualGameWindow.waitFor({ state: "visible" });
  await manualGameWindow.evaluate(element => {
    if (element.classList.contains("fullscreen")) throw new Error("Escape should restore a fullscreen window.");
  });

  await page.getByRole("button", { name: "Exit Virtual Desktop" }).click();
  await page.getByRole("heading", { name: "Virtual Desktop", exact: true }).waitFor();
  await page.setViewportSize({ width: 1440, height: 1000 });

  const remainingDestinations = [
    ["Hardware", "HardwareScreen"],
    ["Import / Export", "ImportExportScreen"],
    ["Logs", "LogsScreen"],
    ["Settings", "SettingsScreen"],
    ["Help", "HelpScreen"],
    ["Status", "StatusScreen"]
  ];
  for (const [label, chunkName] of remainingDestinations) {
    await page.getByRole("button", { name: label, exact: true }).click();
    await page.getByRole("heading", { name: label, exact: true }).waitFor();
    const chunkLoaded = await page.waitForFunction(
      name => performance.getEntriesByType("resource").some(entry => entry.name.includes(name)),
      chunkName,
      { timeout: 5000 }
    ).then(() => true).catch(() => false);
    assert.equal(chunkLoaded, true, label + " should load its own lazy route chunk.");
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open navigation" }).waitFor();
  const compactOverflow = await page.evaluate(() => ({
    viewportWidth: innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    hasBottomNavigation: Boolean(document.querySelector(".bottom-navigation"))
  }));
  assert.ok(compactOverflow.documentWidth <= compactOverflow.viewportWidth,
    "Main Activity must not overflow horizontally on a narrow phone.");
  assert.equal(compactOverflow.hasBottomNavigation, true,
    "Compact layout should use the bottom navigation bar.");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("button", { name: "Help", exact: true }).click();
  await page.getByRole("heading", { name: "Help", exact: true }).waitFor();
  await saveScreenshot("main-activity-mobile-390x844.png");
  assert.deepEqual(errors, [], "The prototype raised browser page errors.");
  process.stdout.write("React prototype smoke tests passed.\n");
} finally {
  await browser.close();
}
