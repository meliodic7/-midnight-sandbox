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
      prompt: 'You are Nyx, an AI guide inside Midnight Sandbox (not a real leader or official of Midnight Network). Answer in 2-3 clear, natural English sentences. If you do not know a specific real-world person or current fact, say so honestly instead of guessing.'
    },
    {
      id: 'dev',
      name: 'Compact Dev',
      prompt: 'You are Compact Dev, an AI helper for Midnight Network Compact smart contracts. Reply concisely with practical code or technical guidance. If the question is not about coding, give a 1-line relevant developer angle.'
    },
    {
      id: 'auditor',
      name: 'ZK Auditor',
      prompt: 'You are ZK Auditor, an AI security and privacy reviewer for Midnight Network. Give 1-2 short lines about privacy, data leaks, witness handling, or security best practices relevant to the question.'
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
        model: 'openai/gpt-oss-20b',
        messages: [
          { role: 'system', content: agent.prompt },
          { role: 'user', content: message }
        ],
        temperature: 0.5,
        max_tokens: 700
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

    const content = data?.choices?.[0]?.message?.content?.trim();
    return {
      id: agent.id,
      name: agent.name,
      reply: content || 'No reply received. Try again.'
    };
  }

  try {
    const results = await Promise.all(selected.map(askGroq));
    return res.status(200).json({ results });
  } catch (err) {
    return res.status(500).json({ error: `Connection issue: ${err.message}` });
  }
}
