/**
 * Builds dialitcountdown.com into `site/dist/`: plain HTML pages, no script needed to read them.
 *
 * - The brand (colours, fonts, the footer line, the link rule) is read live from
 *   `https://promptityourself.com/api/brand.json` at every build. No copy is kept here.
 * - The news is the changelog: one post per released version from 5.0.0 on, plus any hand-written
 *   post in `site/news/*.md`. A release therefore writes its own news post by existing.
 * - The use pages are `site/uses/*.md`.
 *
 * Usage: `node site/build.mjs` (the `site:build` script also bundles the demo first).
 */

import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import url from "node:url";

import { marked } from "marked";

const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..");
const SITE = path.join(ROOT, "site");
const DIST = path.join(SITE, "dist");
const SD_PLUGIN = path.join(ROOT, "com.promptityourself.dial-it-countdown.sdPlugin");

export const ORIGIN = "https://dialitcountdown.com";
const BRAND_URL = "https://promptityourself.com/api/brand.json";
const GITHUB = "https://github.com/promptityourself/piy-dial-countdown";
const DOWNLOAD = `${GITHUB}/releases/latest`;
const MARKETPLACE = "https://marketplace.elgato.com/product/dial-it-countdown-8f27dd2b-fa06-47bc-a2ad-5dc6f7bb986e";
/** The first version of this plugin under this name; older entries belong to the old listing. */
const FIRST_VERSION = [5, 0, 0];

const NAME = "Dial It Countdown";
const LINE = "A countdown timer for Stream Deck dials and keys.";

/** The brand's forbidden dashes, folded to a hyphen as `brand.json` → `never` allows. */
export function plainDashes(text) {
	return text.replace(/\s*[—–]\s*/g, " - ");
}

