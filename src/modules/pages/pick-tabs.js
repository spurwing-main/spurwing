import { claimOnce, press } from "../../dom.js";
import { replayReveal } from "../motion/anim.js";

// Milliseconds a panel takes to grow or shrink to the one picked.
const RESIZE = { duration: 500, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };

/**
 * Tabs the visitor picks: one panel showing at a time, nothing moves by itself.
 *
 *   <section data-tabs>
 *     <div data-tabs-list aria-label="…"><button data-tabs-tab>…</button> × n</div>
 *     <div data-tabs-panel>…</div> × n, in the same order as the tabs
 *   </section>
 *
 * The picked tab takes `aria-selected="true"`, which the CSS styles. A panel
 * picked plays its text reveal again and eases from the last panel's height to
 * its own, so the page below glides rather than jumps. Panels
 * hide with the `hidden` attribute, so a panel's own class must not set display.
 * Without JavaScript every panel reads in order down the page.
 */
export function initPickTabs(root = document, { signal } = {}) {
	for (const section of root.querySelectorAll("[data-tabs]")) {
		const tabs = [...section.querySelectorAll("[data-tabs-tab]")];
		const panels = [...section.querySelectorAll("[data-tabs-panel]")];

		if (tabs.length < 2 || tabs.length !== panels.length) continue;
		if (!claimOnce(section, "data-tabs-claimed")) continue;

		run(section, tabs, panels, signal);
	}
}

function run(section, tabs, panels, signal) {
	const key = Math.random().toString(36).slice(2, 8);
	const last = tabs.length - 1;

	let active = 0;

	const pick = (index) => {
		if (index === active) return;

		const from = panels[active].offsetHeight;
		show(index);

		const panel = panels[index];
		replayReveal(panel);

		const to = panel.offsetHeight;
		if (from === to || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

		panel.animate({ height: [`${from}px`, `${to}px`], overflow: ["clip", "clip"] }, RESIZE);
	};

	const show = (index) => {
		active = index;
		tabs.forEach((tab, i) => {
			tab.setAttribute("aria-selected", String(i === index));
			tab.tabIndex = i === index ? 0 : -1;
			panels[i].hidden = i !== index;
		});
	};

	section.querySelector("[data-tabs-list]")?.setAttribute("role", "tablist");

	tabs.forEach((tab, index) => {
		const panel = panels[index];

		tab.id = `tab-${key}-${index}`;
		panel.id = `panel-${key}-${index}`;
		tab.setAttribute("role", "tab");
		tab.setAttribute("aria-controls", panel.id);
		panel.setAttribute("role", "tabpanel");
		panel.setAttribute("aria-labelledby", tab.id);

		press(tab, () => pick(index), signal);

		tab.addEventListener(
			"keydown",
			(event) => {
				const next = {
					ArrowRight: index === last ? 0 : index + 1,
					ArrowLeft: index === 0 ? last : index - 1,
					Home: 0,
					End: last,
				}[event.key];

				if (next === undefined) return;

				event.preventDefault();
				pick(next);
				tabs[next].focus();
			},
			{ signal },
		);
	});

	show(0);
}
