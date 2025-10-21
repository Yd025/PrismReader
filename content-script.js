// Listen for messages from the side panel
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  
  // Message 1: The side panel wants the selected text
  if (request.type === "GET_SELECTED_TEXT") {
    const selectedText = window.getSelection().toString().trim();
    sendResponse(selectedText);
  }

  // Message 2: The side panel wants to apply highlights
  if (request.type === "APPLY_HIGHLIGHTS") {
    applyHighlights(request.payload);
  }

  if (request.type === "CLEAR_HIGHLIGHTS") {
    clearHighlights();
  }
  
  // This 'true' is important! It tells Chrome to keep the
  // message channel open for our async sendResponse.
  return true;
});

/**
 * Applies highlights to the user's current text selection.
 * This is a "hackathon-friendly" method using innerHTML replacement.
 * It's fast but can break if the selection contains complex HTML.
 */
function applyHighlights(highlights) {
  const selection = window.getSelection();
  if (!selection.rangeCount) return;

  const range = selection.getRangeAt(0);
  
  // Create a temporary wrapper span.
  // This is a trick to get a single, isolated HTML element to work on.
  const wrapper = document.createElement('span');
  wrapper.appendChild(range.cloneContents());
  
  let html = wrapper.innerHTML;

  // Loop backwards to avoid index issues with nested/sequential highlights
  highlights.sort((a, b) => b.text.length - a.text.length); // Process longer strings first
  
  for (const item of highlights) {
    const className = `ai-highlight-${item.type}`;
    // Use a Regex to replace all occurrences, not just the first one
    // 'g' = global, 'i' = case-insensitive (optional, but helpful)
    const regex = new RegExp(escapeRegExp(item.text), 'gi');
    html = html.replace(regex, (match) => {
      return `<span class="${className}">${match}</span>`;
    });
  }

  // Replace the original selection's content with our new, highlighted HTML
  range.deleteContents();
  range.insertNode(wrapper);

  // Clean up: unwrap the temporary wrapper
  const parent = wrapper.parentNode;
  while (wrapper.firstChild) {
    parent.insertBefore(wrapper.firstChild, wrapper);
  }
  parent.removeChild(wrapper);

  // Clear the user's selection
  window.getSelection().removeAllRanges();
}

// Helper function to escape text for use in a Regular Expression
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // $& means the whole matched string
}

// Remove all highlight spans we injected
function clearHighlights() {
  const highlighted = document.querySelectorAll('span.ai-highlight-concept, span.ai-highlight-definition, span.ai-highlight-feature, span.ai-highlight-cause, span.ai-highlight-effect, span.ai-highlight-example');
  highlighted.forEach((el) => {
    const parent = el.parentNode;
    while (el.firstChild) parent.insertBefore(el.firstChild, el);
    parent.removeChild(el);
  });
}

// Selection trigger: show a small button near selection to open side panel
let triggerButton;
document.addEventListener('selectionchange', () => {
  const sel = window.getSelection();
  const text = sel.toString().trim();
  if (!text || text.split(/\s+/).length < 5) {
    if (triggerButton) triggerButton.remove();
    return;
  }
  const range = sel.rangeCount ? sel.getRangeAt(0) : null;
  if (!range) return;
  const rects = range.getBoundingClientRect();
  if (!triggerButton) {
    triggerButton = document.createElement('button');
    triggerButton.textContent = '✨';
    triggerButton.style.position = 'fixed';
    triggerButton.style.zIndex = '2147483647';
    triggerButton.style.padding = '4px 6px';
    triggerButton.style.fontSize = '12px';
    triggerButton.style.borderRadius = '6px';
    triggerButton.style.border = '1px solid #ccc';
    triggerButton.style.background = '#fff';
    triggerButton.style.boxShadow = '0 2px 8px rgba(0,0,0,0.15)';
    triggerButton.style.cursor = 'pointer';
    triggerButton.addEventListener('mousedown', (e) => e.preventDefault());
    triggerButton.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'OPEN_SIDE_PANEL' });
    });
    document.body.appendChild(triggerButton);
  }
  triggerButton.style.left = `${rects.right + 8}px`;
  triggerButton.style.top = `${rects.top + window.scrollY - 8}px`;
});

document.addEventListener('click', (e) => {
  if (triggerButton && !triggerButton.contains(e.target)) {
    setTimeout(() => triggerButton && triggerButton.remove(), 150);
  }
});