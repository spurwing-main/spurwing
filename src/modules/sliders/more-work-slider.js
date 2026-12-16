import { claimOnce, keyActivates, requireElement } from "../../dom.js";
import Swiper from "../../swiper.js";
import { buildDots, grabCursor } from "./slider-controls.js";

// The "More selected work" slider (.section_work-slide), on most pages and in the
// Work menu. Slides are all as wide as the widest card, and the first and last line
// up with the text column while the row runs edge to edge.

const moreWorkSliderConfig = {
	sectionSelector: ".section_work-slide",
	viewportSelector: ".work-slide_swiper",
	wrapperSelector: ".work-slide_list",
	slideSelector: ".work-slide_item",
	cardSelector: ".work-item_component",
	containerSelector: ".container",
	dotsSelector: ".caps_dots",
	arrowSelector: "[data-slider-arrow]",
	previousSelector: '[data-slider-arrow="prev"]',
	nextSelector: '[data-slider-arrow="next"]',
	dotClass: "caps_dot",
	selectedDotClass: "caps_dot--selected",
	disabledArrowClass: "swiper-button-disabled",
	grabbingClass: "is-grabbing",
	revealOptOutAttr: "data-reveal-disabled",
	gapVar: "--work-slide--gap",
	peekVar: "--work-slide--peek",
	widthVar: "--work-slide-item-width",
	dragThreshold: 6,
	dragRatio: 0.15,
	speed: 450,
};

export function initMoreWorkSlider(root = document, { signal } = {}) {
	const sections = [...root.querySelectorAll(moreWorkSliderConfig.sectionSelector)];

	if (!sections.length) return;


	sections.forEach((section) => {
		if (claimOnce(section, "data-work-slide-built")) initSlider(section, signal);
	});
}

// The CSS gap is authored in whatever unit suits the breakpoint, and Swiper
// wants a number of pixels. A throwaway element is the only honest way to ask
// the browser what the value resolves to in this section.
function toPixels(scope, value) {
	const length = String(value || "").trim();

	if (!length) return 0;

	const probe = document.createElement("div");

	probe.style.cssText = `position:absolute;visibility:hidden;pointer-events:none;width:${length}`;
	scope.append(probe);

	const width = probe.getBoundingClientRect().width;

	probe.remove();

	return width;
}

