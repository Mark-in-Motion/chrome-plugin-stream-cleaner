# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

### Changed

- Made generic visible media detection the primary Player Only Mode system.
- Added media scoring based on visible size, area, viewport position, aspect ratio, and player-like signals.
- Added preserve-parent scoring so the extension keeps the best player wrapper instead of relying on StreamEast-specific class names.
- Strengthened generic cleanup so non-player body branches and layout siblings are hidden while Player Only Mode is enabled.

## [1.0.0] - 2026-05-14

### Added

- Initial Chrome Manifest V3 extension for `https://v2.streameast.ga/*`.
- Popup with reversible **Enable Player Only** and **Disable Player Only** controls.
- Player detection using `video`, `iframe`, `embed`, `object`, and likely wrapped media containers.
- Player-only layout with centered player, black background, and full usable browser width.
- Targeted cleanup for server selector rows, premium message rows, mobile alternate stream containers, chat containers, chat placeholders, sidebars, floating controls, and surrounding page clutter.
- Mutation observer that keeps late-added page elements hidden while Player Only Mode is enabled.
- Local-only privacy posture with no analytics or remote data collection.
