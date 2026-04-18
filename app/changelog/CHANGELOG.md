# Changelog

All notable changes to the Plant Data Portal application are documented in this folder.

**Each change has its own file.** This index lists every change by version and date. Versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html) starting at 0.0.1.

---

## [Unreleased]

### Added / Changed

| Change | File |
|--------|------|
| Per-tier menu visibility configurable by admin; config-driven, saved in DB, updates audited with before/after details | [v1.0.1-2026-03-15-tier-menu-visibility-config-audit.md](./v1.0.1-2026-03-15-tier-menu-visibility-config-audit.md) |

---

## [0.0.1] - 2025-02-10

### Added

| Change | File |
|--------|------|
| Add Plant dialog (Status, Last Watered, Sale visibility) | [v0.0.1-2025-02-10-add-plant-dialog.md](./v0.0.1-2025-02-10-add-plant-dialog.md) |
| Session-based authentication | [v0.0.1-2025-02-10-session-authentication.md](./v0.0.1-2025-02-10-session-authentication.md) |

### Changed

| Change | File |
|--------|------|
| Add Plant vs Edit Plant alignment | [v0.0.1-2025-02-10-add-edit-plant-alignment.md](./v0.0.1-2025-02-10-add-edit-plant-alignment.md) |
| Date fields use calendar pickers | [v0.0.1-2025-02-10-date-fields-calendar-pickers.md](./v0.0.1-2025-02-10-date-fields-calendar-pickers.md) |
| Reporting page computed from plants | [v0.0.1-2025-02-10-reporting-compute-from-plants.md](./v0.0.1-2025-02-10-reporting-compute-from-plants.md) |
| API authorization uses session | [v0.0.1-2025-02-10-api-authorization-session.md](./v0.0.1-2025-02-10-api-authorization-session.md) |
| Auth context logout clears session cookie | [v0.0.1-2025-02-10-auth-context-logout.md](./v0.0.1-2025-02-10-auth-context-logout.md) |

### Fixed

| Change | File |
|--------|------|
| Reporting page "Report not found" | [v0.0.1-2025-02-10-fixed-reporting-not-found.md](./v0.0.1-2025-02-10-fixed-reporting-not-found.md) |
| Security: identity from server session | [v0.0.1-2025-02-10-fixed-security-identity.md](./v0.0.1-2025-02-10-fixed-security-identity.md) |

### Security

| Change | File |
|--------|------|
| HttpOnly session cookie | [v0.0.1-2025-02-10-security-httponly-cookie.md](./v0.0.1-2025-02-10-security-httponly-cookie.md) |
| SESSION_SECRET in production | [v0.0.1-2025-02-10-security-session-secret.md](./v0.0.1-2025-02-10-security-session-secret.md) |

---

## [0.0.2] - 2026-02-23

### Added

| Change | File |
|--------|------|
| Move plants between gardens (Edit Plant) | [v0.0.2-2026-02-23-move-plants-between-gardens.md](./v0.0.2-2026-02-23-move-plants-between-gardens.md) |
| Dynamic tiers, menu limits, audit date pickers | [v0.0.2-2026-02-23-dynamic-tiers-and-audit-dates.md](./v0.0.2-2026-02-23-dynamic-tiers-and-audit-dates.md) |

---

## [0.0.3] - 2026-02-23

### Changed

| Change | File |
|--------|------|
| Admin: Plant config in sidebar (Statuses, Categories, Sunlight, Offshoots) | [v0.0.3-2026-02-23-admin-plant-config-sidebar.md](./v0.0.3-2026-02-23-admin-plant-config-sidebar.md) |

---

## [0.0.4] - 2026-02-23

### Added

| Change | File |
|--------|------|
| Subscription checked on login and session load; GET /api/auth/session; client refreshes user/plan on load; limitations applied | [v0.0.4-2026-02-23-subscription-check-on-login.md](./v0.0.4-2026-02-23-subscription-check-on-login.md) |

---

## [0.0.5] - 2026-02-23

### Fixed

