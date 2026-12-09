/**
 * The "try it" toy on dialitcountdown.com: one dial and one key, in the browser.
 *
 * It runs the plugin's own state machine (`Countdown`) and draws the plugin's own frames
 * (`dialFeedback`, `keyFace`), so what a visitor sees is what the hardware shows. What it cannot
 * share is the SDK-facing half in `src/actions/`; the few rules copied from there are named where
 * they are copied, and are kept to the ones a visitor can feel: a press silences a ringing alert and
 * stops there, a hold does its job as well, a turn silences and still turns.
 */

import "./buffer-shim";
import { Countdown } from "../src/countdown";
import { dialFeedback, keyFace, RING_LAYOUT } from "../src/frame";
import { dialPress, type Gesture, LONG_PRESS_MS, TapResolver } from "../src/gestures";
import { asDataUri } from "../src/render";
import { normaliseSettings } from "../src/settings";

/** One item of the ring layout, as `layouts/ring.json` declares it. */
type LayoutItem = { key: string; type: string; rect: [number, number, number, number] };

/** What `dialFeedback` returns for the ring layout: a pixmap and three text lines. */
type TextValue = string | { value: string; font?: { size?: number } };

type Control = {
	countdown: Countdown;
	taps: TapResolver;
	audio: HTMLAudioElement | null;
	draw: () => void;
};

const SOUND_URL = "/sounds/chime.wav";

/** The alert: the plugin's default sound, played `soundRepeat` times. */
function ring(control: Control): void {
	stopRing(control);
	const audio = new Audio(SOUND_URL);
	let plays = control.countdown.settings.soundRepeat;
	audio.addEventListener("ended", () => {
		plays -= 1;
		if (plays > 0 && control.audio === audio) {
			void audio.play();
			return;
		}
		if (control.audio === audio) {
			control.audio = null;
			control.countdown.ringing = false;
			control.draw();
		}
	});
	control.audio = audio;
	control.countdown.ringing = true;
	audio.play().catch(() => {
		// A browser that refuses to play still shows the ringing frame until a press, as a silent
		// alert on the hardware does; it never pretends the timer has not finished.
	});
}

/** Copied from `countdown-action.ts` `silence`: stops the alert, and says whether one was sounding. */
function stopRing(control: Control): boolean {
	const audio = control.audio;
	if (audio === null) {
		return false;
	}
	audio.pause();
	control.audio = null;
	control.countdown.ringing = false;
	return true;
}

/** Copied from `countdown-action.ts` `perform`: a press on a ringing alert silences it and stops. */
function perform(control: Control, gesture: Gesture): void {
	const wasSounding = stopRing(control);
	if (wasSounding && gesture !== "next") {
		control.countdown.note("silenced");
	} else {
		control.countdown.apply(gesture);
	}
	control.draw();
}

function makeControl(settings: unknown, draw: (countdown: Countdown) => void): Control {
	const control: Control = {
		countdown: new Countdown(normaliseSettings(settings)),
		taps: new TapResolver((gesture) => perform(control, gesture)),
		audio: null,
		draw: () => draw(control.countdown)
	};
	return control;
}

function textOf(value: TextValue | undefined): { text: string; size?: number } {
	if (value === undefined) {
		return { text: "" };
	}
	return typeof value === "string" ? { text: value } : { text: value.value, size: value.font?.size };
}

