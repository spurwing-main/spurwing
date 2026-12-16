import { config } from "./config.js";
import { node, until } from "./helpers.js";

/**
 * The bot check (Cloudflare Turnstile) vouches for the visitor with a single-
 * use pass the Worker checks. It takes a second or two, so a spare pass is
 * fetched as the box comes near the screen, on focus, and after each answer;
 * a question takes the spare if it's still fresh (passes last five minutes).
 *
 * A pass that doesn't come within config.botCheckMs, or comes back as an
 * error, is given up and one fresh pass is tried. Each pass is its own hidden
 * widget, removed once it has answered. Turnstile's own retrying is off: left
 * on, a failing check can go on retrying for half a minute before it
 * says anything.
 */
const PASS_LIFE_MS = 4 * 60 * 1000;
let turnstile = null;
let spare = null;

// A spare is used only while fresh, and only for the widget it was made by.
const fresh = () => spare && spare.key === config.turnstileSiteKey && Date.now() - spare.at < PASS_LIFE_MS;

export function prepareToken() {
	if (!config.turnstileSiteKey || fresh()) return;
	const pass = newPass();
	// A spare that fails is dropped at once, so a question doesn't spend a try on it.
	pass.catch(() => {
		if (spare?.pass === pass) spare = null;
	});
	spare = { pass, at: Date.now(), key: config.turnstileSiteKey };
}

export async function botCheck(abort) {
	if (!config.turnstileSiteKey) return "";
	let pass = fresh() ? spare.pass : null;
	spare = null;
	for (let tries = 1; ; tries++) {
		try {
			return await until(pass ?? newPass(), abort);
		} catch (error) {
			if (abort.aborted || tries === 2) throw error;
			pass = null;
		}
	}
}

function newPass() {
	return new Promise((resolve, reject) => {
		const holder = node("div");
		let api;
		let widget;
		let over = false;
		const end = (settle, value) => {
			if (over) return;
			over = true;
			clearTimeout(timer);
			// Removed once render has returned its id; a pass can answer inside render.
			queueMicrotask(() => {
				if (widget !== undefined) api.remove(widget);
				holder.remove();
			});
			settle(value);
		};
		const timer = setTimeout(() => end(reject, new Error("bot check took too long")), config.botCheckMs);

		turnstile ??= new Promise((ready, failed) => {
			const script = document.createElement("script");
			script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
			script.onload = () => ready();
			script.onerror = () => {
				turnstile = null;
				script.remove();
				failed(new Error("bot check didn't load"));
			};
			document.head.append(script);
		});
		turnstile.then(
			() => {
				if (over) return;
				api = window.turnstile;
				document.body.append(holder);
				widget = api.render(holder, {
					sitekey: config.turnstileSiteKey,
					retry: "never",
					callback: (token) => end(resolve, token),
					"error-callback": () => {
						end(reject, new Error("bot check failed"));
						return true;
					},
					"expired-callback": () => end(reject, new Error("bot check expired")),
					"timeout-callback": () => end(reject, new Error("bot check timed out")),
				});
			},
			(error) => end(reject, error),
		);
	});
}
