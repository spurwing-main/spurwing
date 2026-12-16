import { config } from "./config.js";
import { node, rise } from "./helpers.js";

/**
 * One note for the page, "Question removed · Undo", shown for a few seconds
 * after a removal, with focus on Undo so a keyboard reaches it. A second
 * removal replaces the first: only the latest can be undone. It waits while
 * the pointer is over it. It shows in the browser's top layer: on a phone the
 * cookie banner sits where the note does, in a layer no z-index gets above.
 * It's on the page from the start, so its first message is heard.
 */
export function undoNote(reduceMotion, signal) {
	const box = node("div", "ai-faq_toast");
	const label = node("span");
	const button = node("button", "ai-faq_undo");
	let timer;
	let undo = null;
	let back = null;
	box.setAttribute("role", "status");
	box.popover = "manual";
	box.hidden = true;
	button.type = "button";
	button.textContent = config.undo;
	box.append(label, button);
	document.body.append(box);
	button.addEventListener("click", () => {
		undo?.();
		hide();
	});
	box.addEventListener("pointerenter", () => clearTimeout(timer));
	box.addEventListener("pointerleave", () => {
		if (!box.hidden) timer = setTimeout(hide, config.undoMs);
	});
	signal?.addEventListener("abort", () => {
		clearTimeout(timer);
		box.remove();
	});

	// Focus goes back to the box it came from, without scrolling to it.
	function hide() {
		clearTimeout(timer);
		undo = null;
		if (box.contains(document.activeElement)) back?.focus({ preventScroll: true });
		if (box.matches?.(":popover-open")) box.hidePopover();
		box.hidden = true;
	}

	return {
		show(message, from, action) {
			clearTimeout(timer);
			undo = action;
			back = from;
			label.textContent = message;
			box.hidden = false;
			if (box.showPopover && !box.matches(":popover-open")) box.showPopover();
			button.focus({ preventScroll: true });
			rise(box, reduceMotion);
			timer = setTimeout(hide, config.undoMs);
		},
	};
}
