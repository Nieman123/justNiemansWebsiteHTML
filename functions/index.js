const { createHash, randomBytes } = require('node:crypto');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');
const { onRequest } = require('firebase-functions/v2/https');
const game = require('./afterhours-engine.js');

initializeApp();
const db = getFirestore();
const runs = db.collection('afterhoursRuns');
const scores = db.collection('afterhoursScores');
const board = scores.doc('board-v' + game.VERSION);
const hash = (value) => createHash('sha256').update(value).digest('base64url');
const randomId = () => randomBytes(24).toString('base64url');
const validId = (value) => typeof value === 'string' && /^[\w-]{32}$/.test(value);

function fail(status, message) {
  throw Object.assign(new Error(message), { arcadeStatus: status });
}

function matchesKeys(body, keys) {
  return body && typeof body === 'object' && !Array.isArray(body) &&
    Object.keys(body).length === keys.length && keys.every((key) => Object.hasOwn(body, key));
}

function guest(req, starting) {
  const header = req.get('authorization') || '';
  const key = /^Guest ([\w-]{32})$/.exec(header)?.[1];
  if (key) return key;
  if (starting && !header) return randomId();
  fail(401, 'This hunt session expired. Bump the deck to try again.');
}

async function start(key, course) {
  const ref = runs.doc('hunt-' + hash(key));
  return db.runTransaction(async (tx) => {
    const previous = (await tx.get(ref)).data();
    const startedAt = Date.now();
    if (previous && startedAt - previous.startedAt < 2000) fail(429, 'Give the deck a moment and try again.');
    const runId = randomId();
    tx.set(ref, { runId, startedAt, state: game.createRun(course), receipt: null, published: null });
    return { runId, guestKey: key };
  });
}

async function checkpoint(key, { runId, batch, through, actions }, receivedAt) {
  const ref = runs.doc('hunt-' + hash(key));
  const digest = hash(JSON.stringify([through, actions]));
  return db.runTransaction(async (tx) => {
    const run = (await tx.get(ref)).data();
    if (!run || run.runId !== runId) fail(409, 'This hunt is no longer active.');
    if (run.receipt?.batch === batch && run.receipt.digest === digest) return run.receipt.response;
    if (run.state.result !== 'playing' || run.state.tick !== batch * game.BATCH_TICKS) {
      fail(409, 'Checkpoint out of order.');
    }
    const expected = through * game.STEP_MS;
    const elapsed = receivedAt - run.startedAt;
    if (elapsed < expected - 200 || elapsed > expected + 8000) fail(409, 'Run timing could not be verified.');
    const state = game.replay(run.state, through, actions);
    if (state.tick !== through || (state.result === 'playing' && through % game.BATCH_TICKS !== 0)) {
      fail(400, 'Incomplete checkpoint.');
    }
    const response = { result: state.result, ...(state.result === 'won' && game.result(state)) };
    tx.update(ref, { state, receipt: { batch, digest, response } });
    return response;
  });
}

async function publish(key, { runId, initials, googleToken }) {
  let player = 'guest-' + hash(key);
  let name = initials;
  if (googleToken) {
    const user = await getAuth().verifyIdToken(googleToken).catch(() => null);
    if (user?.firebase?.sign_in_provider !== 'google.com') fail(401, 'Google sign-in expired. Try initials instead.');
    player = 'google-' + user.uid;
    name = 'DJ ' + hash(user.uid).slice(0, 5).toUpperCase();
  } else if (!/^[A-Z0-9]{3}$/.test(initials)) fail(400, 'Enter three letters or numbers.');

  const ref = runs.doc('hunt-' + hash(key));
  const personal = scores.doc('v' + game.VERSION + '-' + player);
  return db.runTransaction(async (tx) => {
    const run = (await tx.get(ref)).data();
    if (!run || run.runId !== runId || run.state.result !== 'won') fail(409, 'Finish a verified hunt first.');
    if (run.published) {
      if (run.published.player !== player || run.published.name !== name) fail(409, 'This result has already been posted.');
      return run.published.response;
    }
    const result = game.result(run.state);
    const previous = (await tx.get(personal)).data();
    const personalBest = !previous || result.timeMs < previous.timeMs;
    if (personalBest) {
      const current = (await tx.get(board)).data()?.entries || [];
      const entry = { player, name, ...result };
      const entries = [...current.filter((item) => item.player !== player), entry]
        .sort((a, b) => b.score - a.score || a.timeMs - b.timeMs).slice(0, 10);
      tx.set(personal, { name, ...result });
      tx.set(board, { entries });
    }
    const response = { name, personalBest, ...result };
    tx.update(ref, { published: { player, name, response } });
    return response;
  });
}

exports.afterhoursArcade = onRequest({ region: 'us-central1', timeoutSeconds: 15,
  maxInstances: 5, concurrency: 20 }, async (req, res) => {
  const receivedAt = Date.now();
  res.set('Cache-Control', 'no-store');
  try {
    const endpoint = /^\/api\/afterhours\/(board|start|checkpoint|publish)$/.exec(req.path)?.[1];
    if (!endpoint) fail(404, 'Not found.');
    if (endpoint === 'board' && req.method === 'GET') {
      const entries = (await board.get()).data()?.entries || [];
      res.json({ entries: entries.map(({ name, score, timeMs }) => ({ name, score, timeMs })) });
      return;
    }
    if (req.method !== 'POST' || endpoint === 'board') fail(405, 'Method not allowed.');
    if (!req.is('application/json') || (req.rawBody?.length ?? 0) > 10000) fail(400, 'Invalid request.');
    const body = req.body;
    const keys = { start: ['version', 'course'], checkpoint: ['version', 'runId', 'batch', 'through', 'actions'],
      publish: ['version', 'runId', 'initials', 'googleToken'] }[endpoint];
    if (!matchesKeys(body, keys) || (endpoint !== 'start' && !validId(body.runId))) fail(400, 'Invalid request.');
    if (body.version !== game.VERSION) fail(409, 'Refresh the page to play the latest hunt.');
    if (endpoint === 'start' && (typeof body.course !== 'string' || !Object.hasOwn(game.courses, body.course))) {
      fail(400, 'Unknown course.');
    }
    if (endpoint === 'checkpoint' && !game.validCheckpoint(body.batch, body.through, body.actions)) fail(400, 'Invalid inputs.');
    if (endpoint === 'publish' && (typeof body.initials !== 'string' || body.initials.length > 3 ||
      typeof body.googleToken !== 'string' || body.googleToken.length > 8192)) fail(400, 'Invalid score entry.');
    const key = guest(req, endpoint === 'start');
    if (endpoint === 'start') res.json(await start(key, body.course));
    else if (endpoint === 'checkpoint') res.json(await checkpoint(key, body, receivedAt));
    else res.json(await publish(key, body));
  } catch (error) {
    if (!error.arcadeStatus) console.error('Afterhours hunt failed.', error);
    res.status(error.arcadeStatus || 500).json({ message: error.arcadeStatus ? error.message : 'Score service unavailable.' });
  }
});
