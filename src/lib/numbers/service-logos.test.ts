import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPvaServiceLogoMap,
  normalizePvaCatalogName,
  resolvePvaLegacyCountryId,
} from "./service-logos";

test("normalizes names and resolves country ids without guessing ambiguous matches", () => {
  assert.equal(normalizePvaCatalogName(" WhatsApp "), "whatsapp");
  assert.equal(resolvePvaLegacyCountryId("US", ["United States"], [
    { id: 58, name: "USA" },
  ]), 58);
  assert.equal(resolvePvaLegacyCountryId("US", ["United States"], [
    { id: 58, name: "USA" },
    { id: 59, name: "U.S.A." },
  ]), null);
});

test("uses only unique HTTPS PVAPins pictures from the image catalog", () => {
  const logos = buildPvaServiceLogoMap([
    { name: "WhatsApp", picture: "https://pvapins.com/uploads/images/wa.webp" },
    { name: "Facebook", picture: "" },
    { name: "Bad host", picture: "https://example.com/uploads/images/logo.webp" },
    { name: "HTTP logo", picture: "http://pvapins.com/uploads/images/logo.webp" },
    { name: "Duplicate", picture: "https://pvapins.com/uploads/images/one.webp" },
    { name: "duplicate", picture: "https://pvapins.com/uploads/images/two.webp" },
  ]);

  assert.equal(logos.get("whatsapp"), "https://pvapins.com/uploads/images/wa.webp");
  assert.equal(logos.has("facebook"), false);
  assert.equal(logos.has("badhost"), false);
  assert.equal(logos.has("httplogo"), false);
  assert.equal(logos.has("duplicate"), false);
});
