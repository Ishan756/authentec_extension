class TruthGuardPopup {
  constructor() {
    this.apiKey = '';
    this.currentTab = null;
    this.init();
  }

  async init() {
    await this.loadSettings();
    this.setupEventListeners();
    this.updateUI();
    await this.getCurrentTab();
  }

  async loadSettings() {
    const result = await chrome.storage.sync.get(['apiKey', 'autoAnalyze', 'highlightText']);
    this.apiKey = result.apiKey || '';
    
    document.getElementById('apiKey').value = this.apiKey;
    document.getElementById('autoAnalyze').checked = result.autoAnalyze || false;
    document.getElementById('highlightText').checked = result.highlightText !== false;
    
    this.updateApiStatus();
  }

  setupEventListeners() {
    document.getElementById('analyzeBtn').addEventListener('click', () => this.analyzePage());
    document.getElementById('saveApiKey').addEventListener('click', () => this.saveApiKey());
    document.getElementById('autoAnalyze').addEventListener('change', (e) => this.saveSetting('autoAnalyze', e.target.checked));
    document.getElementById('highlightText').addEventListener('change', (e) => this.saveSetting('highlightText', e.target.checked));
  }

  async getCurrentTab() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    this.currentTab = tab;
  }

  updateApiStatus() {
    const statusElement = document.getElementById('apiStatus');
    const indicator = statusElement.querySelector('.status-indicator');
    const text = statusElement.querySelector('span');

    if (this.apiKey) {
      indicator.style.background = '#10b981';
      text.textContent = 'Ready';
    } else {
      indicator.style.background = '#f59e0b';
      text.textContent = 'API Key Required';
    }
  }

  async saveApiKey() {
    const apiKeyInput = document.getElementById('apiKey');
    const newApiKey = apiKeyInput.value.trim();
    
    if (newApiKey) {
      this.apiKey = newApiKey;
      await chrome.storage.sync.set({ apiKey: this.apiKey });
      this.updateApiStatus();
      this.showToast('API key saved successfully');
    }
  }

  async saveSetting(key, value) {
    await chrome.storage.sync.set({ [key]: value });
  }

  async analyzePage() {
    if (!this.apiKey) {
      this.showToast('Please enter your Gemini API key first', 'error');
      return;
    }

    if (!this.currentTab) {
      this.showToast('Unable to access current tab', 'error');
      return;
    }

    try {
      this.showLoading(true);
      
      // Request text from content script
      const pageText = await new Promise((resolve) => {
        chrome.tabs.sendMessage(
          this.currentTab.id,
          { action: 'extractText' },
          (response) => {
            resolve(response && response.text ? response.text : '');
          }
        );
      });

      console.log('[TruthGuard DEBUG]: Extracted page text:', pageText);

      if (!pageText || pageText.length < 1) {
        this.showToast('Not enough text content to analyze', 'warning');
        this.showLoading(false);
        return;
      }

      // Analyze the text using Gemini API
      const analysis = await this.analyzeWithGemini(pageText);
      this.displayResults(analysis);
      
      // Highlight suspicious text if enabled
      const highlightEnabled = document.getElementById('highlightText').checked;
      if (highlightEnabled && analysis.suspiciousSegments?.length > 0) {
        await chrome.scripting.executeScript({
          target: { tabId: this.currentTab.id },
          func: this.highlightText,
          args: [analysis.suspiciousSegments]
        });
      }

    } catch (error) {
      console.error('Analysis error:', error);
      this.showToast('Analysis failed. Please try again.', 'error');
    } finally {
      this.showLoading(false);
    }
  }

  extractPageText() {
  // No longer used. Extraction is now handled by the content script.
  return '';
  }

  async analyzeWithGemini(text) {
    const prompt = `Analyze the following text for potential misinformation, false claims, or misleading information.\n\nFor each suspicious or false statement, provide a corrected version or the accurate information, if possible.\n\nPlease provide:\n1. A trust score from 0-100 (where 100 is completely trustworthy)\n2. Number of verified factual claims\n3. Number of suspicious or potentially false statements\n4. Specific findings with severity levels (high, medium, low)\n5. Brief explanations for each finding\n6. For each finding, if it is misinformation, provide a 'correction' field with the correct information.\n\nReturn your analysis in JSON format with this structure:\n{\n  "trustScore": number,\n  "verifiedClaims": number,\n  "suspiciousContent": number,\n  "findings": [\n    {\n      "text": "suspicious text segment",\n      "severity": "high|medium|low",\n      "reason": "explanation of why this is suspicious",\n      "type": "misinformation|bias|unverified|misleading",\n      "correction": "corrected or factual information (if applicable)"\n    }\n  ],\n  "suspiciousSegments": ["text segment 1", "text segment 2"]\n}\n\nText to analyze:\n${text}`;

    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-goog-api-key': this.apiKey,
        },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: prompt }]
          }]
        })
      }
    );

    if (!response.ok) {
      throw new Error(`API request failed: ${response.status}`);
    }

    const data = await response.json();
    const analysisText = data.candidates[0].content.parts[0].text;
    // Extract JSON from the response
    const jsonMatch = analysisText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Invalid API response format');
    }

    return JSON.parse(jsonMatch[0]);
  }

  displayResults(analysis) {
    document.getElementById('emptyState').style.display = 'none';
    document.getElementById('results').style.display = 'block';

    // Update trust score
    let trustScore = Math.max(0, Math.min(100, analysis.trustScore || 0));
    if (trustScore > 90) trustScore = 100;
    document.getElementById('scoreValue').textContent = trustScore;
    document.getElementById('verifiedClaims').textContent = analysis.verifiedClaims || 0;
    document.getElementById('suspiciousContent').textContent = analysis.suspiciousContent || 0;

    // Update score circle color and progress
    const scoreCircle = document.getElementById('trustScore');
    const scoreDeg = (trustScore / 100) * 360;
    scoreCircle.style.setProperty('--score-deg', `${scoreDeg}deg`);
    
    const scoreValue = document.getElementById('scoreValue');
    if (trustScore >= 80) {
      scoreValue.style.color = '#10b981'; // Green
    } else if (trustScore >= 60) {
      scoreValue.style.color = '#fbbf24'; // Yellow
    } else {
      scoreValue.style.color = '#f87171'; // Red
    }

    // Display findings
    const findingsContainer = document.getElementById('findings');
    findingsContainer.innerHTML = '';

    if (analysis.findings && analysis.findings.length > 0) {
      analysis.findings.forEach(finding => {
        const findingElement = document.createElement('div');
        findingElement.className = 'finding-item glass-card';
        let correctionHtml = '';
        if (finding.correction && finding.correction.trim().length > 0) {
          correctionHtml = `<div class="finding-correction"><strong>Correction:</strong> ${finding.correction}</div>`;
        }
        findingElement.innerHTML = `
          <div class="finding-header">
            <span class="severity-badge severity-${finding.severity}">
              ${finding.severity.toUpperCase()}
            </span>
            <span class="finding-type">${finding.type || 'General'}</span>
          </div>
          <div class="finding-text">
            <strong>Text:</strong> "${finding.text}"<br>
            <strong>Issue:</strong> ${finding.reason}
            ${correctionHtml}
          </div>
        `;
        findingsContainer.appendChild(findingElement);
      });
    } else {
      findingsContainer.innerHTML = '<p style="color: var(--muted-foreground); text-align: center; padding: 20px;">No specific issues found in the analyzed content.</p>';
    }
  }

  highlightText(suspiciousSegments) {
    if (!suspiciousSegments || suspiciousSegments.length === 0) return;

    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
      null,
      false
    );

    const textNodes = [];
    let node;
    while (node = walker.nextNode()) {
      if (node.textContent.trim().length > 0) {
        textNodes.push(node);
      }
    }

    suspiciousSegments.forEach(segment => {
      if (segment.length < 10) return; // Skip very short segments
      
      textNodes.forEach(textNode => {
        const text = textNode.textContent;
        if (text.includes(segment)) {
          const parent = textNode.parentNode;
          if (parent && !parent.closest('.truthguard-highlight')) {
            const highlightedHTML = text.replace(
              new RegExp(segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'),
              `<span class="truthguard-highlight" style="background-color: rgba(239, 68, 68, 0.2); border-bottom: 2px solid #f87171; padding: 1px 2px; border-radius: 2px;">$&</span>`
            );
            parent.innerHTML = parent.innerHTML.replace(text, highlightedHTML);
          }
        }
      });
    });
  }

  showLoading(show) {
    document.getElementById('loading').style.display = show ? 'flex' : 'none';
    document.getElementById('results').style.display = show ? 'none' : 'block';
    document.getElementById('emptyState').style.display = show ? 'none' : 'block';
    
    const analyzeBtn = document.getElementById('analyzeBtn');
    analyzeBtn.disabled = show;
    analyzeBtn.innerHTML = show 
      ? '<div class="spinner" style="width: 16px; height: 16px; margin: 0;"></div>Analyzing...'
      : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>Analyze Page';
  }

  updateUI() {
    if (document.getElementById('results').style.display !== 'block') {
      document.getElementById('emptyState').style.display = 'block';
    }
  }

  showToast(message, type = 'info') {
    // Simple toast notification
    console.log(`[TruthGuard ${type.toUpperCase()}]: ${message}`);
  }
}

// Initialize the popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new TruthGuardPopup();
});