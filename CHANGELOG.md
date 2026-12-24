# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-15

### Added

- First version of the Bird Buddy integration, created from the Gladys JavaScript template.
- Feeders of a Bird Buddy account as Gladys devices: battery, charging, Wi-Fi signal, status, visitors over 24 hours, last species and last photo.
- Scene triggers `new_visitor`, `low_battery` and `feeder_offline`, scene action `refresh_feeder`, dashboard widget `feeders_status`.
- Configuration (email, password, refresh interval, low battery threshold) and a "Test the connection" button.
- Descriptions and texts in English, French, German and Spanish.

### Changed

- Integration SDK checked: `@gladysassistant/integration-sdk` is already at its latest version (0.16.1).

### Removed

- The demonstration devices, the Open-Meteo example and their manifest entries, tests and documentation.

[Unreleased]: https://github.com/gboulvin/gladys-bird-buddy/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-bird-buddy/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-bird-buddy/releases/tag/v1.1.0
