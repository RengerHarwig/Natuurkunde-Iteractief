import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const ONDERWERPEN_PATH = path.resolve(__dirname, 'src/data/onderwerpen.json');

const ALLOWED_DOMAINS = new Set([
  'Elektriciteit',
  'Elektromagnetisme',
  'Mechanica',
  'Straling & Licht',
]);

interface IncomingTopic {
  id?: unknown;
  title?: unknown;
  domain?: unknown;
  formula?: unknown;
  buttonLabel?: unknown;
  status?: unknown;
  url?: unknown;
  availableFrom?: unknown;
  summary?: unknown;
  goals?: unknown;
  assignment?: unknown;
}

function isValidHttpUrl(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeTopicsPayload(payload: unknown): {
  ok: true;
  data: Record<string, unknown>[];
} | {
  ok: false;
  error: string;
} {
  if (!Array.isArray(payload)) {
    return { ok: false, error: 'Verwachtte een lijst met onderwerpen.' };
  }
  if (payload.length === 0 || payload.length > 100) {
    return {
      ok: false,
      error: 'Aantal onderwerpen moet tussen 1 en 100 liggen.',
    };
  }

  const seenIds = new Set<string>();
  const sanitized: Record<string, unknown>[] = [];

  for (const item of payload) {
    if (!item || typeof item !== 'object') {
      return { ok: false, error: 'Ongeldig onderwerpobject.' };
    }
    const raw = item as IncomingTopic;
    const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 80) : '';
    const title =
      typeof raw.title === 'string' ? raw.title.trim().slice(0, 140) : '';
    const domain = typeof raw.domain === 'string' ? raw.domain.trim() : '';
    const formula =
      typeof raw.formula === 'string' ? raw.formula.trim().slice(0, 80) : '—';
    const summary =
      typeof raw.summary === 'string' ? raw.summary.trim().slice(0, 600) : '';
    const url = typeof raw.url === 'string' ? raw.url.trim().slice(0, 500) : '';
    const buttonLabel =
      typeof raw.buttonLabel === 'string'
        ? raw.buttonLabel.trim().slice(0, 60)
        : '';
    const availableFrom =
      typeof raw.availableFrom === 'string'
        ? raw.availableFrom.trim().slice(0, 40)
        : '';

    if (!id || !/^[a-z0-9-]+$/i.test(id) || seenIds.has(id)) {
      return { ok: false, error: `Ongeldig of dubbel id: ${id || '(leeg)'}` };
    }
    if (!title) {
      return { ok: false, error: `Titel ontbreekt voor onderwerp ${id}.` };
    }
    if (!ALLOWED_DOMAINS.has(domain)) {
      return { ok: false, error: `Ongeldig domein voor onderwerp ${id}.` };
    }
    if (url && !isValidHttpUrl(url)) {
      return {
        ok: false,
        error: `Ongeldige URL bij "${title}". Gebruik een volledige https://-link of laat het veld leeg.`,
      };
    }
    if (availableFrom) {
      const parsedDate = new Date(availableFrom);
      if (Number.isNaN(parsedDate.getTime())) {
        return {
          ok: false,
          error: `Ongeldige starttijd bij "${title}".`,
        };
      }
    }

    const goals = Array.isArray(raw.goals)
      ? raw.goals
          .filter((g): g is string => typeof g === 'string')
          .map((g) => g.trim().slice(0, 240))
          .filter(Boolean)
          .slice(0, 20)
      : [];

    const assignment = Array.isArray(raw.assignment)
      ? raw.assignment
          .filter((a): a is string => typeof a === 'string')
          .map((a) => a.trim().slice(0, 600))
          .filter(Boolean)
          .slice(0, 20)
      : [];

    seenIds.add(id);

    const entry: Record<string, unknown> = {
      id,
      title,
      domain,
      formula: formula || '—',
    };
    if (buttonLabel) {
      entry.buttonLabel = buttonLabel;
    }
    entry.status = isValidHttpUrl(url) ? 'active' : 'soon';
    entry.url = url;
    if (availableFrom) {
      entry.availableFrom = availableFrom;
    }
    entry.summary = summary;
    entry.goals = goals;
    entry.assignment = assignment;

    sanitized.push(entry);
  }

  return { ok: true, data: sanitized };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/onderwerpen', async (_req, res) => {
    try {
      const raw = await fs.readFile(ONDERWERPEN_PATH, 'utf8');
      res.setHeader('Cache-Control', 'no-store');
      res.type('application/json').send(raw);
    } catch {
      res.status(500).json({ error: 'Kon onderwerpen.json niet lezen.' });
    }
  });

  app.post('/api/save-onderwerpen', async (req, res) => {
    const validated = sanitizeTopicsPayload(req.body?.topics);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    try {
      const formatted = `${JSON.stringify(validated.data, null, 2)}\n`;
      await fs.writeFile(ONDERWERPEN_PATH, formatted, 'utf8');
      res.json({ ok: true, topics: validated.data });
    } catch {
      res
        .status(500)
        .json({ error: 'Kon src/data/onderwerpen.json niet opslaan.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