function initSlider(section, signal) {
	const viewport = requireElement(section, moreWorkSliderConfig.viewportSelector, "slider viewport");
	const wrapper = requireElement(section, moreWorkSliderConfig.wrapperSelector, "slider list");
	// Optional, like the arrows below it: the nav panel's rail is paged by its
	// arrows alone and has no room for dots.
	const dotsNode = section.querySelector(moreWorkSliderConfig.dotsSelector);
	const container = requireElement(section, moreWorkSliderConfig.containerSelector, "slider container");
	const slides = [...wrapper.querySelectorAll(moreWorkSliderConfig.slideSelector)];

	// Skip rather than throw, as caps.js does: these are instances in a loop, and
	// a throw here stops every later slider on the page — including the page's
	// own, since the nav's rail is found first.
	if (!slides.length) return;


	wrapper.style.gap = "0px"; // Swiper spaces the slides itself, from spaceBetween

	slides.forEach((slide) => {
		// The site reveals work cards on scroll by watching .work_list-item, which
		// a slide is not, so an unclaimed card would sit at opacity 0 forever.
		// The reveal already ships an opt-out attribute; using it keeps the escape
		// hatch in one place instead of a CSS override.
		slide
			.querySelector(moreWorkSliderConfig.cardSelector)
			?.setAttribute(moreWorkSliderConfig.revealOptOutAttr, "");
	});

	// Every slide is as wide as the widest card, so the rhythm holds whatever the
	// cards contain. Two things have to be out of the way to read a card's
	// natural width: the variable this sets, and Swiper's own slide sizing — so
	// the classes come off for the measurement and go back on after it.
	function equaliseSlideWidth() {
		const hadSwiperClasses = wrapper.classList.contains("swiper-wrapper");

		if (hadSwiperClasses) {
			wrapper.classList.remove("swiper-wrapper");
			slides.forEach((slide) => slide.classList.remove("swiper-slide"));
		}

		section.style.setProperty(moreWorkSliderConfig.widthVar, "auto");

		const widest = Math.max(
			...slides.map((slide) => {
				const card = slide.querySelector(moreWorkSliderConfig.cardSelector) || slide;

				return card.getBoundingClientRect().width;
			}),
		);

		// A section inside a hidden ancestor measures 0. Leave the width alone
		// and let the next resize settle it.
		if (!widest) return;

		// A card's natural width follows its longest line of copy, which on a
		// phone is wider than the screen. Cap it at the text column, less the
		// gap and a sliver of the next card, so a slide always fits and the
		// next one shows there is more to swipe to.
		const column = container.getBoundingClientRect();
		const columnStyles = window.getComputedStyle(container);
		const sectionStyles = window.getComputedStyle(section);
		const room =
			column.width -
			parseFloat(columnStyles.paddingLeft || 0) -
			parseFloat(columnStyles.paddingRight || 0) -
			toPixels(section, sectionStyles.getPropertyValue(moreWorkSliderConfig.gapVar)) -
			toPixels(section, sectionStyles.getPropertyValue(moreWorkSliderConfig.peekVar));
		const width = room > 0 ? Math.min(widest, room) : widest;

		section.style.setProperty(moreWorkSliderConfig.widthVar, `${width}px`);

		if (hadSwiperClasses) {
			wrapper.classList.add("swiper-wrapper");
			slides.forEach((slide) => slide.classList.add("swiper-slide"));
		}
	}

	// The first and last slides line up with the page's text column while the
	// track itself runs full-bleed, so the offsets are the distance from the
	// viewport edge to the container's content box.
	function metrics() {
		const viewportBox = viewport.getBoundingClientRect();
		const containerBox = container.getBoundingClientRect();
		const styles = window.getComputedStyle(container);
		const left = containerBox.left + parseFloat(styles.paddingLeft || 0);
		const right = containerBox.right - parseFloat(styles.paddingRight || 0);

		return {
			before: Math.max(0, left - viewportBox.left),
			after: Math.max(0, viewportBox.right - right),
			gap: toPixels(section, window.getComputedStyle(section).getPropertyValue(moreWorkSliderConfig.gapVar)),
		};
	}

	equaliseSlideWidth();

	viewport.classList.add("swiper");
	wrapper.classList.add("swiper-wrapper");
	slides.forEach((slide) => slide.classList.add("swiper-slide"));

	const first = metrics();
	let dots = null;
	let updateFrame = 0;

	// Optional controls: the Slider arrows component, whose buttons carry
	// data-slider-arrow="prev" or "next".
	// Handing them to Swiper's own navigation module — rather than stepping the
	// slider by hand — is what gives them .swiper-button-disabled at each end,
	// the class the site's shared slider-arrows CSS already styles.
	const previous = section.querySelector(moreWorkSliderConfig.previousSelector);
	const next = section.querySelector(moreWorkSliderConfig.nextSelector);

	// Swiper marks an arrow at its end with a class alone. aria-disabled says so
	// to a screen reader too, and to the cursor, which then shows nothing on it.
	const syncArrows = (instance) => {
		previous?.setAttribute("aria-disabled", String(instance.isBeginning));
		next?.setAttribute("aria-disabled", String(instance.isEnd));
	};

	// Swiper reports activeIndex conservatively at the ends, where several
	// slides are on screen at once, so the dots follow the edge instead.
	const selectedIndex = (swiper) => {
		if (swiper.isEnd) return slides.length - 1;
		if (swiper.isBeginning) return 0;

		return swiper.activeIndex;
	};

	const swiper = new Swiper(viewport, {
		navigation:
			previous || next
				? { prevEl: previous, nextEl: next, disabledClass: moreWorkSliderConfig.disabledArrowClass }
				: false,
		slidesPerView: "auto",
		slidesPerGroup: 1,
		spaceBetween: first.gap,
		slidesOffsetBefore: first.before,
		slidesOffsetAfter: first.after,
		speed: moreWorkSliderConfig.speed,
		resistance: false,
		grabCursor: false,
		watchOverflow: true,
		threshold: moreWorkSliderConfig.dragThreshold,
		// Swiper sends a slow drag back where it started unless it covered half
		// a card, which on the wide cards of a case study page is most of a
		// hand's travel. A sixth of a card is a drag that plainly meant it.
		longSwipesRatio: moreWorkSliderConfig.dragRatio,
		// A trackpad's two-finger swipe is a wheel event, not a drag, and Swiper
		// ignores those unless asked. Sideways only: a wheel that is mostly
		// vertical is left alone, so the page scrolls as it always did.
		mousewheel: { forceToAxis: true },
		on: {
			init(instance) {
				syncArrows(instance);

				if (!dotsNode) return;

				dots = buildDots(dotsNode, {
					count: slides.length,
					label: "Go to selected work slide",
					dotClass: moreWorkSliderConfig.dotClass,
					selectedClass: moreWorkSliderConfig.selectedDotClass,
					onSelect: (index) => instance.slideTo(index),
				});

				dots.select(selectedIndex(instance));
			},
			slideChange: (instance) => dots?.select(selectedIndex(instance)),
			transitionEnd: (instance) => dots?.select(selectedIndex(instance)),
			fromEdge: (instance) => {
				syncArrows(instance);
				dots?.select(selectedIndex(instance));
			},
			toEdge: syncArrows,
			lock: syncArrows,
			unlock: syncArrows,
			resize: () => scheduleUpdate(),
		},
	});

	function scheduleUpdate() {
		cancelAnimationFrame(updateFrame);

		updateFrame = requestAnimationFrame(() => {
			if (swiper.destroyed) return;

			equaliseSlideWidth();

			const next = metrics();

			swiper.params.spaceBetween = next.gap;
			swiper.params.slidesOffsetBefore = next.before;
			swiper.params.slidesOffsetAfter = next.after;
			swiper.update();
			dots?.select(selectedIndex(swiper));
		});
	}

	grabCursor(viewport, moreWorkSliderConfig.grabbingClass, signal);
	keepLinksFromFiringOnDrag(viewport, signal);

	// The controls are divs, so Enter and Space do not activate them by
	// themselves. Swiper owns the click; this only forwards the keys to it.
	section.querySelectorAll(moreWorkSliderConfig.arrowSelector).forEach((arrow) => {
		keyActivates(arrow, signal);
	});

	// The observer already fires on a window resize, because both boxes are
	// laid out from it. `load` stays: late images change the widest card.
	window.addEventListener("load", scheduleUpdate, { once: true, signal });

	const resizeObserver = new ResizeObserver(scheduleUpdate);

	resizeObserver.observe(viewport);
	resizeObserver.observe(container);

	signal?.addEventListener("abort", () => {
		cancelAnimationFrame(updateFrame);
		resizeObserver.disconnect();
		// Not cleanStyles: the outgoing page is still on
		// screen when this runs, so stripping the transforms snaps the rail back
		// to its first slide in front of the reader.
		swiper.destroy(true, false);
	});
}

