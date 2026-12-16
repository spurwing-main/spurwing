import { initAiFaq } from "./faq/ai-faq.js";
import { initFaq } from "./faq/faq.js";

import { initAnim } from "./motion/anim.js";
import { initApproachHero } from "./motion/approach-hero.js";
import { initBgVideo } from "./motion/bg-video.js";
import { initCardReveal } from "./motion/card-reveal.js";
import { initClientLogos } from "./motion/client-logos.js";
import { initImageFade } from "./motion/image-fade.js";
import { initImgParallax } from "./motion/img-parallax.js";
import { initNextCards } from "./motion/next-cards.js";
import { initTicker } from "./motion/ticker.js";
import { initWave } from "./motion/wave.js";

import { initMenuToggle } from "./nav/menu-toggle.js";
import { initNavAutoHide } from "./nav/nav-auto-hide.js";
import { initNavClear } from "./nav/nav-clear.js";
import { initNavPanel } from "./nav/nav-panel.js";

import { initBookingDetails } from "./pages/booking-details.js";
import { initCmsCounts } from "./pages/cms-counts.js";
import { initCompare } from "./pages/compare.js";
import { initCopyToClipboard } from "./pages/copy-to-clipboard.js";
import { initInsightToc } from "./pages/insight-toc.js";
import { initPickTabs } from "./pages/pick-tabs.js";
import { initPlatformReel } from "./pages/platform-reel.js";
import { initProcessTabs } from "./pages/process-tabs.js";
import { initStick } from "./pages/stick.js";
import { initTagSlots } from "./pages/tag-slots.js";
import { initTeamSwitch } from "./pages/team-switch.js";
import { initWorkArchive } from "./pages/work-archive.js";

import { initCaps } from "./sliders/caps.js";
import { initCaseStudySlider } from "./sliders/case-study-slider.js";
import { initImpactSlider } from "./sliders/impact-slider.js";
import { initMoreWorkSlider } from "./sliders/more-work-slider.js";
import { initQuoteFade } from "./sliders/quote-fade.js";
import { initRightway } from "./sliders/rightway.js";

// Modules that build or reveal DOM come before the ones that measure or animate
// what they produced. Order matters nowhere else: each runs independently, and
// a module that throws does not stop the next.
export const modules = [
	{ name: "cms-counts", init: initCmsCounts },
	{ name: "tag-slots", init: initTagSlots },
	{ name: "impact-slider", init: initImpactSlider },
	{ name: "booking-details", init: initBookingDetails },
	{ name: "image-fade", init: initImageFade },
	{ name: "bg-video", init: initBgVideo },

	{ name: "menu-toggle", init: initMenuToggle },
	{ name: "nav-auto-hide", init: initNavAutoHide },
	{ name: "nav-clear", init: initNavClear },
	{ name: "nav-panel", init: initNavPanel },
	{ name: "copy-to-clipboard", init: initCopyToClipboard },
	// ai-faq adds the answers kept from earlier; faq then reveals every card.
	{ name: "ai-faq", init: initAiFaq },
	{ name: "faq", init: initFaq },
	{ name: "insight-toc", init: initInsightToc },
	{ name: "team-switch", init: initTeamSwitch },
	{ name: "wave", init: initWave },
	{ name: "stick", init: initStick },
	{ name: "work-archive", init: initWorkArchive },

	{ name: "caps", init: initCaps },
	{ name: "rightway", init: initRightway },
	{ name: "more-work-slider", init: initMoreWorkSlider },
	{ name: "case-study-slider", init: initCaseStudySlider },
	{ name: "quote-fade", init: initQuoteFade },
	{ name: "ticker", init: initTicker },
	{ name: "client-logos", init: initClientLogos },
	{ name: "process-tabs", init: initProcessTabs },
	{ name: "pick-tabs", init: initPickTabs },
	{ name: "compare", init: initCompare },
	{ name: "platform-reel", init: initPlatformReel },
	{ name: "card-reveal", init: initCardReveal },
	{ name: "img-parallax", init: initImgParallax },
	{ name: "next-cards", init: initNextCards },
	{ name: "anim", init: initAnim },
	{ name: "approach-hero", init: initApproachHero },
];
