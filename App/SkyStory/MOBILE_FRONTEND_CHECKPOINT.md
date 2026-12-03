# TSK-0011 · Mobile Frontend checkpoint

## Implemented

- Standalone SkyStory screens and contract adapter in `App/SkyStory`. Catalog, metadata, media, preferences and chapter resume come from the session-bound API. The adapter preserves API content locale and sends the requested app locale separately.
- UI copy is now split into `App/SkyStory/locales/vi.ts` and `App/SkyStory/locales/en.ts`, with `locales/index.ts` resolving exact locale, base locale, then `en`/`vi`. Adding a future UI language only requires a new dictionary and registration; story metadata and media locales remain API/DB-driven.
- World 2.5D Knowledge landmark opens the two-option chooser when `EXPO_PUBLIC_SKYSTORY_ENABLED=1`. The default and other World/tour Knowledge actions preserve Body Science. Modal dismissal and focus loss return to the existing World context.
- Player uses the installed Expo AV adapter, a reference-counted shared BGM hold, 2.5D ambience suppression and current global mute. Voice selection calls the playback API independently from captions. Progress writes are serialized and a 409 stops writes against that snapshot.
- Welcome uses the existing `lumi_fox_clean.png` sprite, subject to Product visual approval. The storyboard, UI atlas and new Lumi pose are external attachments listed in the UI/UX spec. The candidate uses plain controls and API artwork with chapter-to-story fallback. No onboarding or invented art is used as SkyStory content.

## Verification

- `node --experimental-strip-types --test SkyStory/repository.test.mjs` PASS 3/3.
- `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` from healthclues-mobile PASS.
- `npm run validate` from GameStudio PASS.
- Expo Web export PASS (exit 0), using `node node_modules/expo/bin/cli export --platform web --max-workers 2 --output-dir <E: scratch>` with `EXPO_PUBLIC_SKYSTORY_ENABLED=1`. Earlier attempts hit Metro resolution of Babel and React Native Web imports from the sibling module. The resolver now routes its bare imports to the mobile dependency tree and the resolver scope check passes. Final bundle `E:/Cache/Temp/skystory-final-3828a3f41407435bade9f1135215dc57/_expo/static/js/web/entry-f67e3afdc3f2e05a3bea3b5b23286046.js`, SHA-256 `13BEC937C2CBABA306CF6C4E8E2082B8284942AD76617BDE66BD62250B667E06`.
- `npm run docs:healthclues:check` PASS with the affected World documents and checkpoint paths named explicitly.
- Locale refactor verification: `node SkyStory/repository.test.mjs` PASS 4/4, `node --test SkyStory/domain/domain.test.mjs` PASS 7/7, `node SkyStory/backend.contract.test.mjs` PASS 6/6, and mobile TypeScript `tsc --noEmit` PASS.
- Backend/Auth rework verification: contract suite PASS 9/9 after payload-fingerprint idempotency, safe-integer revision handling, 30-minute bearer-bound progress tickets, and fail-closed deletion lookup. DB Owner Demo rechecked owner isolation, CAS, purge and rollback.
- Preferences rework verification: `GET/PATCH /api/healthclues/skystory/v1/me/preferences` is now implemented with bearer-owned state, CAS, purge/deletion handling; backend contract suite is now PASS 10/10. Visual QA still reports “Không tải được nội dung” only because no authenticated staging API/media is connected to the preview.
- Local Owner Demo runtime retest: the isolated preview at `http://127.0.0.1:8191/world` authenticated a QA account, opened World → Nhà Kiến Thức → Sky Stories, persisted/read Welcome preferences, loaded a DB-backed story and chapter, and received HTTP 200 from detail, progress and playback. Functional QA also verified checkpoint readback and idempotent write retry. The preview server now proxies `/auth/v1/*` so Expo Web login uses the same-origin harness path.
- **Runtime still BLOCK for release acceptance.** The local catalog intentionally signs against a placeholder media origin, so actual video bytes, Range/CORS, signed URL renewal, global mute/BGM during real playback, native layout and two-owner staging/device acceptance remain unverified. No production DB/API change or deploy was made.

## Remaining frontend acceptance

Visual review requires the approved external artwork and two viewport captures. Native controller layout, actual Web/native playback, background/focus and signed URL renewal are runtime checks. The checkpoint does not implement library-wide cross-story resume or autoplay-next from the broader phase design.

## 2026-11-29 — visual rework acceptance

- Mobile Frontend reworked `SkyStory.tsx` to use the navy/cream/gold presentation, custom pressable controls, Lumi welcome, library, story detail, player, and retry/error states. Locale files remain split by language.
- QA Visual independently measured the artifact at 390×844 and 844×390: 76 checks, all rendered controls at least 44×44 CSS px, no overlap or horizontal overflow. Fixture acceptance is **PASS**. Evidence: `SkyStory/evidence/visual-rework/result.json` and `GameStudio/reports/TSK-0011-visual/retest-2026-11-29/README.md`.
- Integrated release remains **BLOCK** until approved Maren/ornamental artwork, real HTTPS/VPS media, signed playback/Range/CORS, native device layout/playback and staging regression are supplied. The local preview can reach catalog/detail/progress/playback admission, but its seeded media URL is intentionally non-playable.

## 2026-11-29 — reference visual rework 2

- The supplied storyboard, control atlas and Lumi assets are now used by real Pressable controls and the four SkyStory states. Maren crop, ornate frame padding and fixture cover/poster fallback were corrected after QA rework.
- Final visual QA **PASS**: Welcome, Library, Detail and Player were captured and interacted with at 390×844 and 844×390; 76 measurements, minimum hit-area edge 46 CSS px, no overlap or horizontal overflow. Evidence: `GameStudio/reports/TSK-0011-visual/reference-retest/`.
- This does not close the release gate: real authenticated media playback and native Android/iOS acceptance remain **BLOCK**.
