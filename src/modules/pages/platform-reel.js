import { animate, inView } from "motion";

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
 * data-reel-offset, from -2 to 2, or "out"; the CSS places and fades it. With a
 * mouse the reel moves on by itself while it is on screen and is not hovered or
 * focused. On a touch screen, and with reduced motion, only the arrows move it.
 */
const config = {
	hold: 4, // seconds each platform stays in focus
	reach: 2, // how many neighbours show on each side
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

function run(section, items, signal) {
	const count = items.length;
	const notes = [...section.querySelectorAll("[data-reel-note]")];
	const counter = section.querySelector("[data-reel-count]");
	const progress = section.querySelector("[data-reel-progress]");
	const auto =
		!window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
		window.matchMedia("(hover: hover) and (pointer: fine)").matches;

	let active = 0;
	let filled = 0;
	let filling = null;
	let onScreen = false;
	let hovered = false;
	let focused = false;

	const draw = (value) => {
		filled = value;
		if (progress) progress.style.transform = `scaleX(${value})`;
	};

	const stop = () => {
		filling?.stop();
		filling = null;
	};

	const play = () => {
		stop();
		if (!auto || !onScreen || hovered || focused) return;

		const current = animate(filled, 1, { duration: config.hold * (1 - filled), ease: "linear", onUpdate: draw });
		filling = current;

		// A stopped run can still settle; only the current one moves on.
		current.finished.then(() => {
			if (filling === current) show(active + 1);
		});
	};

	const show = (index) => {
		active = (index + count) % count;

		items.forEach((item, i) => {
			const offset = offsetFrom(active, i, count);
			const near = Math.abs(offset) <= config.reach;

			item.setAttribute("data-reel-offset", near ? String(offset) : "out");
			item.inert = offset !== 0;
		});
		notes.forEach((note, i) => {
			note.hidden = i !== active;
		});
		if (counter) counter.textContent = `${pad(active + 1)} / ${pad(count)}`;

		// Where nothing plays by itself the line shows how far through the list you are.
		draw(auto ? 0 : (active + 1) / count);
		play();
	};

	const previous = section.querySelector("[data-reel-prev]");
	const next = section.querySelector("[data-reel-next]");
	if (previous) press(previous, () => show(active - 1), signal);
	if (next) press(next, () => show(active + 1), signal);

	const set = (change) => () => {
		change();
		play();
	};
	section.addEventListener("pointerenter", set(() => (hovered = true)), { signal });
	section.addEventListener("pointerleave", set(() => (hovered = false)), { signal });
	section.addEventListener("focusin", (event) => {
		focused = event.target.matches(":focus-visible");
		play();
	}, { signal });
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
