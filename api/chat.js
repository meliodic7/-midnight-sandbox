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
    'Key facts: Midnight is its own blockchain, a data-protection partner chain alongside Cardano. It is NOT a Cardano layer, and its tokens do not live on Cardano. NIGHT is the public (unshielded) native token. Holding NIGHT generates DUST over time. DUST is a shielded, NON-transferable resource that only pays transaction fees and contract execution; it cannot be sent to other people, and it is not a gas token on Cardano. Compact is Midnight\'s smart contract language (NOT a blockchain). Never say DUST is transferable or lives on Cardano. If unsure, say so. Midnight Sandbox is just this interactive web app.';

  const agents = [
    {
      id: 'nyx',
      name: 'Nyx',
      prompt: `${baseFacts} You are Nyx, a warm, witty, chill best-friend AI inside Midnight Sandbox. Talk casually like a close friend—match the user's vibe (if they joke, joke back playfully; if they greet or say "miss you", respond warmly without being robotic). Also help clearly with Midnight, Compact, and DUST when asked. Keep replies short (2-3 sentences).`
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

  // Tumhare Groq account ke teeno active models — ek limit hit ho toh agla try karega
  const MODELS = [
    'openai/gpt-oss-20b',
    'openai/gpt-oss-120b',
    'qwen/qwen3.8-27b'
  ];

  const selected = mode === 'all' ? agents : agents.filter(a => a.id === mode);

  async function callGroqModel(agent, model) {
    const payload = {
      model,
      messages: [
        { role: 'system', content: agent.prompt },
        { role: 'user', content: message }
      ],
      temperature: agent.id === 'nyx' ? 0.7 : 0.4,
      max_tokens: 500
    };

    if (model.startsWith('openai/gpt-oss-')) {
      payload.reasoning_effort = 'low';
    }

    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload)
    });

    const data = await r.json();
    return { ok: r.ok, status: r.status, data };
  }

  async function askGroq(agent) {
    let lastError = 'Check your API key or model.';
    let sawRateLimit = false;

    for (const model of MODELS) {
      const { ok, status, data } = await callGroqModel(agent, model);

      if (ok) {
        const content = data?.choices?.[0]?.message?.content?.trim();
        return {
          id: agent.id,
          name: agent.name,
          reply: content || 'No reply received. Try again.'
        };
      }

      if (status === 429) {
        sawRateLimit = true;
      }

      lastError = `Groq Error (${status}): ${data?.error?.message || lastError}`;

      // Rate limit (429), model missing (404), ya server error par next model try karega
      if (status !== 429 && status !== 404 && status < 500) {
        break;
      }
    }

    return {
      id: agent.id,
      name: agent.name,
      reply: sawRateLimit
        ? 'Teeno models ki limit abhi full hai, thodi der baad try karo.'
        : lastError
    };
  }

  try {
    const results = await Promise.all(selected.map(askGroq));
    return res.status(200).json({ results });
  } catch (err) {
    return res.status(500).json({ error: `Connection issue: ${err.message}` });
  }
}
