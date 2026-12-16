import { animate } from "motion";

import { arrive, depart, open, SLIDE } from "../faq.js";
import { config } from "./config.js";
import { aiMark, discoveryLink, EASE, node, pause, rise, track } from "./helpers.js";
import { forgetAnswer, keepAnswer, loadAnswers } from "./saved-answers.js";

/**
 * One answer card, in a written FAQ card's markup and classes, so faq.js
 * opens and closes it with the rest and the Designer's styles apply. It
 * isn't marked up as a published FAQ (no itemprop): the AI's answers are
 * never presented to Google as ours. Given a `saved` answer, it is built
 * finished and closed, with no motion.
 *
 * `box` is the ask box the card belongs to: its elements, this page view's
 * `turns` and the undo `note`.
 */
export function answerCard(question, box, saved) {
	const { ask, input, sparkle, turns, note, reduceMotion } = box;
	const element = node("details", "faq-card");
	const head = node("summary", "faq-card_trigger");
	const heading = node("h3", "faq-card_title");
	const title = node("span");
	const status = node("span", "faq-card_icon");
	const panel = node("div", "faq-card_panel");
	const content = node("div", "faq-card_content");
	const body = node("div", "rich-text w-richtext");
	const meta = node("div", "ai-faq_meta");
	const text = node("p");
	let paragraph = text;
	let twinkle = [];
	let shimmer = null;
	let pages = saved?.pages ?? [];
	let shownAt = 0;
	let writing = false;
	let handedOff = false;
	let held = false;
	let carry = "";
	// Inside a **bold** run of the answer.
	let strong = false;
	let cancel = () => {};
	// The browser's copy of this answer, once there is one.
	let kept = saved ?? null;

	element.dataset.aiFaq = "answer";
	element.dataset.accordion = "item";
	element.setAttribute("name", "faq");
	head.dataset.accordion = "trigger";
	panel.dataset.accordion = "content";
	title.textContent = question;
	// The row opens and closes the answer once it's written, not before.
	if (!saved) head.setAttribute("aria-disabled", "true");
	heading.append(title);
	head.append(heading, status);
	body.append(text);
	content.append(body, meta);
	panel.append(content);
	element.append(head, panel);

	// The thinking star is the ask card's own sparkle, twinkling as in the
	// design: each star shrinks, turns and dims in turn.
	if (sparkle) {
		const star = sparkle.cloneNode(true);
		star.removeAttribute("class");
		star.removeAttribute("data-ai-faq");
		star.removeAttribute("style");
		star.removeAttribute("width");
		star.removeAttribute("height");
		Object.assign(star.style, { display: "block", width: "100%", height: "100%" });
		const mark = aiMark();
		mark.prepend(star);
		// The question's own size, centred over the icon slot.
		Object.assign(mark.style, { width: "1em", height: "1em", margin: "calc((100% - 1em) / 2)" });
		status.append(mark);
		if (!reduceMotion && !saved) {
			twinkle = [...star.querySelectorAll("path")].map((path, index) => {
				path.style.transformBox = "fill-box";
				path.style.transformOrigin = "center";
				return animate(
					path,
					{ scale: [1, 0.55, 1], rotate: [0, 45, 0], opacity: [1, 0.35, 1] },
					{ duration: 1.2, delay: index * 0.2, ease: "easeInOut", repeat: Infinity },
				);
			});
		}
	}

	if (saved) {
		writeAll(saved.answer);
		settleCard();
	} else {
		element.setAttribute("aria-busy", "true");
		const button = node("button", "ai-faq_cancel");
		button.type = "button";
		button.textContent = config.cancel;
		// Focus goes back to the box, not to the top of the page.
		button.addEventListener("click", () => {
			input.focus({ preventScroll: true });
			cancel();
		});
		meta.append(button);
		show(0);
	}

	/**
	 * While it is written, every change in the card's height eases like an
	 * FAQ answer opening: a new line, the hand-off, the sources. The panel
	 * goes from the height it shows now to the one its content needs. This
	 * is the browser's own animation, which starts on the frame it's asked
	 * for; a Motion height tween showed the card fully open for a frame,
	 * then fell behind and snapped.
	 */
	function resize(change, from = panel.getBoundingClientRect().height) {
		change();
		if (reduceMotion || !element.open) return;
		const to = content.offsetHeight;
		if (Math.abs(to - from) < 1) return;
		panel.animate([{ height: `${from}px` }, { height: `${to}px` }], SLIDE);
	}

	// Waits out the stage on screen first, so a fast answer doesn't flicker
	// through words nobody could read.
	async function stage(index, count = pages.length) {
		await settle();
		if (writing) return;
		show(index, count);
		if (!reduceMotion) animate(text, { opacity: [0.3, 1] }, { duration: 0.3 });
	}

	// Straight away, not after a wait, so the first stage is in place before
	// the card measures itself to open.
	function show(index, count = pages.length) {
		text.textContent = config.stages[index].replace("{n}", count);
		startShimmer();
		shownAt = Date.now();
	}

	// Waiting its turn to be sent, then back to the first stage once it is.
	function hold() {
		if (held) return;
		held = true;
		track("ai_faq_wait");
		text.textContent = config.waiting;
		startShimmer();
		shownAt = Date.now();
	}

	function release() {
		if (!held) return;
		held = false;
		show(0);
	}

	function settle() {
		return pause(shownAt + config.minStageMs - Date.now());
	}

	// A light sweeping across the stage words, as in the design.
	function startShimmer() {
		if (reduceMotion || shimmer) return;
		Object.assign(text.style, {
			backgroundImage:
				"linear-gradient(90deg, var(--_color---grey-500) 0%, var(--_color---grey-500) 38%, var(--_color---grey-950) 50%, var(--_color---grey-500) 62%, var(--_color---grey-500) 100%)",
			backgroundSize: "300% 100%",
			backgroundClip: "text",
			webkitBackgroundClip: "text",
			color: "transparent",
		});
		shimmer = animate(text, { backgroundPosition: ["100% 0", "0% 0"] }, { duration: 1.2, ease: "linear", repeat: Infinity });
	}

	function stopShimmer() {
		shimmer?.stop();
		shimmer = null;
		text.removeAttribute("style");
	}

	async function write(arrived) {
		// Newlines, or a lone "*", at a piece's end wait for the next piece,
		// so a paragraph break or a "**" split across two still works.
		let piece = carry + arrived;
		carry = piece.match(/\n+$|(?<!\*)\*$/)?.[0] ?? "";
		piece = piece.slice(0, piece.length - carry.length);
		if (!piece) return;
		const first = !writing;
		if (first) {
			await settle();
			writing = true;
			stopShimmer();
		}
		// A blank line in the answer starts a new paragraph.
		resize(() => {
			if (first) text.textContent = "";
			writeAll(piece, !reduceMotion);
		});
	}

	// "**" marks bold in the answer, as the model writes it; a bold run
	// never carries into the next paragraph.
	function writeAll(piece, fade = false) {
		piece.split(/\n{2,}/).forEach((part, index) => {
			if (index) {
				paragraph = node("p");
				body.append(paragraph);
				strong = false;
			}
			part.split("**").forEach((words, index) => {
				if (index) strong = !strong;
				if (!words) return;
				const span = node(strong ? "strong" : "span");
				span.textContent = words;
				paragraph.append(span);
				if (fade) animate(span, { opacity: [0, 1] }, { duration: 0.25 });
			});
		});
	}

	function cite(list) {
		pages = list;
	}

	function handoff(message, asked) {
		writing = true;
		handedOff = true;
		stopShimmer();
		pages = [];
		// Whatever was written before it failed goes.
		body.replaceChildren(text);
		paragraph = text;
		const link = node("a", "text-style-link");
		link.href = discoveryLink(asked);
		link.textContent = config.handoffLink;
		link.addEventListener("click", () => track("ai_faq_handoff"));
		resize(() => {
			text.textContent = `${message} `;
			text.append(link, ".");
		});
		rise(text, reduceMotion);
	}

	// The star stops twinkling and settles as the card's icon, and the
	// pages it drew on and the AI line rise in underneath.
	// Stops the looping motion: on finishing, cancelling, or the page going.
	function halt() {
		stopShimmer();
		twinkle.forEach((controls) => controls.stop());
	}

	function finish() {
		writing = true;
		halt();
		const paths = [...status.querySelectorAll("path")];
		if (paths.length && !reduceMotion) animate(paths, { scale: 1, rotate: 0, opacity: 1 }, { duration: 0.35, ease: EASE });
		element.removeAttribute("aria-busy");
		// Back in its group, open, as the others close.
		open(element);
		resize(settleCard);
		rise(meta, reduceMotion);
	}

	// The finished card: its sources, then the AI line and Remove in place of Cancel.
	function settleCard() {
		head.removeAttribute("aria-disabled");
		const hadFocus = meta.contains(document.activeElement);
		if (pages.length) {
			const from = node("p");
			from.dataset.aiFaqSources = "";
			from.append("From: ");
			pages.forEach((page, index) => {
				const link = node("a", "text-style-link");
				link.href = page.url;
				link.textContent = page.title;
				from.append(...(index ? [", ", link] : [link]));
			});
			body.append(from);
		}

		meta.replaceChildren();
		if (!handedOff) {
			const line = node("p", "ai-faq_note");
			const report = node("a", "ai-faq_report");
			report.href = discoveryLink(question);
			report.textContent = config.report;
			report.addEventListener("click", () => track("ai_faq_report"));
			line.append(`${config.aiNote} `, report, ".");
			if (sparkle) {
				const icon = sparkle.cloneNode(true);
				icon.removeAttribute("data-ai-faq");
				icon.removeAttribute("style");
				icon.setAttribute("class", "ai-faq_note-icon");
				line.prepend(icon);
			}
			meta.append(line);
		}
		const remove = node("button", "ai-faq_remove");
		remove.type = "button";
		remove.textContent = config.remove;
		remove.setAttribute("aria-label", `${config.remove}: ${question}`);
		remove.addEventListener("click", removeCard);
		meta.append(remove);
		// Cancel had focus as it went: Remove takes its place.
		if (hadFocus) remove.focus({ preventScroll: true });
	}

	/**
	 * Gone from the page and the browser's copy, with a few seconds to undo.
	 * Focus goes back to the box, so it doesn't drop to the top of the page.
	 */
	function removeCard() {
		// Already leaving: a second press does nothing.
		if (element.inert) return;
		element.inert = true;
		const place = element.previousElementSibling;
		const order = kept ? loadAnswers().findIndex((item) => item.id === kept.id) : -1;
		if (kept) forgetAnswer(kept.id);
		const turn = turns.findIndex((entry) => entry.id === kept?.id);
		if (turn !== -1) turns.splice(turn, 1);
		depart(element);
		track("ai_faq_remove");
		note.show(config.removed, input, () => {
			element.inert = false;
			element.getAnimations().forEach((running) => running.cancel());
			element.removeAttribute("style");
			(place?.isConnected ? place : ask).after(element);
			arrive(element);
			if (kept) keepAnswer(kept, Math.max(order, 0));
		});
	}

	// What a screen reader hears once the card is done: the answer, or the
	// hand-off, without the stage words or the sources line.
	function spoken() {
		return [...body.querySelectorAll("p")]
			.filter((p) => !p.hasAttribute("data-ai-faq-sources"))
			.map((p) => p.textContent.trim())
			.filter(Boolean)
			.join(" ");
	}

	return {
		element,
		question,
		stage,
		hold,
		release,
		write,
		cite,
		handoff,
		finish,
		halt,
		spoken,
		busy: () => element.hasAttribute("aria-busy"),
		pages: () => pages,
		kept: () => kept,
		onCancel: (stop) => (cancel = stop),
		keep: (item) => (kept = item),
	};
}
