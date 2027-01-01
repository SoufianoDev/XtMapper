import assert from "node:assert/strict";
import { chromium } from "playwright";

const BASE_URL = process.env.PROTOTYPE_URL || "http://127.0.0.1:4173/";
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", error => errors.push(error.message));

try {
  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.getByText("XtMapper Workbench").waitFor();

  const appFrame = page.frameLocator("iframe");
  await appFrame.getByRole("heading", { name: "Status" }).waitFor();
  await page.locator(".workbench-controls select").first().selectOption("samples");
  await appFrame.getByText("Call of Duty: Mobile").first().waitFor();

  await page.goto(new URL("activities/MainActivity.html", BASE_URL).toString(), { waitUntil: "networkidle" });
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
