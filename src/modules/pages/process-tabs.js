import { animate, inView } from "motion";

import { claimOnce, press } from "../../dom.js";

/**
 * Process tabs: one step showing at a time, a tab per step underneath named by
 * the step's title, and one line under the tabs that fills over the step
 * showing before the next step comes up.
 *
 *   <section data-process-tabs>
 *     …<div data-process-step>…</div> × n (the Steps slot)
 *     <div role="tablist">
 *       <div data-process-tab><div>Discovery</div></div>
 *     </div>
 *     <div class="process-tabs_track"><div data-process-progress></div></div>
 *   </section>
 *
 * The Designer holds every step and one tab. This copies the tab once per step
 * and names it after the step's heading, so the tabs always match the steps in
 * the slot. Before it runs, and without JavaScript, every step reads in order
 * down the page.
 *
 * Steps are hidden with the `hidden` attribute, so a step's own class must not
 * set display. The active tab takes the `is-active` combo class the Designer
 * styles. With a mouse, the steps move on by themselves while the section is
 * on screen, and a picked tab starts from its own step; on a touch screen they
 * change only when a tab is picked. Whenever the step changes the line
 * fades out and starts again from empty, so it never jumps or runs back, and
 * the step that comes up plays the text reveal again. The image in
 * [data-process-media] fades from the previous image instead of sweeping.
 * Its data-process-fade value sets the fade time in milliseconds in Webflow.
 * Reduced motion never moves them, and the line stays empty.
 */

const config = {
	step: 7, // seconds each step shows before the next
	ease: "linear",
	fade: 0.4, // seconds the line takes to fade out when the step changes
	fadeEase: "easeOut",
	// Milliseconds a picked step waits, at most, for the previous image's copy
	// to decode. An image already on screen decodes in a few; a tab must never
	// feel slower than this.
	cover: 100,
	activeClass: "is-active",
	// The site's reveal keyframes, from the Global motion CSS.
	reveal: /^anim-/,
};

export function initProcessTabs(root = document, { signal } = {}) {
	for (const section of root.querySelectorAll("[data-process-tabs]")) {
		if (!claimOnce(section, "data-process-tabs-claimed")) continue;

		const steps = [...section.querySelectorAll("[data-process-step]")];
		const template = section.querySelector("[data-process-tab]");

		if (steps.length < 2 || !template) continue;

		run(section, steps, template, signal);
	}
}

