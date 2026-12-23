import { h } from "../../dom.js";
import { createFooter } from "../../components/footer.js";
import { createIntro } from "./intro.js";
import { createProfileSection } from "./profile.js";
import { createTechStackSection } from "./tech-stack.js";
import { createEducationSection } from "./education.js";
import { createExperienceSection } from "./experience.js";
import { createFaqSection } from "./faq.js";
import { createContactSectionSection } from "./contact-section.js";

const styles = { home: "home-home", pageBackground: "home-pageBackground" };

export function createHome() {
  const intro = createIntro({ id: "intro", scrollIndicatorHidden: false });
  const sections = [
    { id: "intro", el: intro.el, handle: null },
    (() => {
      const s = createProfileSection({ id: "about" });
      return { id: "about", el: s.el, handle: s };
    })(),
    (() => {
      const s = createTechStackSection({ id: "stack" });
      return { id: "stack", el: s.el, handle: s };
    })(),
    (() => {
      const s = createEducationSection({ id: "education" });
      return { id: "education", el: s.el, handle: s };
    })(),
    (() => {
      const s = createExperienceSection({ id: "experience" });
      return { id: "experience", el: s.el, handle: s };
    })(),
    (() => {
      const s = createFaqSection({ id: "faq" });
      return { id: "faq", el: s.el, handle: s };
    })(),
    (() => {
      const s = createContactSectionSection({ id: "home-contact" });
      return { id: "home-contact", el: s.el, handle: s };
    })(),
  ];
  const footer = createFooter();

  const el = h(
    "div",
    { class: styles.home },
    h("div", { "aria-hidden": "true", class: styles.pageBackground }),
    intro.el,
    ...sections.slice(1).map((s) => s.el),
    footer.el,
  );

  let sectionObserver = null;
  let indicatorObserver = null;
  let scrollFrame = null;
  const revealed = new Set();

  // A jump scroll (hash link or restored position) can skip a section without
  // the observer ever seeing it. Reveal sections already above the viewport.
  function revealPassedSections() {
    scrollFrame = null;
    // Read every rect before any write, so a reveal cannot force a
    // reflow in the middle of the loop.
    const passed = [];
    for (const section of sections) {
      if (!section.handle || revealed.has(section.id)) continue;
      if (section.el.getBoundingClientRect().bottom < 0) passed.push(section);
    }
    for (const section of passed) {
      revealed.add(section.id);
      section.handle.setVisible(true);
    }
  }

  function onScroll() {
    if (scrollFrame === null) scrollFrame = requestAnimationFrame(revealPassedSections);
  }

  return {
    el,
    mount() {
      window.addEventListener("scroll", onScroll, { passive: true });
      requestAnimationFrame(revealPassedSections);
      sectionObserver = new IntersectionObserver(
        (entries, observer) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const section = entry.target;
              observer.unobserve(section);
              if (section.id) {
                revealed.add(section.id);
                const found = sections.find((s) => s.id === section.id);
                found?.handle?.setVisible(true);
              }
            }
          });
        },
        { rootMargin: "0px 0px 10% 0px", threshold: 0.1 },
      );

      indicatorObserver = new IntersectionObserver(
        ([entry]) => {
          intro.setScrollIndicatorHidden(!entry.isIntersecting);
        },
        { rootMargin: "-100% 0px 0px 0px" },
      );

      sections.forEach((section) => {
        if (section.el) sectionObserver.observe(section.el);
      });
      indicatorObserver.observe(intro.el);
    },
    destroy() {
      window.removeEventListener("scroll", onScroll);
      if (scrollFrame !== null) cancelAnimationFrame(scrollFrame);
      sectionObserver?.disconnect();
      indicatorObserver?.disconnect();
      intro.destroy();
      sections.forEach((s) => s.handle?.destroy());
      footer.destroy();
    },
  };
}