| Change | File |
|--------|------|
| Dashboard shows all user plants; tier limit only on create | [v0.0.5-2026-02-23-plants-list-show-all.md](./v0.0.5-2026-02-23-plants-list-show-all.md) |

---

## [0.0.6] - 2026-02-23

### Fixed

| Change | File |
|--------|------|
| Dashboard stats cards: correct counts (from plants) and status filter (Healthy card, robust matching) | [v0.0.6-2026-02-23-dashboard-stats-cards-fixes.md](./v0.0.6-2026-02-23-dashboard-stats-cards-fixes.md) |

---

## [0.0.7] - 2026-02-23

### Changed

| Change | File |
|--------|------|
| Admin Audit: Entity type and Action as searchable dropdowns (options from audit table) | [v0.0.7-2026-02-23-admin-audit-entity-action-dropdowns.md](./v0.0.7-2026-02-23-admin-audit-entity-action-dropdowns.md) |

---

## [0.0.8] - 2026-02-23

### Fixed

| Change | File |
|--------|------|
| Offspring type as string (fix type error; support custom offshoot types from Plant config) | [v0.0.8-2026-02-23-offspring-type-string.md](./v0.0.8-2026-02-23-offspring-type-string.md) |

---

## [0.0.9] - 2026-02-10

### Added

| Change | File |
|--------|------|
| Admin Plant config: Species CRUD; species dropdown on Add/Edit Plant; DB migration and backfill | [v0.0.9-2026-02-10-admin-plant-species-config.md](./v0.0.9-2026-02-10-admin-plant-species-config.md) |

---

## [0.0.10] - 2026-02-10

### Changed

| Change | File |
|--------|------|
| Plant detail: flowering and new leaf sprouts history plotted from DB (cumulative line charts, like growth) | [v0.0.10-2026-02-10-plant-detail-flowering-leaf-sprout-charts.md](./v0.0.10-2026-02-10-plant-detail-flowering-leaf-sprout-charts.md) |

---

## [0.0.11] - 2026-03-08

### Added

| Change | File |
|--------|------|
| Photo notes: comment or note per uploaded photo, stored with date; shown in Photos table and in management popup; editable via Save note | [v0.0.11-2026-03-08-photo-notes.md](./v0.0.11-2026-03-08-photo-notes.md) |

---

## [1.0.0] - 2026-03-14 — Before PGW

**Major version.** Snapshot before PGW.

### Release

| Change | File |
|--------|------|
| Major version 1.0.0 — Before PGW | [v1.0.0-before-pgw.md](./v1.0.0-before-pgw.md) |

---

## [Unreleased]

_(No unreleased changes.)_

---

[Unreleased]: https://github.com/your-org/plant-data-portal/compare/v1.0.0...HEAD  
[1.0.0]: https://github.com/your-org/plant-data-portal/compare/v0.0.11...v1.0.0  
[0.0.11]: https://github.com/your-org/plant-data-portal/compare/v0.0.10...v0.0.11  
[0.0.10]: https://github.com/your-org/plant-data-portal/compare/v0.0.9...v0.0.10  
[0.0.9]: https://github.com/your-org/plant-data-portal/compare/v0.0.8...v0.0.9  
[0.0.8]: https://github.com/your-org/plant-data-portal/compare/v0.0.7...v0.0.8  
[0.0.7]: https://github.com/your-org/plant-data-portal/compare/v0.0.6...v0.0.7  
[0.0.6]: https://github.com/your-org/plant-data-portal/compare/v0.0.5...v0.0.6  
[0.0.5]: https://github.com/your-org/plant-data-portal/compare/v0.0.4...v0.0.5  
[0.0.4]: https://github.com/your-org/plant-data-portal/compare/v0.0.3...v0.0.4  
[0.0.3]: https://github.com/your-org/plant-data-portal/compare/v0.0.2...v0.0.3  
[0.0.2]: https://github.com/your-org/plant-data-portal/compare/v0.0.1...v0.0.2  
[0.0.1]: https://github.com/your-org/plant-data-portal/releases/tag/v0.0.1
