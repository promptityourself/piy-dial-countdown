# The website: dialitcountdown.com

The site lives in `site/`. It is not part of the plugin package and does not change the plugin.

## What makes it

| | |
| --- | --- |
| `site/build.mjs` | builds every page into `site/dist/`, as plain HTML |
| `site/demo.ts` | the "Try it here" dial and key, bundled by `site/rollup.config.mjs` |
| `site/uses/*.md` | one page for each use (stream breaks, Pomodoro, podcasts) |
| `site/help.md` | the help page |
| `site/news/*.md` | hand-written news posts, if any (front matter: `title`, `date`, `description`) |
| `site/functions/_middleware.js` | sends `www.` to the bare domain with a 301 |
| `site/static/` | the style sheet and images, copied as they are |

## Rules it keeps

- **The brand is read live** from `https://promptityourself.com/api/brand.json` at every build: the
  colours, the footer line and tile, the link with its UTM tags, and the one contact address. No
  copy is kept here. A build fails if that file loses a field the site reads.
- **One form only: the shared report form** (`words.report` in `brand.json`, #26). Every page
  loads its script with this site's `utm` name from `words.projects`; any `data-piy-report`
  element opens it (the footer, and the help page). No form or report store of our own. The one
  contact address is `words.contact`. Open reports:
  `https://promptityourself.com/api/reports?project=dialitcountdown`, key `td-pw get piy-reports key`.
- **The news is `CHANGELOG.md`.** Each `## [x.y.z]` section from 5.0.0 on is a post, without its
  `### Internal` part. Long dashes become hyphens, because the brand forbids them.
  `test/site.test.ts` holds these rules.
- **Google Analytics only with consent where the law asks for it** (#25, for piy-social's stats
  report). `site/functions/api/region.js` answers `{ask}` from Cloudflare's country: the EEA, the
  UK, Switzerland and an unknown country get the banner first. `site/static/analytics.js` then
  loads `G-W64D6YXV4M`, or does not. It never counts an automated browser (`navigator.webdriver`),
  or a browser that has visited any page with `?me=1` (`?me=0` undoes it). `/privacy/` says all
  this and has an *Ask me again* button. Cloudflare Web Analytics is on too, with no code here.
- **The demo is the plugin's own code**: `Countdown`, `dialFeedback`, `keyFace`. The few rules it
  copies from `src/actions/` are named in `site/demo.ts`. `site/buffer-shim.ts` gives the browser
  the one `Buffer` call that `asDataUri` makes.

## Deploy

`npm run site:deploy` builds and uploads to the Cloudflare Pages project `dialitcountdown`, with the
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` from `~/.secrets`. `npm run release` runs it
after a complete publish and puts the news link on the hand-over page.

The zone `dialitcountdown.com` holds two proxied CNAMEs, the bare domain and `www`, both to
`dialitcountdown.pages.dev`. The token cannot write redirect rules, which is why the `www`
redirect is a Pages function.

## Links it uses

- The Elgato Marketplace listing (`MARKETPLACE` in `site/build.mjs`):
  https://marketplace.elgato.com/product/dial-it-countdown-8f27dd2b-fa06-47bc-a2ad-5dc6f7bb986e
- The texts: the writer rewrites them through board job `j0221` (piy-board.l). Put its result into
  `site/build.mjs` (home page), `site/uses/*.md` and `site/help.md`. Job `j0224` is the "how it was
  made" post: it goes into `site/news/` as a markdown file with front matter.
