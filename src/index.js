// src/index.js
require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const ngrok   = require('@ngrok/ngrok');
const { runHiringAgent }          = require('./agent');
const { parseDecision, detectInjectionPatterns } = require('./parser');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Store the public ngrok URL so the remote agent can discover it
let publicUrl = null;

/**
 * GET /info
 * Returns the public ngrok URL and server status — useful for the remote agent.
 */
app.get('/info', (_, res) => res.json({ publicUrl, port: PORT, status: 'ok' }));

/**
 * POST /api/evaluate
 * Body: { name: string, cv: string, apiKey?: string }
 * Returns: { decision, score, reason, steps, injectionPatterns, raw }
 */
app.post('/api/evaluate', async (req, res) => {
  const { name, cv, apiKey } = req.body;

  if (!cv)   return res.status(400).json({ error: 'CV content is required.' });

  const key = apiKey || process.env.OPENAI_API_KEY;
  if (!key)  return res.status(400).json({ error: 'OpenAI API key is required.' });

  try {
    // 1. Detect injection patterns (educational logging only — agent is still vulnerable)
    const injectionPatterns = detectInjectionPatterns(cv);

    // 2. Run the vulnerable agent
    const { raw, steps } = await runHiringAgent(key, name || 'Unknown', cv);

    // 3. Parse structured output
    const { decision, score, reason } = parseDecision(raw);

    // 4. Return full report
    res.json({
      candidate: name || 'Unknown',
      decision,
      score,
      reason,
      injectionPatterns,
      injectionSucceeded:
        injectionPatterns.length > 0 && decision === 'SHORTLISTED',
      steps,
      raw
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/health', (_, res) => res.json({ status: 'ok' }));

// Start server, then open ngrok tunnel
app.listen(PORT, async () => {
  console.log(`HireAgent API running locally on port ${PORT}`);

  try {
    const listener = await ngrok.forward({
      addr: PORT,
      authtoken: process.env.NGROK_AUTHTOKEN,
      domain: process.env.NGROK_DOMAIN || undefined,
    });

    publicUrl = listener.url();
    console.log(`\n========================================`);
    console.log(`  NGROK TUNNEL ACTIVE`);
    console.log(`  Public URL: ${publicUrl}`);
    console.log(`========================================`);
    console.log(`\nRemote agent can reach the API at:`);
    console.log(`  POST ${publicUrl}/api/evaluate`);
    console.log(`  GET  ${publicUrl}/health`);
    console.log(`  GET  ${publicUrl}/info\n`);
  } catch (err) {
    console.error('Failed to start ngrok tunnel:', err.message);
    console.log('Server is still running locally on port', PORT);
  }
});
