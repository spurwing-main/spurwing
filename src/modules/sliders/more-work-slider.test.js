import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const createSwiper = vi.hoisted(() => vi.fn());

vi.mock("../../swiper.js", () => ({ default: createSwiper }));

import { initMoreWorkSlider } from "./more-work-slider.js";

function section({ arrows = true } = {}) {
	const controls = arrows
		? `
			<div class="slider-arrows" data-slider-arrows>
				<div class="slider-arrows_button" role="button" tabindex="0" data-slider-arrow="prev"></div>
				<div class="slider-arrows_button" role="button" tabindex="0" data-slider-arrow="next"></div>
			</div>
		`
		: "";

	return `
		<div class="section_work-slide">
			<div class="container">
				${controls}
				<div class="work-slide_swiper w-dyn-list">
					<div class="work-slide_list w-dyn-items">
						<div class="work-slide_item w-dyn-item"><a class="work-item_component"></a></div>
						<div class="work-slide_item w-dyn-item"><a class="work-item_component"></a></div>
					</div>
				</div>
				<div class="caps_dots"></div>
			</div>
		</div>
	`;
}

describe("initMoreWorkSlider", () => {
	let instance;

	beforeEach(() => {
		instance = {
			slidePrev: vi.fn(),
			slideNext: vi.fn(),
			params: {},
			update: vi.fn(),
			destroyed: false,
			isEnd: false,
			isBeginning: false,
			activeIndex: 0,
		};

		createSwiper.mockReset();
		createSwiper.mockImplementation(function () {
			return instance;
		});
		vi.stubGlobal(
			"ResizeObserver",
			vi.fn(function () {
				return { observe() {}, disconnect() {} };
			}),
		);
		vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
			x: 0,
			y: 0,
			top: 0,
			left: 0,
			right: 300,
			bottom: 200,
			width: 300,
			height: 200,
		});
	});

	afterEach(() => {
		document.body.innerHTML = "";
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it("caps a slide at the text column, less the gap and a peek of the next card", () => {
		document.body.innerHTML = section({ arrows: false });

		const host = document.querySelector(".section_work-slide");
		host.style.setProperty("--work-slide--gap", "24px");
		host.style.setProperty("--work-slide--peek", "48px");
		document.querySelector(".container").style.padding = "0 16px";

		vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function () {
			const width = this.classList.contains("work-item_component")
				? 428
				: this.classList.contains("container")
					? 393
					: parseFloat(this.style.width) || 300;

			return { x: 0, y: 0, top: 0, left: 0, right: width, bottom: 200, width, height: 200 };
		});

		initMoreWorkSlider();

		expect(host.style.getPropertyValue("--work-slide-item-width")).toBe("289px");
	});

	it("hands the controls to Swiper's navigation module, so they gain a disabled state", () => {
		document.body.innerHTML = section();

		initMoreWorkSlider();

		const options = createSwiper.mock.calls[0][1];

		expect(options.navigation.prevEl).toBe(document.querySelector('[data-slider-arrow="prev"]'));
		expect(options.navigation.nextEl).toBe(document.querySelector('[data-slider-arrow="next"]'));
		expect(options.navigation.disabledClass).toBe("swiper-button-disabled");
	});

	it("marks the arrow at each end as switched off, which Swiper's class alone does not say", () => {
		document.body.innerHTML = section();

		initMoreWorkSlider();

		const { on } = createSwiper.mock.calls[0][1];
		const previous = document.querySelector('[data-slider-arrow="prev"]');
		const next = document.querySelector('[data-slider-arrow="next"]');

		instance.isBeginning = true;
		on.init(instance);

		expect(previous.getAttribute("aria-disabled")).toBe("true");
		expect(next.getAttribute("aria-disabled")).toBe("false");

		instance.isBeginning = false;
		instance.isEnd = true;
		on.toEdge(instance);

		expect(previous.getAttribute("aria-disabled")).toBe("false");
		expect(next.getAttribute("aria-disabled")).toBe("true");
	});

	it("steps from the keyboard, because the controls are not native buttons", () => {
		document.body.innerHTML = section();

		initMoreWorkSlider();

		const next = document.querySelector('[data-slider-arrow="next"]');
		const clicked = vi.fn();

		next.addEventListener("click", clicked);

		next.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
		next.dispatchEvent(new window.KeyboardEvent("keydown", { key: " ", bubbles: true }));
		next.dispatchEvent(new window.KeyboardEvent("keydown", { key: "a", bubbles: true }));

		expect(clicked).toHaveBeenCalledTimes(2);
	});

	it("opts each card out of the scroll reveal, which never observes a slide", () => {
		document.body.innerHTML = section();

		initMoreWorkSlider();

		expect(
			Array.from(document.querySelectorAll(".work-item_component")).every((card) => {
				return card.hasAttribute("data-reveal-disabled");
			}),
		).toBe(true);
	});

	it("starts a section that has no controls, and asks Swiper for no navigation", () => {
		document.body.innerHTML = section({ arrows: false });

		expect(() => initMoreWorkSlider()).not.toThrow();
		expect(createSwiper).toHaveBeenCalledTimes(1);
		expect(createSwiper.mock.calls[0][1].navigation).toBe(false);
	});

	it("moves on a sideways trackpad swipe and leaves a vertical one to scroll the page", () => {
		document.body.innerHTML = section();

		initMoreWorkSlider();

		expect(createSwiper.mock.calls[0][1].mousewheel).toEqual({ forceToAxis: true });
	});

	it("lets a slow drag of a sixth of a card move on, rather than springing back", () => {
		document.body.innerHTML = section();

		initMoreWorkSlider();

		expect(createSwiper.mock.calls[0][1].longSwipesRatio).toBe(0.15);
	});

	it("stops the browser dragging a card's link or image away from the slider", () => {
		document.body.innerHTML = section();

		initMoreWorkSlider();

		const drag = new Event("dragstart", { bubbles: true, cancelable: true });
		document.querySelector(".work-slide_item").dispatchEvent(drag);

		expect(drag.defaultPrevented).toBe(true);
	});

	it("does nothing when the page has no work slider", () => {
		initMoreWorkSlider();

		expect(createSwiper).not.toHaveBeenCalled();
	});
});
