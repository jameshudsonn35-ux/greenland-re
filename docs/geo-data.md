# Geographic data

The project keeps reusable country and state JSON files, city NDJSON files grouped by ISO-2 country code, and locally served SVG flags under `public/images/flags`.

## Syncing the data

Run:

```powershell
npm run geo:sync
```

The sync script downloads the processed geo snapshot from the Laravel reference repository and flag SVGs from the `lipis/flag-icons` 4x3 set. It defaults to the Laravel snapshot commit `535e6f6e1bceaf59b80680fe84b3cd3c60499828`; set `GEO_DATA_REF` to a newer reference-repository commit to refresh it:

```powershell
$env:GEO_DATA_REF = "<reference commit SHA>"
npm run geo:sync
```

The Laravel project builds its snapshot with `php artisan geo:sync-files`. That command downloads source data from `dr5hn/countries-states-cities-database` and country metadata from `mledoze/countries`, then writes normalized `countries.json`, `states.json`, per-country `cities/*.ndjson`, and `manifest.json`.

## Country table

After syncing files, create/update the database table and seed it:

```powershell
npm run db:migrate
npm run db:seed-countries
```

The country seed is safe to rerun: ISO-2 codes identify rows, source-owned fields refresh, and platform/admin controls are left unchanged. The `countries` table is ready for shared country selectors; state and city source files are included for future tables or location APIs.

Use `getCountries` from `src/lib/geo-data.ts` for active database-backed country options, and `getStatesByCountry` / `getCitiesByCountry` to read the bundled state and city files. `CountryFlag` accepts an ISO-2 code, name, local flag path, and optional emoji. Local SVGs avoid external image-host dependencies and render consistently on desktop and mobile. If a flag icon is unavailable, the component displays the country emoji (or ISO-2 code).

## Attribution

Geographic data is derived from `dr5hn/countries-states-cities-database` and `mledoze/countries` (ODbL). Flag SVGs are from `lipis/flag-icons` (MIT). Review the upstream licences and attribution terms before launch. The synced `manifest.json` records upstream URLs and checksums.
