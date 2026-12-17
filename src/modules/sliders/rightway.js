import EmblaCarousel from "embla-carousel";

import { claimOnce, freezeAndDestroy, requireElement } from "../../dom.js";
import { buildDots } from "./slider-controls.js";

// Turns a row of cards into a slider with dots on screens too narrow for the
// row, and takes it apart again above that width. Any section can use it: put
// the row in a .rightway_slider and the dots after it, in one container.

const rightwayConfig = {
	sliderSelector: ".rightway_slider",
	layoutSelector: ".container",
	dotsSelector: ".rightway_dots.carousel-dots",
	dotClass: "carousel-dot",
	selectedDotClass: "is-selected",
	// The grid is the design below this width; above it, the slider is off.
	sliderUpTo: 991,
};

export function initRightway(root = document, { signal } = {}) {
	for (const slider of root.querySelectorAll(rightwayConfig.sliderSelector)) {
		if (claimOnce(slider, "data-rightway-built")) initSlider(slider, signal);
	}
}

function initSlider(slider, signal) {
	const layout = slider.closest(rightwayConfig.layoutSelector);

	if (!layout) {
		throw new Error(`missing rightway layout: expected "${rightwayConfig.layoutSelector}"`);
	}

	const dotsNode = requireElement(layout, rightwayConfig.dotsSelector, "rightway dots");
	const isNarrow = window.matchMedia(`(max-width: ${rightwayConfig.sliderUpTo}px)`);

	let embla = null;
	let dots = null;

	function rebuildDots() {
		dots = buildDots(dotsNode, {
			count: embla.scrollSnapList().length,
			label: "Go to slide",
			dotClass: rightwayConfig.dotClass,
			selectedClass: rightwayConfig.selectedDotClass,
			onSelect: (index) => embla.scrollTo(index),
		});

		selectDot();
	}

	function selectDot() {
		dots?.select(embla.selectedScrollSnap());
	}

	function enable() {
		if (embla) return;

		embla = EmblaCarousel(slider, { loop: false, align: "start", containScroll: "trimSnaps" });
		// No .on("init"): Embla emits it after the explicit build below, so
		// listening for it only builds the dots twice.
		embla.on("reInit", rebuildDots).on("select", selectDot);

		rebuildDots();
	}

	function disable() {
		if (!embla) return;

		embla.destroy();
		embla = null;
		dots = null;
		dotsNode.innerHTML = "";
	}

	function sync() {
		if (isNarrow.matches) enable();
		else disable();
	}

	// Without the signal this outlives the page it was built for: the router
	// swaps the DOM but a MediaQueryList is global, so every visit added one.
	isNarrow.addEventListener("change", sync, { signal });
	// Not disable(). That one is for dropping back to the plain grid at a
	// breakpoint, where clearing the transform and the dots is the point. Leaving
	// the page is the opposite: the outgoing page is still on screen and opaque
	// while it fades, so the slides stay where the reader left them.
	signal?.addEventListener("abort", () => {
		if (embla) freezeAndDestroy(embla, slider.firstElementChild);

		embla = null;
	});

	sync();
}
