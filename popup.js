const TARGET_HOST = "v2.streameast.ga";

const toggleButton = document.getElementById("toggleButton");
const statusText = document.getElementById("status");

let activeTabId = null;
let enabled = false;

function setStatus(message) {
  statusText.textContent = message;
}

function renderButton() {
  toggleButton.dataset.enabled = String(enabled);
  toggleButton.textContent = enabled ? "Disable Player Only" : "Enable Player Only";
}

function isTargetPage(url) {
  try {
    return new URL(url).hostname === TARGET_HOST;
  } catch {
    return false;
  }
}

function sendMessage(message) {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(activeTabId, message, (response) => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(error);
        return;
      }
      resolve(response);
    });
  });
}

async function loadCurrentState() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab || !tab.id || !isTargetPage(tab.url)) {
    toggleButton.disabled = true;
    setStatus("Open a page under https://v2.streameast.ga/ to use this extension.");
    return;
  }

  activeTabId = tab.id;

  try {
    const response = await sendMessage({ type: "POM_GET_STATE" });
    enabled = Boolean(response && response.enabled);
    renderButton();
    setStatus(enabled ? "Player Only is enabled on this tab." : "Ready to clean this page.");
  } catch {
    toggleButton.disabled = true;
    setStatus("Reload this StreamEast tab, then open the extension again.");
  }
}

toggleButton.addEventListener("click", async () => {
  toggleButton.disabled = true;

  try {
    const response = await sendMessage({
      type: enabled ? "POM_DISABLE" : "POM_ENABLE"
    });

    enabled = Boolean(response && response.enabled);
    renderButton();
    setStatus(response && response.message ? response.message : "Done.");
  } catch {
    setStatus("Could not talk to the page. Reload the tab and try again.");
  } finally {
    toggleButton.disabled = false;
  }
});

loadCurrentState();