// Each slide is a link, and a drag that starts on one would otherwise follow it
// on release. Swallow the click when the pointer travelled. A mouse pressed on
// a card's link or image would also start the browser's own drag of it, which
// takes the pointer away from Swiper and leaves the rail where it was.
function keepLinksFromFiringOnDrag(viewport, signal) {
	let start = null;
	let dragged = false;

	viewport.addEventListener("dragstart", (event) => event.preventDefault(), { signal });

	viewport.addEventListener(
		"pointerdown",
		(event) => {
			start = event.target.closest("a") ? { x: event.clientX, y: event.clientY } : null;
			dragged = false;
		},
		{ signal },
	);

	viewport.addEventListener(
		"pointermove",
		(event) => {
			if (!start) return;

			const moved =
				Math.abs(event.clientX - start.x) > moreWorkSliderConfig.dragThreshold ||
				Math.abs(event.clientY - start.y) > moreWorkSliderConfig.dragThreshold;

			if (moved) dragged = true;
		},
		{ signal },
	);

	viewport.addEventListener(
		"click",
		(event) => {
			if (dragged && event.target.closest("a")) event.preventDefault();
		},
		{ capture: true, signal },
	);

	const end = () => {
		start = null;
		setTimeout(() => {
			dragged = false;
		}, 0);
	};

	viewport.addEventListener("pointerup", end, { signal });
	viewport.addEventListener("pointercancel", end, { signal });
}
