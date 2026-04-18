# Changelog

This folder stores the application changelog. **Every change is stored in its own file.**

## Files

- **`CHANGELOG.md`** – Index of all changes by version. It links to each change file; it is not the place for full descriptions.
- **One file per change** – Each change has a dedicated file named `vX.Y.Z-YYYY-MM-DD-short-slug.md` (e.g. `v0.0.2-2025-02-15-export-garden.md`).

## Change file format

Each change file should include:

1. **Title** (H1) – Short name of the change.
2. **Version and date** – e.g. `**Version:** v0.0.1 · **Date:** 2025-03-07 · **Type:** Added`
3. **Summary** – One or two sentences.
4. **Details** – Bullet list or paragraphs describing what changed.

Types: `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, `Security`.

## Naming new change files

Use this pattern:

```
v<version>-<YYYY-MM-DD>-<short-slug>.md
```

Examples:

- `v0.0.2-2025-02-15-export-garden.md`
- `v0.0.2-2025-02-15-fixed-calendar-close.md`

Use lowercase and hyphens in the slug; no spaces.

## Version numbering

- Versions start at **0.0.1** and increment as follows:
  - **Patch** (0.0.1 → 0.0.2): Bug fixes, small tweaks.
  - **Minor** (0.0.2 → 0.1.0): New features, non-breaking changes.
  - **Major** (0.1.0 → 1.0.0): Breaking changes or major releases.

## How to add a new change

1. **Create a new file** in this folder: `vX.Y.Z-YYYY-MM-DD-short-slug.md`.
2. **Fill in** the title, version, date, type, summary, and details (see format above).
3. **Add a row** to `CHANGELOG.md` in the right version section (Added / Changed / Fixed / etc.) with the change name and a link to the new file, e.g.:
   - `| Export garden feature | [v0.0.2-2025-02-15-export-garden.md](./v0.0.2-2025-02-15-export-garden.md) |`
4. If this is the first change for a new version, add a new `## [X.Y.Z] - YYYY-MM-DD` section and the right subsection (### Added, ### Fixed, etc.) in `CHANGELOG.md`.
5. Optionally bump the version in `package.json` when you release.

## Example change file

**File:** `v0.0.2-2025-02-15-export-garden.md`

```markdown
# Export garden

**Version:** v0.0.2 · **Date:** 2025-02-15 · **Type:** Added

## Summary

Users can export the current garden layout as a PDF or image.

## Details

- New "Export" button in the garden view toolbar.
- Options: PDF (A4) or PNG (current viewport).
- File is downloaded with name `garden-<garden-name>-<date>.pdf` or `.png`.
```
