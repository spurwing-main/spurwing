/**
 * Before and after: drag the handle to compare two screenshots.
 *
 *   <div data-compare>
 *     <img> (after)  <img> (before, on top, cut off at --compare by the CSS)
 *     <input type="range" min="0" max="100" step="0.1" value="50" data-compare-range aria-label="…">
 *   </div>
 *
 * The range input is the control, so dragging, touch and the arrow keys are the
 * browser's own. This only passes its value to the CSS as --compare, 0 to 1.
 * Without JavaScript the CSS default holds the split at the middle.
 */
export function initCompare(root = document, { signal } = {}) {
	for (const stage of root.querySelectorAll("[data-compare]")) {
		const range = stage.querySelector("[data-compare-range]");
		if (!range) continue;

		const draw = () => stage.style.setProperty("--compare", String(range.value / 100));

		range.addEventListener("input", draw, { signal });
		draw();
	}
}