function run(section, steps, template, signal) {
	const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	const key = Math.random().toString(36).slice(2, 8);

	const tabs = steps.map((step, index) => {
		const tab = index === 0 ? template : template.cloneNode(true);

		if (index > 0) template.parentElement.append(tab);

		// Each tab reads as its step's title; a step without one falls back to its number.
		const title = step.querySelector("h1, h2, h3, h4, h5, h6");
		const label = tab.firstElementChild;
		if (label) label.textContent = title?.textContent.trim() || String(index + 1).padStart(2, "0");

		const tabId = `process-tab-${key}-${index}`;
		const panelId = `process-step-${key}-${index}`;

		tab.id = tabId;
		tab.setAttribute("role", "tab");
		tab.setAttribute("aria-controls", panelId);
		step.id = panelId;
		step.setAttribute("role", "tabpanel");
		step.setAttribute("aria-labelledby", tabId);

		return tab;
	});

	let active = 0;
	// Only where a mouse can hover to hold a step: on a touch screen nothing
	// could stop them, so the steps change only when a tab is picked.
	const auto = !reduced && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
	let onScreen = false;
	let filled = 0;
	let filling = null;
	let fading = null;
	let hovered = false;
	let focused = false;
	let imageFade = null;
	const canPlay = () => auto && onScreen && !hovered && !focused;

	const fill = section.querySelector("[data-process-progress]");

	// Motion counts and this writes the line. Animating the line itself let
	// Motion write its finished value back after the next step had redrawn it.
	const draw = (value) => {
		filled = value;
		if (fill) fill.style.transform = `scaleX(${value})`;
	};

	const stopFilling = () => {
		filling?.stop();
		filling = null;
	};

	// The line fills over one step, then the next step comes up. Off screen it
	// waits where it is and carries on from there.
	const play = () => {
		stopFilling();

		if (!canPlay() || fading) return;

		const current = animate(filled, 1, {
			duration: config.step * (1 - filled),
			ease: config.ease,
			onUpdate: draw,
		});

		filling = current;

		// A stopped run can still settle; only the run that is current moves on.
		current.finished.then(() => {
			if (filling === current && canPlay()) show((active + 1) % steps.length);
		});
	};

	// A new step starts from an empty line. A line with anything in it fades
	// out first, then empties out of sight.
	const empty = () => {
		stopFilling();
		fading?.stop();
		fading = null;

		if (!fill || !filled || reduced) {
			draw(0);
			if (fill) fill.style.opacity = "";
			play();
			return;
		}

		const current = animate(Number(fill.style.opacity || 1), 0, {
			duration: config.fade,
			ease: config.fadeEase,
			onUpdate: (value) => {
				fill.style.opacity = String(value);
			},
		});

		fading = current;

		current.finished.then(() => {
			if (fading !== current) return;

			fading = null;
			draw(0);
			fill.style.opacity = "";
			play();
		});
	};

	// The reveal is CSS; a step coming up again only rewinds it to the start.
	const reveal = (step) => {
		if (reduced) return;

		for (const animation of step.getAnimations({ subtree: true })) {
			if (!config.reveal.test(animation.animationName)) continue;

			animation.currentTime = 0;
			animation.play();
		}
	};

	const stopImageFade = () => {
		imageFade?.abort();
		imageFade = null;
	};

	// The previous image goes on top of the incoming step while that step is
	// still hidden, and the step shows once the copy is decoded. Safari
	// decodes a new image off the main thread, so without the wait the first
	// frame shows the new image alone, then the old one pops back and fades:
	// a flash on every tab change.
	//
	// The copy must not keep loading="lazy": Safari never loads a lazy image
	// inside a hidden step, so its decode() never settles. And the step never
	// waits on the decode alone: after config.cover it shows regardless.
	const coverWithPrevious = (previousImage, source, step) => {
		stopImageFade();
		if (reduced || !previousImage || !source || !previousImage.complete || !previousImage.naturalWidth) return null;

		const media = step.querySelector("[data-process-media]");
		const image = media?.querySelector("img");
		if (!image) return null;

		const overlay = previousImage.cloneNode(false);
		for (const attribute of ["loading", "srcset", "sizes", "data-img", "data-wf-id", "data-w-id", "id"]) {
			overlay.removeAttribute(attribute);
		}
		overlay.src = source;
		overlay.alt = "";
		overlay.setAttribute("aria-hidden", "true");
		media.append(overlay);

		const controller = new AbortController();
		imageFade = controller;
		controller.signal.addEventListener("abort", () => overlay.remove(), { once: true });

		const ready = Promise.race([
			overlay.decode().catch(() => {}),
			new Promise((resolve) => setTimeout(resolve, config.cover)),
		]);

		return { overlay, image, media, controller, ready };
	};

	const fadeOut = ({ overlay, image, media, controller }) => {
		if (controller.signal.aborted) return;

		const start = () => {
			const animation = overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
				duration: Number(media.dataset.processFade),
				easing: "ease-in-out",
			});
			controller.signal.addEventListener("abort", () => animation.cancel(), { once: true });
			animation.onfinish = () => controller.abort();
		};

		if (image.complete) {
			if (image.naturalWidth) start();
			else controller.abort();
		} else {
			image.addEventListener("load", start, { once: true, signal: controller.signal });
			image.addEventListener("error", () => controller.abort(), { once: true, signal: controller.signal });
		}
	};

	let switching = 0;

	const show = (index, { focus = false, first = false } = {}) => {
		const changed = !first && active !== index;
		const previousImage = changed ? steps[active].querySelector("[data-process-media] img") : null;
		const previousSource = previousImage?.currentSrc || previousImage?.src;
		active = index;

		const turn = ++switching;
		const cover = changed ? coverWithPrevious(previousImage, previousSource, steps[index]) : null;

		const swap = () => {
			// A quicker pick has already moved on.
			if (turn !== switching) return;

			steps.forEach((step, i) => {
				step.hidden = i !== index;
			});

			// The first step reveals as it scrolls in, like everything else.
			if (!first) reveal(steps[index]);
			if (cover) fadeOut(cover);
		};

		if (cover) cover.ready.then(swap);
		else swap();

		tabs.forEach((tab, i) => {
			const selected = i === index;

			tab.classList.toggle(config.activeClass, selected);
			tab.setAttribute("aria-selected", String(selected));
			tab.tabIndex = selected ? 0 : -1;
		});

		if (focus) tabs[index].focus();

		empty();
	};

	tabs.forEach((tab, index) => {
		press(tab, (event) => {
			focused = event.type === "keydown" || tab.matches(":focus-visible");
			show(index);
		}, signal);

		tab.addEventListener(
			"keydown",
			(event) => {
				const last = tabs.length - 1;
				const next = {
					ArrowRight: index === last ? 0 : index + 1,
					ArrowLeft: index === 0 ? last : index - 1,
					Home: 0,
					End: last,
				}[event.key];

				if (next === undefined) return;

				event.preventDefault();
			focused = true;
				show(next, { focus: true });
			},
			{ signal },
		);
	});

	const syncPlayback = () => canPlay() ? play() : stopFilling();
	section.addEventListener("pointerover", (event) => {
		const reading = Boolean(event.target.closest("[data-process-reading]"));
		if (hovered === reading) return;
		hovered = reading;
		syncPlayback();
	}, { signal });
	section.addEventListener("pointerleave", () => { hovered = false; syncPlayback(); }, { signal });
	section.addEventListener("focusin", (event) => {
		focused = event.target.matches(":focus-visible");
		syncPlayback();
	}, { signal });
	section.addEventListener("focusout", (event) => {
		focused = section.contains(event.relatedTarget) && event.relatedTarget.matches(":focus-visible");
		syncPlayback();
	}, { signal });
	show(0, { first: true });

	const stopWatching = inView(section, () => {
		onScreen = true;
		play();

		// A fade finishes on its own; only the filling waits.
		return () => {
			onScreen = false;
			stopFilling();
		};
	});

	signal?.addEventListener("abort", () => {
		stopFilling();
		fading?.stop();
		stopImageFade();
		stopWatching();
	});
}
