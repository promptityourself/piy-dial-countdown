/**
 * The website's news comes from the changelog, so what the build takes from it is a rule worth
 * pinning: only this listing's versions, no internal notes, no long dashes (the brand forbids them).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { changelogPosts, firstSentence, plainDashes } from "../site/build.mjs";

type Post = { slug: string; title: string; date: string; summary: string; body: string };

const SAMPLE = `# Changelog

## [Unreleased]

- Not out yet.

## [5.0.1] — 2026-12-09

### Fixed

- **A sound file you choose is found again.** On Windows it was not — now it is.

### Internal

- **Secret plumbing.** Nobody needs this.

## [5.0.0] — 2026-10-11

The first release.

## [4.5.0] — 2026-10-11

- The old listing.
`;

describe("site news from the changelog", () => {
	const posts = changelogPosts(SAMPLE) as Post[];

	it("takes the released versions of this listing, and no others", () => {
		assert.deepEqual(
			posts.map((post) => post.title),
			["Version 5.0.1", "Version 5.0.0"]
		);
	});

	it("leaves the internal notes out, and keeps the rest", () => {
		const body = posts[0].body;
		assert.match(body, /found again/, "positive control: the user-facing note is there");
		assert.doesNotMatch(body, /Secret plumbing/);
	});

	it("never carries a long dash", () => {
		for (const post of posts) {
			assert.doesNotMatch(post.body + post.summary, /[–—]/);
		}
		assert.match(posts[0].body, /not - now/, "positive control: the dash became a hyphen, the words stayed");
	});

	it("sums a post up in its first sentence, as plain text", () => {
		assert.equal(posts[0].summary, "A sound file you choose is found again.");
		assert.equal(firstSentence("Hello *there*. More."), "Hello there.");
		assert.equal(plainDashes("a — b"), "a - b");
	});

	it("reads the real changelog without losing the newest release", () => {
		const real = changelogPosts(readFileSync("CHANGELOG.md", "utf8")) as Post[];
		const version = (JSON.parse(readFileSync("package.json", "utf8")) as { version: string }).version;
		assert.equal(real[0]?.title, `Version ${version}`);
	});
});
