import assert from "node:assert/strict";
import { test } from "node:test";
import { isDark, parseTheme, THEME_SCRIPT } from "./theme.ts";

test("anything but light or dark follows the device", () => {
  for (const saved of [null, "", "system", "blue"]) assert.equal(parseTheme(saved), "system");
  assert.equal(isDark("system", true), true);
  assert.equal(isDark("system", false), false);
});

test("a choice beats the device", () => {
  assert.equal(isDark("light", true), false);
  assert.equal(isDark("dark", false), true);
});

/** Runs the head script against a fake browser: did it turn dark on? */
function runScript(getItem: () => string | null, deviceIsDark: boolean): boolean {
  const classes: string[] = [];
  const run = new Function("localStorage", "matchMedia", "document", THEME_SCRIPT);
  run({ getItem }, () => ({ matches: deviceIsDark }), { documentElement: { classList: { add: (c: string) => classes.push(c) } } });
  return classes.includes("dark");
}

test("the head script agrees with the app", () => {
  for (const saved of [null, "light", "dark", "system", "blue"])
    for (const device of [true, false]) assert.equal(runScript(() => saved, device), isDark(parseTheme(saved), device), `${saved}, device dark: ${device}`);
});

test("the head script follows the device when storage is blocked", () => {
  const blocked = () => {
    throw new Error("blocked");
  };
  assert.equal(runScript(blocked, true), true);
  assert.equal(runScript(blocked, false), false);
});