/** Builds the touchscreen from the layout file, and returns a function that paints one frame. */
function touchscreen(screen: HTMLElement, layout: LayoutItem[]): (countdown: Countdown) => void {
	const nodes = new Map<string, HTMLElement>();
	for (const item of layout) {
		const node = document.createElement(item.type === "pixmap" ? "img" : "div");
		node.className = `item item-${item.key}`;
		const [x, y, w, h] = item.rect;
		Object.assign(node.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
		if (node instanceof HTMLImageElement) {
			node.alt = "";
		}
		screen.append(node);
		nodes.set(item.key, node);
	}

	return (countdown) => {
		const feedback = dialFeedback(countdown, RING_LAYOUT, Date.now()) as Record<string, TextValue>;
		for (const [key, node] of nodes) {
			const value = feedback[key];
			if (node instanceof HTMLImageElement) {
				if (typeof value === "string" && node.src !== value) {
					node.src = value;
				}
				continue;
			}
			const { text, size } = textOf(value);
			node.textContent = text;
			node.style.fontSize = size === undefined ? "" : `${size}px`;
		}
	};
}

async function start(root: HTMLElement): Promise<void> {
	const screen = root.querySelector<HTMLElement>("[data-screen]");
	const knob = root.querySelector<HTMLElement>("[data-knob]");
	const keyFaceImg = root.querySelector<HTMLImageElement>("[data-key]");
	if (screen === null || knob === null || keyFaceImg === null) {
		return;
	}

	const layout = (await (await fetch("/layouts/ring.json")).json()) as { items: LayoutItem[] };
	const paintScreen = touchscreen(screen, layout.items);

	// Short presets, so a visitor sees a timer finish without waiting five minutes for it.
	const dial = makeControl({ presets: [[15], [5 * 60], [25 * 60, 5 * 60]], title: "" }, paintScreen);
	const key = makeControl({ presets: [[10], [60], [20 * 60]], theme: "piy" }, (countdown) => {
		const uri = asDataUri(keyFace(countdown));
		if (keyFaceImg.src !== uri) {
			keyFaceImg.src = uri;
		}
	});
	const controls = [dial, key];

	// The dial. Wheel or arrow buttons turn it; holding the knob down while turning steps minutes.
	let downAt: number | null = null;
	let turnedWhileDown = false;
	const turn = (ticks: number, pressed: boolean): void => {
		if (pressed) {
			turnedWhileDown = true;
		}
		stopRing(dial);
		dial.countdown.adjust(ticks, pressed);
		dial.draw();
	};
	const pushedIn = (): boolean =>
		downAt !== null || root.querySelector<HTMLInputElement>("[data-push]")?.checked === true;

	root.addEventListener(
		"wheel",
		(event) => {
			if (!(event.target instanceof Node) || !root.querySelector("[data-dial]")?.contains(event.target)) {
				return;
			}
			event.preventDefault();
			turn(event.deltaY < 0 ? 1 : -1, pushedIn() || event.shiftKey);
		},
		{ passive: false }
	);
	for (const button of root.querySelectorAll<HTMLButtonElement>("[data-turn]")) {
		button.addEventListener("click", () => turn(Number(button.dataset.turn), pushedIn()));
	}
	knob.addEventListener("pointerdown", () => {
		dial.taps.cancel();
		downAt = Date.now();
		turnedWhileDown = false;
	});
	knob.addEventListener("pointerup", () => {
		if (downAt === null) {
			return;
		}
		const held = Date.now() - downAt;
		downAt = null;
		if (turnedWhileDown) {
			turnedWhileDown = false;
			return;
		}
		perform(dial, dialPress(held));
	});
	knob.addEventListener("pointerleave", () => {
		downAt = null;
	});

	// The touchscreen: tap, tap twice, hold.
	let screenDownAt = 0;
	screen.addEventListener("pointerdown", () => {
		screenDownAt = Date.now();
	});
	screen.addEventListener("pointerup", () => dial.taps.press(Date.now() - screenDownAt >= LONG_PRESS_MS));

	// The key: as `key-countdown.ts`, a hold fires at the threshold, not on release.
	let holdHandle: ReturnType<typeof setTimeout> | null = null;
	let held = false;
	keyFaceImg.addEventListener("pointerdown", () => {
		key.taps.hold();
		held = false;
		holdHandle = setTimeout(() => {
			held = true;
			holdHandle = null;
			key.taps.cancel();
			perform(key, "next");
		}, LONG_PRESS_MS);
	});
	const release = (): void => {
		if (holdHandle !== null) {
			clearTimeout(holdHandle);
			holdHandle = null;
		}
		if (!held) {
			key.taps.press(false);
		}
		held = true;
	};
	keyFaceImg.addEventListener("pointerup", release);
	keyFaceImg.addEventListener("pointerleave", () => {
		if (holdHandle !== null) {
			clearTimeout(holdHandle);
			holdHandle = null;
		}
		held = true;
	});

	// The render loop, as the plugin's: settle, sound, draw.
	const tick = (): void => {
		for (const control of controls) {
			if (control.countdown.settle()) {
				ring(control);
			}
			control.draw();
		}
	};
	tick();
	setInterval(tick, 100);
}

const root = document.querySelector<HTMLElement>("[data-demo]");
if (root !== null) {
	void start(root);
}
