(() => {
  if (window.__playerOnlyModeLoaded) {
    return;
  }
  window.__playerOnlyModeLoaded = true;

  const ROOT_CLASS = "pom-player-only-enabled";
  const PLAYER_CLASS = "pom-player-root";
  const PLAYER_ANCESTOR_CLASS = "pom-player-ancestor";
  const HIDDEN_ATTR = "data-pom-hidden";
  const MEDIA_SELECTOR = "video, iframe, embed, object";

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

  function isVisibleMediaElement(element) {
    if (!isElementVisible(element)) {
      return false;
    }

    const rect = element.getBoundingClientRect();
    const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
    const offscreen = rect.right < 0 || rect.bottom < 0 || rect.left > viewportWidth || rect.top > viewportHeight;
    const tooTiny = rect.width < 160 || rect.height < 90;

    return !offscreen && !tooTiny;
  }

  function viewportArea() {
    return Math.max(1, window.innerWidth * window.innerHeight);
  }

  function elementArea(element) {
    const rect = element.getBoundingClientRect();
    return Math.max(0, rect.width) * Math.max(0, rect.height);
  }

  function scoreMediaElement(element) {
    if (!(element instanceof HTMLElement) || !isVisibleMediaElement(element)) {
      return -Infinity;
    }

    // Score actual media nodes first. This keeps generic player detection as the main path
    // instead of depending on site-specific wrapper class names.
    const rect = element.getBoundingClientRect();
    const area = elementArea(element);
    const areaRatio = area / viewportArea();
    const aspectRatio = rect.width / Math.max(1, rect.height);
    const hasPlayerName = hasTerm(element, playerTerms);
    const nearTopPenalty = rect.bottom < window.innerHeight * 0.2 ? 600 : 0;
    const centeredX = Math.abs((rect.left + rect.width / 2) - window.innerWidth / 2);

    let score = area / 100;

    if (hasPlayerName) {
      score += 500;
    }

    if (aspectRatio >= 1.15 && aspectRatio <= 2.4) {
      score += 600;
    }

    if (areaRatio > 0.05) {
      score += 500;
    }

    if (element.tagName.toLowerCase() === "video") {
      score += 300;
    }

    score -= centeredX / 8;
    score -= nearTopPenalty;

    return score;
  }

  function scorePreserveContainer(element, mediaElement) {
    if (!(element instanceof HTMLElement) || element === document.body || element === document.documentElement) {
      return -Infinity;
    }

    if (!isElementVisible(element) || !element.contains(mediaElement)) {
      return -Infinity;
    }

    const rect = element.getBoundingClientRect();
    const mediaRect = mediaElement.getBoundingClientRect();
    const area = elementArea(element);
    const mediaArea = elementArea(mediaElement);
    const areaRatio = area / viewportArea();
    const mediaCoverage = mediaArea / Math.max(1, area);
    const aspectRatio = rect.width / Math.max(1, rect.height);
    const mediaCount = element.querySelectorAll(MEDIA_SELECTOR).length;
    const hasPlayerName = hasTerm(element, playerTerms);
    const hasNoisyName = hasTerm(element, noisyTerms);
    const isStreamEastVideoWrapper = element.matches(".se-video-content, .se-video-container, .se-player-wrapper");
    const isBroadStreamEastWrapper = element.matches(".se-video-chat-container, .se-container-wrapper, .se-main-container, main");

    // Preserve-parent scoring keeps enough wrapper for player controls/header while avoiding
    // broad page layouts that also contain server rows, chat columns, or sidebars.
    let score = area / 1200;
    score += mediaCoverage * 1600;

    if (hasPlayerName) {
      score += 450;
    }

    if (aspectRatio >= 1.1 && aspectRatio <= 2.6) {
      score += 350;
    }

    if (mediaCount === 1) {
      score += 300;
    } else if (mediaCount > 1) {
      score -= mediaCount * 150;
    }

    if (areaRatio > 0.03 && areaRatio < 0.82) {
      score += 250;
    }

    if (areaRatio >= 0.9 || area > mediaArea * 3.5) {
      score -= 1800;
    }

    if (rect.width < mediaRect.width * 0.9 || rect.height < mediaRect.height * 0.9) {
      score -= 800;
    }

    if (hasNoisyName) {
      score -= 350;
    }

    // StreamEast-specific knowledge is only an enhancement after generic scoring.
    if (isStreamEastVideoWrapper) {
      score += 900;
    }

    if (isBroadStreamEastWrapper) {
      score -= 1400;
    }

    return score;
  }

  function findMainMediaElement() {
    return [...document.querySelectorAll(MEDIA_SELECTOR)]
      .filter(isVisibleMediaElement)
      .sort((a, b) => scoreMediaElement(b) - scoreMediaElement(a))[0] || null;
  }

  function findBestPreserveParent(mediaElement) {
    let best = mediaElement;
    let bestScore = scorePreserveContainer(mediaElement, mediaElement);
    let current = mediaElement.parentElement;
    let depth = 0;

    // Walk upward from the selected media element and keep the highest scoring wrapper.
    // This preserves useful player chrome without preserving the whole page layout.
    while (current && current !== document.body && depth < 7) {
      const score = scorePreserveContainer(current, mediaElement);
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
    const mediaElement = findMainMediaElement();
    return mediaElement ? findBestPreserveParent(mediaElement) : null;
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
    // Tag the preserved path so CSS can collapse flex/grid page wrappers around the player.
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

  function hideNonPlayerSiblings(playerRoot) {
    // Generic cleanup: keep only the body branch that contains the preserved player,
    // then hide every sibling between that branch and the player root. This removes
    // server rows, sidebars, ad blocks, overlays, and other page layout pieces even
    // when their class names are unknown.
    let current = playerRoot;

    while (current && current.parentElement && current.parentElement !== document.documentElement) {
      [...current.parentElement.children].forEach((sibling) => {
        if (sibling !== current && sibling instanceof HTMLElement && !sibling.contains(playerRoot)) {
          rememberAndHide(sibling);
        }
      });

      if (current.parentElement === document.body) {
        break;
      }

      current = current.parentElement;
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
    hideNonPlayerSiblings(playerRoot);
    hideTargetedStreamEastNoise(playerRoot);
    hideRightSideSiblings(playerRoot);

    // Belt-and-suspenders body cleanup in case a mutation added new top-level nodes.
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

    // Extra targeted cleanup inside the preserved container only removes elements
    // that look like page chrome and do not contain the actual media node.
    playerRoot.querySelectorAll("[class], [id], nav, aside, header, footer").forEach((element) => {
      const containsMedia = Boolean(element.querySelector(MEDIA_SELECTOR));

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
