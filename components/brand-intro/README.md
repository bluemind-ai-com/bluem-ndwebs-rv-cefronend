# Homepage introduction

The 10.5-second timeline uses the existing BlueMind logo and five original PNG attachments, not the reference MP4 as a playback substitute.

## Original assets

The five originals from the supplied `BlueMind-Codex.zip` are stored unchanged under `public/images/intro/`:

- `01-cafe-lilla.png`
- `02-tavola.png`
- `03-pace-run-club.png`
- `04-react-editor.png`
- `05-css-editor.png`

Preserve the exact supplied images. Do not generate replacements. The animation fails open to the homepage if an asset cannot decode. Missing assets must still block deployment of this feature.

Run `node node_modules/@playwright/test/cli.js test --config playwright.intro.config.ts` after the production build. The release-assets check verifies PNG signatures and original aspect ratios. Browser tests load the actual assets, covering seven viewport sizes, the complete timeline, header handoff, Skip, Escape, reduced motion and asset failure. Review the real images at 2.34, 2.9, 3.65, 7.8, 8.5 and 10.4 seconds before deployment.

The latest supplied reference is preserved at `docs/references/BlueMind-Direct-Lift-4K.mp4`. It is not downloaded by visitors; the introduction uses CSS and JavaScript with the PNG assets.

Session storage key `bluemind:brand-intro:v2` prevents replay on refresh or return navigation. Reduced-motion users bypass the introduction. Skip, Escape, timeout, unmount and asset failure restore the original header, scrolling and focus. No homepage or navigation layout is changed.
