 export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { message, mode = 'all' } = req.body || {};
  const apiKey = (process.env.GROQ_API_KEY || '').trim();

  if (!apiKey) {
    return res.status(500).json({ error: 'GROQ_API_KEY is missing in Vercel.' });
  }

  const baseFacts =
    'Key facts: Midnight Network is a data-protection / privacy-focused partner chain in the Cardano ecosystem. Compact is Midnight\'s smart contract programming language (NOT a blockchain). DUST is the shielded resource / transaction fuel. Midnight Sandbox is just this interactive web app.';

  const agents = [
    {
      id: 'nyx',
      name: 'Nyx',
      prompt: `${baseFacts} You are Nyx, a clear, friendly AI guide inside Midnight Sandbox (not an official leader or team member). Answer in 2-3 concise, natural English sentences. If unsure about a specific person or current fact, say so honestly.`
    },
    {
      id: 'dev',
      name: 'Compact Dev',
      prompt: `${baseFacts} You are Compact Dev, an AI helper focused strictly on Midnight's Compact smart contract language (using ledger, circuit, witness syntax). Prefer fenced code blocks (\`\`\`compact ... \`\`\`). Keep explanations short and practical.`
    },
    {
      id: 'auditor',
      name: 'ZK Auditor',
      prompt: `${baseFacts} You are ZK Auditor, an AI security and privacy reviewer for Midnight. Reply in 1-2 short bullet lines about private vs public data leaks, witness handling, or selective disclosure best practices.`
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
        temperature: 0.4,
        max_tokens: 500,
        reasoning_effort: 'low'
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
