// Background service worker for TruthGuard extension
chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    // Set default settings on first install
    chrome.storage.sync.set({
      autoAnalyze: false,
      highlightText: true,
      apiKey: ''
    });
  }
});

// Handle tab updates for auto-analysis
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url && !tab.url.startsWith('chrome://')) {
    const settings = await chrome.storage.sync.get(['autoAnalyze', 'apiKey']);
    
    if (settings.autoAnalyze && settings.apiKey) {
      // Auto-analyze the page
      try {
        await chrome.scripting.executeScript({
          target: { tabId },
          func: () => {
            console.log('TruthGuard: Auto-analyzing page...');
          }
        });
      } catch (error) {
        console.error('TruthGuard auto-analysis error:', error);
      }
    }
  }
});

// Message handling for communication between popup and content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'analyzeText') {
    // Handle text analysis requests
    console.log('TruthGuard: Received text analysis request');
    sendResponse({ success: true });
  } else if (request.action === 'highlightText') {
    // Handle text highlighting requests
    console.log('TruthGuard: Received highlight request');
    sendResponse({ success: true });
  }
  
  return true; // Keep the message channel open for async responses
});

// Handle extension icon clicks
chrome.action.onClicked.addListener(async (tab) => {
  // This will be handled by the popup, but we can add additional logic here if needed
  console.log('TruthGuard: Extension icon clicked');
});

// Monitor for suspicious URL patterns (optional future feature)
chrome.tabs.onActivated.addListener(async (activeInfo) => {
  const tab = await chrome.tabs.get(activeInfo.tabId);
  
  // Could implement URL reputation checking here
  if (tab.url && !tab.url.startsWith('chrome://')) {
    console.log('TruthGuard: Monitoring tab:', tab.url);
  }
});

// Cleanup function for removed tabs
chrome.tabs.onRemoved.addListener((tabId, removeInfo) => {
  // Clean up any tab-specific data
  console.log('TruthGuard: Tab removed:', tabId);
});