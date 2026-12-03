# SkyStory · Reference artwork rework

The visual candidate uses crops of the user-supplied storyboard, control atlas and Lumi attachment. No story, poster or video artwork was synthesized. The gallery has the supplied Maren crop. The Welcome combines a clean scenery crop and the supplied Lumi pose. API cover and poster URLs retain precedence, with a labelled missing-art state when both fail.

The source changes are scoped to SkyStory.tsx, locales/en.ts, locales/vi.ts, visual-preview.mjs and assets/reference/*.png. The atlas supplies the navy button finishes, parchment panels, Back, Close, Play, Pause, completed check and next chevron. They decorate real Pressables and do not intercept input. Story detail, chapter list and player share the parchment frame. Portrait stacks sections, and landscape uses two columns with a reduced 16:9 player surface. Repository, API, session, progress writes, shared audio and Body Science were kept in scope unchanged.

| Frame | 390×844 | 844×390 |
|---|---|---|
| Entry | [Portrait](evidence/visual-rework/390x844-entry.png) | [Landscape](evidence/visual-rework/844x390-entry.png) |
| Welcome | [Portrait](evidence/visual-rework/390x844-welcome.png) | [Landscape](evidence/visual-rework/844x390-welcome.png) |
| Library | [Portrait](evidence/visual-rework/390x844-library.png) | [Landscape](evidence/visual-rework/844x390-library.png) |
| Detail | [Portrait](evidence/visual-rework/390x844-detail.png) | [Landscape](evidence/visual-rework/844x390-detail.png) |
| Player | [Portrait](evidence/visual-rework/390x844-player.png) | [Landscape](evidence/visual-rework/844x390-player.png) |
| Player error | [Portrait](evidence/visual-rework/390x844-player-error.png) | [Landscape](evidence/visual-rework/844x390-player-error.png) |

Verification commands: node SkyStory/visual-preview.mjs; mobile tsc --noEmit -p tsconfig.json; node --experimental-strip-types --test SkyStory/repository.test.mjs SkyStory/domain/domain.test.mjs. The browser fixture asserts all rendered button boxes are at least 44×44, and preserves fixture-only evidence without using playback media.

Visual release gate remains BLOCK. Direct comparison confirms the supplied ornament and Maren art are in use, but Welcome uses the separate Lumi pose and a shorter clean scenery crop. Library and Player still show missing-art placeholders in the fixture. Real story covers/poster, signed playback, active Pause/track UI, native playback and device safe areas require the authenticated staging catalog/CDN. The screenshot fixture is not staging evidence.

## Rework 2 · 29/11/2026

The latest images in the table supersede the first reference candidate. Maren uses contain at both sizes so both eyes remain visible. Library cards use the segmented PaperFrame and 26 px vertical padding. Story detail/player uses 27 px vertical padding. The gallery caption uses the less ornate frame to keep decorations out of the text.

Only the visual fixture enables previewArtwork. Cover resolution remains API cover/poster first, then API story cover where applicable. When those are unavailable in the fixture, the library uses the Maren crop and detail/player uses the Welcome scene. Both are labelled as reference artwork. Production does not enable these fixture fallback images.

Typecheck PASS, repository/domain 11/11 PASS, Chromium fixture PASS at 390×844 and 844×390. The latter asserts the fallback label and button dimensions of at least 44×44. Authenticated staging media, actual playback and native checks remain open.
