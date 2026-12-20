# ilan-os — Ilan Oksenberg's portfolio site

A static, bilingual (English / Hebrew) portfolio. No framework and no dependencies.

- `site/content.mjs` — every word on the site, in both languages, plus contact details and the projects.
- `site/build.mjs` — generates the pages into `site/dist/` (English at `/`, Hebrew at `/he/`, one page per project).
- `site/assets/` — styles, a little JavaScript, favicon and the social-share image.
- `.github/workflows/pages.yml` — builds and deploys to GitHub Pages on every push.

## Run locally

```bash
node site/build.mjs
```

```bash
python3 -m http.server 8000 --directory site/dist
```

## Contact form

With `formEndpoint` empty in `site/content.mjs`, the form opens WhatsApp with the message filled in.
To receive it by email instead, create a form at a service such as Formspree and paste its endpoint URL there.

## Screenshots

Product pages have no screenshots yet. Add images and they can be wired into each project's entry.
