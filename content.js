// Content script for TruthGuard extension
class TruthGuardContent {
  constructor() {
    this.highlightedElements = [];
    this.observer = null;
    this.init();
  }

  init() {
    this.setupMessageListener();
    this.observePageChanges();
    console.log('TruthGuard content script loaded');
  }

  setupMessageListener() {
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      switch (request.action) {
        case 'extractText':
          sendResponse({ text: this.extractPageText() });
          break;
        case 'highlightSuspicious':
          this.highlightSuspiciousText(request.segments);
          sendResponse({ success: true });
          break;
        case 'clearHighlights':
          this.clearHighlights();
          sendResponse({ success: true });
          break;
      }
    });
  }

  observePageChanges() {
    // Monitor for dynamic content changes
    this.observer = new MutationObserver((mutations) => {
      let shouldReanalyze = false;
      
      mutations.forEach(mutation => {
        if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
          // Check if significant content was added
          mutation.addedNodes.forEach(node => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              const textContent = node.textContent || '';
              if (textContent.length > 100) {
                shouldReanalyze = true;
              }
            }
          });
        }
      });

      if (shouldReanalyze) {
        // Debounce reanalysis
        clearTimeout(this.reanalysisTimeout);
        this.reanalysisTimeout = setTimeout(() => {
          this.handleContentChange();
        }, 2000);
      }
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  async handleContentChange() {
    const settings = await chrome.storage.sync.get(['autoAnalyze']);
    if (settings.autoAnalyze) {
      console.log('TruthGuard: Content changed, triggering auto-analysis');
      // Could trigger popup analysis here
    }
  }

  extractPageText() {
    // Remove non-content elements
    const elementsToIgnore = [
      'script', 'style', 'nav', 'header', 'footer', 'aside',
      '.advertisement', '.ads', '.sidebar', '.menu'
    ];

    // Create a clone to avoid modifying the original page
    const clone = document.cloneNode(true);
    
    elementsToIgnore.forEach(selector => {
      const elements = clone.querySelectorAll(selector);
      elements.forEach(el => el.remove());
    });

    // Extract text from main content areas
    const contentSelectors = [
      'main',
      'article',
      '[role="main"]',
      '.content',
      '.post-content',
      '.entry-content',
      '.article-body',
      'body'
    ];

    let extractedText = '';
    
    for (const selector of contentSelectors) {
      const element = clone.querySelector(selector);
      if (element) {
        extractedText = this.cleanText(element.textContent || element.innerText || '');
        if (extractedText.length > 200) {
          break;
        }
      }
    }

    // Fallback to body if no specific content area found
    if (extractedText.length < 200) {
      extractedText = this.cleanText(document.body.textContent || document.body.innerText || '');
    }

    return extractedText.substring(0, 8000); // Limit for API
  }

  cleanText(text) {
    return text
      .replace(/\s+/g, ' ') // Normalize whitespace
      .replace(/\n\s*\n/g, '\n') // Remove multiple newlines
      .replace(/[^\w\s\.\!\?\,\;\:\-\'\"\(\)]/g, '') // Remove special characters
      .trim();
  }

  highlightSuspiciousText(suspiciousSegments) {
    if (!suspiciousSegments || suspiciousSegments.length === 0) return;

    this.clearHighlights(); // Clear existing highlights

    const treeWalker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: (node) => {
          // Skip text nodes in script, style, or already highlighted elements
          const parent = node.parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;
          
          const tagName = parent.tagName.toLowerCase();
          if (['script', 'style', 'noscript'].includes(tagName)) {
            return NodeFilter.FILTER_REJECT;
          }
          
          if (parent.closest('.truthguard-highlight')) {
            return NodeFilter.FILTER_REJECT;
          }
          
          return node.textContent.trim().length > 0 ? 
            NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        }
      }
    );

    const textNodes = [];
    let node;
    while (node = treeWalker.nextNode()) {
      textNodes.push(node);
    }

    // Sort segments by length (longest first) to avoid nested highlighting issues
    const sortedSegments = suspiciousSegments
      .filter(segment => segment && segment.length >= 10)
      .sort((a, b) => b.length - a.length);

    sortedSegments.forEach(segment => {
      const regex = new RegExp(
        segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'gi'
      );

      textNodes.forEach(textNode => {
        const originalText = textNode.textContent;
        if (regex.test(originalText) && !textNode.parentElement.closest('.truthguard-highlight')) {
          this.highlightTextNode(textNode, segment, regex);
        }
      });
    });
  }

  highlightTextNode(textNode, segment, regex) {
    const parent = textNode.parentElement;
    const originalText = textNode.textContent;
    
    // Create highlighted version
    const highlightedHTML = originalText.replace(regex, (match) => {
      return `<span class="truthguard-highlight" style="
        background: linear-gradient(135deg, rgba(239, 68, 68, 0.15), rgba(245, 158, 11, 0.15));
        border-bottom: 2px solid #f87171;
        padding: 2px 4px;
        border-radius: 3px;
        box-shadow: 0 2px 4px rgba(239, 68, 68, 0.1);
        cursor: help;
        transition: all 0.2s ease;
      " title="Potentially misleading content detected by TruthGuard">${match}</span>`;
    });

    if (highlightedHTML !== originalText) {
      // Create a temporary container
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = highlightedHTML;
      
      // Replace the text node with the highlighted content
      const fragment = document.createDocumentFragment();
      while (tempDiv.firstChild) {
        fragment.appendChild(tempDiv.firstChild);
      }
      
      parent.replaceChild(fragment, textNode);
      
      // Track highlighted elements for cleanup
      const highlights = parent.querySelectorAll('.truthguard-highlight');
      this.highlightedElements.push(...highlights);
      
      // Add hover effects
      highlights.forEach(highlight => {
        highlight.addEventListener('mouseenter', (e) => {
          e.target.style.background = 'linear-gradient(135deg, rgba(239, 68, 68, 0.25), rgba(245, 158, 11, 0.25))';
          e.target.style.transform = 'scale(1.02)';
        });
        
        highlight.addEventListener('mouseleave', (e) => {
          e.target.style.background = 'linear-gradient(135deg, rgba(239, 68, 68, 0.15), rgba(245, 158, 11, 0.15))';
          e.target.style.transform = 'scale(1)';
        });
      });
    }
  }

  clearHighlights() {
    // Remove all existing highlights
    const existingHighlights = document.querySelectorAll('.truthguard-highlight');
    existingHighlights.forEach(highlight => {
      const parent = highlight.parentElement;
      const textContent = highlight.textContent;
      const textNode = document.createTextNode(textContent);
      parent.replaceChild(textNode, highlight);
      
      // Normalize adjacent text nodes
      parent.normalize();
    });
    
    this.highlightedElements = [];
  }

  destroy() {
    if (this.observer) {
      this.observer.disconnect();
    }
    this.clearHighlights();
  }
}

// Initialize content script when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.truthGuardContent = new TruthGuardContent();
  });
} else {
  window.truthGuardContent = new TruthGuardContent();
}

// Cleanup when page is unloaded
window.addEventListener('beforeunload', () => {
  if (window.truthGuardContent) {
    window.truthGuardContent.destroy();
  }
});