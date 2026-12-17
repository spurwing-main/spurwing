import { inView } from "motion";

import { claimOnce, press } from "../../dom.js";

/**
 * Platform reel: the CMS a visitor is moving from, one in focus at a time.
 *
 *   <section data-reel>
 *     <div data-reel-item>WordPress</div> × n
 *     <div data-reel-note>See how we move WordPress sites…</div> × n (optional)
 *     <div data-reel-count></div>
 *     <div data-reel-progress></div>
 *     <button data-reel-prev> <button data-reel-next>
 *   </section>
 *
 * Each item is told how far it sits from the one in focus with
 * data-reel-offset, from -2 to 2, or "before" and "after" once it is past the
 * ends; the CSS places and fades it. A short list is copied until something
 * always waits past each end, so no item is seen crossing from one end to the
 * other. With a mouse the reel moves on by itself while it is on screen, and
 * eases to a halt while it is hovered or focused. On a touch screen, and with
 * reduced motion, only the arrows move it.
 */
const config = {
	hold: 4, // seconds each platform stays in focus
	reach: 2, // how many neighbours show on each side
	ease: 0.25, // seconds, roughly, the line takes to slow down or pick up
};

export function initPlatformReel(root = document, { signal } = {}) {
	for (const section of root.querySelectorAll("[data-reel]")) {
		const items = [...section.querySelectorAll("[data-reel-item]")];

		if (items.length < 2) continue;
		if (!claimOnce(section, "data-reel-claimed")) continue;

		run(section, items, signal);
	}
}

/** The shortest way round the loop from the item in focus. */
export function offsetFrom(active, index, count) {
	const ahead = (index - active + count) % count;
	return ahead > count / 2 ? ahead - count : ahead;
}

function run(section, originals, signal) {
	const count = originals.length;
	const items = [...originals];

	while (items.length < config.reach * 2 + 3) {
		for (const item of originals) {
			const copy = item.cloneNode(true);
			// A copy loads and fades its own icon; image-fade.js would skip one that
			// came with the original's mark.
			for (const image of copy.querySelectorAll("[data-img]")) image.removeAttribute("data-img");
			items.at(-1).after(copy);
			items.push(copy);
		}
	}

	const notes = [...section.querySelectorAll("[data-reel-note]")];
	const counter = section.querySelector("[data-reel-count]");
	const progress = section.querySelector("[data-reel-progress]");
	const auto =
		!window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
		window.matchMedia("(hover: hover) and (pointer: fine)").matches;

	let active = 0;
	let filled = 0;
	let speed = 0; // 0 held, 1 full pace
	let frame = 0;
	let onScreen = false;
	let hovered = false;
	let focused = false;

	const draw = (value) => {
		filled = value;
		if (progress) progress.style.transform = `scaleX(${value})`;
	};

	const stop = () => {
		cancelAnimationFrame(frame);
		frame = 0;
		speed = 0;
	};

	const play = () => {
		if (!auto || !onScreen || frame) return;

		let last = performance.now();

		const tick = (now) => {
			const seconds = Math.max(0, now - last) / 1000;
			const pace = hovered || focused ? 0 : 1;
			last = now;

			speed += (pace - speed) * (1 - Math.exp(-seconds / config.ease));
			draw(Math.min(1, filled + (speed * seconds) / config.hold));

			if (pace && filled === 1) show(active + 1);

			// Held and at rest: nothing to draw until the pointer leaves.
			if (!pace && speed < 0.01) stop();
			else frame = requestAnimationFrame(tick);
		};

		frame = requestAnimationFrame(tick);
	};

	const show = (index) => {
		active = (index + items.length) % items.length;

		items.forEach((item, i) => {
			const offset = offsetFrom(active, i, items.length);
			const near = Math.abs(offset) <= config.reach;

			item.setAttribute("data-reel-offset", near ? String(offset) : offset < 0 ? "before" : "after");
			item.inert = offset !== 0;
		});
		notes.forEach((note, i) => {
			note.hidden = i !== active % count;
		});
		if (counter) counter.textContent = `${pad((active % count) + 1)} / ${pad(count)}`;

		// Where nothing plays by itself the line shows how far through the list you are.
		draw(auto ? 0 : ((active % count) + 1) / count);
	};

	const previous = section.querySelector("[data-reel-prev]");
	const next = section.querySelector("[data-reel-next]");
	if (previous) press(previous, () => show(active - 1), signal);
	if (next) press(next, () => show(active + 1), signal);

	const set = (change) => (event) => {
		change(event);
		play();
	};
	section.addEventListener("pointerenter", set(() => (hovered = true)), { signal });
	section.addEventListener("pointerleave", set(() => (hovered = false)), { signal });
	section.addEventListener("focusin", set((event) => (focused = event.target.matches(":focus-visible"))), { signal });
	section.addEventListener("focusout", set(() => (focused = false)), { signal });

	show(0);

	const stopWatching = inView(section, () => {
		onScreen = true;
		play();

		return () => {
			onScreen = false;
			stop();
		};
	});

	signal?.addEventListener("abort", () => {
		stop();
		stopWatching();
	});
}

const pad = (number) => String(number).padStart(2, "0");
