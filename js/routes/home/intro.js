import { h, on } from "../../dom.js";
import { config, siteUrl } from "../../config.js";
import { createButton } from "../../components/button.js";
import { createDecoderText } from "../../components/decoder-text.js";
import { createHeading } from "../../components/heading.js";
import { createSection } from "../../components/section.js";
import { createTransition } from "../../components/transition.js";
import { createVisuallyHidden } from "../../components/visually-hidden.js";
import { scrollToHash } from "../../router.js";
import { motionEnabledStore } from "../../store.js";

const styles = {
  intro: "intro-intro",
  heroRow: "intro-heroRow",
  macbookWrap: "intro-macbookWrap",
  text: "intro-text",
  word: "intro-word",
  scrollIndicator: "intro-scrollIndicator",
  subline: "intro-subline",
  ctaRow: "intro-ctaRow",
  cta: "intro-cta",
  ctaSecondary: "intro-ctaSecondary",
  scrollLabel: "intro-scrollLabel",
  motionToggle: "intro-motionToggle",
};

export function createIntro({ id, scrollIndicatorHidden = undefined }) {
  const titleId = `${id}-title`;
  let destroyed = false;
  let sphereHandle = null;
  let macbookHandle = null;
  let idleId;
  let timeoutId;

  const decoder = createDecoderText({
    className: styles.word,
    text: config.name,
    start: false,
    delay: 200,
  });
  const heading = createHeading({
    level: 0,
    as: "h1",
    attrs: { "data-visible": "false", id: titleId },
    children: [decoder.el],
  });
  const sublineEl = h(
    "p",
    { class: styles.subline, "data-visible": "false" },
    "Bachelor of Computer Science (Cyber Security & Network Technology) student in Kathmandu",
  );

  function handleScrollClick(event) {
    // Modifier/middle clicks are explicit new-tab intent: pass through.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    scrollToHash(event.currentTarget.href);
  }

  const projectsButton = createButton({
    href: siteUrl("#experience"),
    className: styles.cta,
    onClick: handleScrollClick,
    children: "Experience",
  });
  const contactButton = createButton({
    href: siteUrl("#home-contact"),
    className: styles.ctaSecondary,
    onClick: handleScrollClick,
    children: "Contact",
  });

  const macbookWrapEl = h("div", { class: styles.macbookWrap });
  const macbookTextureSrc = siteUrl("assets/macbook-terminal.webp");
  const macbookAlt =
    "MacBook showing a Kali Linux terminal with home networking lab commands: nmap scan, python port scanner, tcpdump, and ip route";
  const macMedia = window.matchMedia("(min-width: 1041px)");
  let macbookLoading = false;
  let offMacMedia = null;
  const heroTextEl = h(
    "header",
    { class: styles.text },
    heading.el,
    sublineEl,
    h("div", { class: styles.ctaRow }, projectsButton.el, contactButton.el),
  );
  const heroRowEl = h("div", { class: styles.heroRow }, macbookWrapEl, heroTextEl);

  const scrollHidden = createVisuallyHidden({ children: "Scroll to about" });
  const scrollIndicatorEl = h(
    "a",
    {
      href: siteUrl("#about"),
      class: styles.scrollIndicator,
      "data-status": "exited",
      ...(scrollIndicatorHidden !== undefined ? { "data-hidden": `${scrollIndicatorHidden}` } : {}),
    },
    scrollHidden.el,
    h("span", { "aria-hidden": "true", class: styles.scrollLabel }, "Scroll"),
  );
  const offScrollClick = on(scrollIndicatorEl, "click", handleScrollClick);

  const section = createSection({
    className: styles.intro,
    as: "section",
    attrs: { id, "aria-labelledby": titleId, tabindex: "-1" },
  });
  const sectionEl = section.el;

  const motionButton = createButton({
    secondary: true,
    className: styles.motionToggle,
    children: "Pause motion",
    onClick: () => {
      const next = !motionEnabledStore.get();
      motionEnabledStore.set(next);
      motionButton.textEl.textContent = next ? "Pause motion" : "Play motion";
      document.documentElement.dataset.motionPaused = `${!next}`;
    },
  });

  const transition = createTransition({
    in: true,
    timeout: 3000,
    parent: sectionEl,
    render: () => {
      const frag = document.createDocumentFragment();
      frag.append(heroRowEl, scrollIndicatorEl);
      return frag;
    },
    update: ({ visible, status }) => {
      heading.el.dataset.visible = `${visible}`;
      sublineEl.dataset.visible = `${visible}`;
      scrollIndicatorEl.dataset.status = status;
      decoder.setStart(visible);
    },
  });
  heroTextEl.append(motionButton.el);

  async function loadSphere() {
    try {
      const sphereModule = await import("../../three/displacement-sphere.js");
      if (destroyed) return;
      sphereHandle = sphereModule.createDisplacementSphere();
      sectionEl.insertBefore(sphereHandle.el, heroRowEl);
    } catch {
      // CDN/chunk failure: CSS gradient fallback instead of a blank backdrop.
      if (!destroyed && !sphereHandle) {
        sectionEl.insertBefore(
          h("div", { "aria-hidden": "true", class: "sph-fallback" }),
          heroRowEl,
        );
      }
    }
  }

  // At stacked widths the MacBook is only a faint backdrop under the hero
  // text. Building its WebGL scene there costs GPU and battery for nothing
  // the visitor can read, so create/destroy it as the wide breakpoint is
  // crossed (resize, rotation) instead of deciding once at load.
  async function syncMacBook() {
    if (destroyed) return;
    if (!macMedia.matches) {
      macbookHandle?.destroy();
      macbookHandle = null;
      macbookWrapEl.replaceChildren();
      return;
    }
    if (macbookHandle || macbookLoading) return;
    macbookLoading = true;
    try {
      const macbookModule = await import("../../three/macbook.js");
      if (destroyed || !macMedia.matches || macbookHandle) return;
      macbookHandle = macbookModule.createMacBook({
        textureSrc: macbookTextureSrc,
        alt: macbookAlt,
        decorative: false,
      });
      macbookWrapEl.append(macbookHandle.el);
    } catch {
      if (!destroyed && macMedia.matches && !macbookHandle) {
        macbookWrapEl.replaceChildren(
          h("img", {
            class: "mac-fallback",
            src: macbookTextureSrc,
            alt: macbookAlt,
            width: "1280",
            height: "800",
            fetchpriority: "high",
            decoding: "async",
          }),
        );
      }
    } finally {
      macbookLoading = false;
    }
  }

  async function loadThree() {
    if (destroyed) return;
    void loadSphere();
    void syncMacBook();
    offMacMedia = on(macMedia, "change", () => {
      void syncMacBook();
    });
  }

  // Defer the decorative sphere chunk until the page has loaded and the main
  // thread is idle so hero text and styles paint without worker contention.
  const loadThreeSafe = () => {
    void loadThree();
  };
  const scheduleLoad = () => {
    if ("requestIdleCallback" in window) {
      idleId = window.requestIdleCallback(loadThreeSafe, { timeout: 1500 });
    } else {
      timeoutId = setTimeout(loadThreeSafe, 600);
    }
  };
  if (document.readyState === "complete") {
    scheduleLoad();
  } else {
    window.addEventListener("load", scheduleLoad, { once: true });
  }

  return {
    el: sectionEl,
    destroy() {
      destroyed = true;
      window.removeEventListener("load", scheduleLoad);
      if ("requestIdleCallback" in window) window.cancelIdleCallback(idleId);
      clearTimeout(timeoutId);
      offScrollClick();
      transition.destroy();
      decoder.destroy();
      heading.destroy();
      projectsButton.destroy();
      contactButton.destroy();
      motionButton.destroy();
      delete document.documentElement.dataset.motionPaused;
      scrollHidden.destroy();
      offMacMedia?.();
      sphereHandle?.destroy();
      macbookHandle?.destroy();
      section.destroy();
    },
    setScrollIndicatorHidden(next) {
      scrollIndicatorEl.dataset.hidden = `${next}`;
    },
  };
}
