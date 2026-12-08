# HistoLab (web)

A histology practical trainer that runs in any browser and keeps working with no internet once it has been opened once.

- **Quiz**: identify 47 tissues and blood cells from real micrographs (practice, timed practical exam, weak spots).
- **Compare**: 17 sets of look-alike tissues side by side with linked zoom.
- **Learn**: 26 topics with tables, slide-reading tips, self-checks, and an A–Z glossary.
- **Slide box** and **Progress** (progress is saved in each browser on each device).

## Put it online with GitHub Pages
1. Create a public repository and upload every file in this folder (including the hidden `.nojekyll`).
2. Settings → Pages → Build and deployment → Source: *Deploy from a branch* → Branch: `main`, folder `/ (root)` → Save.
3. After a minute or two the app is at `https://<your-user>.github.io/<repo>/`.

## Install on a phone
- **iPhone/iPad (Safari)**: open the link → Share → *Add to Home Screen*.
- **Android (Chrome)**: open the link → menu → *Install app*.
Keep it open until the badge says it works without internet (about 45 MB).

## Updating
Change the files, bump `version` in `sw.js` and `js/offline.js` (the build script does this), and upload again. Phones pick up the new version the next time they open the app online.

See `LICENSES.md` for image credits and terms.
