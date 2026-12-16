import { config } from "./config.js";

/**
 * The answers kept in this browser in the last day, newest first. An older
 * one, or one saved before answers had a time, is gone. Storage can be refused (a
 * private window, blocked site data), and then nothing is kept: the box still
 * answers, it just forgets on the next page.
 */
export function loadAnswers() {
	try {
		const list = JSON.parse(localStorage.getItem(config.storageKey) || "[]");
		const since = Date.now() - config.keepMs;
		return Array.isArray(list)
			? list.filter((item) => typeof item?.question === "string" && typeof item.answer === "string" && item.at > since)
			: [];
	} catch {
		return [];
	}
}

function saveAnswers(list) {
	try {
		localStorage.setItem(config.storageKey, JSON.stringify(list.slice(0, config.keep)));
	} catch {
		// Refused: see loadAnswers.
	}
}

export function keepAnswer(item, at = 0) {
	const list = loadAnswers().filter((kept) => kept.id !== item.id);
	list.splice(at, 0, item);
	saveAnswers(list);
}

export function forgetAnswer(id) {
	saveAnswers(loadAnswers().filter((item) => item.id !== id));
}