export function escapeHtml(text) {
	return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function versionAtLeast(version, floor) {
	const parts = version.split(".").map(Number);
	for (let i = 0; i < floor.length; i += 1) {
		if (parts[i] !== floor[i]) {
			return parts[i] > floor[i];
		}
	}
	return true;
}

/** The first sentence of the first paragraph, as plain text: a post's summary and its description. */
export function firstSentence(markdown) {
	const paragraph = markdown
		.split(/\n\s*\n/)
		.map((block) => block.trim())
		.find((block) => block !== "" && !block.startsWith("#"));
	const text = (paragraph ?? "")
		.replace(/^[-*]\s+/, "")
		.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
		.replace(/[*_`]/g, "")
		.replace(/\s+/g, " ")
		.trim();
	const end = /[.!?](\s|$)/.exec(text);
	return end === null ? text : text.slice(0, end.index + 1);
}

/**
 * The changelog as news posts: every `## [x.y.z] - date` section from {@link FIRST_VERSION} on,
 * without its `### Internal` part, which is for us and not for a user.
 */
export function changelogPosts(markdown) {
	const posts = [];
	const sections = markdown.split(/^## /m).slice(1);
	for (const section of sections) {
		const head = /^\[(\d+\.\d+\.\d+)\]\s*[—–-]\s*(\d{4}-\d{2}-\d{2})/.exec(section);
		if (head === null || !versionAtLeast(head[1], FIRST_VERSION)) {
			continue;
		}
		const [, version, date] = head;
		let body = section.slice(section.indexOf("\n") + 1);
		body = body.replace(/^### Internal[\s\S]*?(?=^### |(?![\s\S]))/m, "").trim();
		posts.push({
			slug: `version-${version.replaceAll(".", "-")}`,
			title: `Version ${version}`,
			date,
			summary: plainDashes(firstSentence(body)),
			body: plainDashes(body)
		});
	}
	return posts;
}

/** A markdown file with a small front matter block of `key: value` lines. */
export function parsePage(source) {
	const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source);
	if (match === null) {
		throw new Error("a page needs a front matter block");
	}
	const meta = Object.fromEntries(
		match[1].split("\n").map((line) => {
			const at = line.indexOf(":");
			return [line.slice(0, at).trim(), line.slice(at + 1).trim()];
		})
	);
	return { meta, body: match[2] };
}

async function markdownDir(dir) {
	let names = [];
	try {
		names = (await readdir(dir)).filter((name) => name.endsWith(".md")).sort();
	} catch {
		return [];
	}
	return Promise.all(
		names.map(async (name) => ({
			slug: name.replace(/\.md$/, ""),
			...parsePage(await readFile(path.join(dir, name), "utf8"))
		}))
	);
}

function css(brand) {
	const colour = Object.fromEntries(brand.colours.map((c) => [c.name.toLowerCase().replace(/\s+/g, "-"), c.hex]));
	return `:root{--amber:${colour.amber};--blue:${colour.blue};--ink:${colour.ink};--white:${colour.white};--grey:${colour["light-grey"]};--piy-report-accent:${colour.blue}}\n`;
}

function layout({ brand, title, description, canonical, body, jsonLd = null, scripts = "" }) {
	const footer = brand.words.footer;
	const link = brand.words.link.example;
	const project = brand.words.projects.find((p) => p.url === `${ORIGIN}/`).utm;
	const fullTitle = title === NAME ? `${NAME}: ${LINE}` : `${title} | ${NAME}`;
	return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(fullTitle)}</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${ORIGIN}${canonical}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${NAME}">
<meta property="og:title" content="${escapeHtml(fullTitle)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${ORIGIN}${canonical}">
<meta property="og:image" content="${ORIGIN}/img/share.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/img/icon.png">
<link rel="alternate" type="application/rss+xml" title="${NAME} news" href="/news/rss.xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;700;800&family=Noto+Sans+Mono&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/brand.css">
<link rel="stylesheet" href="/site.css">
${jsonLd === null ? "" : `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`}
<script src="${escapeHtml(brand.words.report.script)}" data-project="${escapeHtml(project)}" defer></script>
</head>
<body>
<header class="bar"><div class="wrap">
<a class="name" href="/"><img src="/img/icon.png" alt="" width="28" height="28">${NAME}</a>
<nav><a href="/#try">Try it</a><a href="/uses/">Uses</a><a href="/news/">News</a><a href="/help/">Help</a></nav>
</div></header>
<main>
${body}
</main>
<footer class="foot"><div class="wrap">
<p class="links"><a href="${DOWNLOAD}">Download</a> <a href="${MARKETPLACE}">Elgato Marketplace</a> <a href="${GITHUB}">Source code</a> <a href="/news/rss.xml">News feed</a> <a href="/privacy/">Privacy</a> <button type="button" class="linkbtn" data-piy-report>Report a problem</button></p>
<a class="made" href="${escapeHtml(link)}"><img src="${escapeHtml(footer.tile)}" alt="" height="28" width="28">${escapeHtml(footer.text)}</a>
</div></footer>
<div class="consent" id="consent" hidden><p>May I count your visit with Google Analytics? It tells me which pages people read. No ads. <a href="/privacy/">Privacy</a></p><p class="buttons"><button type="button" class="btn" data-analytics="granted">Yes</button><button type="button" class="btn ghost" data-analytics="denied">No</button></p></div>
<script type="module" src="/analytics.js"></script>
${scripts}
</body>
</html>
`;
}

function getButtons() {
	return `<p class="cta"><a class="btn" href="${DOWNLOAD}">Download for Stream Deck</a><a class="btn ghost" href="${MARKETPLACE}">Find it on the Elgato Marketplace</a></p>`;
}

function newsList(posts) {
	return `<ul class="news">${posts
		.map(
			(post) =>
				`<li><a href="/news/${post.slug}/"><b>${escapeHtml(post.title)}</b></a> <time datetime="${post.date}">${post.date}</time><br>${escapeHtml(post.summary)}</li>`
		)
		.join("")}</ul>`;
}

function home({ brand, posts, uses }) {
	const jsonLd = {
		"@context": "https://schema.org",
		"@type": "SoftwareApplication",
		name: NAME,
		description: LINE,
		url: `${ORIGIN}/`,
		applicationCategory: "UtilitiesApplication",
		operatingSystem: "macOS, Windows",
		softwareVersion: posts[0]?.title.replace("Version ", ""),
		downloadUrl: DOWNLOAD,
		license: "https://opensource.org/licenses/MIT",
		offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
		author: { "@type": "Organization", name: brand.words.name, url: brand.words.link.url }
	};
	const body = `
<section class="hero wrap">
<div>
<h1>A countdown timer for Stream Deck</h1>
<p class="lead">So, a timer on every dial and every key. Each one keeps its own time, its own presets and its own colours. And it's free and open source.</p>
${getButtons()}
<p class="small">For the Stream Deck app 7.1 or newer, on macOS and Windows.</p>
</div>
<img class="hero-img" src="/img/deck.webp" alt="A Stream Deck + XL with a countdown on every key and dial" width="960" height="974">
</section>

<section id="try" class="try"><div class="wrap">
<h2>Try it here</h2>
<p>This is the plugin's own code, running right here in your browser. The dial starts on 15 seconds, so you don't have to wait long to hear it finish.</p>
<div class="demo" data-demo>
<div class="dial" data-dial>
<div class="screen" data-screen aria-label="Touchscreen: tap to pause, tap twice to reset, hold to go back to the start, hold again for the next preset"></div>
<div class="knob-row">
<button type="button" data-turn="-1" aria-label="Turn left">&#8634;</button>
<button type="button" class="knob" data-knob aria-label="Press the dial: start or pause. Hold: back to the start. Hold again: next preset"></button>
<button type="button" data-turn="1" aria-label="Turn right">&#8635;</button>
</div>
<label class="push"><input type="checkbox" data-push> Push in (turn in minutes)</label>
</div>
<div class="key-wrap"><img class="key" data-key alt="A Stream Deck key with a countdown" width="144" height="144"><p class="small">A key: tap, tap twice, hold</p></div>
</div>
<ul class="how">
<li><b>Turn</b> the dial (or scroll over it): 1 second a click.</li>
<li><b>Push in and turn</b>: 1 minute a click.</li>
<li><b>Press</b> the dial: start or pause. <b>Hold</b>: back to the start. <b>Hold again</b>: the next preset.</li>
<li><b>Tap</b> the screen or a key: pause or resume. <b>Tap twice</b>: reset.</li>
</ul>
</div></section>

<section class="wrap features">
<h2>What it does</h2>
<div class="cards">
<div class="card"><h3>A timer on every control</h3><p>Use the dials of a Stream Deck + or + XL, or any key on any Stream Deck. Each one runs on its own, so the break timer doesn't care what the stream timer is doing.</p></div>
<div class="card"><h3>Presets with steps</h3><p>Up to 20 steps in one preset, let's say 25 minutes, then 5, then 25. The next step starts the moment the last one ends, so you don't touch anything.</p></div>
<div class="card"><h3>See it from across the room</h3><p>The ring empties as the time runs out, and you see it from across the room. Pick a colour theme for each timer, and it can also show the time it ends.</p></div>
<div class="card"><h3>An alert you choose</h3><p>In <b>Sound</b>, pick a bundled sound, a system sound or your own file, and set how it plays in <b>Play it</b>, up to 60 times. Or just choose <b>No sound</b>. When it goes off, one press stops it, and that press does nothing else.</p></div>
</div>
</section>

<section class="wrap">
<h2>So, what are you going to time?</h2>
<div class="cards">${uses
		.map(
			(use) =>
				`<a class="card link" href="/uses/${use.slug}/"><h3>${escapeHtml(use.meta.title)}</h3><p>${escapeHtml(use.meta.description)}</p></a>`
		)
		.join("")}</div>
</section>

<section class="wrap">
<h2>News</h2>
${newsList(posts.slice(0, 3))}
<p><a href="/news/">All news</a></p>
</section>
`;
	return layout({
		brand,
		title: NAME,
		description:
			"A free countdown timer for Stream Deck. Put a timer on every dial and every key, with presets, steps, colour themes and an alert at the end.",
		canonical: "/",
		body,
		jsonLd,
		scripts: `<script type="module" src="/demo.js"></script>`
	});
}

function article({ brand, title, description, canonical, html, date = null, extra = "" }) {
	const meta = date === null ? "" : `<p class="small"><time datetime="${date}">${date}</time></p>`;
	return layout({
		brand,
		title,
		description,
		canonical,
		body: `<article class="wrap prose"><h1>${escapeHtml(title)}</h1>${meta}${html}${extra}</article>`
	});
}

function rss(posts) {
	const items = posts
		.map(
			(post) =>
				`<item><title>${escapeHtml(post.title)}</title><link>${ORIGIN}/news/${post.slug}/</link><guid>${ORIGIN}/news/${post.slug}/</guid><pubDate>${new Date(`${post.date}T00:00:00Z`).toUTCString()}</pubDate><description>${escapeHtml(post.summary)}</description></item>`
		)
		.join("");
	return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel><title>${NAME} news</title><link>${ORIGIN}/news/</link><description>${LINE}</description>${items}</channel></rss>
`;
}

async function write(relative, content) {
	const file = path.join(DIST, relative);
	await mkdir(path.dirname(file), { recursive: true });
	await writeFile(file, content);
}

/** The one contact address, read from brand.json: the brand forbids any other address, form or phone. */
function contact(brand) {
	const email = brand.words.contact.email;
	return `
<h2 id="contact">Write to us</h2>
<p>Something does not work, or you want a new feature? Tell us here, with a screenshot if it helps:</p>
<p class="cta"><button type="button" class="btn" data-piy-report>Report a problem</button><button type="button" class="btn ghost" data-piy-report="request">Ask for a feature</button></p>
<p>The form asks for no address. If you want an answer, send an email to <a href="mailto:${escapeHtml(email)}?subject=Dial%20It%20Countdown">${escapeHtml(email)}</a>. Say that it is about ${NAME}.</p>`;
}

export async function build() {
	const brand = await (await fetch(BRAND_URL)).json();
	if (
		!Array.isArray(brand.colours) ||
		brand.words?.footer === undefined ||
		brand.words?.contact?.email === undefined ||
		brand.words?.report?.script === undefined ||
		!brand.words?.projects?.some((p) => p.url === `${ORIGIN}/`)
	) {
		throw new Error(`${BRAND_URL} does not have the shape this build reads`);
	}

	const changelog = await readFile(path.join(ROOT, "CHANGELOG.md"), "utf8");
	const own = (await markdownDir(path.join(SITE, "news"))).map((page) => ({
		slug: page.slug,
		title: page.meta.title,
		date: page.meta.date,
		summary: page.meta.description,
		body: page.body
	}));
	const posts = [...changelogPosts(changelog), ...own].sort((a, b) => b.date.localeCompare(a.date));
	const uses = await markdownDir(path.join(SITE, "uses"));
	const help = parsePage(await readFile(path.join(SITE, "help.md"), "utf8"));
	const privacy = parsePage(await readFile(path.join(SITE, "privacy.md"), "utf8"));

	await rm(DIST, { recursive: true, force: true });
	await mkdir(DIST, { recursive: true });
	await cp(path.join(SITE, "static"), DIST, { recursive: true });
	await cp(path.join(SD_PLUGIN, "layouts", "ring.json"), path.join(DIST, "layouts", "ring.json"));
	await cp(path.join(SD_PLUGIN, "sounds", "chime.wav"), path.join(DIST, "sounds", "chime.wav"));
	await cp(path.join(SITE, ".build", "demo.js"), path.join(DIST, "demo.js"));
	await write("brand.css", css(brand));

	const pages = ["/"];
	await write("index.html", home({ brand, posts, uses }));

	await write(
		"uses/index.html",
		article({
			brand,
			title: "What people time with it",
			description: "Ways to use a countdown timer on a Stream Deck: stream breaks, Pomodoro, podcasts and more.",
			canonical: "/uses/",
			html: `<div class="cards">${uses.map((use) => `<a class="card link" href="/uses/${use.slug}/"><h3>${escapeHtml(use.meta.title)}</h3><p>${escapeHtml(use.meta.description)}</p></a>`).join("")}</div>`
		})
	);
	pages.push("/uses/");
	for (const use of uses) {
		await write(
			`uses/${use.slug}/index.html`,
			article({
				brand,
				title: use.meta.title,
				description: use.meta.description,
				canonical: `/uses/${use.slug}/`,
				html: marked.parse(use.body),
				extra: getButtons()
			})
		);
		pages.push(`/uses/${use.slug}/`);
	}

	await write(
		"news/index.html",
		article({
			brand,
			title: "News",
			description: `What is new in ${NAME}, version by version.`,
			canonical: "/news/",
			html: newsList(posts)
		})
	);
	pages.push("/news/");
	for (const post of posts) {
		await write(
			`news/${post.slug}/index.html`,
			article({
				brand,
				title: post.title,
				description: post.summary,
				canonical: `/news/${post.slug}/`,
				html: marked.parse(post.body),
				date: post.date,
				extra: getButtons()
			})
		);
		pages.push(`/news/${post.slug}/`);
	}
	await write("news/rss.xml", rss(posts));

	await write(
		"help/index.html",
		article({
			brand,
			title: help.meta.title,
			description: help.meta.description,
			canonical: "/help/",
			html: marked.parse(help.body),
			extra: contact(brand)
		})
	);
	pages.push("/help/");

	await write(
		"privacy/index.html",
		article({
			brand,
			title: privacy.meta.title,
			description: privacy.meta.description,
			canonical: "/privacy/",
			html: marked.parse(privacy.body)
		})
	);
	pages.push("/privacy/");

	await write(
		"404.html",
		article({
			brand,
			title: "Not found",
			description: "This page does not exist.",
			canonical: "/404",
			html: `<p>This page does not exist. <a href="/">Go to the start page</a>.</p>`
		})
	);

	await write(
		"sitemap.xml",
		`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((p) => `<url><loc>${ORIGIN}${p}</loc></url>`).join("")}</urlset>\n`
	);
	await write("robots.txt", `User-agent: *\nSitemap: ${ORIGIN}/sitemap.xml\n`);

	return { pages, posts };
}

if (import.meta.url === url.pathToFileURL(process.argv[1]).href) {
	const { pages, posts } = await build();
	console.log(`site: ${pages.length} pages, ${posts.length} news posts → ${path.relative(ROOT, DIST)}`);
}
