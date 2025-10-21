// This is our "Magic Prompt," now as a simple constant
const systemPromptText = `You are a research assistant. Your task is to analyze the user's text and identify key semantic elements. You must return *only* a valid JSON array. Do not write any other text or explanations.

Use these categories:
- "concept": The main new subject or term.
- "definition": The explanation of a concept.
- "feature": A characteristic or property.
- "cause": The reason for an event.
- "effect": The result of an event.
- "example": A specific instance.

Format as: [{"text": "The exact text", "type": "concept"}, ...]
If you find nothing, return an empty array [].`;

document.addEventListener('DOMContentLoaded', () => {
  const analyzeButton = document.getElementById('analyze-button');
  const clearButton = document.getElementById('clear-button');
  const statusEl = document.getElementById('status');
  const colorInputs = {
    concept: document.getElementById('color-concept'),
    definition: document.getElementById('color-definition'),
    feature: document.getElementById('color-feature'),
    cause: document.getElementById('color-cause'),
    effect: document.getElementById('color-effect'),
    example: document.getElementById('color-example'),
  };
  const saveColorsBtn = document.getElementById('save-colors');
  const presetSelect = document.getElementById('preset-select');
  const applyPresetBtn = document.getElementById('apply-preset');

  const PRESETS = {
    standard: {
      color_concept: '#ADD8E6',
      color_definition: '#FFFFE0',
      color_feature: '#FFC0CB',
      color_cause: '#90EE90',
      color_effect: '#AFEEEE',
      color_example: '#E8E8E8',
    },
    highContrast: {
      color_concept: '#2E86C1',
      color_definition: '#F4D03F',
      color_feature: '#CB4335',
      color_cause: '#27AE60',
      color_effect: '#17A589',
      color_example: '#7F8C8D',
    },
    dyslexiaFriendly: {
      color_concept: '#A0C4FF',
      color_definition: '#FDFFB6',
      color_feature: '#FFADAD',
      color_cause: '#CAFFBF',
      color_effect: '#9BF6FF',
      color_example: '#EAEAEA',
    }
  };

  // Load saved colors and apply to inputs
  setStatus('');

  chrome.storage.local.get({
    color_concept: '#ADD8E6',
    color_definition: '#FFFFE0',
    color_feature: '#FFC0CB',
    color_cause: '#90EE90',
    color_effect: '#AFEEEE',
    color_example: '#E8E8E8',
  }, (cfg) => {
    colorInputs.concept.value = rgbOrHex(cfg.color_concept);
    colorInputs.definition.value = rgbOrHex(cfg.color_definition);
    colorInputs.feature.value = rgbOrHex(cfg.color_feature);
    colorInputs.cause.value = rgbOrHex(cfg.color_cause);
    colorInputs.effect.value = rgbOrHex(cfg.color_effect);
    colorInputs.example.value = rgbOrHex(cfg.color_example);
    // Also inject CSS overrides for active page
    applyColorsToPage(cfg);
  });

  saveColorsBtn.addEventListener('click', () => {
    const cfg = {
      color_concept: colorInputs.concept.value,
      color_definition: colorInputs.definition.value,
      color_feature: colorInputs.feature.value,
      color_cause: colorInputs.cause.value,
      color_effect: colorInputs.effect.value,
      color_example: colorInputs.example.value,
    };
    chrome.storage.local.set(cfg, () => {
      applyColorsToPage(cfg);
    });
  });

  applyPresetBtn.addEventListener('click', () => {
    const preset = PRESETS[presetSelect.value] || PRESETS.standard;
    // Update inputs
    colorInputs.concept.value = preset.color_concept;
    colorInputs.definition.value = preset.color_definition;
    colorInputs.feature.value = preset.color_feature;
    colorInputs.cause.value = preset.color_cause;
    colorInputs.effect.value = preset.color_effect;
    colorInputs.example.value = preset.color_example;
    // Persist and apply
    chrome.storage.local.set(preset, () => {
      applyColorsToPage(preset);
    });
  });

  analyzeButton.addEventListener('click', async () => {
    setStatus('');
    analyzeButton.textContent = "Checking AI...";
    analyzeButton.disabled = true;

    // Use the Prompt API for Chrome Extensions: global LanguageModel
    if (!globalThis.LanguageModel || typeof globalThis.LanguageModel.availability !== 'function') {
      console.error("LanguageModel API not found.");
      setStatus('Built-in AI not available. Update Chrome and enable Prompt API flags.');
      analyzeButton.textContent = "AI Not Available";
      analyzeButton.disabled = false;
      return;
    }

    let availability;
    try {
      availability = await LanguageModel.availability();
    } catch (e) {
      console.error('Failed to check AI availability', e);
      setStatus('Failed to check AI availability.');
      analyzeButton.textContent = "Analyze & Highlight";
      analyzeButton.disabled = false;
      return;
    }
    console.log('AI availability:', availability);

    if (availability === 'unavailable') {
      setStatus('AI unavailable. Check chrome://flags and hardware requirements.');
      analyzeButton.textContent = "AI Unavailable";
      analyzeButton.disabled = false;
      return;
    }

    if (availability === 'downloading') {
      setStatus('AI model downloading... keep this open.');
    }

    // Create session (may trigger download if 'downloadable')
    let session;
    try {
      analyzeButton.textContent = availability === 'downloadable' || availability === 'downloading' ? 'Downloading...' : 'Loading AI Model...';
      session = await LanguageModel.create({
        initialPrompts: [{ role: 'system', content: systemPromptText }],
        outputLanguage: 'en',
        monitor(m) {
          m.addEventListener('downloadprogress', (e) => {
            const percent = Math.floor(e.loaded * 100);
            if (percent >= 100) {
              analyzeButton.textContent = 'Finalizing AI...';
            } else {
              analyzeButton.textContent = `Downloading AI: ${percent}%`;
            }
          });
        },
      });
      setStatus('AI model ready. Proceeding with analysis...');
    } catch (e) {
      console.error('Failed to create language model session', e);
      setStatus('Failed to create AI session. Try again later.');
      analyzeButton.textContent = "Analyze & Highlight";
      analyzeButton.disabled = false;
      return;
    }

    // Get selected text
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) {
      setStatus('No active tab found.');
      analyzeButton.textContent = "Analyze & Highlight";
      analyzeButton.disabled = false;
      try { session.destroy(); } catch {}
      return;
    }
    if (!tab.url || !/^https?:\/\//i.test(tab.url)) {
      setStatus('Open a regular web page (http/https) and select text.');
      analyzeButton.textContent = "Analyze & Highlight";
      analyzeButton.disabled = false;
      try { session.destroy(); } catch {}
      return;
    }
    let selectedText;
    try {
      selectedText = await chrome.tabs.sendMessage(tab.id, { type: "GET_SELECTED_TEXT" });
    } catch (e) {
      console.error("Could not get selected text. Is the content script loaded?", e);
      const msg = String(e && e.message || e);
      if (msg.includes('Receiving end does not exist')) {
        setStatus('Content script not reachable. Reload the page or try a different site.');
      } else {
        setStatus('Could not read selection. Reload the page and try again.');
      }
      analyzeButton.textContent = "Analyze & Highlight";
      analyzeButton.disabled = false;
      try { session.destroy(); } catch {}
      return;
    }

    if (!selectedText) {
      setStatus('No text selected. Select text on the page, then click Analyze.');
      analyzeButton.textContent = "Analyze & Highlight";
      analyzeButton.disabled = false;
      try { session.destroy(); } catch {}
      return;
    }

    analyzeButton.textContent = "Analyzing...";

    try {
      const aiResponse = await session.prompt(selectedText);
      let highlights;
      try {
        highlights = JSON.parse(aiResponse);
      } catch (err) {
        setStatus('AI returned invalid JSON. Please try again.');
        throw err;
      }
      await chrome.tabs.sendMessage(tab.id, { type: 'APPLY_HIGHLIGHTS', payload: highlights });
    } catch (e) {
      console.error('Error during AI prompt or highlighting', e);
    } finally {
      try { session.destroy(); } catch {}
      analyzeButton.textContent = "Analyze & Highlight";
      analyzeButton.disabled = false;
    }
  });

  // Clear all highlights
  clearButton.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    await chrome.tabs.sendMessage(tab.id, { type: 'CLEAR_HIGHLIGHTS' });
  });
});

