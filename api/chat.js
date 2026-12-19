export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { message, mode = 'all' } = req.body || {};
  const apiKey = (process.env.GROQ_API_KEY || '').trim();

  if (!apiKey) {
    return res.status(500).json({ error: 'GROQ_API_KEY is missing in Vercel.' });
  }

  const agents = [
    {
      id: 'nyx',
      name: 'Nyx',
      prompt: 'You are Nyx, a chill Midnight Network friend. Reply in short, natural English. No robotic phrases. Explain concepts simply.'
    },
    {
      id: 'dev',
      name: 'Compact Dev',
      prompt: 'You are a concise Compact smart contract developer. Focus on code snippets, syntax, and practical implementation. Keep it short.'
    },
    {
      id: 'auditor',
      name: 'ZK Auditor',
      prompt: 'You are a security/privacy reviewer for Midnight. Point out public vs private data leaks, witness handling, or best practices in 1-2 short lines.'
    }
  ];

  const selected = mode === 'all' ? agents : agents.filter(a => a.id === mode);

  async function askGroq(agent) {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: agent.prompt },
          { role: 'user', content: message }
        ],
        temperature: 0.6,
        max_tokens: 220
      })
    });

    const data = await r.json();

    if (!r.ok) {
      return {
        id: agent.id,
        name: agent.name,
        reply: `Groq Error (${r.status}): ${data?.error?.message || 'Check your API key or model.'}`
      };
    }

    return {
      id: agent.id,
      name: agent.name,
      reply: data?.choices?.[0]?.message?.content?.trim() || 'No reply received. Try again.'
    };
  }

  try {
    const results = await Promise.all(selected.map(askGroq));
    return res.status(200).json({ results });
  } catch (err) {
    return res.status(500).json({ error: `Connection issue: ${err.message}` });
  }
}
