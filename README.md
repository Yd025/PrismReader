# PrismReader

A Chrome extension that uses AI to semantically analyze and highlight research papers and academic texts. Automatically identifies and color-codes different types of content to help researchers understand complex materials.

## Features

- **AI-Powered Analysis**: Uses Chrome's built-in Language Model API
- **Semantic Highlighting**: Identifies concepts, definitions, features, causes, effects, and examples
- **Customizable Colors**: Full control over highlight colors with presets
- **Accessibility**: Includes dyslexia-friendly and high-contrast schemes
- **Smart Trigger**: Automatic button appears when selecting text

## How to Use

1. Select text on any webpage
2. Click "Analyze & Highlight" in the side panel
3. Review AI-generated highlights
4. Customize colors as needed
5. Clear highlights when done

## Installation

1. Clone this repository
2. Open Chrome and go to `chrome://extensions/`
3. Enable "Developer mode"
4. Click "Load unpacked" and select the project folder
5. Pin the extension to your toolbar

## Requirements

- Chrome browser with Language Model API support
- Enable Chrome flags for AI features (if needed)

## Technical Details

- Chrome Extension Manifest V3
- Uses Chrome's native Language Model API (no external API keys)
- Side panel interface
- Content script injection
- Local storage for preferences
