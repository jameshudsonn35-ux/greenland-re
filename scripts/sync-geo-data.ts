import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

type GitHubFile = {
  name: string;
  type: string;
  download_url: string | null;
};

type CountryRecord = {
  iso2: string;
};

const repo = "jameshudsonn35-ux/greenland";
const dataRef = process.env.GEO_DATA_REF ?? "535e6f6e1bceaf59b80680fe84b3cd3c60499828";
const flagRef = "be7326a805e1b9fbcc0afcce17cbe4fc5782ec57";
const dataDir = path.resolve("src/db/data/geo");
const flagDir = path.resolve("public/images/flags");
const jsonHeaders = {
  Accept: "application/vnd.github+json",
  "User-Agent": "greenland-geo-data-sync",
};

async function fetchResponse(url: string, headers?: HeadersInit): Promise<Response> {
  const response = await fetch(url, { headers });
  if (!response.ok) {
    throw new Error(`Download failed (${response.status} ${response.statusText}): ${url}`);
  }
  return response;
}

async function downloadFile(url: string, destination: string): Promise<void> {
  const response = await fetchResponse(url);
  const temporaryPath = `${destination}.part`;

  try {
    await writeFile(temporaryPath, new Uint8Array(await response.arrayBuffer()));
    await rename(temporaryPath, destination);
  } finally {
    await rm(temporaryPath, { force: true });
  }
}

async function listDirectory(url: string): Promise<GitHubFile[]> {
  const response = await fetchResponse(url, jsonHeaders);
  const files: unknown = await response.json();
  if (!Array.isArray(files)) {
    throw new Error(`Expected a GitHub file listing from ${url}`);
  }
  return files as GitHubFile[];
}

async function downloadMany(
  files: Array<{ name: string; url: string; destination: string }>,
  concurrency: number,
): Promise<void> {
  let next = 0;
  let firstError: unknown;

  await Promise.all(
    Array.from({ length: Math.min(concurrency, files.length) }, async () => {
      while (firstError === undefined) {
        const index = next++;
        if (index >= files.length) return;
        const file = files[index];
        try {
          await downloadFile(file.url, file.destination);
        } catch (error) {
          firstError = error;
        }
      }
    }),
  );

  if (firstError !== undefined) throw firstError;
}

async function removeStaleFiles(directory: string, keep: Set<string>, extension: string): Promise<void> {
  const entries = await readdir(directory, { withFileTypes: true });
  await Promise.all(
    entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(extension) && !keep.has(entry.name))
      .map((entry) => rm(path.join(directory, entry.name))),
  );
}

async function main(): Promise<void> {
  const citiesDir = path.join(dataDir, "cities");
  await Promise.all([mkdir(citiesDir, { recursive: true }), mkdir(flagDir, { recursive: true })]);

  const rawDataUrl = `https://raw.githubusercontent.com/${repo}/${dataRef}/database/data/geo`;
  const countriesPath = path.join(dataDir, "countries.json");
  const statesPath = path.join(dataDir, "states.json");

  await Promise.all([
    downloadFile(`${rawDataUrl}/countries.json`, countriesPath),
    downloadFile(`${rawDataUrl}/states.json`, statesPath),
    downloadFile(`${rawDataUrl}/manifest.json`, path.join(dataDir, "manifest.json")),
  ]);

  const countryRows: unknown = JSON.parse(await readFile(countriesPath, "utf8"));
  if (
    !Array.isArray(countryRows) ||
    !countryRows.every(
      (row: unknown) =>
        typeof row === "object" &&
        row !== null &&
        "iso2" in row &&
        typeof row.iso2 === "string",
    )
  ) {
    throw new Error("The downloaded country dataset has an unexpected format.");
  }

  const [cityFiles, flagFiles] = await Promise.all([
    listDirectory(`https://api.github.com/repos/${repo}/contents/database/data/geo/cities?ref=${encodeURIComponent(dataRef)}`),
    listDirectory(`https://api.github.com/repos/lipis/flag-icons/contents/flags/4x3?ref=${flagRef}`),
  ]);

  const cities = cityFiles.filter(
    (file) => file.type === "file" && /^[A-Z]{2}\.ndjson$/.test(file.name) && file.download_url,
  );
  const availableFlags = new Set(
    flagFiles
      .filter((file) => file.type === "file" && /^[a-z]{2}\.svg$/.test(file.name) && file.download_url)
      .map((file) => file.name),
  );
  const supportedCountries = new Set((countryRows as CountryRecord[]).map((country) => country.iso2.toUpperCase()));
  const flags = flagFiles.filter(
    (file) =>
      file.type === "file" &&
      /^[a-z]{2}\.svg$/.test(file.name) &&
      supportedCountries.has(file.name.slice(0, 2).toUpperCase()) &&
      file.download_url,
  );

  await downloadMany(
    cities.map((file) => ({
      name: file.name,
      url: file.download_url!,
      destination: path.join(citiesDir, file.name),
    })),
    8,
  );
  await downloadMany(
    flags.map((file) => ({
      name: file.name,
      url: file.download_url!,
      destination: path.join(flagDir, file.name),
    })),
    8,
  );

  const countryCodes = (countryRows as CountryRecord[]).map((country) => country.iso2.toUpperCase());
  const cityNames = new Set(cities.map((file) => file.name));
  const flagNames = new Set(flags.map((file) => file.name));
  await Promise.all([
    removeStaleFiles(citiesDir, cityNames, ".ndjson"),
    removeStaleFiles(flagDir, flagNames, ".svg"),
  ]);

  const missingFlags = countryCodes.filter((code) => !availableFlags.has(`${code.toLowerCase()}.svg`));
  console.log(
    `Geo data synced from ${repo}@${dataRef}: ${countryCodes.length} countries, ${cities.length} city files, ${flags.length} local flags.`,
  );
  if (missingFlags.length) {
    console.warn(`No flag icon is available for: ${missingFlags.join(", ")}. Use the country emoji fallback.`);
  }
}

main().catch((error: unknown) => {
  console.error("Geo data sync failed:", error);
  process.exitCode = 1;
});
