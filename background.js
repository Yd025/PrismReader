// Open side panel on command from content script or omnibox, and keep simple routing
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'OPEN_SIDE_PANEL') {
    chrome.sidePanel.open({
      windowId: sender.tab ? sender.tab.windowId : undefined
    }).catch(() => {});
  }
});

// Optional: allow keyboard shortcut to open side panel
chrome.commands?.onCommand.addListener((command) => {
  if (command === 'open_prism_reader_panel') {
    chrome.sidePanel.open({}).catch(() => {});
  }
});


