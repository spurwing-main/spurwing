import { animate } from "motion";

import { config } from "./config.js";

// Small parts the ask box's files share.

// Spurwing's ease, from the design prototype.
export const EASE = [0.2, 0.7, 0.2, 1];

export function node(tag, className) {
	const element = document.createElement(tag);
	if (className) element.className = className;
	return element;
}

// The sparkle with "AI" at its top right, as in Paul's demo.
export function aiMark() {
	const mark = node("span", "ai-faq_mark");
	const label = node("span", "ai-faq_label");
	mark.setAttribute("aria-hidden", "true");
	label.textContent = "AI";
	mark.append(label);
	return mark;
}

// The design's fade-up: in from 8px below, on Spurwing's ease.
export function rise(element, reduceMotion) {
	if (reduceMotion) return;
	animate(element, { opacity: [0, 1], y: [8, 0] }, { duration: 0.4, ease: EASE });
}

export function discoveryLink(question) {
	return `${config.handoffPath}?notes=${encodeURIComponent(question)}`;
}

// Clarity loads only after cookie consent, so before then there is nothing to tell.
export function track(name) {
	window.clarity?.("event", name);
}

export function pause(ms) {
	return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
}

/** The promise's result, unless the signal aborts first. */
export function until(promise, abort) {
	return new Promise((resolve, reject) => {
		if (abort.aborted) return reject(abort.reason);
		const stop = () => reject(abort.reason);
		abort.addEventListener("abort", stop, { once: true });
		promise.then(resolve, reject).finally(() => abort.removeEventListener("abort", stop));
	});
}
