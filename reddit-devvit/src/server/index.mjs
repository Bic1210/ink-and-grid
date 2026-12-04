import http from 'node:http';
import { context, createServer, getServerPort, reddit, redis } from '@devvit/web/server';

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8').trim();
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

async function getDailySummary(dateKey) {
  const solvesKey = `inkgrid:daily:${dateKey}:solves`;
  const boardKey = `inkgrid:daily:${dateKey}:board`;
  const countStr = await redis.get(solvesKey);
  const top = await redis.zRange(boardKey, 0, 4, { by: 'rank' });
  return {
    dateKey,
    totalSolves: Number(countStr || '0'),
    topTimes: (top || []).map((entry) => ({
      user: entry.member,
      sec: entry.score,
    })),
  };
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');

  try {
    if (req.method === 'GET' && url.pathname === '/api/init') {
      const dateKey = url.searchParams.get('date') || new Date().toISOString().slice(0, 10);
      const username = (await reddit.getCurrentUsername()) || 'redditor';
      const summary = await getDailySummary(dateKey);
      return sendJson(res, 200, {
        ok: true,
        username,
        postId: context.postId || null,
        ...summary,
      });
    }

    if (req.method === 'POST' && url.pathname === '/api/complete') {
      const body = await readJsonBody(req);
      const dateKey = String(body.dateKey || new Date().toISOString().slice(0, 10));
      const elapsedSec = Math.max(0, Math.min(86400, Number(body.elapsedSec || 0)));
      const solvedBySolver = Boolean(body.solvedBySolver);
      const username = (await reddit.getCurrentUsername()) || 'anonymous';

      const solvesKey = `inkgrid:daily:${dateKey}:solves`;
      const boardKey = `inkgrid:daily:${dateKey}:board`;

      await redis.incrBy(solvesKey, 1);
      if (!solvedBySolver && username !== 'anonymous') {
        const existing = await redis.zScore(boardKey, username);
        if (existing === undefined || existing === null || elapsedSec < existing) {
          await redis.zAdd(boardKey, { member: username, score: elapsedSec });
        }
      }

      const summary = await getDailySummary(dateKey);
      return sendJson(res, 200, { ok: true, username, ...summary });
    }

    if (req.method === 'POST' && (url.pathname === '/internal/on-app-install' || url.pathname === '/internal/menu/post-create')) {
      const subredditName = context.subredditName;
      if (!subredditName) {
        return sendJson(res, 400, { status: 'error', message: 'subredditName is required' });
      }
      const post = await reddit.submitCustomPost({
        subredditName,
        title: 'INK & GRID — Daily Tactile Nonogram',
        entry: 'default',
      });
      return sendJson(res, 200, {
        navigateTo: `https://reddit.com/r/${subredditName}/comments/${post.id}`,
      });
    }

    return sendJson(res, 404, { error: 'Not found' });
  } catch (error) {
    return sendJson(res, 500, {
      error: error && error.message ? error.message : 'Internal server error',
    });
  }
});

const port = getServerPort();
server.listen(port);