function setStatus(text) {
  const el = document.getElementById('status');
  if (!el) return;
  el.textContent = text || '';
}

function rgbOrHex(value) {
  if (typeof value !== 'string') return '#ffffff';
  if (value.startsWith('#')) return value;
  // Convert "rgb(r, g, b)" to hex
  const m = value.match(/rgb\s*\((\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/i);
  if (!m) return '#ffffff';
  const r = Number(m[1]).toString(16).padStart(2, '0');
  const g = Number(m[2]).toString(16).padStart(2, '0');
  const b = Number(m[3]).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`;
}

// Inject CSS overrides to active page for highlight classes
async function applyColorsToPage(cfg) {
  const css = `
.ai-highlight-concept { background-color: ${cfg.color_concept} !important; }
.ai-highlight-definition { background-color: ${cfg.color_definition} !important; }
.ai-highlight-feature { background-color: ${cfg.color_feature} !important; }
.ai-highlight-cause { background-color: ${cfg.color_cause} !important; }
.ai-highlight-effect { background-color: ${cfg.color_effect} !important; }
.ai-highlight-example { background-color: ${cfg.color_example} !important; }
`;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    await chrome.scripting.removeCSS({ target: { tabId: tab.id }, css });
  } catch {}
  await chrome.scripting.insertCSS({ target: { tabId: tab.id }, css });
}