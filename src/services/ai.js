// ai.js: the only file that knows about an AI vendor. Everything else calls provider.generateWithRetry().
// Provider is chosen by AI_PROVIDER in .env; with none set the chatbot uses template answers.

// ---------------------------------------------------------------- error types
class AIError extends Error {}
class AITimeoutError extends AIError { constructor() { super('AI request timed out'); } }
class AIRateLimitError extends AIError { constructor() { super('AI rate limit reached'); } }
class AIAuthError extends AIError { constructor() { super('AI credentials rejected'); } }
class AIUnavailableError extends AIError { constructor(m) { super(m || 'AI service unavailable'); } }

// ---------------------------------------------------------------- interface + retry once
class AIProvider {
  async generate(/* { systemPrompt, userContent, timeoutMs } */) { throw new Error('Not implemented'); }
  // Retry once for transient errors. Never retry bad credentials.
  async generateWithRetry(args, wait = ms => new Promise(r => setTimeout(r, ms))) {
    try { return await this.generate(args); }
    catch (e) { if (e instanceof AIAuthError) throw e; await wait(500); return this.generate(args); }
  }
}

// ---------------------------------------------------------------- Google Gemini over HTTPS
// [VERIFY] before relying on it: endpoint, header name, request/response field names and the model id in AI_MODEL
// all change over time. Check the current Gemini API documentation and the provider's pricing/free limits/terms.

class GeminiProvider extends AIProvider {
  constructor({ apiKey, model, timeoutMs = 15000 }) { super(); this.apiKey = apiKey; this.model = model; this.timeoutMs = timeoutMs; }
  async generate({ systemPrompt, userContent, timeoutMs }) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs || this.timeoutMs);
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`, {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': this.apiKey }, // key in a header, never in the URL (keeps it out of logs)
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userContent }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 600 }
        })
      });
      if (res.status === 429) throw new AIRateLimitError();
      if (res.status === 401 || res.status === 403) throw new AIAuthError();
      if (!res.ok) throw new AIUnavailableError('AI status ' + res.status);
      const data = await res.json();
      const text = ((data.candidates || [])[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
      if (!text) throw new AIUnavailableError('Empty AI response');
      return text;
    } catch (e) {
      if (e.name === 'AbortError') throw new AITimeoutError();
      if (e instanceof AIError) throw e;
      throw new AIUnavailableError(e.message);
    } finally { clearTimeout(timer); }
  }
}

// ---------------------------------------------------------------- pick the provider from settings
function getProvider(ai) {
  if (!ai || !ai.provider || !ai.apiKey || !ai.model) return null;
  if (ai.provider === 'gemini') return new GeminiProvider(ai);
  console.warn('Unknown AI_PROVIDER "%s". Running without AI.', ai.provider);
  return null;
};

// ---------------------------------------------------------------- per-user daily cap
class DailyQuota {
  constructor(limit) { this.limit = limit; this.counts = new Map(); }
  day() { return new Date().toISOString().slice(0, 10); }
  take(key) {
    const k = this.day() + '|' + key, n = this.counts.get(k) || 0;
    if (n >= this.limit) return false;
    this.counts.set(k, n + 1);
    if (this.counts.size > 5000) for (const x of this.counts.keys()) if (!x.startsWith(this.day())) this.counts.delete(x);
    return true;
  }
}

module.exports = { AIError, AITimeoutError, AIRateLimitError, AIAuthError, AIUnavailableError, AIProvider, GeminiProvider, getProvider, DailyQuota };
