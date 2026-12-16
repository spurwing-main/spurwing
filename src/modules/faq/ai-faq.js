import { claimOnce, requireElement } from "../../dom.js";
import { noteQuestion } from "../../visit-source.js";
import { answerCard } from "./ask/answer-card.js";
import { prepareToken } from "./ask/bot-check.js";
import { config } from "./ask/config.js";
import { aiMark, node, track } from "./ask/helpers.js";
import { keepAnswer, loadAnswers } from "./ask/saved-answers.js";
import { sameQuestion } from "./ask/same-question.js";
import { sendQuestion } from "./ask/send-question.js";
import { undoNote } from "./ask/undo-note.js";
import { arrive, depart, open } from "./faq.js";

/**
 * Ask a question: the AI box at the top of every FAQ list.
 *
 *   <div data-ai-faq="component">
 *     <div data-ai-faq="ask">
 *       <div class="faq-card"><div class="faq-card_trigger">
 *         <textarea data-ai-faq="input">
 *         <svg data-ai-faq="sparkle">  <button data-ai-faq="send">
 *
 * The Designer owns the look: the ask card is a curated FAQ card's classes, and
 * an answer is built in a written FAQ card's markup, so it is one more card in
 * the list. faq.js reveals, opens and closes it like any other; this module
 * owns asking, writing and removing. The "Global — FAQ" embed styles the few
 * pieces only an answer has (its AI line, Remove, Cancel and the Undo note).
 *
 * The box stays where it is. Each question becomes a new card straight under
 * it, newest first, so earlier answers move down rather than away. The sparkle
 * twinkles beside shimmering stage words ("Checking…", then "Typing…") until
 * the answer streams in, then stays as the finished card's icon, over the pages
 * the answer came from. Asking closes whichever card was open. A finished card says the
 * answer was written by AI, and can be removed, with a few seconds to undo.
 *
 * Several questions are answered at once. Past the Worker's 5 a minute, a
 * question waits on its card for its turn. A question the page already answers
 * (a written FAQ, or an earlier AI answer) opens that answer where it is.
 *
 * Answers are kept in the visitor's own browser (the newest few, for a day),
 * so they are still there on the next page or a visit later that day. Removing
 * one removes it only there: the question stays in the Worker's log. Follow-ups
 * only carry this page view's questions.
 *
 * The sparkle holds the ask card's icon slot, where an FAQ card shows its plus;
 * the send arrow takes the slot while the reader is in the box or it holds a
 * question. The Designer's CSS owns that swap, so it holds before this runs.
 *
 * The parts are in ask/:
 *   config.js         settings and wording
 *   answer-card.js    one answer: writing it, finishing it, removing it
 *   send-question.js  asking the service and reading its reply
 *   bot-check.js      the Turnstile pass each question carries
 *   saved-answers.js  the answers kept in the visitor's browser
 *   same-question.js  whether two questions ask the same thing
 *   undo-note.js      "Question removed · Undo"
 *   helpers.js        small parts they share
 *
 * A hand-off offers the discovery call with the question carried into the
 * booking notes. "Report an issue" goes there the same way.
 */

