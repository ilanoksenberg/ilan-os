# ilan-os: Ilan Oksenberg's portfolio site

A static, bilingual (English / Hebrew) portfolio. No framework and no dependencies.

- `site/content.mjs`: every word on the site, in both languages, plus contact details and the projects.
- `site/build.mjs`: generates the pages into `site/dist/` (English at `/`, Hebrew at `/he/`, one page per project).
- `site/assets/`: styles, a little JavaScript, favicon and the social-share image.
- `.github/workflows/pages.yml`: builds and deploys to GitHub Pages on every push.

## Run locally

```bash
node site/build.mjs
```

```bash
python3 -m http.server 8000 --directory site/dist
```

## Contact form

No third-party service. Submitting opens the visitor's email app with a message to `email` in `site/content.mjs`, subject and body already filled in; a WhatsApp link with the same message is offered next to it. A hidden honeypot field drops most bots.

## Screenshots

Drop images into `site/shots/<project-id>/` (for example `site/shots/bodek/01-dashboard.png`). They are picked up automatically, in file-name order: a gallery on the product page and the first three as a strip in the open card. PNG, JPEG and WebP work; portrait images are shown as phone shots. The alt text comes from the file name (`01-dashboard.png` → "dashboard"), or from `shotCaptions` on the project in `content.mjs`:

```js
shotCaptions: { '01-dashboard.png': { en: 'Inspections dashboard', he: 'לוח הבדיקות' } },
```

## CV

`cv/` and `he/cv/` are printable one-page résumés built from the same copy. The PDFs in `site/assets/ilan-oksenberg-cv-{en,he}.pdf` are printed from those pages; after changing the experience or stack copy, regenerate them (print the page to PDF, A4, background graphics on).
