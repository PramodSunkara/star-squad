# Decisions

One line per decision, newest last.

- 2026-12-20: Build runs in the Claude Code desktop app (Code tab) in this folder; no separate terminal session needed.
- 2026-12-20: Stage 0 started. Use the Node 22.22.2 / npm 10.9.7 already on the Mac; nothing new to install system-wide.
- 2026-12-20: Install list approved: vite 8.4.4, vite-plugin-pwa 2.0.0, gsap 3.15.1, idb-keyval 6.3.0, exact versions with lockfile. Public repo `star-squad` approved.
- 2026-12-20: Planning notes (PLAN.md, CLAUDE.md) are git-ignored because they hold personal details; they stay on the Mac only.
- 2026-12-20: Commits use the GitHub no-reply address so no personal email lands in the public repo.
- 2026-12-20: Empty shell ships with no app icon; the icon is a design item and waits for the design preview gate.
- 2026-12-20: Audit found 4 moderate advisories in build-only tools (glob, minimatch under workbox-build). Nothing that ships to the iPad is affected (0 findings). Deploy blocks on shipped packages; build-tool findings are reported but not blocking until the fix (version overrides) is approved. OPEN.
- 2026-12-20: Empty shell live at https://pramodsunkara.github.io/star-squad/ (v0.0.1). Checked on the Mac by direct fetch and in Chrome (offline cache active). iPad: UNVERIFIED.
- 2026-12-20: The Claude app's built-in browser cannot register the offline worker on the live site (works on localhost and in Chrome). Use Chrome on the Mac and Safari on the iPad for live offline checks.
- 2026-12-20: Re-check of the build-tool advisories: the build calls glob once, with our own fixed patterns, no cancel signal and no braces in the path, so none of the 4 is reachable in a harmful way. If a clean audit is wanted, one override (glob 15.0.9, which brings minimatch 11.0.19 itself) is enough. Recommendation: skip it and wait for the upstream fix. Awaiting decision.
- 2026-12-20: Removed two unused audit scripts from package.json (the deploy runs the audit directly) and a status-bar tag that only restated the default.
- 2026-12-20: What the Home Screen icon looks like with no icon file is UNVERIFIED until seen on the iPad.
- 2026-12-20: Empty shell v0.0.1 passed on the iPad (reported by the parent: open in Safari, Add to Home Screen, full screen, rotate, offline launch). Icon look and iPadOS version not yet recorded.
- 2026-12-20: iPad test page built as a separate page (test.html) linked from the shell, so it runs inside the Home Screen app and can be removed later without touching the app. It uses its own database name because other sites on the same github.io address share browser storage.
- 2026-12-20: Alarm is tested two ways (A: audio element, B: decoded clip through Web Audio) in one iPad session so a fallback is known without a second round. Both play the same real clip; nothing is synthesised.
- 2026-12-20: Test alarm clip proposed: "Alarm Clock (Directory.Audio).mp3" from Wikimedia Commons, CC0, 6 s, 236 KB. Download awaits approval. Final app sounds are chosen at the design stage.
- 2026-12-20: Alarm test clip download approved and added unchanged (checksum matches the source). Recorded in docs/ASSETS.md.
- 2026-12-20: iPad test page v0.0.2: all 12 checks reported as passed by the parent (read aloud online and offline, keyboard microphone, alarm A and B at timer end and after returning from the background, keep-awake, saved data, backup by share and by download, restore). No fallbacks needed. Not captured: a screenshot of the results, the iPadOS version.
- 2026-12-20: Read-aloud voice: the built-in iPad voice works but the parent finds it slow and flat. Requirement: kid-friendly, lively, like talking to a character. How to get there is OPEN and will be decided by ear with samples; nothing is downloaded or generated without approval.
- 2026-12-20: Alarm playback: both methods work on the iPad. Method B (decoded clip through Web Audio) is the one to build on, since it does not depend on how offline files are served.
- 2026-12-20: Design preview v0.0.3 built as a separate page (preview.html) with sample names and sample tasks only. PROPOSAL, not final: nothing here is approved until the parent says so.
- 2026-12-20: Proposed look: layered flat 2D scenes per theme behind white cards; one big Next card plus smaller tiles; a progress strip with the theme's emblem riding along it. All artwork is original SVG drawn for this project (no downloads, no characters).
- 2026-12-20: Proposed font: SF Rounded, which is built into the iPad (`ui-rounded`), so nothing is downloaded and it works offline. A different font would need a download and approval.
- 2026-12-20: Proposed timer: a coloured disc that empties clockwise, moved by rotation only. The theme colours for it are darkened where needed to keep 3:1 contrast on white; all text is at least 5:1.
- 2026-12-20: Little brother's tiles are picture first with one wide check bar (64 px tall); no word is ever split across lines.
- 2026-12-20: Undo appears in the top corner of the Next card, clear of every button, and cannot be tapped while hidden.
- 2026-12-20: Preview limits: no spoken task names (voice still open), timers run in 20 seconds, parent area not included, frame rate not measured (the Mac's built-in browser throttles animation). iPad: UNVERIFIED.
