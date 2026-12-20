# Decisions

One line per decision, newest last.

- 2026-12-20: Build runs in the Claude Code desktop app (Code tab) in this folder; no separate terminal session needed.
- 2026-12-20: Stage 0 started. Use the Node 22.22.2 / npm 10.9.7 already on the Mac; nothing new to install system-wide.
- 2026-12-20: Install list approved: vite 8.4.4, vite-plugin-pwa 2.0.0, gsap 3.15.1, idb-keyval 6.3.0, exact versions with lockfile. Public repo `star-squad` approved.
- 2026-12-20: Planning notes (PLAN.md, CLAUDE.md) are git-ignored because they hold personal details; they stay on the Mac only.
- 2026-12-20: Commits use the GitHub no-reply address so no personal email lands in the public repo.
- 2026-12-20: Empty shell ships with no app icon; the icon is a design item and waits for the design preview gate.
- 2026-12-20: Audit found 4 moderate advisories in build-only tools (glob, minimatch under workbox-build). Nothing that ships to the iPad is affected (0 findings). Deploy blocks on shipped packages; build-tool findings are reported but not blocking until the fix (version overrides) is approved. OPEN.
