// Reveals work and team cards as they enter the screen, each a little after the
// one before it. Reduced motion shows every card at once.

const cardRevealConfig = {
	// Each card in a marked list reveals when it enters the viewport.
	item: '[data-reveal="list"] > [role="listitem"]',
	card: '[data-reveal="card"]',

	revealedAttr: "data-in-viewport",
	optOutAttr: "data-reveal-disabled",
	stepMs: 70,
	maxDelayMs: 260,
	threshold: 0.05,
};

export function initCardReveal(root = document, { signal } = {}) {
	// No sentinel on documentElement: it would survive a page transition and stop
	// the next page's cards ever revealing. boot.js runs each module once a page.
	const cards = [...root.querySelectorAll(cardRevealConfig.card)];

	if (!cards.length) return;

	// Opting every card out is what the CSS reads to show them immediately, with
	// no transition. It is the one place that is the right thing to do.
	if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
		cards.forEach((card) => card.setAttribute(cardRevealConfig.optOutAttr, ""));
		return;
	}

	// The CSS reads the two attributes from different elements: the reveal from
	// the list item, the opt-out from the card. A work card sits inside its list
	// item; a team card is both.
	const cardOf = (item) => item.querySelector(cardRevealConfig.card) ?? item;
	const optedOut = (item) => cardOf(item).hasAttribute(cardRevealConfig.optOutAttr);

	function onScreen(element) {
		const box = element.getBoundingClientRect();

		return box.bottom > 0 && box.top < (window.innerHeight || 0);
	}

	// Each card in a list waits a little longer than the one before, up to a
	// ceiling so a long list does not trail off.
	for (const list of root.querySelectorAll('[data-reveal="list"]')) {
		const items = [...list.children].filter((item) => item.matches(cardRevealConfig.item) && !optedOut(item));

		items.forEach((item, index) => {
			const delay = Math.min(index * cardRevealConfig.stepMs, cardRevealConfig.maxDelayMs);

			cardOf(item).style.setProperty("--stagger", `${delay}ms`);
		});
	}

	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (!entry.isIntersecting) continue;

				entry.target.setAttribute(cardRevealConfig.revealedAttr, "");
				observer.unobserve(entry.target);
			}
		},
		// No negative bottom margin: it left a band at the foot of the page that
		// the shrunken root could never reach, where a card stayed at opacity 0
		// for good. See the same note in anim.js.
		{ threshold: cardRevealConfig.threshold },
	);

	// A card already on screen when this runs is REVEALED, not opted out.
	//
	// Opting it out was the obvious-looking shortcut and it was wrong twice over.
	// The opt-out is defined as "show this with no animation" — opacity 1,
	// transform none, transition none — so it cannot be the way to make a card
	// arrive. And it is read off the card while the reveal is read off the list
	// item, so putting it on the item showed nothing at all and left the whole
	// top of /work blank.
	//
	// Measured on the page: setting the reveal attribute in the same task the
	// card was first laid out transitions perfectly, 0.19 → 0.35 → 0.48 → 0.59 →
	// 0.74 → 0.83 → 1 over its 0.52s. No forced reflow, no deferred frame. The
	// stagger is already on each card by now, so a screenful arrives as a
	// sequence rather than a block.
	function claim(item) {
		if (optedOut(item) || item.hasAttribute(cardRevealConfig.revealedAttr)) return;

		if (onScreen(item)) {
			item.setAttribute(cardRevealConfig.revealedAttr, "");
			return;
		}

		observer.observe(item);
	}

	const selector = cardRevealConfig.item;

	root.querySelectorAll(selector).forEach(claim);

	// The CSS holds every card at opacity 0 and this is the only thing that ever
	// releases one, so a card built after this runs — a Finsweet list re-rendering
	// on filter, anything cloned — would be observed by nobody and stay blank for
	// good. Watching is the only way to see DOM that did not exist yet.
	const late = new MutationObserver((records) => {
		for (const record of records) {
			for (const node of record.addedNodes) {
				if (node.nodeType !== 1) continue;

				if (node.matches(selector)) claim(node);
				else node.querySelectorAll?.(selector).forEach(claim);
			}
		}
	});

	late.observe(root === document ? document.documentElement : root, { childList: true, subtree: true });

	signal?.addEventListener("abort", () => {
		observer.disconnect();
		late.disconnect();
	});
}
