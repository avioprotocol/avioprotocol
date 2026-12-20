// Vercel serverless function: /mcp is rewritten here (see vercel.json).
import { handleMcp } from '../src/mcp.js';

export const config = { maxDuration: 30 };

export default function handler(req, res) {
  return handleMcp(req, res);
}
