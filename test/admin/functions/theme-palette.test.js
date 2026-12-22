/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { expect, it } from "vitest";
import catalog from "../../../src/data/admin/themes/themes.json";

function luminance(hex) {
  const [red, green, blue] = hex
    .slice(1)
    .match(/../g)
    .map((channel) => {
      const value = parseInt(channel, 16) / 255;
      return value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first, second) {
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

it("gives each palette readable primary actions and text on its main surfaces", () => {
  for (const theme of catalog.themes) {
    const tokens = theme.tokens;
    for (const surface of [
      "surface",
      "surface-container-lowest",
      "surface-container-low",
      "surface-container",
      "surface-container-high",
      "surface-container-highest",
    ]) {
      for (const color of ["primary", "on-surface", "on-surface-variant"]) {
        expect(
          contrast(tokens[color], tokens[surface]),
          theme.id + " " + color + " on " + surface,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(
      contrast(tokens.primary, tokens["on-primary"]),
      theme.id,
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(tokens["primary-container"], tokens["on-primary"]),
      theme.id,
    ).toBeGreaterThanOrEqual(4.5);
  }
});
