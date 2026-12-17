/* ===== site.js — particle lifecycle fix ===== */
(function () {
  "use strict";

  // ---------- Helpers ----------
  function $(id) { return document.getElementById(id); }
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- Persistent day / night theme ----------
  document.addEventListener("DOMContentLoaded", function () {
    const toggle = $("themeToggle");
    if (!toggle) return;

    function syncThemeControl() {
      const dark = document.documentElement.getAttribute("data-theme") === "dark";
      toggle.setAttribute("aria-pressed", String(dark));
      toggle.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
      const label = toggle.querySelector(".theme-label");
      if (label) label.textContent = dark ? "Day" : "Night";
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) themeMeta.setAttribute("content", dark ? "#090d16" : "#edf1f7");
    }

    syncThemeControl();
    toggle.addEventListener("click", function () {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("portfolio-theme", next); } catch (_) { /* no-op */ }
      syncThemeControl();
      initParticles();
    });
  });

  // ---------- Spinner (hide safely) ----------
  function hideSpinner() {
    const s = $("loading-spinner");
    if (s) s.style.display = "none";
  }
  // Hide ASAP after DOM, and also after full load, plus a fallback timeout
  document.addEventListener("DOMContentLoaded", hideSpinner);
  window.addEventListener("load", hideSpinner);
  setTimeout(hideSpinner, 2000);

  // ---------- Resume preview lifecycle ----------
  // Load the PDF only while the modal is open. This prevents the embedded
  // viewer from sitting above modal controls and releases it cleanly on close.
  document.addEventListener("DOMContentLoaded", function () {
    const modal = $("resumePreview");
    if (!modal || typeof bootstrap === "undefined") return;

    // Bootstrap modals must live at body level; otherwise the main content's
    // stacking context can place the fixed navigation above the modal header.
    if (modal.parentElement !== document.body) document.body.appendChild(modal);

    const frame = modal.querySelector(".resume-iframe");
    const closeControls = modal.querySelectorAll('[data-bs-dismiss="modal"]');

    modal.addEventListener("shown.bs.modal", function () {
      if (frame && frame.dataset.src && frame.getAttribute("src") !== frame.dataset.src) {
        frame.setAttribute("src", frame.dataset.src);
      }
      const close = $("resumePreviewClose");
      if (close) close.focus();
    });

    modal.addEventListener("hidden.bs.modal", function () {
      if (frame) frame.setAttribute("src", "about:blank");
    });

    closeControls.forEach(function (control) {
      control.addEventListener("click", function () {
        bootstrap.Modal.getOrCreateInstance(modal).hide();
      });
    });
  });

  // ---------- Scroll to top (if you call it from HTML) ----------
  window.scrollToTop = function () {
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  };

  // ---------- Chatbot toggle (if you call it from HTML) ----------
  window.toggleChatbot = function () {
    const modal = $("chatbotModal");
    if (!modal) return;

    // default "none" if empty
    const current = (modal.style.display || "none");
    modal.style.display = (current === "none") ? "block" : "none";
  };

  // ---------- Theme-aware particles (safe) ----------
  function particlePalette() {
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    return dark
      ? { node: "#d7d0ff", line: "#8fa8ff", lineOpacity: 0.48, nodeOpacity: 0.72 }
      : { node: "#52637a", line: "#7185a0", lineOpacity: 0.38, nodeOpacity: 0.58 };
  }

  // Initialize once; update live particle colors on theme changes.
  // Avoid destroypJS(), which resets the library's global registry to null.
  function initParticles() {
    try {
      const host = $("particles-js");
      if (!host || reduceMotion || typeof window.particlesJS !== "function") return;
      const palette = particlePalette();
      const theme = document.documentElement.getAttribute("data-theme") || "light";
      if (!Array.isArray(window.pJSDom)) window.pJSDom = [];

      const existing = window.pJSDom.find(function (entry) {
        return entry && entry.pJS && entry.pJS.canvas &&
          entry.pJS.canvas.el && entry.pJS.canvas.el.parentNode === host;
      });

      if (existing) {
        if (host.dataset.particleTheme === theme) return;
        const p = existing.pJS;
        function rgb(hex) {
          const n = parseInt(hex.slice(1), 16);
          return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
        }
        p.particles.color.value = palette.node;
        p.particles.opacity.value = palette.nodeOpacity;
        p.particles.line_linked.color = palette.line;
        p.particles.line_linked.color_rgb_line = rgb(palette.line);
        p.particles.line_linked.opacity = palette.lineOpacity;
        p.particles.array.forEach(function (particle) {
          particle.color.rgb = rgb(palette.node);
          particle.opacity = palette.nodeOpacity;
        });
      } else {
        window.particlesJS("particles-js", {
          particles: {
            number: { value: 65 },
            size: { value: 2 },
            move: { speed: 1.1 },
            line_linked: { enable: true, color: palette.line, opacity: palette.lineOpacity },
            color: { value: palette.node },
            opacity: { value: palette.nodeOpacity }
          }
        });
      }
      host.dataset.particleTheme = theme;
      host.dataset.particleNode = palette.node;
      host.dataset.particleLine = palette.line;
    } catch (e) {
      console.warn("particlesJS init failed:", e);
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    initParticles();
  });

  // ---------- Reading progress, reveal choreography and back-to-top ----------
  document.addEventListener("DOMContentLoaded", function () {
    const progress = $("scrollProgress");
    const backToTop = $("backToTop");

    function syncScrollUI() {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      if (progress) progress.style.transform = `scaleX(${ratio})`;
      if (backToTop) backToTop.classList.toggle("is-visible", window.scrollY > 700);
    }

    window.addEventListener("scroll", syncScrollUI, { passive: true });
    window.addEventListener("resize", syncScrollUI);
    syncScrollUI();

    if (backToTop) {
      backToTop.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      });
    }

    if (!reduceMotion && "IntersectionObserver" in window) {
      const revealTargets = document.querySelectorAll(".page-section:not(.home-section) > .container > .glass");
      revealTargets.forEach((target) => target.classList.add("reveal-ready"));
      const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            revealObserver.unobserve(entry.target);
          }
        });
      }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
      revealTargets.forEach((target) => revealObserver.observe(target));
    }
  });

  // ---------- Portfolio command center ----------
  document.addEventListener("DOMContentLoaded", function () {
    const dialog = $("portfolioFinder");
    const trigger = $("finderTrigger");
    const close = $("finderClose");
    const input = $("finderInput");
    const status = $("finderStatus");
    if (!dialog || !trigger || !input) return;

    const results = Array.from(dialog.querySelectorAll("[data-finder-keywords]"));
    let visibleResults = results.slice();
    let activeIndex = -1;

    function setActive(index) {
      visibleResults.forEach((item) => item.classList.remove("is-active"));
      if (!visibleResults.length) {
        activeIndex = -1;
        return;
      }
      activeIndex = (index + visibleResults.length) % visibleResults.length;
      visibleResults[activeIndex].classList.add("is-active");
      visibleResults[activeIndex].scrollIntoView({ block: "nearest" });
    }

    function filterResults() {
      const query = input.value.trim().toLowerCase();
      visibleResults = results.filter((item) => {
        const searchable = `${item.textContent} ${item.dataset.finderKeywords}`.toLowerCase();
        const match = !query || searchable.includes(query);
        item.hidden = !match;
        item.classList.remove("is-active");
        return match;
      });
      activeIndex = -1;
      if (status) {
        status.textContent = query
          ? `${visibleResults.length} destination${visibleResults.length === 1 ? "" : "s"} found.`
          : "Choose a destination or start typing.";
      }
    }

    function openFinder() {
      if (!dialog.open) dialog.showModal();
      filterResults();
      window.setTimeout(() => input.focus(), 20);
    }

    function closeFinder() {
      if (dialog.open) dialog.close();
    }

    trigger.addEventListener("click", openFinder);
    if (close) close.addEventListener("click", closeFinder);
    input.addEventListener("input", filterResults);

    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) closeFinder();
    });

    results.forEach((item) => {
      item.addEventListener("click", function () {
        closeFinder();
      });
    });

    input.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActive(activeIndex + 1);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActive(activeIndex - 1);
      } else if (event.key === "Enter" && activeIndex >= 0) {
        event.preventDefault();
        visibleResults[activeIndex].click();
      }
    });

    document.addEventListener("keydown", function (event) {
      const target = event.target;
      const editing = target && (target.matches("input, textarea, select") || target.isContentEditable);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openFinder();
      } else if (event.key === "/" && !editing && !dialog.open) {
        event.preventDefault();
        openFinder();
      }
    });
  });

  // ---------- Typed.js (best branding strings) ----------
  document.addEventListener("DOMContentLoaded", function () {
    const el = $("typed");
    if (!el) return;

    if (reduceMotion) {
      el.textContent = "Secure .NET Systems Engineer";
      return;
    }

    try {
      if (typeof Typed !== "function") return;

      new Typed("#typed", {
        strings: [
          "Secure .NET Systems Engineer",
          "Software Programmer Analyst (WV DHHR)",
          "Cybersecurity-Focused Application Developer",
          "Building Resilient Public-Sector Platforms"
        ],
        typeSpeed: 55,
        backSpeed: 32,
        backDelay: 900,     // ✅ prevents awkward mid-word switching
        startDelay: 250,
        smartBackspace: true,
        loop: true,
        showCursor: true
      });
    } catch (e) {
      console.warn("Typed init failed:", e);
    }
  });

  // Keep same-page navigation reliable across desktop, collapsed mobile menus,
  // command-center results, and direct/deep links.
  document.addEventListener("DOMContentLoaded", function () {
    const menu = $("navbarContent");

    // Protect every new-tab link, including links rendered by partial views.
    document.querySelectorAll('a[target="_blank"]').forEach((link) => {
      link.relList.add("noopener", "noreferrer");
    });

    // Keep the sculpted navigation state synchronized with the visible section.
    const navItems = Array.from(document.querySelectorAll("#mainNavbar [data-nav]"));
    const sections = navItems
      .map((item) => document.getElementById(item.dataset.nav))
      .filter(Boolean);

    function setActiveNav(id) {
      navItems.forEach((item) => {
        const active = item.dataset.nav === id;
        item.classList.toggle("active", active);
        if (active) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
      });
    }

    function revealSection(section) {
      if (!section) return;
      section.querySelectorAll(".glass").forEach((panel) => panel.classList.add("is-revealed"));
    }

    function closeMobileMenu() {
      if (!menu || typeof bootstrap === "undefined") return;
      if (!menu.classList.contains("show") && !menu.classList.contains("collapsing")) return;
      const collapse = bootstrap.Collapse.getOrCreateInstance(menu, { toggle: false });
      // Defer the close until Bootstrap has finished processing the triggering click.
      window.requestAnimationFrame(() => collapse.hide());
      // A cached/slow Bootstrap transition can occasionally restore `show` after
      // hide() runs. Normalize the final state once that transition window ends.
      window.setTimeout(() => {
        menu.classList.remove("show", "collapsing");
        menu.style.height = "";
        const toggle = document.querySelector('[data-bs-target="#navbarContent"]');
        toggle?.classList.add("collapsed");
        toggle?.setAttribute("aria-expanded", "false");
      }, 500);
    }

    // Treat the collapsed navigation like a temporary panel: Escape, tapping
    // outside it, or returning to the desktop breakpoint should dismiss it.
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !menu?.classList.contains("show")) return;
      closeMobileMenu();
      document.querySelector('[data-bs-target="#navbarContent"]')?.focus();
    });

    document.addEventListener("pointerdown", (event) => {
      if (!menu?.classList.contains("show")) return;
      const navbar = document.getElementById("mainNavbar");
      if (navbar && !navbar.contains(event.target)) closeMobileMenu();
    });

    window.addEventListener("resize", () => {
      if (window.matchMedia("(min-width: 1200px)").matches) closeMobileMenu();
    });

    function navigateToSection(id, updateHistory, scrollBehavior, closeMenu = true) {
      const section = document.getElementById(id);
      if (!section) return false;

      revealSection(section);
      setActiveNav(id);

      if (updateHistory) {
        const nextHash = `#${id}`;
        if (window.location.hash !== nextHash) history.pushState(null, "", nextHash);
      }

      section.scrollIntoView({ behavior: scrollBehavior || (reduceMotion ? "auto" : "smooth"), block: "start" });

      // Close even while the opening transition is still in `collapsing` state.
      if (closeMenu) closeMobileMenu();
      return true;
    }

    document.querySelectorAll('a[href^="/#"], a[href^="#"]').forEach((link) => {
      link.addEventListener("click", (event) => {
        const url = new URL(link.getAttribute("href"), window.location.href);
        const id = url.hash.slice(1);
        if (url.origin === window.location.origin && id && document.getElementById(id)) {
          event.preventDefault();
          navigateToSection(id, true);
          const finder = $("portfolioFinder");
          if (finder?.open) finder.close();
        }
      });
    });

    if (sections.length && "IntersectionObserver" in window) {
      const sectionObserver = new IntersectionObserver((entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => Math.abs(a.boundingClientRect.top) - Math.abs(b.boundingClientRect.top));
        if (visible[0]) setActiveNav(visible[0].target.id);
      }, { rootMargin: "-20% 0px -65% 0px", threshold: 0 });

      sections.forEach((section) => sectionObserver.observe(section));
    }

    const initialId = (window.location.hash || "#home").slice(1);
    const initialSection = document.getElementById(initialId);
    revealSection(initialSection);
    setActiveNav(initialId);

    let initialAlignmentActive = true;
    let initialAlignmentTimers = [];

    function cancelInitialAlignment() {
      initialAlignmentActive = false;
      initialAlignmentTimers.forEach(window.clearTimeout);
      initialAlignmentTimers = [];
    }

    function restoreInitialVisitPosition() {
      if (!initialAlignmentActive) return;
      const hashId = window.location.hash.slice(1);
      if (hashId) navigateToSection(hashId, false, "instant", false);
      else window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    }

    function scheduleInitialVisitPosition() {
      initialAlignmentTimers.forEach(window.clearTimeout);
      initialAlignmentTimers = [];
      restoreInitialVisitPosition();
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(restoreInitialVisitPosition);
      });
      [50, 250, 750].forEach((delay) => {
        initialAlignmentTimers.push(window.setTimeout(restoreInitialVisitPosition, delay));
      });
    }

    // Stop correcting as soon as the visitor intentionally interacts, so the
    // stabilization window can never fight a real scroll or navigation action.
    ["pointerdown", "wheel", "touchstart", "keydown"].forEach((eventName) => {
      window.addEventListener(eventName, cancelInitialAlignment, { once: true, passive: true });
    });

    // Run after layout and again on pageshow so reloads and back-forward cache
    // restores cannot reopen at a stale position. Deep links are realigned after
    // images and other late-loading content have settled.
    scheduleInitialVisitPosition();
    window.addEventListener("load", scheduleInitialVisitPosition, { once: true });
    window.addEventListener("pageshow", scheduleInitialVisitPosition);

    window.addEventListener("popstate", () => {
      navigateToSection((window.location.hash || "#home").slice(1), false);
    });
  });

  // ---------- Counters (animate only when visible) ----------
  document.addEventListener("DOMContentLoaded", function () {
    const counters = document.querySelectorAll(".counter");
    if (!counters.length) return;

    function animateCounter(el) {
      const target = Number(el.dataset.target || 0);
      if (reduceMotion) {
        el.textContent = target.toLocaleString();
        return;
      }
      let current = 0;

      // Smooth steps: about ~80 frames
      const step = Math.max(1, Math.ceil(target / 80));

      function tick() {
        current += step;
        if (current >= target) {
          el.textContent = target.toLocaleString();
          return;
        }
        el.textContent = current.toLocaleString();
        requestAnimationFrame(tick);
      }

      tick();
    }

    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.5 });

    counters.forEach((c) => {
      c.textContent = "0";
      io.observe(c);
    });
  });

})();
