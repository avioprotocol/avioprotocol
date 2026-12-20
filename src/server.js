// Local / Docker server: the MCP endpoint at /mcp plus the website from public/.
// On Vercel this file is not used: public/ is served as static files and /mcp runs api/mcp.js.
import express from 'express';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { handleMcp } from './mcp.js';

const PORT = Number(process.env.PORT || 3000);
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

const app = express();
app.disable('x-powered-by');
app.all('/mcp', (req, res) => handleMcp(req, res));
app.get('/health', (req, res) => res.json({ ok: true }));
app.use(express.static(root, { extensions: ['html'] }));

app.listen(PORT, () => console.log(`Avio Protocol on http://localhost:${PORT}  (MCP: /mcp)`));
