# TruthGuard - Misinformation Detector Browser Extension

A powerful browser extension that analyzes web pages for potential misinformation using Google's Gemini AI API.

## Features

- **Real-time Analysis**: Analyze any webpage for potential misinformation with a single click
- **AI-Powered Detection**: Uses Google's Gemini AI to identify suspicious content
- **Visual Highlighting**: Highlights potentially misleading text directly on the webpage
- **Trust Score**: Provides an overall trustworthiness score for the analyzed content
- **Detailed Findings**: Shows specific issues with explanations and severity levels
- **Beautiful UI**: Dark-themed interface with animated background and glass morphism design

## Installation

### Development Setup

1. Clone or download this extension
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the extension directory
5. The TruthGuard extension should now appear in your extensions list

### Getting Your Gemini API Key

1. Visit [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Sign in with your Google account
3. Create a new API key
4. Copy the API key to your clipboard
5. Open the TruthGuard extension popup
6. Paste your API key in the settings section
7. Click "Save"

## How to Use

1. **Setup**: Enter your Gemini API key in the extension settings
2. **Analyze**: Click the "Analyze Page" button while viewing any webpage
3. **Review**: Check the trust score and detailed findings
4. **Highlight**: Enable text highlighting to see suspicious content marked on the page

## Features Overview

### Analysis Features
- **Trust Score**: 0-100 score indicating content reliability
- **Claim Verification**: Counts of verified vs. suspicious claims
- **Detailed Findings**: Specific issues with severity levels (High, Medium, Low)
- **Content Highlighting**: Visual indicators on potentially misleading text

### Settings
- **Auto-analyze**: Automatically analyze new pages (when enabled)
- **Text Highlighting**: Show/hide suspicious text highlights
- **API Key Management**: Secure storage of your Gemini API key

## Technical Details

- **Manifest Version**: 3 (latest Chrome extension standard)
- **API Integration**: Google Gemini AI for content analysis
- **Content Analysis**: Extracts and analyzes main page content
- **Text Processing**: Smart extraction ignoring navigation, ads, and boilerplate
- **Security**: API keys stored securely using Chrome's storage API

## Privacy & Security

- Your API key is stored locally in your browser
- Text analysis is sent to Google's Gemini API for processing
- No personal data is collected or stored by the extension
- Analysis results are not saved or transmitted anywhere

## Browser Compatibility

- Chrome (Primary support)
- Edge (Chromium-based)
- Other Chromium-based browsers

## Support

For issues or feature requests, please ensure you have:
- A valid Gemini API key
- Enabled the extension on the page you're trying to analyze
- Sufficient page content (text) for meaningful analysis

## Disclaimer

This extension is a tool to help identify potentially misleading content. It should not be considered the final authority on information accuracy. Always verify important information through multiple reliable sources.