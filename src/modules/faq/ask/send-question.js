import { clarityIds } from "../../../visit-source.js";
import { botCheck } from "./bot-check.js";
import { config } from "./config.js";
import { pause, track, until } from "./helpers.js";

/**
 * Sends a question to the ask service at `config.endpoint` (its code is not in
 * this repo), which answers only from spurwing.co.uk with server-sent events:
 *   sources  [{ title, url }]   the pages it found, before any of the answer
 *   token    "text"             the next piece of the answer
 *   cited    [{ title, url }]   the pages the finished answer drew on
 *   handoff  { message }        it couldn't answer from the site
 *   error    { message }        it couldn't answer at all
 *   done                        the answer is complete
 */

/**
 * The answer as text, "" after a hand-off, or null when cancelled or the
 * page went. The question waits its turn in the minute, gets a bot pass,
 * and goes. Turned away for too many, it waits for the next minute; turned
 * away at the bot check, it gets a fresh pass. `history` is called as it goes,
 * so an answer that finished during the wait is included.
 */
export async function sendQuestion({ question, id, conversation, history }, card, signal) {
	const controller = new AbortController();
	const abort = controller.signal;
	const stop = () => controller.abort();
	let cancelled = false;
	let silence;
	const listen = () => {
		clearTimeout(silence);
		silence = setTimeout(stop, config.silenceMs);
	};
	signal?.addEventListener("abort", stop);
	card.onCancel(() => {
		cancelled = true;
		track("ai_faq_cancel");
		stop();
	});
	let answer = "";
	let ended = false;

	try {
		let response;
		for (let tries = 1; ; tries++) {
			clearTimeout(silence);
			const token = await botCheck(abort);
			await turn(card, abort);
			listen();
			response = await fetch(config.endpoint, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ question, history: history(), page: location.pathname, id, conversation, clarity: clarityIds(), token }),
				signal: abort,
			});
			if (response.ok || tries === config.tries || ![403, 429].includes(response.status)) break;
			if (response.status === 429) fillMinute();
		}
		if (!response.ok || !response.body) throw new Error(`ask failed: ${response.status}`);

		for await (const { event, data } of readEvents(response.body)) {
			listen();
			if (event === "sources") {
				card.cite(data);
				await card.stage(1, data.length);
				card.stage(2);
			} else if (event === "cited") {
				card.cite(data);
			} else if (event === "token") {
				await card.write(data);
				answer += data;
			} else if (event === "handoff") {
				card.handoff(data.message, question);
				track("ai_faq_no_answer");
				return "";
			} else if (event === "error") {
				throw new Error(data.message);
			} else if (event === "done") {
				ended = true;
			}
		}
		// Closed without its end: cut off, not finished.
		if (!ended) throw new Error("answer ended early");

		track("ai_faq_answered");
		return answer;
	} catch {
		if (signal?.aborted || cancelled) return null;
		card.handoff(config.failure, question);
		track("ai_faq_no_answer");
		return "";
	} finally {
		clearTimeout(silence);
		signal?.removeEventListener("abort", stop);
	}
}

// When this page's latest questions were sent, oldest first: a minute's worth
// at most, across every box on the page.
const sent = [];

/**
 * Waits until this page has sent fewer than the Worker's minute allows, then
 * counts the question as sent. A question that has to wait says so on its card.
 */
async function turn(card, abort) {
	for (;;) {
		abort.throwIfAborted();
		const now = Date.now();
		while (sent.length && now - sent[0] >= config.minuteMs) sent.shift();
		if (sent.length < config.perMinute) {
			sent.push(now);
			card.release();
			return;
		}
		card.hold();
		await until(pause(sent[0] + config.minuteMs - now), abort);
	}
}

// The Worker said too many from this connection, which others may share: the
// minute counts as used from now.
function fillMinute() {
	sent.splice(0, sent.length, ...Array(config.perMinute).fill(Date.now()));
}

/** Parse a server-sent event stream into { event, data } pairs, data JSON-decoded. */
export async function* readEvents(body) {
	const reader = body.getReader();
	const decoder = new TextDecoder();
	let buffer = "";

	for (;;) {
		const { done, value } = await reader.read();
		buffer += decoder.decode(value, { stream: !done });

		let end;
		while ((end = buffer.indexOf("\n\n")) !== -1) {
			const block = buffer.slice(0, end);
			buffer = buffer.slice(end + 2);

			let event = "message";
			const data = [];
			for (const line of block.split("\n")) {
				if (line.startsWith("event:")) event = line.slice(6).trim();
				else if (line.startsWith("data:")) data.push(line.slice(5).trimStart());
			}
			if (data.length) yield { event, data: JSON.parse(data.join("\n")) };
		}

		if (done) return;
	}
}
