import { h, on } from "../dom.js";
import { config, homePath, isHomePath, siteUrl } from "../config.js";
import { createMonogram } from "../components/monogram.js";
import { createTransition } from "../components/transition.js";
import { scrollToHash } from "../router.js";
import { applyStyleProps, cssProps, msToNum, numToMs } from "../utils/style.js";
import { durationL, durationS } from "../utils/theme-tokens.js";
import { createNavToggle } from "./nav-toggle.js";
import { createThemeToggle } from "./theme-toggle.js";
import { navLinks } from "./nav-data.js";

const styles = {
  navbar: "nav-navbar",
  inner: "nav-inner",
  logo: "nav-logo",
  mobileNav: "nav-mobileNav",
  mobileNavLink: "nav-mobileNavLink",
};

export function createNavbar() {
  let current = `${window.location.pathname}${window.location.hash}`;
  let menuOpen = false;
  let target = null;
  let headerHidden = false;
  let destroyed = false;
  let offHashChange = null;

  const themeToggle = createThemeToggle();

  const getCurrent = (url = "") => {
    const nonTrailing = current?.endsWith("/") ? current?.slice(0, -1) : current;
    if (url === nonTrailing) return url.includes("#") ? "location" : "page";
    return undefined;
  };

  const monogram = createMonogram({ highlight: true });
  const logoEl = h(
    "a",
    {
      href: isHomePath() ? siteUrl("#intro") : siteUrl(""),
      class: styles.logo,
      "aria-label": `S_ ${config.name}, ${config.role}`,
    },
    monogram.el,
  );
  const offLogoClick = on(logoEl, "click", handleMobileNavClick);

  const navToggle = createNavToggle({
    menuOpen: false,
    attrs: { id: "nav-toggle" },
    onClick: () => setMenuOpen(!menuOpen),
  });

  const innerEl = h(
    "div",
    { class: styles.inner },
    logoEl,
    themeToggle.el,
    navToggle.el,
  );

  const headerEl = h("header", { class: styles.navbar }, innerEl);

  // Mobile nav (Transition unmount, timeout = durationL)
  let mobileNavEl = null;
  let mobileLinkEls = [];
  const mobileTransition = createTransition({
    in: false,
    unmount: true,
    timeout: msToNum(durationL),
    parent: headerEl,
    render: ({ nodeRef }) => {
      mobileLinkEls = navLinks.map(({ label, pathname }, index) => {
        const el = h(
          "a",
          {
            href: pathname,
            class: styles.mobileNavLink,
            "data-visible": "false",
            ...(getCurrent(pathname) ? { "aria-current": getCurrent(pathname) } : {}),
          },
          label,
        );
        applyStyleProps(
          el,
          cssProps({
            transitionDelay: numToMs(Number(msToNum(durationS)) + index * 50),
          }),
        );
        on(el, "click", handleMobileNavClick);
        return el;
      });
      mobileNavEl = h(
        "nav",
        { id: "mobile-nav", "aria-label": "Mobile", class: styles.mobileNav, "data-visible": "false" },
        [...mobileLinkEls],
      );
      nodeRef.current = mobileNavEl;
      return mobileNavEl;
    },
    update: ({ visible }) => {
      if (!mobileNavEl) return;
      mobileNavEl.dataset.visible = `${visible}`;
      mobileLinkEls.forEach((el) => {
        el.dataset.visible = `${visible}`;
      });
    },
  });

  function renderCurrent() {
    mobileLinkEls.forEach((el, i) => {
      const cur = getCurrent(navLinks[i].pathname);
      if (cur) el.setAttribute("aria-current", cur);
      else el.removeAttribute("aria-current");
    });
  }

  function setCurrent(next) {
    current = next;
    renderCurrent();
  }

  function renderHeaderHidden() {
    if (headerHidden) headerEl.dataset.hidden = "true";
    else headerEl.removeAttribute("data-hidden");
  }

  function setHeaderHidden(next) {
    if (headerHidden === next) return;
    headerHidden = next;
    renderHeaderHidden();
  }

  // --- Hide header on scroll down (effect re-subscribes when menuOpen changes)
  let offScrollFx = null;
  let offFocusInFx = null;
  let pendingScrollFrame = null;
  function setupScrollEffect() {
    teardownScrollEffect();
    let lastY = window.scrollY;
    let ticking = false;

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      pendingScrollFrame = requestAnimationFrame(() => {
        pendingScrollFrame = null;
        ticking = false;
        const y = window.scrollY;
        const focusInside = headerEl.contains(document.activeElement);

        if (menuOpen || focusInside || y <= 8) {
          setHeaderHidden(false);
        } else if (y > lastY + 4 && y > 120) {
          setHeaderHidden(true);
        } else if (y < lastY - 4) {
          setHeaderHidden(false);
        }
        lastY = y;
      });
    };

    // Focus can land in the header without a scroll event (keyboard tab), and
    // the header is only translated off-screen, not removed from the tab order.
    const onFocusIn = (event) => {
      if (headerEl.contains(event.target)) {
        setHeaderHidden(false);
      }
    };

    offScrollFx = on(window, "scroll", onScroll, { passive: true });
    offFocusInFx = on(document, "focusin", onFocusIn);
  }
  function teardownScrollEffect() {
    if (pendingScrollFrame !== null) cancelAnimationFrame(pendingScrollFrame);
    pendingScrollFrame = null;
    offScrollFx?.();
    offFocusInFx?.();
    offScrollFx = null;
    offFocusInFx = null;
  }
  setupScrollEffect();

  // --- scrollToHash effect
  let cancelScroll = null;
  function runScrollTarget() {
    cancelScroll?.();
    cancelScroll = null;
    if (!target || !isHomePath()) return;
    cancelScroll = scrollToHash(target, () => {
      target = null;
    });
  }

  // --- Mobile menu effect
  let offMenuKeyDown = null;
  let offMenuOutside = null;
  let offMenuScroll = null;
  let menuFocusTimer = null;
  function setupMenuEffect() {
    teardownMenuEffect();
    if (!menuOpen) return undefined;

    // Popup menu anchored at the toggle: the page behind stays live, so
    // no inert/overflow lock. It dismisses on outside click or scroll.

    // Links are visibility:hidden until the enter transition flips data-visible
    // (a commit or two later), so focus once they are focusable
    menuFocusTimer = requestAnimationFrame(() => {
      document.querySelector("#mobile-nav a")?.focus();
    });

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        document.getElementById("nav-toggle")?.focus();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = headerEl
        ? [...headerEl.querySelectorAll("a[href], button:not([disabled])")].filter(
            (element) => element.offsetParent !== null,
          )
        : [];
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    offMenuKeyDown = on(document, "keydown", handleKeyDown);
    offMenuOutside = on(document, "pointerdown", (event) => {
      if (!headerEl.contains(event.target)) setMenuOpen(false);
    });
    offMenuScroll = on(
      window,
      "scroll",
      () => setMenuOpen(false),
      { passive: true },
    );
    return undefined;
  }
  function teardownMenuEffect() {
    cancelAnimationFrame(menuFocusTimer);
    offMenuKeyDown?.();
    offMenuKeyDown = null;
    offMenuOutside?.();
    offMenuOutside = null;
    offMenuScroll?.();
    offMenuScroll = null;
  }

  function setMenuOpen(next) {
    if (menuOpen === next) return;
    menuOpen = next;
    navToggle.setMenuOpen(next);
    setupScrollEffect();
    setupMenuEffect();
    mobileTransition.setIn(next);
  }

  // Scroll-spy: highlight the nav link for the home section crossing mid-viewport.
  // Deferred to mount() because page sections attach to the document after
  // this factory runs (app.js calls mount() once assembled, like React effects).
  let scrollSpyObserver = null;
  function setupScrollSpy() {
    if (scrollSpyObserver || !isHomePath()) return;
    const hashById = {
      intro: "#intro",
      about: "#about",
      stack: "#stack",
      education: "#education",
      experience: "#experience",
      faq: "#faq",
      "home-contact": "#home-contact",
    };
    const sections = Object.keys(hashById)
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    if (sections.length) {
      scrollSpyObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              setCurrent(`${homePath}${hashById[entry.target.id]}`);
            }
          }
        },
        { rootMargin: "-45% 0px -45% 0px", threshold: 0 },
      );
      sections.forEach((section) => scrollSpyObserver.observe(section));
    }
  }

  function handleNavItemClick(event) {
    // Modifier/middle clicks are explicit new-tab intent: pass through.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const hash = event.currentTarget.href.split("#")[1];
    target = null;

    if (hash && isHomePath()) {
      target = `#${hash}`;
      setCurrent(`${window.location.pathname}#${hash}`);
      event.preventDefault();
      runScrollTarget();
    }
  }

  function handleMobileNavClick(event) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    // Close first: the open menu makes the page inert, and scrollToHash may
    // focus its target synchronously (already-in-view case), which inert
    // would silently swallow.
    if (menuOpen) setMenuOpen(false);
    handleNavItemClick(event);
  }

  renderCurrent();
  renderHeaderHidden();

  return {
    el: headerEl,
    mount() {
      setupScrollSpy();
      const followHash = () => {
        const hash = window.location.hash;
        if (hash && isHomePath()) {
          target = hash;
          setCurrent(`${window.location.pathname}${hash}`);
          runScrollTarget();
        } else if (isHomePath()) {
          setCurrent(window.location.pathname);
        }
      };
      offHashChange = on(window, "hashchange", followHash);
      followHash();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      teardownScrollEffect();
      teardownMenuEffect();
      cancelScroll?.();
      offHashChange?.();
      scrollSpyObserver?.disconnect();
      offLogoClick();
      mobileTransition.destroy();
      themeToggle.destroy();
      navToggle.destroy();
      monogram.destroy();
    },
  };
}
