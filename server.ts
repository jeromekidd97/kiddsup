import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/uganda-events', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Live Uganda events search is not configured because GEMINI_API_KEY is missing on the server.',
      });
      return;
    }

    const rawCity = typeof req.body?.city === 'string' ? req.body.city.trim().slice(0, 60) : 'Uganda';
    const rawCategory = typeof req.body?.category === 'string' ? req.body.category.trim().slice(0, 50) : 'All';

    const city = rawCity || 'Uganda';
    const category = rawCategory || 'All';
    const today = new Date().toISOString().slice(0, 10);

    const prompt = [
      `Search the web for real, verified upcoming or currently happening public events in ${city === 'All Uganda' ? 'Uganda (Kampala, Entebbe, Jinja, Gulu, Mbarara)' : `${city}, Uganda`}.`,
      category !== 'All' ? `Focus on the category: ${category}.` : 'Include concerts, cultural festivals, tech meetups, sports fixtures, comedy shows, and community gatherings.',
      `Today's date is ${today}.`,
      'Only report real events found in live search results — do NOT invent, estimate, or guess any event, venue, date, or price.',
      'Format the response clearly in concise Markdown bullet points with event name, date, venue/city, and short factual summary.',
      'If no verifiable upcoming events are found for this filter, say so plainly.',
    ].join('\n');

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' },
        },
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        tools: [{ type: 'google_search' }],
        store: false,
      });

      const summary = interaction.output_text || '';
      const sourcesByUrl = new Map<string, { url: string; title?: string }>();

      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'url_citation' && ann.url && !sourcesByUrl.has(ann.url)) {
                  sourcesByUrl.set(ann.url, {
                    url: ann.url,
                    title: ann.title || ann.url,
                  });
                }
              }
            }
          }
        }
      }

      if (!summary.trim()) {
        res.status(502).json({
          error: 'No grounded event results were returned from live search. Please try again.',
        });
        return;
      }

      res.json({
        summary,
        sources: Array.from(sourcesByUrl.values()),
        queriedAt: new Date().toISOString(),
        city,
        category,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to fetch live Uganda events.';
      res.status(502).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kiddsup server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Kiddsup server:', err);
  process.exit(1);
});
