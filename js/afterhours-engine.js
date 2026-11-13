(function (root) {
  const VERSION = 6;
  const STEP_MS = 20;
  const BATCH_TICKS = 100;
  const MAX_TICKS = 9000;
  const WIDTH = 720;
  const HEIGHT = 1440;
  const DECK_Y = 1280;
  const LEFT = 1, RIGHT = 2, JUMP = 4, DROP = 8;

  // Both pages use a fixed horizontal scale. These are the playable parts of
  // their actual elements, in course coordinates rather than browser pixels.
  const layouts = {
    home: [
      [55, 238, 169], [80, 325, 264], [383, 664, 443],
      [34, 204, 159], [31, 203, 84], [48, 207, 183], [43, 137, 99],
      [312, 408],
    ],
    links: [
      [319, 401, 360], [282, 442, 322], [264, 456, 410],
      [163, 557, 226], [163, 557, 491], [163, 557, 220], [163, 557, 484],
      [312, 408],
    ],
    shortLinks: [
      [319, 401, 360], [282, 442, 322], [264, 456, 410],
      [330, 390, 348], [330, 390, 373], [330, 390, 347], [330, 390, 372],
      [312, 408],
    ],
  };
  const courses = Object.fromEntries(Object.entries(layouts).map(([name, layout]) => {
    const ledges = layout.map(([left, right, record], index) => ({
      x: left, width: right - left, y: 160 * (index + 1), record,
    }));
    ledges.push({ x: 0, width: WIDTH, y: HEIGHT });
    const records = ledges.flatMap((ledge, surface) => ledge.record === undefined ? [] :
      [{ x: ledge.record, y: ledge.y - 36, surface }]);
    return [name, { ledges, records }];
  }));
  const finish = { x: 530, y: HEIGHT };

  function createRun(course = 'home') {
    return { course, x: 360, y: DECK_Y, vx: 0, vy: 0, tick: 0, held: 0, grounded: true,
      jumps: 0, dropUntil: 0, collected: 0, count: 0, result: 'playing' };
  }

  function step(run, held) {
    if (run.result !== 'playing') return;
    const { ledges, records } = courses[run.course];
    run.tick += 1;
    const pressed = held & ~run.held;
    run.held = held;
    const direction = Number(Boolean(held & RIGHT)) - Number(Boolean(held & LEFT));
    const target = direction * 10;
    run.vx += Math.max(-2, Math.min(2, target - run.vx));
    run.x = Math.max(12, Math.min(WIDTH - 12, run.x + run.vx));
    if (pressed & DROP) {
      run.dropUntil = run.tick + 9;
      run.grounded = false;
      run.vy = Math.max(run.vy, 12);
    } else if ((pressed & JUMP) && (run.grounded || run.jumps < 2)) {
      run.jumps = run.grounded ? 1 : run.jumps + 1;
      run.grounded = false;
      run.vy = -20;
      run.dropUntil = 0;
    }

    const oldY = run.y;
    run.vy = Math.min(27, run.vy + 1);
    run.y += run.vy;
    if (run.y < 42) { run.y = 42; run.vy = 0; }
    run.grounded = false;
    if (run.vy >= 0) {
      for (const ledge of ledges) {
        if (ledge.y !== HEIGHT && run.tick < run.dropUntil) continue;
        if (run.x + 9 > ledge.x && run.x - 9 < ledge.x + ledge.width && oldY <= ledge.y && run.y >= ledge.y) {
          run.y = ledge.y;
          run.vy = 0;
          run.jumps = 0;
          run.grounded = true;
          break;
        }
      }
    }
    records.forEach((record, i) => {
      const bit = 1 << i;
      if (!(run.collected & bit) && Math.abs(run.x - record.x) <= 25 && Math.abs(run.y - 21 - record.y) <= 32) {
        run.collected |= bit;
        run.count += 1;
      }
    });
    if (run.count === records.length && run.y === finish.y && Math.abs(run.x - finish.x) <= 45) run.result = 'won';
    else if (run.tick >= MAX_TICKS) run.result = 'timeout';
  }

  function validCheckpoint(batch, through, actions) {
    if (!Number.isInteger(batch) || batch < 0 || batch >= MAX_TICKS / BATCH_TICKS ||
        !Number.isInteger(through) || through <= batch * BATCH_TICKS || through > (batch + 1) * BATCH_TICKS ||
        !Array.isArray(actions) || actions.length > BATCH_TICKS) return false;
    let prior = batch * BATCH_TICKS;
    return actions.every((action) => {
      if (!Number.isSafeInteger(action)) return false;
      const tick = Math.floor(action / 16);
      if (tick <= prior || tick > through) return false;
      prior = tick;
      return true;
    });
  }

  function replay(previous, through, actions) {
    const run = { ...previous };
    let i = 0;
    while (run.tick < through && run.result === 'playing') {
      const action = actions[i];
      const next = Math.floor(action / 16) === run.tick + 1 ? actions[i++] % 16 : run.held;
      step(run, next);
    }
    return run;
  }

  function result(run) {
    const timeMs = run.tick * STEP_MS;
    const bonus = run.result === 'won' ? Math.max(0, 3000 - Math.floor(timeMs / 100)) : 0;
    return { count: run.count, timeMs, score: run.count * 1000 + bonus };
  }

  const engine = { VERSION, STEP_MS, BATCH_TICKS, MAX_TICKS, WIDTH, HEIGHT, LEFT, RIGHT, JUMP, DROP,
    courses, finish, createRun, step, validCheckpoint, replay, result };
  if (typeof module === 'object' && module.exports) module.exports = engine;
  else root.AfterhoursEngine = engine;
})(globalThis);
