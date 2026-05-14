(() => {
  if (window.__playerOnlyModeLoaded) {
    return;
  }
  window.__playerOnlyModeLoaded = true;

  const ROOT_CLASS = "pom-player-only-enabled";
  const PLAYER_CLASS = "pom-player-root";
  const PLAYER_ANCESTOR_CLASS = "pom-player-ancestor";
  const HIDDEN_ATTR = "data-pom-hidden";

  const state = {
    enabled: false,
    playerRoot: null,
    hiddenRecords: [],
    classRecords: [],
    observer: null,
    cleanTimer: null
  };

  const targetedNoiseSelectors = [
    ".se-mobile-alt-streams",
    ".se-announcement-bar",
    ".se-chat-container",
    ".se-chat-content",
    ".se-chat",
    ".se-mobile-open-chat-btn",
    ".se-chat-toggle",
    ".se-topbar",
    ".se-sidebar",
    ".se-right-sidebar",
    "[class*='chat-placeholder']",
    "[class*='premium']",
    "[class*='server-list']",
    "[class*='server-selector']",
    "[class*='stream-selector']",
    "[class*='floating']"
  ];

  const noisyTerms = [
    "ad", "ads", "advert", "banner", "chat", "comment", "footer", "header",
    "login", "menu", "modal", "nav", "navbar", "notice", "overlay", "popup",
    "premium", "register", "server", "share", "sidebar", "social", "sponsor"
  ];

  const playerTerms = [
    "embed", "frame", "iframe", "live", "media", "player", "stream", "video",
    "watch"
  ];

  function getTextSignature(element) {
    return [
      element.id,
      element.className,
      element.getAttribute("role"),
      element.getAttribute("aria-label")
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
  }

  function hasTerm(element, terms) {
    const signature = getTextSignature(element);
    const tokens = signature.split(/[^a-z0-9]+/).filter(Boolean);

    return terms.some((term) => {
      // Short words like "ad" are too broad as raw substrings, so match them as tokens.
      if (term.length <= 3) {
        return tokens.includes(term);
      }

      return signature.includes(term);
    });
  }

  function isElementVisible(element) {
    if (!(element instanceof HTMLElement)) {
      return false;
    }

    const style = window.getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) {
      return false;
    }

    const rect = element.getBoundingClientRect();
    return rect.width > 20 && rect.height > 20;
  }

  function viewportArea() {
    return Math.max(1, window.innerWidth * window.innerHeight);
  }

  function elementArea(element) {
    const rect = element.getBoundingClientRect();
    return Math.max(0, rect.width) * Math.max(0, rect.height);
  }

  function scoreCandidate(element) {
    if (!(element instanceof HTMLElement) || element === document.body || element === document.documentElement) {
      return -Infinity;
    }

    if (!isElementVisible(element)) {
      return -Infinity;
    }

    const rect = element.getBoundingClientRect();
    const area = elementArea(element);
    const areaRatio = area / viewportArea();
    const mediaCount = element.querySelectorAll("video, iframe, embed, object").length;
    const aspectRatio = rect.width / Math.max(1, rect.height);
    const hasPlayerName = hasTerm(element, playerTerms);
    const hasNoisyName = hasTerm(element, noisyTerms);
    const isStreamEastVideoWrapper = element.matches(".se-video-content, .se-video-container, .se-player-wrapper");
    const isBroadStreamEastWrapper = element.matches(".se-video-chat-container, .se-container-wrapper, .se-main-container, main");

    // A good root is large enough to contain the player, but not the full page shell.
    let score = area / 1000;
    score += mediaCount * 700;

    if (hasPlayerName) {
      score += 450;
    }

    if (aspectRatio >= 1.15 && aspectRatio <= 2.4) {
      score += 250;
    }

    if (areaRatio > 0.02 && areaRatio < 0.78) {
      score += 250;
    }

    if (areaRatio >= 0.9) {
      score -= 1800;
    }

    if (hasNoisyName) {
      score -= 250;
    }

    // Prefer the StreamEast player wrappers over broader page wrappers that also contain chat/sidebar rows.
    if (isStreamEastVideoWrapper) {
      score += 1600;
    }

    if (isBroadStreamEastWrapper) {
      score -= 1400;
    }

    return score;
  }

  function bestWrappedMediaRoot(mediaElement) {
    let best = mediaElement;
    let bestScore = scoreCandidate(mediaElement);
    let current = mediaElement.parentElement;
    let depth = 0;

    // Walk several parents so wrapped iframe/video players keep their card header and controls.
    while (current && current !== document.body && depth < 7) {
      const score = scoreCandidate(current);
      if (score > bestScore) {
        best = current;
        bestScore = score;
      }

      current = current.parentElement;
      depth += 1;
    }

    return best;
  }

  function findPlayerRoot() {
    const candidates = new Set();

    document.querySelectorAll("video, iframe, embed, object").forEach((media) => {
      if (isElementVisible(media)) {
        candidates.add(bestWrappedMediaRoot(media));
      }
    });

    document.querySelectorAll("main, section, article, div").forEach((element) => {
      if (!isElementVisible(element)) {
        return;
      }

      const hasMedia = element.querySelector("video, iframe, embed, object");
      const looksLikePlayer = hasTerm(element, playerTerms);
      const rect = element.getBoundingClientRect();
      const areaRatio = elementArea(element) / viewportArea();
      const wideEnough = rect.width > 320 && rect.height > 180;

      if ((hasMedia || looksLikePlayer) && wideEnough && areaRatio > 0.02 && areaRatio < 0.9) {
        candidates.add(element);
      }
    });

    return [...candidates].sort((a, b) => scoreCandidate(b) - scoreCandidate(a))[0] || null;
  }

  function rememberAndHide(element) {
    if (!(element instanceof HTMLElement) || element.hasAttribute(HIDDEN_ATTR)) {
      return;
    }

    state.hiddenRecords.push({
      element,
      display: element.style.display,
      visibility: element.style.visibility,
      pointerEvents: element.style.pointerEvents
    });

    element.setAttribute(HIDDEN_ATTR, "true");
    element.style.setProperty("display", "none", "important");
    element.style.setProperty("visibility", "hidden", "important");
    element.style.setProperty("pointer-events", "none", "important");
  }

  function rememberAndAddClass(element, className) {
    if (!(element instanceof HTMLElement) || element.classList.contains(className)) {
      return;
    }

    state.classRecords.push({ element, className });
    element.classList.add(className);
  }

  function isInsideOrAncestorOfPlayer(element, playerRoot) {
    return element === playerRoot || element.contains(playerRoot) || playerRoot.contains(element);
  }

  function isLikelyPageChrome(element) {
    if (!(element instanceof HTMLElement)) {
      return false;
    }

    const tagName = element.tagName.toLowerCase();
    if (["header", "footer", "nav", "aside"].includes(tagName)) {
      return true;
    }

    return hasTerm(element, noisyTerms);
  }

  function hasOnlyChatOrSidebarContent(element, playerRoot) {
    if (!(element instanceof HTMLElement) || element.contains(playerRoot)) {
      return false;
    }

    const hasMedia = Boolean(element.querySelector("video, iframe, embed, object"));
    const signatureMatchesSidebar = hasTerm(element, ["chat", "sidebar"]);
    const rect = element.getBoundingClientRect();
    const isSidebarShape = rect.height > 180 && rect.width > 120 && rect.width < window.innerWidth * 0.45;

    return !hasMedia && (signatureMatchesSidebar || isSidebarShape);
  }

  function hideTargetedStreamEastNoise(playerRoot) {
    // These selectors match the StreamEast rows and panels shown around the player:
    // server tabs, premium upsell, mobile alternate stream list, chat, and sidebars.
    document.querySelectorAll(targetedNoiseSelectors.join(",")).forEach((element) => {
      if (element !== playerRoot && !element.contains(playerRoot)) {
        rememberAndHide(element);
      }
    });
  }

  function markPlayerAncestors(playerRoot) {
    // Tag the StreamEast layout wrappers so CSS can collapse flex/grid columns around the player.
    let current = playerRoot.parentElement;
    let depth = 0;

    while (current && current !== document.body && depth < 8) {
      if (
        current.matches("main, .main-content, .streameast-main, .se-video-chat-container, .se-player-wrapper, .se-container-wrapper, .se-main-container") ||
        current.className.toString().includes("se-")
      ) {
        rememberAndAddClass(current, PLAYER_ANCESTOR_CLASS);
      }

      current = current.parentElement;
      depth += 1;
    }
  }

  function hideRightSideSiblings(playerRoot) {
    // The chat placeholder is often a right-side flex/grid sibling beside the video.
    // Hide non-player siblings at each nearby wrapper so the browser stops reserving a sidebar column.
    let current = playerRoot;
    let depth = 0;

    while (current && current.parentElement && current.parentElement !== document.body && depth < 6) {
      [...current.parentElement.children].forEach((sibling) => {
        if (
          sibling !== current &&
          sibling instanceof HTMLElement &&
          !sibling.contains(playerRoot) &&
          hasOnlyChatOrSidebarContent(sibling, playerRoot)
        ) {
          rememberAndHide(sibling);
        }
      });

      current = current.parentElement;
      depth += 1;
    }
  }

  function cleanPage() {
    if (!state.enabled) {
      return;
    }

    const playerRoot = state.playerRoot && document.contains(state.playerRoot)
      ? state.playerRoot
      : findPlayerRoot();

    if (!playerRoot) {
      return;
    }

    state.playerRoot = playerRoot;
    playerRoot.classList.add(PLAYER_CLASS);
    markPlayerAncestors(playerRoot);
    hideTargetedStreamEastNoise(playerRoot);
    hideRightSideSiblings(playerRoot);

    // Hide top-level page sections that are not part of the detected player branch.
    [...document.body.children].forEach((child) => {
      if (!isInsideOrAncestorOfPlayer(child, playerRoot)) {
        rememberAndHide(child);
      }
    });

    // Hide common noise anywhere outside the player root, including late-loading ads and overlays.
    document.querySelectorAll("header, footer, nav, aside, [class], [id], [role='dialog']").forEach((element) => {
      if (!isInsideOrAncestorOfPlayer(element, playerRoot) && isLikelyPageChrome(element)) {
        rememberAndHide(element);
      }
    });

    // Remove noisy rows inside the selected player card, but keep the media element and its ancestors.
    playerRoot.querySelectorAll("[class], [id], nav, aside, header, footer").forEach((element) => {
      const containsMedia = Boolean(element.querySelector("video, iframe, embed, object"));

      if (!containsMedia && isLikelyPageChrome(element)) {
        rememberAndHide(element);
      }
    });
  }

  function scheduleClean() {
    window.clearTimeout(state.cleanTimer);
    state.cleanTimer = window.setTimeout(cleanPage, 80);
  }

  function startObserver() {
    if (state.observer) {
      return;
    }

    state.observer = new MutationObserver(() => {
      if (state.enabled) {
        scheduleClean();
      }
    });

    state.observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "id", "style"]
    });
  }

  function stopObserver() {
    if (state.observer) {
      state.observer.disconnect();
      state.observer = null;
    }
    window.clearTimeout(state.cleanTimer);
  }

  function enablePlayerOnly() {
    const playerRoot = findPlayerRoot();

    if (!playerRoot) {
      return {
        enabled: false,
        message: "No video or embedded player was found on this page."
      };
    }

    state.enabled = true;
    state.playerRoot = playerRoot;
    document.documentElement.classList.add(ROOT_CLASS);
    cleanPage();
    startObserver();

    return {
      enabled: true,
      message: "Player Only is enabled."
    };
  }

  function disablePlayerOnly() {
    stopObserver();
    state.enabled = false;
    document.documentElement.classList.remove(ROOT_CLASS);

    if (state.playerRoot) {
      state.playerRoot.classList.remove(PLAYER_CLASS);
    }

    state.classRecords.forEach((record) => {
      if (record.element && document.contains(record.element)) {
        record.element.classList.remove(record.className);
      }
    });

    // Restore every inline style value that this extension changed.
    state.hiddenRecords.forEach((record) => {
      if (!record.element || !document.contains(record.element)) {
        return;
      }

      record.element.style.display = record.display;
      record.element.style.visibility = record.visibility;
      record.element.style.pointerEvents = record.pointerEvents;
      record.element.removeAttribute(HIDDEN_ATTR);
    });

    state.hiddenRecords = [];
    state.classRecords = [];
    state.playerRoot = null;

    return {
      enabled: false,
      message: "Player Only is disabled."
    };
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message.type !== "string") {
      return false;
    }

    if (message.type === "POM_GET_STATE") {
      sendResponse({ enabled: state.enabled });
      return false;
    }

    if (message.type === "POM_ENABLE") {
      sendResponse(enablePlayerOnly());
      return false;
    }

    if (message.type === "POM_DISABLE") {
      sendResponse(disablePlayerOnly());
      return false;
    }

    return false;
  });
})();
