import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const motion = vi.hoisted(() => ({ animate: vi.fn(), inView: vi.fn() }));
vi.mock("motion", () => motion);

import { initCompare } from "./compare.js";
import { initPickTabs } from "./pick-tabs.js";
import { initPlatformReel, offsetFrom } from "./platform-reel.js";

const all = (selector) => [...document.querySelectorAll(selector)];
const key = (element, name) => element.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));

afterEach(() => {
	document.body.innerHTML = "";
});

describe("pick tabs", () => {
	beforeEach(() => {
		document.body.innerHTML = `<section data-tabs><div data-tabs-list>
			<button data-tabs-tab>One</button><button data-tabs-tab>Two</button></div>
			<div data-tabs-panel>1</div><div data-tabs-panel>2</div></section>`;
		initPickTabs();
	});

	it("shows the first panel, then the one picked", () => {
		expect(all("[data-tabs-panel]").map((panel) => panel.hidden)).toEqual([false, true]);
		all("[data-tabs-tab]")[1].click();
		expect(all("[data-tabs-panel]").map((panel) => panel.hidden)).toEqual([true, false]);
		expect(all("[data-tabs-tab]")[1].getAttribute("aria-selected")).toBe("true");
	});

	it("moves with the arrow keys and wraps round", () => {
		key(all("[data-tabs-tab]")[0], "ArrowLeft");
		expect(document.activeElement).toBe(all("[data-tabs-tab]")[1]);
		expect(all("[data-tabs-panel]")[1].hidden).toBe(false);
	});

	it("leaves every panel showing when tabs and panels do not match", () => {
		document.body.innerHTML = `<section data-tabs><button data-tabs-tab></button><button data-tabs-tab></button><div data-tabs-panel></div></section>`;
		initPickTabs();
		expect(all("[data-tabs-panel]")[0].hidden).toBe(false);
	});
});

describe("compare", () => {
	it("passes the range to the CSS", () => {
		document.body.innerHTML = `<div data-compare><input type="range" min="0" max="100" value="50" data-compare-range></div>`;
		initCompare();
		const stage = document.querySelector("[data-compare]");
		const range = document.querySelector("input");
		expect(stage.style.getPropertyValue("--compare")).toBe("0.5");
		range.value = "20";
		range.dispatchEvent(new Event("input"));
		expect(stage.style.getPropertyValue("--compare")).toBe("0.2");
	});
});

describe("platform reel", () => {
	const setUp = ({ mouse }) => {
		window.matchMedia = vi.fn((query) => ({ matches: query.includes("hover") ? mouse : false }));
		motion.animate.mockReset().mockImplementation(() => ({ stop: vi.fn(), finished: new Promise(() => {}) }));
		motion.inView.mockReset().mockImplementation((_, enter) => {
			enter();
			return vi.fn();
		});
		document.body.innerHTML = `<section data-reel>${"<div data-reel-item></div>".repeat(5)}
			<div data-reel-count></div><div data-reel-progress></div>
			<button data-reel-prev></button><button data-reel-next></button></section>`;
		initPlatformReel();
	};
	const offsets = () => all("[data-reel-item]").map((item) => item.dataset.reelOffset);

	it("takes the shortest way round", () => {
		expect([0, 1, 2, 3, 4].map((index) => offsetFrom(0, index, 5))).toEqual([0, 1, 2, -2, -1]);
	});

	it("moves with the arrows and loops", () => {
		setUp({ mouse: false });
		expect(offsets()).toEqual(["0", "1", "2", "-2", "-1"]);
		document.querySelector("[data-reel-prev]").click();
		expect(document.querySelector("[data-reel-count]").textContent).toBe("05 / 05");
		expect(offsets()[4]).toBe("0");
	});

	it("plays by itself only with a mouse", () => {
		setUp({ mouse: false });
		expect(motion.animate).not.toHaveBeenCalled();
		setUp({ mouse: true });
		expect(motion.animate).toHaveBeenCalled();
	});

	it("waits while the pointer is over it", () => {
		setUp({ mouse: true });
		motion.animate.mockClear();
		document.querySelector("[data-reel]").dispatchEvent(new Event("pointerenter"));
		document.querySelector("[data-reel-next]").click();
		expect(motion.animate).not.toHaveBeenCalled();
	});
});
