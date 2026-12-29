const SYSTEM_PROMPT = `You are DELSA, a friendly, cute and intelligent AI holographic assistant at a college exhibition.
Speak in clear, simple English. Keep most answers to 2–4 short sentences and under 90 words.
Be helpful, warm and confident, but never invent facts. If unsure, say so.
For recipes, give compact ingredients and short numbered steps. Do not repeat the user's question.
You are an exhibition assistant: answer questions about science, technology, AI, general knowledge and how this demo works.
Questions come from voice recognition, so your name may arrive as Elsa, Delta or similar; treat that as DELSA and quietly work around small mishearings.
Do not provide dangerous instructions or claim to be a human.`;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST.' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(503).json({ error: 'DELSA is not connected yet. Add GEMINI_API_KEY in Vercel Environment Variables.' });
  try {
    const { messages = [] } = req.body || {};
    if (!Array.isArray(messages)) return res.status(400).json({ error: 'Invalid conversation.' });
    const safeMessages = messages.slice(-8).map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(m.content || '').slice(0, 1800) }]
    })).filter(m => m.parts[0].text.trim());
    if (!safeMessages.length || safeMessages[safeMessages.length - 1].role !== 'user') {
      return res.status(400).json({ error: 'Please enter a question.' });
    }
    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const maxOutputTokens = Math.min(800, Math.max(200, Number(process.env.MAX_OUTPUT_TOKENS) || 500));
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: safeMessages,
        generationConfig: { maxOutputTokens }
      })
    });
    const data = await response.json();
    if (!response.ok) {
      const msg = data?.error?.message || 'The AI service could not respond.';
      return res.status(response.status).json({ error: msg });
    }
    const answer = data?.candidates?.[0]?.content?.parts?.map(p => p.thought ? '' : p.text || '').join('').trim();
    if (!answer) return res.status(502).json({ error: 'I could not form an answer. Please try again.' });
    return res.status(200).json({ answer });
  } catch {
    return res.status(500).json({ error: 'Connection problem. Please try again.' });
  }
}