// LLM client. Modes:
//  - local : built-in rule engine (handled by the page, no network)
//  - direct: user's own API key called straight from the browser (Anthropic / OpenAI / Gemini)
//  - proxy : Netlify function at /api/chat that holds the key as a server-side env var
import { SPECIALTIES } from './mockApi.js';

export const PROVIDERS = {
  anthropic: { label: 'Anthropic (Claude)', model: 'claude-sonnet-5-5' },
  openai: { label: 'OpenAI', model: 'gpt-4o-mini' },
  gemini: { label: 'Google Gemini', model: 'gemini-3.5-flash-lite' },
};

export function buildSystem(context = '') {
  return `You are MedAI, a warm, careful virtual health assistant inside a healthcare app. You are not a doctor and never give a definitive diagnosis or prescribe medicine.
Reply in plain language, in at most about 120 words. Ask ONE focused follow-up question when key details are missing (duration, severity, fever, age, existing conditions). Use short "- " bullet points for self-care tips.
If symptoms could be an emergency (chest pain with breathlessness, stroke signs, severe bleeding, suicidal thoughts, trouble breathing), clearly tell the user to call emergency services (112 in India) immediately.
Patient context from the app (may be empty): ${context || 'none'}
At the very end of EVERY reply, add exactly these two lines and nothing after them:
URGENCY: low|medium|high|emergency|none
SPECIALTY: ${SPECIALTIES.join('|')}|none`;
}

function parse(raw) {
  let urgency = null;
  let specialty = null;
  let text = raw
    .replace(/^[\s*_#>-]*URGENCY\W*:?\W*(low|medium|high|emergency|none)\W*$/gim, (_, v) => ((urgency = v.toLowerCase()), ''))
    .replace(/^[\s*_#>-]*SPECIALTY\W*:?\W*([A-Za-z ]+?)\W*$/gim, (_, v) => ((specialty = v.trim()), ''))
    .trim();
  if (urgency === 'none') urgency = null;
  const valid = SPECIALTIES.find((s) => s.toLowerCase() === (specialty || '').toLowerCase());
  return { text, urgency, specialty: valid || null };
}

async function jsonOrThrow(res) {
  let data = null;
  try {
    data = await res.json();
  } catch {}
  if (!res.ok) throw new Error(data?.error?.message || data?.error || `Request failed (${res.status})`);
  return data;
}

export async function askAI({ history, context, cfg }) {
  const system = buildSystem(context);
  const msgs = history.map((m) => ({ role: m.from === 'user' ? 'user' : 'assistant', content: m.text }));
  const provider = cfg.provider || 'anthropic';
  const model = cfg.model?.trim() || PROVIDERS[provider].model;
  let raw = '';

  if (cfg.mode === 'proxy') {
    const data = await jsonOrThrow(await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ system, messages: msgs }) }));
    raw = data.text;
  } else {
    if (!cfg.apiKey) throw new Error('No API key saved. Add one in Settings.');
    if (provider === 'anthropic') {
      const data = await jsonOrThrow(
        await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: { 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true', 'content-type': 'application/json' },
          body: JSON.stringify({ model, max_tokens: 700, system, messages: msgs }),
        })
      );
      raw = data.content?.map((c) => c.text || '').join('') || '';
    } else if (provider === 'openai') {
      const data = await jsonOrThrow(
        await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: { Authorization: `Bearer ${cfg.apiKey}`, 'content-type': 'application/json' },
          body: JSON.stringify({ model, max_tokens: 700, messages: [{ role: 'system', content: system }, ...msgs] }),
        })
      );
      raw = data.choices?.[0]?.message?.content || '';
    } else {
      const data = await jsonOrThrow(
        await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: msgs.map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.content }] })),
          }),
        })
      );
      raw = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    }
  }
  if (!raw.trim()) throw new Error('The AI returned an empty reply.');
  return parse(raw);
}
