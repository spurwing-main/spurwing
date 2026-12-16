// Words that don't change what's being asked: "How much does a project cost?"
// and "how much does a website cost" ask the same thing.
const FILLER = new Set(
	"a an the do does did is are be can could will would you your we our us i my me it of to for in on at with and please website site project".split(" "),
);

/**
 * The same question: the same words that matter, ignoring case, punctuation and
 * filler. Any other word added or swapped makes a different question, which
 * the AI answers ("a Webflow website audit" isn't "a Webflow website").
 */
export function sameQuestion(a, b) {
	const words = (text) => new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((word) => !FILLER.has(word)));
	const one = words(a);
	const two = words(b);
	return one.size > 0 && one.size === two.size && [...one].every((word) => two.has(word));
}
