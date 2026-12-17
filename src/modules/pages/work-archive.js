import { requireElement } from "../../dom.js";

// Finsweet owns the filtering. This adds the two things it does not do: a
// second click on the active sector clears it, and the sector tag printed on
// each card is itself a filter control.

export function initWorkArchive(root = document, { signal } = {}) {
	const section = root.querySelector("[data-work-archive]");

	if (!section) return;

	const filters = requireElement(section, '[fs-list-element="filters"]', "Finsweet filters");
	const list = requireElement(section, '[fs-list-element="list"]', "Finsweet list");
	const clear = requireElement(filters, '[fs-list-element="clear"]', "Finsweet clear");

	const fieldSelector = 'input[fs-list-field="sector"]';
	const itemTagSelector = '[fs-list-field="sector"]';
	const activeClass = "is-list-active";

	let syncFrame = 0;
	let releaseTimer = 0;
	let wasCheckedBeforeClick = false;

	const getText = (element) => {
		return element.textContent.trim();
	};

	const getActiveValue = () => {
		const checkedInput = filters.querySelector(`${fieldSelector}:checked`);
		return checkedInput?.getAttribute("fs-list-value") || "";
	};

	const getInputByValue = (value) => {
		return [...filters.querySelectorAll(fieldSelector)].find((input) => {
			return input.getAttribute("fs-list-value") === value;
		});
	};

	const getClickedFilterInput = (event) => {
		const target = event.target;

		if (!(target instanceof Element)) {
			return null;
		}

		if (target.matches(fieldSelector)) {
			return target;
		}

		const tag = target.closest('[role="listitem"]');

		if (!tag || !filters.contains(tag)) {
			return null;
		}

		return tag.querySelector(fieldSelector);
	};

	const lockSectionHeight = () => {
		clearTimeout(releaseTimer);

		const height = section.getBoundingClientRect().height;
		section.style.minHeight = `${height}px`;
	};

	const releaseSectionHeight = () => {
		clearTimeout(releaseTimer);

		releaseTimer = window.setTimeout(() => {
			section.style.minHeight = "";
		}, 900);
	};

	const emitInputChange = (input) => {
		input.dispatchEvent(new Event("input", { bubbles: true }));
		input.dispatchEvent(new Event("change", { bubbles: true }));
	};

	const syncActiveTags = () => {
		cancelAnimationFrame(syncFrame);

		syncFrame = requestAnimationFrame(() => {
			const activeValue = getActiveValue();

			list.querySelectorAll(itemTagSelector).forEach((tag) => {
				tag.classList.toggle(activeClass, getText(tag) === activeValue);
			});
		});
	};

	const clearFilter = () => {
		lockSectionHeight();
		clear.click();
		syncActiveTags();
		releaseSectionHeight();
	};

	const setFilter = (value) => {
		if (!value) return;

		if (value === getActiveValue()) {
			clearFilter();
			return;
		}

		const input = getInputByValue(value);

		// A card's sector that is not in the filter list — a case difference, a
		// stray space, a sector retired from the filters — used to throw here, so
		// the tag looked like a button and did nothing. Leave the list as it is.
		if (!input) return;

		lockSectionHeight();

		input.checked = true;
		emitInputChange(input);

		syncActiveTags();
		releaseSectionHeight();
	};

	const prepareItemTags = () => {
		list.querySelectorAll(itemTagSelector).forEach((tag) => {
			if (tag.dataset.itemTagReady === "true") return;

			tag.dataset.itemTagReady = "true";
			tag.setAttribute("role", "button");
			tag.setAttribute("tabindex", "0");

			tag.addEventListener("click", () => {
				setFilter(getText(tag));
			});

			tag.addEventListener("keydown", (event) => {
				if (event.key !== "Enter" && event.key !== " ") return;

				event.preventDefault();
				setFilter(getText(tag));
			});
		});

		syncActiveTags();
	};

	// Written on the way down, before the browser toggles the radio, so the click
	// handler can tell "selected this" from "clicked the one already selected".
	// It is cleared straight after use: keyboard activation fires click with no
	// pointerdown before it, and a stale flag from an earlier press on a
	// different radio read as a deselect.
	filters.addEventListener(
		"pointerdown",
		(event) => {
			const input = getClickedFilterInput(event);
			wasCheckedBeforeClick = Boolean(input?.checked);
		},
		true,
	);

	filters.addEventListener(
		"click",
		(event) => {
			const input = getClickedFilterInput(event);

			if (!input) {
				lockSectionHeight();
				syncActiveTags();
				releaseSectionHeight();
				return;
			}

			// Read once and cleared. A keyboard click arrives with no pointerdown
			// before it, so leaving the flag set meant the next Space on a
			// different radio read the previous press's state and cleared the
			// filter instead of selecting it.
			const clickedTheSelectedOne = wasCheckedBeforeClick;

			wasCheckedBeforeClick = false;

			if (!clickedTheSelectedOne) {
				lockSectionHeight();
				syncActiveTags();
				releaseSectionHeight();
				return;
			}

			event.preventDefault();
			event.stopPropagation();

			// After the click: a cancelled click puts the radio back as it was.
			setTimeout(clearFilter);
		},
		true,
	);

	filters.addEventListener("keydown", (event) => {
		if (event.key !== "Enter" && event.key !== " ") return;

		const input = getClickedFilterInput(event);

		if (!input || !input.checked) return;

		event.preventDefault();
		clearFilter();
	});

	filters.addEventListener("input", syncActiveTags);
	filters.addEventListener("change", syncActiveTags);

	prepareItemTags();

	const observer = new MutationObserver(() => {
		prepareItemTags();
		releaseSectionHeight();
	});

	observer.observe(list, {
		childList: true,
		subtree: true,
	});

	signal?.addEventListener("abort", () => observer.disconnect());
}
