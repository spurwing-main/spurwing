# What each file does

All in `src/modules/`. The comment at the top of each file has the detail.

## Nav

| File | What the visitor gets | Where |
| --- | --- | --- |
| [`nav/nav-panel.js`](src/modules/nav/nav-panel.js) | Opens the Work and About menus | Every page |
| [`nav/menu-toggle.js`](src/modules/nav/menu-toggle.js) | Opens the phone menu | Every page |
| [`nav/nav-auto-hide.js`](src/modules/nav/nav-auto-hide.js) | Hides the nav on the way down, shows it on the way up | Every page |
| [`nav/nav-clear.js`](src/modules/nav/nav-clear.js) | See-through nav over a photo hero | Design, Development, Migration, Support |

## Sliders

| File | What the visitor gets | Where |
| --- | --- | --- |
| [`sliders/more-work-slider.js`](src/modules/sliders/more-work-slider.js) | "More selected work" cards | Most pages, and the Work menu |
| [`sliders/case-study-slider.js`](src/modules/sliders/case-study-slider.js) | Case study cards with a progress bar | Webflow agency, Development, Migration, Support |
| [`sliders/impact-slider.js`](src/modules/sliders/impact-slider.js) | "The impact" cards. Still when they all fit | Case studies |
| [`sliders/rightway.js`](src/modules/sliders/rightway.js) | Rows of cards that become sliders on small screens | Home, Webflow agency, Design, Development, Migration, Support |
| [`sliders/caps.js`](src/modules/sliders/caps.js) | Capability image carousels | Approach |
| [`sliders/quote-fade.js`](src/modules/sliders/quote-fade.js) | Testimonials that fade from one to the next | Discovery call |
| [`sliders/slider-controls.js`](src/modules/sliders/slider-controls.js) | Dots and grab cursor the sliders share | Helper |

## FAQ

| File | What the visitor gets | Where |
| --- | --- | --- |
| [`faq/faq.js`](src/modules/faq/faq.js) | Opens, closes and reveals FAQ cards | Every page with FAQs |
| [`faq/ai-faq.js`](src/modules/faq/ai-faq.js) | "Ask your own question" box and its answers | Every page with FAQs |

The ask box is split into parts in [`faq/ask/`](src/modules/faq/ask):

| File | What it does |
| --- | --- |
| `config.js` | Settings and wording |
| `answer-card.js` | One answer: writing it, finishing it, removing it |
| `send-question.js` | Asks the service and reads its reply |
| `bot-check.js` | The bot check each question carries |
| `saved-answers.js` | Answers kept in the visitor's browser for a day |
| `same-question.js` | Whether two questions ask the same thing |
| `undo-note.js` | "Question removed", with Undo |
| `helpers.js` | Small parts they share |

## Motion

| File | What the visitor gets | Where |
| --- | --- | --- |
| [`motion/page-transition.js`](src/modules/motion/page-transition.js) | Fades between pages without a reload | Every page |
| [`motion/anim.js`](src/modules/motion/anim.js) | Reveals anything tagged `data-anim` | Every page |
| [`motion/card-reveal.js`](src/modules/motion/card-reveal.js) | Reveals work and team cards in a stagger | Pages with those cards |
| [`motion/image-fade.js`](src/modules/motion/image-fade.js) | Fades images in as they load | Most pages |
| [`motion/cursor.js`](src/modules/motion/cursor.js) | The label that follows the pointer, such as "Drag" | Every page |
| [`motion/wave.js`](src/modules/motion/wave.js) | The waving hand on "Discuss a project" | Most pages |
| [`motion/ticker.js`](src/modules/motion/ticker.js) | Strips that drift sideways and can be dragged | Home, About, Approach |
| [`motion/client-logos.js`](src/modules/motion/client-logos.js) | Client logos that take turns | Webflow agency, Design, Development, Migration, Support |
| [`motion/next-cards.js`](src/modules/motion/next-cards.js) | Hover motion on the two Next steps cards | Webflow agency, Design, Development, Migration, Support |
| [`motion/bg-video.js`](src/modules/motion/bg-video.js) | Plays a background video near the screen | Webflow agency, Design, Development, Migration, Support |
| [`motion/img-parallax.js`](src/modules/motion/img-parallax.js) | Team photo that drifts as you scroll | Home |
| [`motion/approach-hero.js`](src/modules/motion/approach-hero.js) | Blur over the hero that clears on scroll | Approach |

## Pages

| File | What the visitor gets | Where |
| --- | --- | --- |
| [`pages/process-tabs.js`](src/modules/pages/process-tabs.js) | Process steps with tabs and a progress line | Webflow agency, Design, Development, Migration, Support |
| [`pages/pick-tabs.js`](src/modules/pages/pick-tabs.js) | Tabs the visitor picks, one panel at a time | Design, Support |
| [`pages/compare.js`](src/modules/pages/compare.js) | Drag to compare before and after | Design |
| [`pages/platform-reel.js`](src/modules/pages/platform-reel.js) | The CMS you are moving from, one at a time | Migration |
| [`pages/team-switch.js`](src/modules/pages/team-switch.js) | Switches between team groups | About, team pages |
| [`pages/stick.js`](src/modules/pages/stick.js) | Highlights the item nearest the middle | About |
| [`pages/insight-toc.js`](src/modules/pages/insight-toc.js) | Contents list beside an article | Insights articles, LLM info |
| [`pages/work-archive.js`](src/modules/pages/work-archive.js) | Extra ways to filter by sector | Work archive |
| [`pages/cms-counts.js`](src/modules/pages/cms-counts.js) | Fills in how many items a list has | Work |
| [`pages/tag-slots.js`](src/modules/pages/tag-slots.js) | Adds each case study's other services to its card | Every work card |
| [`pages/copy-to-clipboard.js`](src/modules/pages/copy-to-clipboard.js) | Copies contact details on click | Contact |
| [`pages/booking-details.js`](src/modules/pages/booking-details.js) | Shows the booking on the confirmation page | Discovery call booked |

## Behind the scenes

In `src/`.

| File | What it does |
| --- | --- |
| [`visit-source.js`](src/visit-source.js) | Records how a visitor found us, and passes it to their booking |
| [`data-page.js`](src/data-page.js) | Fetches `/dev/data`, the hidden Webflow page `cms-counts` and `tag-slots` read |
| [`swiper.js`](src/swiper.js) | Loads the parts of Swiper the site uses |