export function initAiFaq(root = document, { signal } = {}) {
	const components = root.querySelectorAll('[data-ai-faq="component"]');

	if (!components.length) return;

	const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	const note = undoNote(reduceMotion, signal);

	for (const component of components) {
		if (claimOnce(component, "data-ai-faq-claimed")) setUp(component);
	}

	function setUp(component) {
		const ask = requireElement(component, '[data-ai-faq="ask"]');
		const input = requireElement(component, '[data-ai-faq="input"]');
		const send = requireElement(component, '[data-ai-faq="send"]');
		const sparkle = component.querySelector('[data-ai-faq="sparkle"]');
		const announcer = liveRegion(component);
		// This page view's answered questions, oldest first; the latest go along as
		// context for a follow-up. A removed answer leaves it.
		const turns = [];
		const box = { ask, input, sparkle, turns, note, reduceMotion };
		// Each answer card's controls, by its element.
		const cards = new WeakMap();
		// Ties this box's follow-ups together in the log; one per page view.
		const conversation = crypto.randomUUID();

		if (sparkle) {
			const mark = aiMark();
			sparkle.before(mark);
			mark.prepend(sparkle);
		}

		// The answers kept from earlier, newest straight under the box, closed.
		// This runs before faq.js, which reveals them with the cards around them.
		let below = ask;
		loadAnswers().forEach((item) => {
			const card = answerCard(item.question, box, item);
			cards.set(card.element, card);
			below.after(card.element);
			below = card.element;
		});

		// Vouch for the visitor before they ask, not after.
		const near = new IntersectionObserver(
			([entry]) => {
				if (!entry.isIntersecting) return;
				near.disconnect();
				prepareToken();
			},
			{ rootMargin: "600px 0px" },
		);
		near.observe(component);
		signal?.addEventListener("abort", () => near.disconnect());

		// Enter sends, as the card shows no send arrow; a phone keyboard labels
		// its return key "Send" to say so.
		input.enterKeyHint = "send";
		// The send button is hidden from sight but kept for screen readers; out of
		// the Tab order, so the keyboard never lands on something it can't see.
		send.tabIndex = -1;
		input.addEventListener("focus", prepareToken);
		input.addEventListener("input", fit);
		input.addEventListener("keydown", (event) => {
			if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
			event.preventDefault();
			submit();
		});
		send.addEventListener("click", submit);

		function fit() {
			input.style.height = "auto";
			input.style.height = `${input.scrollHeight}px`;
		}

		async function submit() {
			const question = input.value.trim();

			if (!question) {
				input.focus();
				return;
			}
			if (answerAgain(question)) return;

			// Each question's ID is in the log, and tagged in Clarity, so the two
			// can be matched: filter Clarity's recordings by ai_faq_question_id.
			const id = crypto.randomUUID();
			window.clarity?.("set", "ai_faq_question_id", id);
			window.clarity?.("set", "ai_faq_conversation", conversation);
			track("ai_faq_ask");
			noteQuestion(conversation);

			// The box clears and stays, so the next question can be typed while this
			// one is answered. Focus stays in it; the status region reads the answer.
			// The new card opens as the others close; one still being written stays
			// open, as several are answered at once.
			const card = answerCard(question, box);
			cards.set(card.element, card);
			ask.after(card.element);
			open(card.element);
			arrive(card.element);
			input.value = "";
			input.style.height = "";
			announce(config.stages[2]);

			const answer = await sendQuestion({ question, id, conversation, history }, card, signal);

			// Cancelled, or the page went: the card has nothing to keep.
			if (answer === null) {
				card.halt();
				if (!signal?.aborted) depart(card.element);
				announcer.querySelector("[data-ai-faq-note]")?.remove();
				return;
			}

			card.finish();
			// Read once, whole: announced word by word as it streams, a screen
			// reader missed the start and spoke the rest in fragments.
			announce(card.spoken(), true);

			if (answer) {
				turns.push({ id, question, answer });
				const item = { id, question, answer, pages: card.pages(), at: Date.now() };
				keepAnswer(item);
				card.keep(item);
			}

			if (signal?.aborted) return;
			prepareToken();
		}

		/**
		 * A question this page already answers isn't asked again. A written FAQ
		 * that matches opens where it is; an earlier AI answer opens where it is;
		 * one still being written is left to finish. A failed answer doesn't
		 * count, so it can be asked again. See sameQuestion for what matches.
		 */
		function answerAgain(question) {
			const written = [...(component.parentElement?.querySelectorAll('[data-accordion="item"]:not([data-ai-faq])') ?? [])].find((item) =>
				sameQuestion(question, item.querySelector('[data-accordion="trigger"]')?.textContent ?? ""),
			);
			const earlier = [...component.querySelectorAll('[data-ai-faq="answer"]')]
				.map((element) => cards.get(element))
				.find((card) => card && (card.kept() || card.busy()) && sameQuestion(question, card.question));
			if (!written && !earlier) return false;

			input.value = "";
			input.style.height = "";
			if (earlier?.busy()) return true;

			if (written) {
				track("ai_faq_written");
				open(written);
				written.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
				announce(written.querySelector('[data-accordion="content"]')?.textContent.trim() ?? "", true);
				return true;
			}

			track("ai_faq_repeat");
			open(earlier.element);
			earlier.element.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
			keepAnswer(earlier.kept());
			announce(earlier.spoken(), true);
			return true;
		}

		function history() {
			return turns.slice(-config.historyTurns).flatMap((turn) => [
				{ role: "user", content: turn.question },
				{ role: "assistant", content: turn.answer },
			]);
		}

		/**
		 * "Typing…" replaces whatever was said before. A finished answer
		 * is added after the others instead, so two finishing together are both
		 * read, one after the other.
		 */
		function announce(message, answer = false) {
			if (answer) announcer.querySelector("[data-ai-faq-note]")?.remove();
			else announcer.replaceChildren();
			const line = node("p");
			line.textContent = message;
			if (!answer) line.dataset.aiFaqNote = "";
			announcer.append(line);
			// Gone once read, so browsing the page doesn't meet it a second time.
			if (answer) setTimeout(() => line.remove(), 30000);
		}
	}
}

// One polite status per box, there from the start: a region created along
// with its message is often not heard at all.
// Hidden by the site's u-visually-hidden utility (the base embed).
function liveRegion(component) {
	const region = node("div", "u-visually-hidden");
	region.setAttribute("role", "status");
	component.append(region);
	return region;
}
