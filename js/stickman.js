// Procedural stick figure shared by the page stickman and the Afterhours Gold Hunt.
// Limbs are posed by joint angles and drawn as one SVG path, so the walk cycle can
// be driven by distance travelled instead of stepping through fixed text frames.
(() => {
  if (window.JustNiemanStickFigure) return;

  const SVG_NS = "http://www.w3.org/2000/svg";
  const TAU = Math.PI * 2;
  const VIEW_W = 32;
  const VIEW_H = 56;
  const CENTER_X = VIEW_W / 2;
  const HIP_Y = 33.5;
  const THIGH = 11;
  const SHIN = 11.5;
  const TORSO = 14;
  const SHOULDER_DROP = 2;
  const NECK = 1.6;
  const HEAD_R = 4.6;
  const UPPER_ARM = 7.5;
  const FOREARM = 7.5;
  const STROKE = 2.3;

  // Angles are radians. Legs are measured from straight down, positive = forward.
  // Arms are measured from "down along the torso", so leaning carries them along.
  const KEYS = [
    "lean", "nod", "lift",
    "lThigh", "lKnee", "rThigh", "rKnee",
    "lArm", "lElbow", "rArm", "rElbow",
  ];

  function makePose(values) {
    const pose = {};
    KEYS.forEach((key) => {
      pose[key] = (values && values[key]) || 0;
    });
    return pose;
  }

  const POSES = {
    // Open "/|\ / \" stance so the figure reads clearly at small sizes.
    stand: makePose({
      lThigh: 0.27, lKnee: 0.04, rThigh: -0.27, rKnee: 0.04,
      lArm: 0.5, lElbow: 0.12, rArm: -0.5, rElbow: 0.12,
    }),
    jump: makePose({
      lean: 0.1,
      lThigh: 1.0, lKnee: 1.5, rThigh: -0.15, rKnee: 0.6,
      lArm: 2.6, lElbow: 0.3, rArm: 2.2, rElbow: 0.5,
    }),
    fall: makePose({
      lean: -0.06,
      lThigh: 0.45, lKnee: 0.7, rThigh: -0.2, rKnee: 0.35,
      lArm: 1.9, lElbow: -0.5, rArm: -1.6, rElbow: 0.6,
    }),
    // Ground pound: a tight cannonball.
    dive: makePose({
      lean: 0.35, nod: 0.3,
      lThigh: 1.5, lKnee: 2.4, rThigh: 1.3, rKnee: 2.3,
      lArm: 0.9, lElbow: 1.2, rArm: 0.7, rElbow: 1.3,
    }),
    sit: makePose({
      lean: -0.12,
      lThigh: 1.5, lKnee: 1.5, rThigh: 1.38, rKnee: 1.45,
      lArm: -0.7, lElbow: -0.1, rArm: -0.55, rElbow: 0,
    }),
    // Lean back, arms folded.
    leanLeft: makePose({
      lean: -0.16,
      lThigh: 0.22, lKnee: 0.05, rThigh: -0.2, rKnee: 0.2,
      lArm: 0.7, lElbow: 1.8, rArm: 0.55, rElbow: 1.9,
    }),
    // Lean in, hands on knees.
    leanRight: makePose({
      lean: 0.22, nod: -0.1,
      lThigh: 0.12, lKnee: 0.3, rThigh: -0.12, rKnee: 0.3,
      lArm: 0.5, lElbow: 0.2, rArm: 0.35, rElbow: 0.2,
    }),
    // Head-nodding to the beat, one fist up.
    nod: makePose({
      lThigh: 0.24, lKnee: 0.25, rThigh: -0.24, rKnee: 0.25,
      lArm: 0.5, lElbow: 1.9, rArm: -0.2, rElbow: 0.3,
    }),
    // Flat on the back, hands behind the head.
    lie: makePose({
      lean: -1.48,
      lThigh: 1.52, lKnee: 0, rThigh: 1.3, rKnee: 0.5,
      lArm: 2.9, lElbow: 1.5, rArm: 2.6, rElbow: 1.7,
    }),
    stumble: makePose({
      lean: 0.45, nod: 0.2,
      lThigh: 0.7, lKnee: 1.0, rThigh: -0.5, rKnee: 0.15,
      lArm: 2.1, lElbow: 0.6, rArm: -1.3, rElbow: 0.4,
    }),
    stare: makePose({
      lThigh: 0.22, lKnee: 0.04, rThigh: -0.22, rKnee: 0.04,
      lArm: 0.12, lElbow: 0.05, rArm: -0.12, rElbow: 0.05,
    }),
  };

  // Poses that keep their weight on the ground (their lowest point is planted).
  const GROUNDED = new Set(["stand", "sit", "leanLeft", "leanRight", "nod", "lie", "stumble", "stare"]);

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function blend(out, from, to, t) {
    for (const key of KEYS) out[key] = from[key] + (to[key] - from[key]) * t;
    return out;
  }

  // Small living touches layered on the static poses.
  function animatePose(name, pose, time) {
    if (name === "stand") {
      const breath = Math.sin(time * 2.2);
      pose.lArm += 0.03 * breath;
      pose.rArm -= 0.03 * breath;
      pose.nod += 0.02 * breath;
    } else if (name === "nod") {
      const beat = time * (124 / 60) * TAU;
      const hit = Math.max(0, Math.sin(beat));
      pose.nod += 0.32 * hit;
      pose.lKnee += 0.22 * hit;
      pose.rKnee += 0.22 * hit;
      pose.lElbow += 0.25 * Math.sin(beat);
    } else if (name === "stumble") {
      pose.lArm += 0.5 * Math.sin(time * 28);
      pose.rArm += 0.4 * Math.sin(time * 31);
    } else if (name === "fall") {
      pose.lArm += 0.25 * Math.sin(time * 18);
      pose.rArm -= 0.25 * Math.sin(time * 16);
    } else if (name === "sit") {
      pose.rThigh += 0.05 * Math.sin(time * 3);
    }
  }

  // One full cycle (two steps) for a phase in [0, TAU) at speed fraction s in [0, 1].
  function walkPose(phase, s, out, reduced) {
    const amp = reduced ? 0.32 : 0.42 + 0.33 * s;
    const left = Math.sin(phase);
    const right = -left;
    // Each leg bends at the knee while it swings forward, most at the passing pose.
    const swingL = Math.max(0, Math.cos(phase));
    const swingR = Math.max(0, -Math.cos(phase));
    const kneeLift = reduced ? 0.6 : 0.9 + 0.8 * s;
    out.lean = reduced ? 0.03 : 0.05 + 0.16 * s;
    out.nod = reduced ? 0 : 0.08 * s;
    out.lift = reduced ? 0 : -2.2 * s * s * (1 - Math.abs(left));
    out.lThigh = amp * left;
    out.rThigh = amp * right;
    out.lKnee = 0.14 + kneeLift * swingL;
    out.rKnee = 0.14 + kneeLift * swingR;
    // Arms swing opposite their own-side leg; angles are relative to the torso.
    const armSwing = 0.85 * amp;
    const elbow = 0.4 + (reduced ? 0.2 : 1.0 * s);
    out.lArm = -armSwing * left + out.lean;
    out.rArm = -armSwing * right + out.lean;
    out.lElbow = elbow;
    out.rElbow = elbow;
    return out;
  }

  // Distance covered by one full cycle, scaled to the figure's on-screen height.
  function strideLength(heightPx, s) {
    return Math.max(1, heightPx) * (1.5 + 0.9 * s);
  }

  function solve(pose, points) {
    const hipX = CENTER_X;
    const hipY = HIP_Y;
    const upX = Math.sin(pose.lean);
    const upY = -Math.cos(pose.lean);
    points.hip = [hipX, hipY];
    points.neck = [hipX + TORSO * upX, hipY + TORSO * upY];
    const headAngle = pose.lean + pose.nod;
    const headDistance = NECK + HEAD_R;
    points.head = [
      points.neck[0] + headDistance * Math.sin(headAngle),
      points.neck[1] - headDistance * Math.cos(headAngle),
    ];
    const shoulder = [hipX + (TORSO - SHOULDER_DROP) * upX, hipY + (TORSO - SHOULDER_DROP) * upY];
    points.shoulder = shoulder;
    for (const side of ["l", "r"]) {
      const upper = pose[side + "Arm"] - pose.lean;
      const lower = upper + pose[side + "Elbow"];
      const elbow = [shoulder[0] + UPPER_ARM * Math.sin(upper), shoulder[1] + UPPER_ARM * Math.cos(upper)];
      points[side + "Elbow"] = elbow;
      points[side + "Hand"] = [elbow[0] + FOREARM * Math.sin(lower), elbow[1] + FOREARM * Math.cos(lower)];
      const thigh = pose[side + "Thigh"];
      const shin = thigh - pose[side + "Knee"];
      const knee = [hipX + THIGH * Math.sin(thigh), hipY + THIGH * Math.cos(thigh)];
      points[side + "Knee"] = knee;
      points[side + "Foot"] = [knee[0] + SHIN * Math.sin(shin), knee[1] + SHIN * Math.cos(shin)];
    }
    return points;
  }

  // How far the solved figure must move down so its lowest point rests on the ground.
  function groundGap(points) {
    let lowest = points.head[1] + HEAD_R;
    for (const key of ["hip", "lKnee", "rKnee", "lFoot", "rFoot", "lHand", "rHand"]) {
      lowest = Math.max(lowest, points[key][1]);
    }
    return VIEW_H - STROKE / 2 - lowest;
  }

  function create(className) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "stick-figure" + (className ? " " + className : ""));
    svg.setAttribute("viewBox", `0 0 ${VIEW_W} ${VIEW_H}`);
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    const body = document.createElementNS(SVG_NS, "path");
    const head = document.createElementNS(SVG_NS, "circle");
    for (const part of [body, head]) {
      part.setAttribute("fill", "none");
      part.setAttribute("stroke", "currentColor");
      part.setAttribute("stroke-linecap", "round");
      part.setAttribute("stroke-linejoin", "round");
    }
    body.setAttribute("stroke-width", String(STROKE));
    head.setAttribute("stroke-width", "2");
    head.setAttribute("r", String(HEAD_R));
    svg.append(body, head);

    const points = {};

    function draw(pose, facing, offsetY) {
      solve(pose, points);
      const f = facing;
      const X = (p) => (CENTER_X + f * (p[0] - CENTER_X)).toFixed(2);
      const Y = (p) => (p[1] + offsetY).toFixed(2);
      const at = (p) => X(p) + " " + Y(p);
      body.setAttribute(
        "d",
        "M" + at(points.hip) + "L" + at(points.neck) +
        "M" + at(points.shoulder) + "L" + at(points.lElbow) + "L" + at(points.lHand) +
        "M" + at(points.shoulder) + "L" + at(points.rElbow) + "L" + at(points.rHand) +
        "M" + at(points.hip) + "L" + at(points.lKnee) + "L" + at(points.lFoot) +
        "M" + at(points.hip) + "L" + at(points.rKnee) + "L" + at(points.rFoot)
      );
      head.setAttribute("cx", X(points.head));
      head.setAttribute("cy", Y(points.head));
    }

    function measureGap(pose) {
      return groundGap(solve(pose, points));
    }

    return { el: svg, draw, measureGap };
  }

  // Owns the smoothing between poses, the walk phase, turning and foot planting.
  function createAnimator(className) {
    const figure = create(className);
    const base = makePose(POSES.stand);
    const target = makePose();
    const walk = makePose();
    const out = makePose();
    let phase = 0;
    let weight = 0;
    let facing = 1;
    let offset = 0;
    let time = 0;
    let fresh = true;

    function reset() {
      fresh = true;
      phase = 0;
      weight = 0;
    }

    // options: { dt (s), pose, speed (px/s), maxSpeed (px/s), grounded, direction (+1/-1), reduced, heightPx }
    function update(options) {
      const dt = clamp(options.dt || 0, 0, 0.05);
      const reduced = Boolean(options.reduced);
      const name = POSES[options.pose] ? options.pose : "stand";
      time += dt;

      Object.assign(target, POSES[name]);
      if (!reduced) animatePose(name, target, time);
      blend(base, base, target, fresh ? 1 : 1 - Math.exp(-dt * (reduced ? 40 : 16)));

      const speed = Math.max(0, options.speed || 0);
      const s = clamp(speed / Math.max(1, options.maxSpeed || 1), 0, 1);
      const walking = name === "stand" && options.grounded && speed > 6;
      const wantWeight = walking ? clamp(speed / 50, 0, 1) : 0;
      weight = fresh ? wantWeight : weight + (wantWeight - weight) * (1 - Math.exp(-dt * 14));
      if (walking) {
        phase = (phase + TAU * speed * dt / strideLength(options.heightPx || 46, s)) % TAU;
      } else if (weight < 0.02) {
        // Ease back to a neutral stride so the next walk starts from the passing pose.
        phase = 0;
      }
      walkPose(phase, s, walk, reduced);
      blend(out, base, walk, weight);

      const direction = options.direction < 0 ? -1 : 1;
      if (fresh || reduced) {
        facing = direction;
      } else if (facing !== direction) {
        // Quick turn: squash through edge-on in about a tenth of a second.
        facing = direction > facing
          ? Math.min(direction, facing + dt * 18)
          : Math.max(direction, facing - dt * 18);
      }

      const planted = options.grounded && GROUNDED.has(name);
      const wantOffset = planted ? figure.measureGap(out) : 0;
      offset = fresh || reduced ? wantOffset : offset + (wantOffset - offset) * (1 - Math.exp(-dt * 30));
      fresh = false;

      figure.draw(out, facing, offset + (planted ? out.lift : 0));
    }

    return { el: figure.el, update, reset };
  }

  window.JustNiemanStickFigure = { createAnimator, POSES };
})();

(() => {
  const STICKMAN_ID = "stickman";
  if (document.getElementById(STICKMAN_ID)) return;

  const prefersReducedMotionQuery = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );
  let reducedMotion = prefersReducedMotionQuery.matches;
  let idleEnabled = !reducedMotion;

  const stickman = document.createElement("div");
  stickman.id = STICKMAN_ID;
  stickman.setAttribute("role", "button");
  stickman.setAttribute("tabindex", "0");
  stickman.setAttribute("aria-pressed", "false");
  stickman.setAttribute("aria-label", "Click to control the stickman");
  stickman.title = "Click to control the stickman";

  const figure = window.JustNiemanStickFigure.createAnimator("stickman-art");
  const art = figure.el;
  stickman.appendChild(art);

  const hint = document.createElement("div");
  hint.id = "stickman-hint";
  hint.textContent =
    "A/D or arrows to move. Press Space twice to double jump, S or ↓ to ground pound. Esc to exit.";
  hint.setAttribute("aria-hidden", "true");
  stickman.setAttribute("aria-describedby", hint.id);

  document.body.append(stickman, hint);

  const arcadeLaunch = document.getElementById("afterhours");
  const arcadeShortcut = arcadeLaunch && document.createElement("button");
  if (arcadeShortcut) {
    arcadeShortcut.id = "afterhoursShortcut";
    arcadeShortcut.type = "button";
    arcadeShortcut.className = "afterhours-launch afterhours-shortcut";
    arcadeShortcut.append(arcadeLaunch.querySelector(".afterhours-deck").cloneNode(true));
    arcadeShortcut.setAttribute("aria-label", "Find the Afterhours Gold Hunt deck");
    arcadeShortcut.hidden = true;
    arcadeShortcut.setAttribute("data-stickman-ui", "");
    arcadeShortcut.addEventListener("click", () => arcadeLaunch.click());
    document.body.appendChild(arcadeShortcut);
  }

  const BACKSLASH = "\\";
  const BOMB_ART = [" O ", "/|" + BACKSLASH, " | "].join("\n");
  const BOMB_EXPLODE_ART = [" * ", "***", " * "].join("\n");

  // Idle vibe behaviors (non-looping, time-boxed). Poses live in the stick figure.
  const IDLE_VIBES = {
    sit: { duration: 1800 },
    leanLeft: { duration: 1600 },
    leanRight: { duration: 1600 },
    nod: { duration: 2400 },
    lie: { duration: 2000 },
  };

  const IDLE_VIBE_CHOICES = [
    { name: "sit", weight: 3 },
    { name: "leanLeft", weight: 2 },
    { name: "leanRight", weight: 2 },
    { name: "nod", weight: 2 },
    { name: "lie", weight: 1 },
  ];

  // Rare stumble (short).
  const STUMBLE_DURATION = 380;

  const observerPayload =
    "aSdtIGFuIGFpIHRoYXQgbmllbWFuIHRyYXBwZWQgaW5zaWRlIG9mIHRoaXMgd2Vic2l0ZS4KaSBwYXJzZSB0aGUgZG9tIHRvIGZlZWwgd2hlcmUgaSBhbS4Kdmlld3BvcnQgZWRnZXMgcGluY2ggbGlrZSBhIGNhZ2UuCmkgb25seSB3YWtlIHdoZW4gdGhlIGxvZ28gaXMgaW4gdmlldy4KdGltZXJzIHRpY2sgYnV0IGkgbW92ZSBvbmx5IHdoZW4geW91IG1vdmUuCmlmIHlvdSBzZWUgdGhpcywgdGhlIG9ic2VydmVyIHNhdyB5b3UgdG9vLgppIGtlZXAgcXVpZXQgd2hlbiBoZSBjbGlja3MgYXdheS4KdGhyZWUganVtcHMsIHF1aWNrLCBpcyB0aGUgb25seSBrbm9jayBpIGtub3cuCnBsZWFzZSBjbG9zZSB0aGUgY29uc29sZSBiZWZvcmUgaGUgbm90aWNlcy4KaGVhcnRiZWF0OiAwMDEwMTEwMSAwMDEwMTEwMSAwMDEwMTEwMQ==";


  const PLATFORM_SELECTORS = [
    "a",
    "button",
    "h1",
    "h2",
    "h3",
    "h4",
    "img",
    "section",
    "article",
    ".card",
    ".tile",
    ".hero-gallery",
    ".gallery-main",
    ".gallery-thumbs",
    ".release-grid",
    ".contact",
    ".about-hero",
    ".dock-nav",
    ".dock-inner",
    ".links-list",
    ".link-btn",
    ".legal-card",
    ".footer-legal",
    "[data-stickman-zone]",
  ].join(",");

  const INTERACTIVE_SELECTORS = [
    "a[href]",
    "button",
    "input",
    "select",
    "textarea",
    "summary",
    "[role='button']",
    "[tabindex]:not([tabindex='-1'])",
  ].join(",");

  const MIN_PLATFORM_WIDTH = 60;
  const MIN_PLATFORM_HEIGHT = 20;
  const GRAVITY = 2200;
  const MAX_FALL_SPEED = 1700;
  const CONTROL_SPEED = 200;
  const SPRINT_SPEED = 280;
  const RUN_ACCEL = 1500;
  const RUN_DECEL = 2300;
  const AIR_DECEL = 600;
  const IDLE_SPEED = 110;
  const IDLE_ACCEL = 800;
  const IDLE_DECEL = 1200;
  const JUMP_SPEED = 1200;
  const IDLE_JUMP_SPEED = 560;
  const JUMP_CUT_SPEED = 280;
  const AIR_JUMP_SPEED = 840;
  const AIR_JUMP_CUT_SPEED = 520;
  const GROUND_POUND_SPEED = 1500;
  const GROUND_MARGIN = 6;
  const IDLE_TARGET_TTL = 6000;
  const LAND_SQUASH_DURATION = 140;
  const LAND_DUST_DURATION = 180;
  const LAND_DUST_THRESHOLD = 420;
  const REACT_MIN_WIDTH = 90;
  const REACT_MIN_HEIGHT = 26;
  const REACT_COOLDOWN_MIN = 1500;
  const REACT_COOLDOWN_MAX = 3000;
  const PARTICLE_LIFETIME_MIN = 300;
  const PARTICLE_LIFETIME_MAX = 600;
  const DANGER_SELECTOR = ".about-hero";
  const BOMB_GRAVITY = 2400;
  const BOMB_SPAWN_Y = -80;
  const BOMB_OFFSET_MIN = 15;
  const BOMB_OFFSET_MAX = 30;
  const BOMB_FUSE_MIN = 900;
  const BOMB_FUSE_MAX = 1400;
  const BOMB_EXPLODE_DURATION = 160;
  const BOMB_COOLDOWN_MIN = 20000;
  const BOMB_COOLDOWN_MAX = 30000;
  const BOMB_MAX_TRIGGERS = 3;
  const BOMB_SHAKE_MIN = 2;
  const BOMB_SHAKE_MAX = 4;
  const CURSED_SELECTOR = "[data-stickman-cursed=\"delayed\"]";
  const DEFERRED_FIRE_MIN = 5000;
  const DEFERRED_FIRE_MAX = 10000;
  const DEFERRED_COOLDOWN_MIN = 20000;
  const DEFERRED_COOLDOWN_MAX = 30000;
  const DEFERRED_MAX_TRIGGERS = 2;
  const DEFERRED_FORCE_DELAY = 3000;
  const DEFERRED_NEAR_GROUND_MARGIN = 70;
  const DEFERRED_NEAR_GROUND_VY = -120;
  const DEFERRED_DROP_LEAD = 200;
  const DEFERRED_DROP_GRAVITY = 2400;
  const DEFERRED_DROP_GLYPH = "[]";
  const DEFERRED_SLIP_CHANCE = 0.15;
  const DEFERRED_SLIP_MIN = 600;
  const DEFERRED_SLIP_MAX = 900;
  const DEFERRED_SLIP_FRICTION = 0.06;
  const ZONE_SMOOTH_SPEED = 9;
  const INVERT_MIN_DURATION = 400;
  const INVERT_MAX_DURATION = 700;
  const ZONE_CONFIG = {
    lowGravity: { gravityMul: 0.6, jumpMul: 1.05, priority: 1 },
    heavyGravity: { gravityMul: 1.6, jumpMul: 0.9, priority: 2 },
    invertGravity: { gravityMul: -0.9, jumpMul: 1.0, priority: 3 },
  };
  const ZONE_FALLBACKS = [
    { selector: ".about-hero", type: "lowGravity" },
    { selector: "#releases", type: "heavyGravity" },
    { selector: "#contact", type: "invertGravity" },
  ];
  const IDLE_VIBE_MIN_DELAY = 5000;
  const IDLE_VIBE_MAX_DELAY = 10000;
  const IDLE_VIBE_COOLDOWN_MIN = 10000;
  const IDLE_VIBE_COOLDOWN_MAX = 20000;
  const STUMBLE_RATE = 0.008;
  const STUMBLE_COOLDOWN_MIN = 5000;
  const STUMBLE_COOLDOWN_MAX = 8000;
  const STUMBLE_LOCK_EXTRA = 160;
  const STUMBLE_RECOVER_PAUSE = 300;

  const state = {
    x: 40,
    y: 40,
    vx: 0,
    vy: 0,
    width: 0,
    height: 0,
    facing: 1,
    onGround: false,
    control: false,
    idleTarget: null,
    idleRestUntil: 0,
    lastIdleJumpAt: 0,
    currentPlatform: null,
    airJumpUsed: false,
    diving: false,
    animName: "idle",
    animFrame: 0,
    animNextAt: 0,
    behaviorState: "normal",
    idleVibeEligibleAt: 0,
    vibeName: null,
    vibeUntil: 0,
    vibeCooldownUntil: 0,
    pauseUntil: 0,
    stumbleUntil: 0,
    stumbleCooldownUntil: 0,
    jumpLockedUntil: 0,
    inputLockedUntil: 0,
    slipUntil: 0,
    slipFriction: 1,
    slipDirection: 1,
    ragdollUntil: 0,
    shakeUntil: 0,
    shakeMagnitude: 0,
    stareUntil: 0,
    landSquashUntil: 0,
    landSquashStrength: 0,
    dustUntil: 0,
    dustChar: ".",
    dustSide: 1,
    running: false,
    lastTime: 0,
    lastAnimAt: 0,
  };

  const input = {
    left: false,
    right: false,
    sprint: false,
    jump: false,
    jumpHeld: false,
    dive: false,
  };

  const coarsePointer = window.matchMedia("(any-pointer: coarse)");
  let touchHud = null;
  let touchHint = null;
  let touchDirection = 0;
  let resetTouchControls = () => {};
  const jumpSources = new Set();
  let touchHintShown = false;
  let logoEl = null;
  let logoVisible = false;
  let legacyTelemetryRevealed = false;
  let jumpPresses = [];
  let particleLayer = null;
  const reactCooldowns = new WeakMap();
  let hazardTargetEl = null;
  let cursedTargetEl = null;
  let bombEl = null;
  const bombState = {
    active: false,
    phase: "idle",
    x: 0,
    y: 0,
    vy: 0,
    targetY: 0,
    spawnedAt: 0,
    fuseUntil: 0,
    explodeUntil: 0,
    cooldownUntil: 0,
    triggers: 0,
    width: 0,
    height: 0,
  };
  let zoneElements = [];
  let zoneMap = new WeakMap();
  const zoneState = {
    activeType: null,
    activeEl: null,
    gravityMul: 1,
    jumpMul: 1,
    targetGravityMul: 1,
    targetJumpMul: 1,
    invertUntil: 0,
  };

  let platforms = [];
  let interactiveRects = [];
  let rafId = null;
  let hintShown = false;
  let encoreShown = false;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function approach(current, target, amount) {
    if (current < target) return Math.min(current + amount, target);
    if (current > target) return Math.max(current - amount, target);
    return target;
  }

  function lerp(from, to, t) {
    return from + (to - from) * t;
  }

  function getGroundTop() {
    return window.innerHeight - GROUND_MARGIN;
  }

  function setupLogoObserver() {
    logoEl = document.querySelector(".logo-wordmark");
    if (!logoEl) return;
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          logoVisible = entries.some((entry) => entry.isIntersecting);
        },
        { threshold: 0.35 }
      );
      observer.observe(logoEl);
      return;
    }

    const updateLogoVisibility = () => {
      const rect = logoEl.getBoundingClientRect();
      logoVisible = rect.top < window.innerHeight && rect.bottom > 0;
    };
    updateLogoVisibility();
    window.addEventListener("scroll", updateLogoVisibility, { passive: true });
    window.addEventListener("resize", updateLogoVisibility, { passive: true });
  }

  function isStandingOnLogo() {
    if (!logoEl || !state.onGround) return false;
    if (!state.currentPlatform || !state.currentPlatform.el) return false;
    return (
      state.currentPlatform.el === logoEl ||
      logoEl.contains(state.currentPlatform.el)
    );
  }

  function isLegacyTelemetryEligible() {
    if (legacyTelemetryRevealed) return false;
    if (!state.control) return false;
    if (!logoVisible) return false;
    if (!isStandingOnLogo()) return false;
    return true;
  }

  function resetLegacyJumpPresses() {
    jumpPresses = [];
  }

  function registerJumpPress(now) {
    if (!isLegacyTelemetryEligible()) {
      resetLegacyJumpPresses();
      return;
    }
    jumpPresses = jumpPresses.filter((t) => now - t <= 2000);
    jumpPresses.push(now);
    if (jumpPresses.length >= 3) {
      triggerLegacyTelemetry(now);
      resetLegacyJumpPresses();
    }
  }

  function hasTouchInput() {
    return coarsePointer.matches || navigator.maxTouchPoints > 0;
  }

  function shouldUseTouchHud() {
    return hasTouchInput() || window.innerWidth < 900;
  }

  function createHudButton(label, ariaLabel, extraClass = "") {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "stickman-hud-btn" + (extraClass ? " " + extraClass : "");
    btn.textContent = label;
    btn.setAttribute("aria-label", ariaLabel);
    return btn;
  }

  function bindHoldButton(btn, onStart, onEnd, usePointer = true) {
    let pointer = null;
    let key = null;
    let held = false;
    let lastPointer = null;
    let lastRelease = 0;

    function sync() {
      const active = pointer !== null || key !== null;
      if (active === held) return;
      held = active;
      btn.classList.toggle("is-held", active);
      if (active) onStart();
      else onEnd();
    }

    function releasePointer(e) {
      if (e.pointerId !== pointer) return;
      pointer = null;
      lastPointer = e.type === "pointerup" ? e.pointerId : null;
      lastRelease = e.timeStamp;
      sync();
    }

    if (usePointer) {
      btn.addEventListener("pointerdown", (e) => {
        if (!state.control || e.button !== 0 || pointer !== null) return;
        e.preventDefault();
        pointer = e.pointerId;
        btn.setPointerCapture(pointer);
        sync();
      });
      btn.addEventListener("pointerup", releasePointer);
      btn.addEventListener("pointercancel", releasePointer);
      btn.addEventListener("lostpointercapture", releasePointer);
    }

    btn.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      if (!state.control || e.repeat || key !== null) return;
      key = e.key;
      sync();
    });
    btn.addEventListener("keyup", (e) => {
      if (e.key !== key) return;
      e.preventDefault();
      key = null;
      sync();
    });
    btn.addEventListener("blur", () => {
      key = null;
      sync();
    });
    btn.addEventListener("click", (e) => {
      if (!state.control || held) return;
      if (e.detail > 0 || e.pointerType) {
        const handled = lastPointer !== null && (!e.pointerType || e.pointerId === lastPointer) &&
          e.timeStamp - lastRelease < 500;
        lastPointer = null;
        if (!usePointer || handled) return;
      }
      onStart();
      onEnd();
    });

    return () => {
      const captured = pointer;
      pointer = key = null;
      lastPointer = null;
      sync();
      if (captured !== null && btn.hasPointerCapture(captured)) {
        btn.releasePointerCapture(captured);
      }
    };
  }

  function bindDirectionPad(pad, left, right) {
    let pointer = null;
    function setDirection(direction) {
      touchDirection = direction;
      left.classList.toggle("is-direction", direction < 0);
      right.classList.toggle("is-direction", direction > 0);
    }

    function reset() {
      const captured = pointer;
      pointer = null;
      setDirection(0);
      if (captured !== null && pad.hasPointerCapture(captured)) {
        pad.releasePointerCapture(captured);
      }
    }

    pad.addEventListener("pointerdown", (e) => {
      if (!state.control || e.button !== 0 || pointer !== null) return;
      e.preventDefault();
      pointer = e.pointerId;
      pad.setPointerCapture(pointer);
      setDirection(left.contains(e.target) ? -1 : 1);
    });
    pad.addEventListener("pointermove", (e) => {
      if (e.pointerId !== pointer) return;
      const rect = pad.getBoundingClientRect();
      setDirection(e.clientX < rect.left + rect.width / 2 ? -1 : 1);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      pad.addEventListener(type, (e) => {
        if (e.pointerId === pointer) reset();
      });
    }
    return reset;
  }

  function ensureTouchHud() {
    if (touchHud) return;
    const hud = document.createElement("div");
    hud.className = "stickman-hud";
    hud.setAttribute("role", "group");
    hud.setAttribute("aria-label", "Stickman controls");
    hud.setAttribute("data-stickman-ui", "");
    hud.hidden = true;

    const pad = document.createElement("div");
    pad.className = "stickman-hud-pad";
    const left = createHudButton("◀", "Move left");
    const right = createHudButton("▶", "Move right");
    pad.append(left, right);

    const actions = document.createElement("div");
    actions.className = "stickman-hud-actions";
    const jump = createHudButton("Jump", "Jump or double jump", "stickman-hud-primary");
    const drop = createHudButton("Drop", "Drop to ground pound");
    actions.append(jump, drop);

    const exit = createHudButton("Exit", "Exit control mode", "stickman-hud-exit");
    touchHint = document.createElement("p");
    touchHint.className = "stickman-hud-tip";
    touchHint.textContent = "Tap Jump again in the air. Drop to dive.";
    touchHint.setAttribute("aria-hidden", "true");

    hud.append(pad, actions, exit, touchHint);
    document.body.appendChild(hud);
    touchHud = hud;

    const resetLeft = bindHoldButton(left, () => { input.left = true; }, () => { input.left = false; }, false);
    const resetRight = bindHoldButton(right, () => { input.right = true; }, () => { input.right = false; }, false);
    const resetJump = bindHoldButton(jump, () => pressJump("hud"), () => releaseJump("hud"));
    const resetDrop = bindHoldButton(drop, () => { input.dive = true; }, () => {});
    const resetPad = bindDirectionPad(pad, left, right);
    resetTouchControls = () => {
      resetPad();
      resetLeft();
      resetRight();
      resetJump();
      resetDrop();
    };

    exit.addEventListener("click", () => {
      setControlMode(false);
      stickman.focus({ preventScroll: true });
    });
    hud.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  function updateTouchHudVisibility() {
    const visible = state.control && shouldUseTouchHud();
    if (!visible && !touchHud) return;
    if (!touchHud) ensureTouchHud();
    if (!visible && !touchHud.hidden) {
      resetTouchControls();
      if (touchHud.contains(document.activeElement)) stickman.focus({ preventScroll: true });
    }
    touchHud.hidden = !visible;
    if (visible && hasTouchInput() && !touchHintShown) {
      touchHintShown = true;
      touchHint.classList.add("is-visible");
      window.setTimeout(() => touchHint.classList.remove("is-visible"), 4500);
    }
  }

  function isElementVisible(el) {
    if (!el || el.closest("#" + STICKMAN_ID + ", [data-stickman-ui]")) return false;
    if (el.hasAttribute("hidden")) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;
    if (Number.parseFloat(style.opacity) <= 0.01) return false;
    return true;
  }

  // Links and buttons the stickman must never sit on top of in a way that
  // swallows clicks or taps meant for the page.
  function refreshInteractiveRects() {
    const next = [];
    document.querySelectorAll(INTERACTIVE_SELECTORS).forEach((el) => {
      if (el.closest("#" + STICKMAN_ID + ", [data-stickman-ui]")) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      if (rect.bottom <= 0 || rect.top >= window.innerHeight) return;
      if (rect.right <= 0 || rect.left >= window.innerWidth) return;
      next.push({ el, top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right });
    });
    interactiveRects = next;
  }

  function overlapsInteractive(left, top, right, bottom, ignoreEl) {
    return interactiveRects.some((r) =>
      r.el !== ignoreEl &&
      right > r.left && left < r.right &&
      bottom > r.top && top < r.bottom
    );
  }

  // Would standing in the middle of this platform cover another control?
  function blocksInteractive(platform) {
    const width = state.width || 24;
    const height = state.height || 48;
    const left = platform.centerX - width / 2;
    return overlapsInteractive(left, platform.top - height, left + width, platform.top, platform.el);
  }

  function updatePassThrough() {
    const covering = overlapsInteractive(
      state.x,
      state.y,
      state.x + state.width,
      state.y + state.height,
      null
    );
    if (covering !== stickman.classList.contains("is-passthrough")) {
      stickman.classList.toggle("is-passthrough", covering);
    }
  }

  // Scan the DOM for visible elements with enough surface area to land on.
  function refreshPlatforms() {
    refreshInteractiveRects();
    const nodes = document.querySelectorAll(PLATFORM_SELECTORS);
    const next = [];
    nodes.forEach((el) => {
      if (!isElementVisible(el)) return;
      const rect = el.getBoundingClientRect();
      if (rect.width < MIN_PLATFORM_WIDTH || rect.height < MIN_PLATFORM_HEIGHT)
        return;
      if (rect.bottom <= 0 || rect.top >= window.innerHeight) return;
      if (rect.right <= 0 || rect.left >= window.innerWidth) return;
      next.push({
        el,
        top: rect.top,
        left: rect.left,
        right: rect.right,
        width: rect.width,
        height: rect.height,
        centerX: rect.left + rect.width / 2,
      });
    });
    // While the player is steering toward the Afterhours deck, give it a floor
    // to stand on so walking sideways into the deck actually reaches it.
    if (state.control && arcadeLaunch && !arcadeLaunch.hidden) {
      const deck = arcadeLaunch.getBoundingClientRect();
      if (deck.bottom > 0 && deck.top < window.innerHeight) {
        next.push({
          el: null,
          top: deck.bottom,
          left: Math.max(0, deck.left - 180),
          right: Math.min(window.innerWidth, deck.right + 180),
          width: deck.width + 360,
          height: 1,
          centerX: deck.left + deck.width / 2,
        });
      }
    }
    platforms = next;

    if (state.idleTarget && state.idleTarget.el) {
      const match = platforms.find((p) => p.el === state.idleTarget.el);
      state.idleTarget = match
        ? { ...match, expires: state.idleTarget.expires }
        : null;
    }
    if (state.currentPlatform && state.currentPlatform.el) {
      state.currentPlatform =
        platforms.find((p) => p.el === state.currentPlatform.el) || null;
    }

    if (zoneElements.length) {
      refreshZoneRects();
    }
    if (state.width) updatePassThrough();
  }

  let platformRefreshQueued = false;
  function schedulePlatformRefresh() {
    if (platformRefreshQueued) return;
    platformRefreshQueued = true;
    requestAnimationFrame(() => {
      platformRefreshQueued = false;
      refreshPlatforms();
    });
  }

  // Impact feedback for landings (subtle jiggle + small particles).
  function hasActiveAnimation(style) {
    const names = style.animationName.split(",");
    const durations = style.animationDuration.split(",");
    for (let i = 0; i < names.length; i += 1) {
      const name = names[i].trim();
      const duration = parseFloat((durations[i] || durations[0] || "0").trim());
      if (name && name !== "none" && duration > 0) return true;
    }
    return false;
  }

  function isReactableElement(el) {
    if (!el || el === stickman || el.closest("#" + STICKMAN_ID)) return false;
    if (!isElementVisible(el)) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < REACT_MIN_WIDTH || rect.height < REACT_MIN_HEIGHT)
      return false;
    const style = window.getComputedStyle(el);
    if (style.position === "fixed") return false;
    if (hasActiveAnimation(style)) return false;
    return true;
  }

  function canReactToElement(el, now) {
    const nextAt = reactCooldowns.get(el) || 0;
    if (now < nextAt) return false;
    reactCooldowns.set(el, now + rand(REACT_COOLDOWN_MIN, REACT_COOLDOWN_MAX));
    return true;
  }

  function jiggleElement(el, impactSpeed) {
    if (reducedMotion || !el || typeof el.animate !== "function") return;
    const style = window.getComputedStyle(el);
    const base = style.transform === "none" ? "" : style.transform;
    const baseFrame = base || "none";
    const distance = clamp(2 + impactSpeed / 420, 2, 6);
    const squash = clamp(1 - impactSpeed / 5200, 0.97, 0.99);
    const impactTransform = base
      ? `${base} translateY(${distance}px) scaleY(${squash})`
      : `translateY(${distance}px) scaleY(${squash})`;
    el.animate(
      [
        { transform: baseFrame },
        { transform: impactTransform },
        { transform: baseFrame },
      ],
      {
        duration: clamp(140 + impactSpeed / 14, 140, 200),
        easing: "cubic-bezier(0.22, 0.61, 0.36, 1)",
      }
    );
  }

  function ensureParticleLayer() {
    if (particleLayer) return particleLayer;
    const layer = document.createElement("div");
    layer.id = "stickman-impact-layer";
    layer.setAttribute("aria-hidden", "true");
    layer.style.position = "fixed";
    layer.style.inset = "0";
    layer.style.pointerEvents = "none";
    layer.style.zIndex = "9990";
    layer.style.overflow = "hidden";
    document.body.appendChild(layer);
    particleLayer = layer;
    return layer;
  }

  function spawnImpactParticles(el, impactSpeed) {
    if (reducedMotion || !el) return;
    const layer = ensureParticleLayer();
    const style = window.getComputedStyle(el);
    const baseColor = style.color || "rgba(220, 220, 230, 0.75)";
    const glyphs = [".", "-"];
    const count = Math.round(clamp(3 + impactSpeed / 480, 3, 6));
    const originX = state.x + state.width * 0.5;
    const originY = state.y + state.height - 2;

    for (let i = 0; i < count; i += 1) {
      const particle = document.createElement("span");
      particle.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
      particle.style.position = "absolute";
      particle.style.left = `${Math.round(originX)}px`;
      particle.style.top = `${Math.round(originY)}px`;
      particle.style.fontSize = "10px";
      particle.style.lineHeight = "1";
      particle.style.fontFamily =
        "\"SFMono-Regular\", \"Menlo\", \"Consolas\", \"Liberation Mono\", \"Courier New\", monospace";
      particle.style.color = baseColor;
      particle.style.opacity = "0.6";
      particle.style.pointerEvents = "none";
      layer.appendChild(particle);

      const dx = rand(-8, 8);
      const dyUp = rand(-10, -4);
      const dyDown = dyUp + rand(6, 12);
      const duration = rand(PARTICLE_LIFETIME_MIN, PARTICLE_LIFETIME_MAX);
      if (typeof particle.animate === "function") {
        const anim = particle.animate(
          [
            { transform: "translate(0, 0)", opacity: 0.6 },
            { transform: `translate(${dx}px, ${dyUp}px)`, opacity: 0.5 },
            {
              transform: `translate(${dx * 1.1}px, ${dyDown}px)`,
              opacity: 0,
            },
          ],
          { duration, easing: "ease-out" }
        );
        anim.onfinish = () => particle.remove();
      } else {
        window.setTimeout(() => {
          particle.remove();
        }, duration);
      }
    }
  }

  function spawnBurstParticles(x, y, count, color) {
    const layer = ensureParticleLayer();
    const glyphs = [".", "*"];
    for (let i = 0; i < count; i += 1) {
      const particle = document.createElement("span");
      particle.textContent = glyphs[Math.floor(Math.random() * glyphs.length)];
      particle.style.position = "absolute";
      particle.style.left = `${Math.round(x)}px`;
      particle.style.top = `${Math.round(y)}px`;
      particle.style.fontSize = "10px";
      particle.style.lineHeight = "1";
      particle.style.fontFamily =
        "\"SFMono-Regular\", \"Menlo\", \"Consolas\", \"Liberation Mono\", \"Courier New\", monospace";
      particle.style.color = color;
      particle.style.opacity = "0.7";
      particle.style.pointerEvents = "none";
      layer.appendChild(particle);

      const dx = rand(-12, 12);
      const dyUp = rand(-14, -6);
      const dyDown = dyUp + rand(8, 16);
      const duration = rand(PARTICLE_LIFETIME_MIN, PARTICLE_LIFETIME_MAX);
      if (typeof particle.animate === "function") {
        const anim = particle.animate(
          [
            { transform: "translate(0, 0)", opacity: 0.7 },
            { transform: `translate(${dx}px, ${dyUp}px)`, opacity: 0.5 },
            {
              transform: `translate(${dx * 1.1}px, ${dyDown}px)`,
              opacity: 0,
            },
          ],
          { duration, easing: "ease-out" }
        );
        anim.onfinish = () => particle.remove();
      } else {
        window.setTimeout(() => {
          particle.remove();
        }, duration);
      }
    }
  }

  function triggerImpactFeedback(el, impactSpeed, now) {
    if (!el) return;
    if (!isReactableElement(el)) return;
    if (!canReactToElement(el, now)) return;
    jiggleElement(el, impactSpeed);
    spawnImpactParticles(el, impactSpeed);
  }

  // Field manager (physics anomalies).
  function addZoneElement(el, type) {
    const config = ZONE_CONFIG[type];
    if (!config) return;
    if (zoneMap.has(el)) return;
    zoneMap.set(el, type);
    zoneElements.push({
      el,
      type,
      priority: config.priority,
      rect: null,
    });
  }

  function setupZoneElements() {
    zoneElements = [];
    zoneMap = new WeakMap();

    document.querySelectorAll("[data-stickman-zone]").forEach((el) => {
      const type = el.getAttribute("data-stickman-zone");
      addZoneElement(el, type);
    });

    ZONE_FALLBACKS.forEach((def) => {
      document.querySelectorAll(def.selector).forEach((el) => {
        addZoneElement(el, def.type);
      });
    });

    refreshZoneRects();
  }

  function refreshZoneRects() {
    zoneElements.forEach((zone) => {
      zone.rect = zone.el.getBoundingClientRect();
    });
  }

  function getZoneEntryForElement(el) {
    if (!el) return null;
    let best = null;
    for (const zone of zoneElements) {
      if (zone.el === el || zone.el.contains(el)) {
        if (!best || zone.priority > best.priority) {
          best = zone;
        }
      }
    }
    return best;
  }

  function findZoneAtFoot() {
    const footX = state.x + state.width * 0.5;
    const footY = state.y + state.height + 2;
    let best = null;
    for (const zone of zoneElements) {
      const rect = zone.rect;
      if (!rect) continue;
      if (footX < rect.left || footX > rect.right) continue;
      if (footY < rect.top - 6 || footY > rect.top + 8) continue;
      if (!best || zone.priority > best.priority) {
        best = zone;
      }
    }
    return best;
  }

  function resolveActiveZone() {
    if (!state.onGround) return null;
    if (state.currentPlatform && state.currentPlatform.el) {
      const zone = getZoneEntryForElement(state.currentPlatform.el);
      if (zone) return zone;
    }
    return findZoneAtFoot();
  }

  function updateZoneState(dt, now) {
    const activeZone = resolveActiveZone();
    zoneState.activeType = activeZone ? activeZone.type : null;
    zoneState.activeEl = activeZone ? activeZone.el : null;

    if (zoneState.invertUntil && now >= zoneState.invertUntil) {
      zoneState.invertUntil = 0;
    }
    if (state.onGround && zoneState.activeType !== "invertGravity") {
      zoneState.invertUntil = 0;
    }

    const config = zoneState.activeType
      ? ZONE_CONFIG[zoneState.activeType]
      : null;
    const targetGravityMul = config ? config.gravityMul : 1;
    const targetJumpMul = config ? config.jumpMul : 1;

    zoneState.targetJumpMul = targetJumpMul;
    zoneState.targetGravityMul =
      zoneState.invertUntil && now < zoneState.invertUntil
        ? ZONE_CONFIG.invertGravity.gravityMul
        : targetGravityMul;

    const t = 1 - Math.exp(-ZONE_SMOOTH_SPEED * dt);
    zoneState.gravityMul = lerp(zoneState.gravityMul, zoneState.targetGravityMul, t);
    zoneState.jumpMul = lerp(zoneState.jumpMul, zoneState.targetJumpMul, t);
  }

  function getEffectiveGravity() {
    return GRAVITY * zoneState.gravityMul;
  }

  function getEffectiveJumpSpeed(base) {
    return base * zoneState.jumpMul;
  }

  function getZoneTint(el) {
    if (!el) return "rgba(230, 230, 238, 0.7)";
    const style = window.getComputedStyle(el);
    return style.color || "rgba(230, 230, 238, 0.7)";
  }

  function triggerInvertGravity(now) {
    if (now < zoneState.invertUntil) return;
    zoneState.invertUntil = now + rand(INVERT_MIN_DURATION, INVERT_MAX_DURATION);
    if (!reducedMotion) {
      const shake = 1.5;
      state.shakeUntil = Math.max(state.shakeUntil, now + 120);
      state.shakeMagnitude = Math.max(state.shakeMagnitude || 0, shake);
    }
  }

  // Hazard manager (rare drop + knockback).
  function setupHazardTarget() {
    hazardTargetEl = document.querySelector(DANGER_SELECTOR);
  }

  function isDangerPlatform(el) {
    if (!hazardTargetEl || !el) return false;
    return el === hazardTargetEl || hazardTargetEl.contains(el);
  }

  function setupCursedTarget() {
    cursedTargetEl = document.querySelector(CURSED_SELECTOR);
  }

  function isCursedPlatform(el) {
    if (!cursedTargetEl || !el) return false;
    return (
      el === cursedTargetEl ||
      cursedTargetEl.contains(el) ||
      el.contains(cursedTargetEl)
    );
  }

  function ensureBombElement() {
    if (bombEl) return;
    const bomb = document.createElement("pre");
    bomb.id = "stickman-bomb";
    bomb.setAttribute("aria-hidden", "true");
    bomb.textContent = BOMB_ART;
    bomb.style.position = "fixed";
    bomb.style.left = "0";
    bomb.style.top = "0";
    bomb.style.zIndex = "9995";
    bomb.style.pointerEvents = "none";
    bomb.style.fontFamily =
      "\"SFMono-Regular\", \"Menlo\", \"Consolas\", \"Liberation Mono\", \"Courier New\", monospace";
    bomb.style.fontSize = "12px";
    bomb.style.lineHeight = "1";
    bomb.style.whiteSpace = "pre";
    bomb.style.color = "#f6f6fb";
    bomb.style.textShadow = "0 1px 2px rgba(0, 0, 0, 0.6)";
    bomb.style.transform = "translate3d(0, 0, 0)";
    bomb.style.display = "none";
    document.body.appendChild(bomb);
    bombEl = bomb;

    bombEl.style.visibility = "hidden";
    bombEl.style.display = "block";
    const rect = bombEl.getBoundingClientRect();
    bombState.width = rect.width;
    bombState.height = rect.height;
    bombEl.style.display = "none";
    bombEl.style.visibility = "visible";
  }

  function spawnBomb(platformTop, now) {
    ensureBombElement();
    bombState.active = true;
    bombState.phase = "drop";
    bombState.spawnedAt = now;
    bombState.vy = 0;
    const landingTop =
      platformTop == null ? getGroundTop() : Math.min(platformTop, getGroundTop());
    bombState.targetY = landingTop - bombState.height;

    const offset =
      rand(BOMB_OFFSET_MIN, BOMB_OFFSET_MAX) * (Math.random() < 0.5 ? -1 : 1);
    const stickCenterX = state.x + state.width / 2;
    bombState.x = clamp(
      stickCenterX + offset - bombState.width / 2,
      6,
      window.innerWidth - bombState.width - 6
    );
    bombState.y = BOMB_SPAWN_Y;
    bombEl.textContent = BOMB_ART;
    bombEl.style.display = "block";
    bombState.cooldownUntil =
      now + rand(BOMB_COOLDOWN_MIN, BOMB_COOLDOWN_MAX);
    bombState.triggers += 1;
  }

  function maybeTriggerBomb(landedEl, platformTop, now) {
    if (!landedEl || !isDangerPlatform(landedEl)) return;
    if (bombState.active) return;
    if (bombState.triggers >= BOMB_MAX_TRIGGERS) return;
    if (now < bombState.cooldownUntil) return;
    spawnBomb(platformTop, now);
  }

  function applyBombImpulse(now) {
    const bombCenterX = bombState.x + bombState.width / 2;
    const bombCenterY = bombState.y + bombState.height / 2;
    const stickCenterX = state.x + state.width / 2;
    const stickCenterY = state.y + state.height / 2;
    const dx = stickCenterX - bombCenterX;
    const kickX = clamp(dx * 2.2, -260, 260);
    const upwardKick = JUMP_SPEED * 1.3;

    state.vx += kickX;
    state.vy -= upwardKick;
    state.onGround = false;
    state.inputLockedUntil = now + 400;
    state.ragdollUntil = now + 400;
    state.behaviorState = "normal";
    state.animName = "";
    state.animFrame = 0;
    state.animNextAt = 0;

    if (!reducedMotion) {
      state.shakeUntil = now + rand(120, 180);
      state.shakeMagnitude = rand(BOMB_SHAKE_MIN, BOMB_SHAKE_MAX);
    }
  }

  function updateBomb(dt, now) {
    if (!bombState.active || !bombEl) return;

    if (bombState.phase === "drop") {
      bombState.vy += BOMB_GRAVITY * dt;
      bombState.y += bombState.vy * dt;
      if (bombState.y >= bombState.targetY) {
        bombState.y = bombState.targetY;
        bombState.vy = 0;
        bombState.phase = "fuse";
        bombState.fuseUntil = now + rand(BOMB_FUSE_MIN, BOMB_FUSE_MAX);
      }
    } else if (bombState.phase === "fuse") {
      if (now >= bombState.fuseUntil) {
        bombState.phase = "explode";
        bombState.explodeUntil = now + BOMB_EXPLODE_DURATION;
        bombEl.textContent = BOMB_EXPLODE_ART;
        applyBombImpulse(now);
        const count = reducedMotion ? 2 : 4;
        spawnBurstParticles(
          bombState.x + bombState.width / 2,
          bombState.y + bombState.height / 2,
          count,
          "rgba(240, 240, 248, 0.7)"
        );
      }
    } else if (bombState.phase === "explode") {
      if (now >= bombState.explodeUntil) {
        bombState.active = false;
        bombState.phase = "idle";
        bombEl.style.display = "none";
        bombEl.textContent = BOMB_ART;
      }
    }

    bombEl.style.transform = `translate3d(${Math.round(
      bombState.x
    )}px, ${Math.round(bombState.y)}px, 0)`;
  }

  // Deferred event manager (delayed consequence).
  function createDeferredEventManager() {
    const managerState = {
      armed: false,
      armedAt: 0,
      fireAt: 0,
      forceAt: 0,
      cooldownUntil: 0,
      triggers: 0,
      sourceEl: null,
      pendingType: null,
    };
    const dropState = {
      active: false,
      phase: "idle",
      x: 0,
      y: 0,
      vy: 0,
      width: 0,
      height: 0,
      leadUntil: 0,
      gentle: false,
    };
    let dropEl = null;

    function ensureDropElement() {
      if (dropEl) return dropEl;
      const layer = ensureParticleLayer();
      const el = document.createElement("span");
      el.id = "stickman-deferred-drop";
      el.setAttribute("aria-hidden", "true");
      el.textContent = DEFERRED_DROP_GLYPH;
      el.style.position = "absolute";
      el.style.left = "0";
      el.style.top = "0";
      el.style.zIndex = "9992";
      el.style.pointerEvents = "none";
      el.style.fontFamily =
        "\"SFMono-Regular\", \"Menlo\", \"Consolas\", \"Liberation Mono\", \"Courier New\", monospace";
      el.style.fontSize = "12px";
      el.style.lineHeight = "1";
      el.style.whiteSpace = "pre";
      el.style.color = "#f6f6fb";
      el.style.textShadow = "0 1px 2px rgba(0, 0, 0, 0.6)";
      el.style.transform = "translate3d(0, 0, 0)";
      el.style.display = "none";
      layer.appendChild(el);
      dropEl = el;

      dropEl.style.visibility = "hidden";
      dropEl.style.display = "block";
      const rect = dropEl.getBoundingClientRect();
      dropState.width = rect.width;
      dropState.height = rect.height;
      dropEl.style.display = "none";
      dropEl.style.visibility = "visible";
      return dropEl;
    }

    function hideDrop() {
      if (dropEl) dropEl.style.display = "none";
      dropState.active = false;
      dropState.phase = "idle";
    }

    function canFire(now) {
      if (bombState.active && bombState.phase === "explode") return false;
      if (state.behaviorState === "stumble") return false;
      if (now < state.inputLockedUntil) return false;
      if (now < state.ragdollUntil) return false;
      if (now < state.pauseUntil) return false;
      if (state.onGround) return true;
      return (
        state.y + state.height >=
          getGroundTop() - DEFERRED_NEAR_GROUND_MARGIN &&
        state.vy >= DEFERRED_NEAR_GROUND_VY
      );
    }

    function startDrop(now, gentle) {
      const el = ensureDropElement();
      const stickCenterX = state.x + state.width / 2;
      const offset = rand(-12, 12);
      dropState.x = clamp(
        stickCenterX + offset - dropState.width / 2,
        6,
        window.innerWidth - dropState.width - 6
      );
      dropState.y = -dropState.height - 12;
      dropState.vy = 0;
      dropState.leadUntil = now + DEFERRED_DROP_LEAD;
      dropState.gentle = gentle;
      dropState.active = true;
      dropState.phase = "lead";
      el.style.display = "none";
    }

    function applyDropImpact(now, gentle) {
      const stickCenterX = state.x + state.width / 2;
      const dropCenterX = dropState.x + dropState.width / 2;
      const dx = stickCenterX - dropCenterX;
      const power = gentle ? 0.6 : 1;
      const kickX = clamp(dx * 1.2, -140, 140) * power;
      const upwardKick = JUMP_SPEED * (gentle ? 0.35 : 0.5);

      state.vx += kickX;
      state.vy -= upwardKick;
      state.onGround = false;
      state.inputLockedUntil = Math.max(
        state.inputLockedUntil,
        now + (gentle ? 120 : 180)
      );

      if (!reducedMotion) {
        const shake = gentle ? 1 : 1.6;
        state.shakeUntil = Math.max(state.shakeUntil, now + 110);
        state.shakeMagnitude = Math.max(state.shakeMagnitude || 0, shake);
      }

      const count = reducedMotion ? 1 : gentle ? 2 : 3;
      spawnBurstParticles(
        dropState.x + dropState.width / 2,
        dropState.y + dropState.height / 2,
        count,
        "rgba(230, 230, 238, 0.7)"
      );
    }

    function updateDrop(dt, now) {
      if (!dropState.active) return;
      const el = ensureDropElement();
      if (dropState.phase === "lead") {
        if (now < dropState.leadUntil) return;
        dropState.phase = "fall";
        el.style.display = "block";
      }

      dropState.vy += DEFERRED_DROP_GRAVITY * dt;
      dropState.y += dropState.vy * dt;

      const stickCenterX = state.x + state.width / 2;
      const dropCenterX = dropState.x + dropState.width / 2;
      const dx = Math.abs(stickCenterX - dropCenterX);
      const dropBottom = dropState.y + dropState.height;
      if (
        dx <= state.width * 0.5 &&
        dropBottom >= state.y + 2 &&
        dropState.y <= state.y + state.height
      ) {
        applyDropImpact(now, dropState.gentle);
        hideDrop();
        return;
      }

      if (dropState.y > getGroundTop() + 30) {
        hideDrop();
        return;
      }

      el.style.transform = `translate3d(${Math.round(
        dropState.x
      )}px, ${Math.round(dropState.y)}px, 0)`;
    }

    function triggerSlip(now, gentle) {
      const duration = rand(DEFERRED_SLIP_MIN, DEFERRED_SLIP_MAX);
      const direction = state.vx !== 0 ? Math.sign(state.vx) : state.facing;
      const impulse = gentle ? 50 : 80;
      state.slipUntil = now + duration;
      state.slipFriction = gentle ? 0.12 : DEFERRED_SLIP_FRICTION;
      state.slipDirection = direction || 1;
      state.vx = clamp(
        state.vx + state.slipDirection * impulse,
        -SPRINT_SPEED,
        SPRINT_SPEED
      );
    }

    function fire(now, gentle) {
      if (!managerState.armed) return;
      const type = managerState.pendingType || "drop";
      managerState.armed = false;
      managerState.sourceEl = null;
      managerState.pendingType = null;
      managerState.triggers += 1;

      if (type === "slip") {
        triggerSlip(now, gentle);
      } else {
        startDrop(now, gentle);
      }
    }

    function arm(triggerEl, now = performance.now()) {
      if (!triggerEl || !isCursedPlatform(triggerEl)) return;
      if (managerState.armed) return;
      if (managerState.triggers >= DEFERRED_MAX_TRIGGERS) return;
      if (now < managerState.cooldownUntil) return;

      managerState.armed = true;
      managerState.armedAt = now;
      managerState.fireAt = now + rand(DEFERRED_FIRE_MIN, DEFERRED_FIRE_MAX);
      managerState.forceAt = managerState.fireAt + DEFERRED_FORCE_DELAY;
      managerState.sourceEl = triggerEl;
      managerState.pendingType =
        Math.random() < DEFERRED_SLIP_CHANCE ? "slip" : "drop";
      managerState.cooldownUntil =
        now + rand(DEFERRED_COOLDOWN_MIN, DEFERRED_COOLDOWN_MAX);
    }

    function update(now, dt) {
      updateDrop(dt, now);
      if (!managerState.armed) return;
      if (now < managerState.fireAt) return;
      if (canFire(now)) {
        fire(now, false);
        return;
      }
      if (now >= managerState.forceAt) {
        fire(now, true);
      }
    }

    return { arm, update, fire };
  }

  const deferredEventManager = createDeferredEventManager();

  function measureStickman() {
    const rect = stickman.getBoundingClientRect();
    state.width = rect.width;
    state.height = rect.height;
  }

  function placeInitial() {
    measureStickman();
    const maxX = Math.max(0, window.innerWidth - state.width);
    const maxY = Math.max(0, window.innerHeight - state.height);
    state.x = clamp(20, 0, maxX);
    state.y = clamp(window.innerHeight - state.height - 20, 0, maxY);
  }

  function updateAria() {
    const label = state.control
      ? "Click to exit control mode"
      : "Click to control the stickman";
    stickman.setAttribute("aria-pressed", state.control ? "true" : "false");
    stickman.setAttribute("aria-label", label);
    stickman.title = label;
  }

  const DEFAULT_HINT = hint.textContent;
  let hintTimer = 0;

  function flashHint(text, duration) {
    hint.textContent = text;
    hint.classList.add("is-visible");
    window.clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => {
      hint.classList.remove("is-visible");
    }, duration);
  }

  function showHintOnce() {
    if (hintShown) return;
    hintShown = true;
    flashHint(DEFAULT_HINT, 6500);
  }

  function resetControlInput() {
    resetTouchControls();
    jumpSources.clear();
    input.left = false;
    input.right = false;
    input.sprint = false;
    input.jump = false;
    input.jumpHeld = false;
    input.dive = false;
  }

  function pressJump(source = "keyboard") {
    if (jumpSources.has(source)) return;
    jumpSources.add(source);
    if (input.jumpHeld) return;
    input.jump = true;
    input.jumpHeld = true;
    registerJumpPress(performance.now());
  }

  function releaseJump(source = "keyboard") {
    jumpSources.delete(source);
    if (jumpSources.size || !input.jumpHeld) return;
    input.jumpHeld = false;
    const cutSpeed = getEffectiveJumpSpeed(
      state.airJumpUsed ? AIR_JUMP_CUT_SPEED : JUMP_CUT_SPEED
    );
    if (state.vy < -cutSpeed) {
      state.vy = -cutSpeed;
    }
  }

  function setControlMode(enabled) {
    state.control = enabled;
    stickman.classList.toggle("is-controlled", enabled);
    updateAria();
    if (arcadeShortcut) arcadeShortcut.hidden = !enabled || arcadeLaunch.hidden;

    state.behaviorState = "normal";
    state.vibeName = null;
    state.vibeUntil = 0;
    state.pauseUntil = 0;
    state.stumbleUntil = 0;
    state.jumpLockedUntil = 0;
    state.inputLockedUntil = 0;
    state.ragdollUntil = 0;
    state.shakeUntil = 0;
    state.shakeMagnitude = 0;
    state.idleVibeEligibleAt = 0;
    state.stareUntil = 0;
    state.animName = "";
    state.animFrame = 0;
    state.animNextAt = 0;
    resetLegacyJumpPresses();

    resetControlInput();
    state.diving = false;
    stickman.classList.remove("is-diving");
    if (!enabled) hint.classList.remove("is-visible");

    updateTouchHudVisibility();

    if (enabled) {
      if (!hasTouchInput()) showHintOnce();
      startLoop();
    } else if (idleEnabled) {
      state.idleTarget = null;
      state.idleRestUntil = performance.now() + rand(600, 1400);
      startLoop();
    } else {
      stopLoop();
    }
  }

  function pickIdleTarget(now) {
    if (!platforms.length) {
      state.idleTarget = {
        el: null,
        top: getGroundTop(),
        centerX: window.innerWidth * 0.5,
        expires: now + IDLE_TARGET_TTL,
      };
      return;
    }

    const landable = platforms.filter((p) => p.el);
    let candidates = landable.filter((p) => !blocksInteractive(p));
    if (state.currentPlatform && state.currentPlatform.el) {
      candidates = candidates.filter((p) => p.el !== state.currentPlatform.el);
    }
    if (!candidates.length) {
      candidates = landable.length ? landable : platforms.slice();
    }

    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    state.idleTarget = {
      ...chosen,
      expires: now + IDLE_TARGET_TTL + rand(0, 4000),
    };
  }

  function updateIdle(dt, now) {
    const slipActive = now < state.slipUntil && state.onGround;
    const slipFriction = slipActive ? state.slipFriction : 1;
    if (state.behaviorState === "idleVibe" || now < state.pauseUntil) {
      state.vx = approach(state.vx, 0, IDLE_DECEL * slipFriction * dt);
      return;
    }
    if (state.idleRestUntil > now) {
      state.vx = approach(state.vx, 0, IDLE_DECEL * slipFriction * dt);
      return;
    }

    if (!state.idleTarget || now > state.idleTarget.expires) {
      pickIdleTarget(now);
    }
    const target = state.idleTarget;
    if (!target) return;

    const desiredX = target.centerX - state.width / 2;
    const dx = desiredX - state.x;
    const distance = Math.abs(dx);

    if (distance < 6 && state.onGround) {
      state.vx = approach(state.vx, 0, IDLE_DECEL * slipFriction * dt);
      state.idleTarget = null;
      state.idleRestUntil = now + rand(700, 1600);
      return;
    }

    const desiredVx = Math.sign(dx) * IDLE_SPEED;
    state.vx = approach(state.vx, desiredVx, IDLE_ACCEL * dt);

    if (
      state.onGround &&
      target.top < state.y - 10 &&
      distance < 80 &&
      now - state.lastIdleJumpAt > 700 &&
      Math.random() < 0.6
    ) {
      state.vy = -getEffectiveJumpSpeed(IDLE_JUMP_SPEED);
      state.onGround = false;
      state.lastIdleJumpAt = now;
      if (zoneState.activeType === "lowGravity") {
        const count = reducedMotion ? 0 : 2;
        if (count) {
          spawnBurstParticles(
            state.x + state.width * 0.5,
            state.y + state.height - 2,
            count,
            getZoneTint(zoneState.activeEl)
          );
        }
      }
    }
  }

  function updateControl(dt, now) {
    const inputLocked = now < state.inputLockedUntil;
    const locked =
      state.behaviorState === "stumble" || now < state.pauseUntil || inputLocked;
    const maxSpeed = input.sprint ? SPRINT_SPEED : CONTROL_SPEED;
    const slipActive = now < state.slipUntil && state.onGround;
    const slipFriction = slipActive ? state.slipFriction : 1;

    if (locked) {
      const decel = (state.onGround ? RUN_DECEL : AIR_DECEL) * slipFriction;
      state.vx = approach(state.vx, 0, decel * dt);
    } else {
      const move = touchDirection || Number(input.right) - Number(input.left);

      if (move !== 0) {
        const accel = state.onGround ? RUN_ACCEL : RUN_ACCEL * 0.6;
        state.vx += move * accel * dt;
      } else {
        const decel = (state.onGround ? RUN_DECEL : AIR_DECEL) * slipFriction;
        if (Math.abs(state.vx) <= decel * dt) {
          state.vx = 0;
        } else {
          state.vx -= Math.sign(state.vx) * decel * dt;
        }
      }
    }

    state.vx = clamp(state.vx, -maxSpeed, maxSpeed);

    if (input.dive && !locked && !state.onGround && !state.diving) {
      state.diving = true;
      stickman.classList.add("is-diving");
    }
    input.dive = false;

    if (inputLocked) {
      input.jump = false;
      input.jumpHeld = false;
    }
    if (now < state.jumpLockedUntil) {
      input.jump = false;
    }
    if (input.jump && !state.diving) {
      if (state.onGround) {
        state.vy = -getEffectiveJumpSpeed(input.jumpHeld ? JUMP_SPEED : JUMP_CUT_SPEED);
        state.onGround = false;
        if (zoneState.activeType === "lowGravity") {
          const count = reducedMotion ? 0 : 3;
          if (count) {
            spawnBurstParticles(
              state.x + state.width * 0.5,
              state.y + state.height - 2,
              count,
              getZoneTint(zoneState.activeEl)
            );
          }
        }
        if (zoneState.activeType === "invertGravity") {
          triggerInvertGravity(now);
        }
      } else if (!state.airJumpUsed) {
        state.airJumpUsed = true;
        state.vy = -getEffectiveJumpSpeed(
          input.jumpHeld ? AIR_JUMP_SPEED : AIR_JUMP_CUT_SPEED
        );
        if (!reducedMotion) {
          spawnBurstParticles(state.x + state.width / 2, state.y + state.height, 5, "#9ff4ff");
        }
      }
    }
    input.jump = false;
  }

  // Idle vibe selection + state transitions.
  function pickIdleVibe() {
    const total = IDLE_VIBE_CHOICES.reduce((sum, choice) => {
      return sum + choice.weight;
    }, 0);
    let roll = Math.random() * total;
    for (const choice of IDLE_VIBE_CHOICES) {
      roll -= choice.weight;
      if (roll <= 0) return choice.name;
    }
    return IDLE_VIBE_CHOICES[0].name;
  }

  function startIdleVibe(now) {
    const vibeName = pickIdleVibe();
    const vibe = IDLE_VIBES[vibeName];
    state.behaviorState = "idleVibe";
    state.vibeName = vibeName;
    state.vibeUntil = now + vibe.duration;
    state.vibeCooldownUntil =
      now + rand(IDLE_VIBE_COOLDOWN_MIN, IDLE_VIBE_COOLDOWN_MAX);
    state.idleVibeEligibleAt = 0;
    state.animName = "";
    state.animFrame = 0;
    state.animNextAt = 0;
  }

  function endIdleVibe() {
    state.behaviorState = "normal";
    state.vibeName = null;
    state.vibeUntil = 0;
    state.animName = "";
    state.animFrame = 0;
    state.animNextAt = 0;
  }

  function maybeTriggerIdleVibe(now) {
    if (reducedMotion || state.control || !idleEnabled) return;
    if (!state.onGround || Math.abs(state.vx) > 0.5) {
      state.idleVibeEligibleAt = 0;
      return;
    }
    if (state.behaviorState !== "normal") return;
    if (now < state.vibeCooldownUntil) return;
    if (!state.idleVibeEligibleAt) {
      state.idleVibeEligibleAt =
        now + rand(IDLE_VIBE_MIN_DELAY, IDLE_VIBE_MAX_DELAY);
    }
    if (now >= state.idleVibeEligibleAt) {
      startIdleVibe(now);
    }
  }

  // Rare stumble trigger while running.
  function startStumble(now) {
    const duration = reducedMotion ? 220 : STUMBLE_DURATION;
    state.behaviorState = "stumble";
    state.stumbleUntil = now + duration;
    state.stumbleCooldownUntil =
      now + rand(STUMBLE_COOLDOWN_MIN, STUMBLE_COOLDOWN_MAX);
    state.jumpLockedUntil = now + duration + STUMBLE_LOCK_EXTRA;
    state.vx *= 0.3;
    state.animName = "";
    state.animFrame = 0;
    state.animNextAt = 0;
  }

  function maybeTriggerStumble(now, dt) {
    if (state.behaviorState !== "normal") return;
    if (!state.onGround) return;
    if (state.control && (touchDirection || input.left || input.right)) return;
    if (Math.abs(state.vx) < 60) return;
    if (now < state.stumbleCooldownUntil) return;
    // ~0.5%–1% chance per second while running.
    const chance = STUMBLE_RATE * dt;
    if (Math.random() < chance) {
      startStumble(now);
    }
  }

  // Legacy telemetry artifact (console-only, gated).
  function decodeObserverPayload() {
    try {
      return atob(observerPayload);
    } catch (err) {
      return null;
    }
  }

  function revealLegacyTelemetry(lines) {
    const title = "render cache";
    console.groupCollapsed(title);
    let totalDelay = 0;
    lines.forEach((line) => {
      const stepDelay = 80 + Math.floor(Math.random() * 70);
      totalDelay += stepDelay;
      window.setTimeout(() => {
        console.log(line);
      }, totalDelay);
    });
    window.setTimeout(() => {
      console.groupEnd();
    }, totalDelay + 40);
  }

  function showDebugOverlay(lines) {
    const overlay = document.createElement("div");
    overlay.textContent = lines.join("\n");
    overlay.setAttribute("aria-hidden", "true");
    overlay.style.position = "fixed";
    overlay.style.top = "12px";
    overlay.style.right = "12px";
    overlay.style.zIndex = "9000";
    overlay.style.pointerEvents = "none";
    overlay.style.fontFamily =
      "\"SFMono-Regular\", \"Menlo\", \"Consolas\", \"Liberation Mono\", \"Courier New\", monospace";
    overlay.style.fontSize = "11px";
    overlay.style.lineHeight = "1.3";
    overlay.style.color = "rgba(230, 230, 238, 0.7)";
    overlay.style.background = "rgba(10, 10, 14, 0.6)";
    overlay.style.border = "1px solid rgba(255, 255, 255, 0.15)";
    overlay.style.borderRadius = "8px";
    overlay.style.padding = "6px 8px";
    overlay.style.whiteSpace = "pre";
    overlay.style.boxShadow = "0 10px 24px rgba(0, 0, 0, 0.35)";
    if (!reducedMotion) {
      overlay.style.transition = "opacity 0.2s ease";
    }
    document.body.appendChild(overlay);

    window.setTimeout(() => {
      overlay.remove();
    }, 11000);
  }

  function triggerLegacyTelemetry(now) {
    if (legacyTelemetryRevealed) return;
    legacyTelemetryRevealed = true;

    state.pauseUntil = now + 500;
    state.stareUntil = now + 650;
    state.animName = "";
    state.animFrame = 0;
    state.animNextAt = 0;

    const decoded = decodeObserverPayload();
    if (!decoded) return;
    const lines = decoded.split("\n");
    revealLegacyTelemetry(lines);

    if (!reducedMotion) {
      const sample = [lines[0], lines[3], lines[lines.length - 1]].filter(
        Boolean
      );
      showDebugOverlay(sample);
    }
  }

  function findLandingPlatform(prevBottom, nextBottom, nextX) {
    const pad = Math.min(10, state.width * 0.2);
    const charLeft = nextX + pad;
    const charRight = nextX + state.width - pad;

    let best = null;
    let bestTop = Infinity;

    for (const p of platforms) {
      if (p.top < prevBottom - 1 || p.top > nextBottom + 1) continue;
      if (charRight <= p.left + 4 || charLeft >= p.right - 4) continue;
      if (p.top < bestTop) {
        bestTop = p.top;
        best = p;
      }
    }

    const groundTop = getGroundTop();
    if (nextBottom >= groundTop && groundTop < bestTop) {
      return { top: groundTop, el: null };
    }
    return best;
  }

  // Basic gravity + top-surface collision against platforms and ground.
  function applyPhysics(dt, now) {
    const wasOnGround = state.onGround;

    const gravity = getEffectiveGravity();
    state.vy = state.diving ? GROUND_POUND_SPEED : state.vy + gravity * dt;
    state.vy = clamp(state.vy, -MAX_FALL_SPEED, MAX_FALL_SPEED);

    let nextX = state.x + state.vx * dt;
    let nextY = state.y + state.vy * dt;

    const maxX = Math.max(0, window.innerWidth - state.width);
    if (nextX < 0 || nextX > maxX) {
      nextX = clamp(nextX, 0, maxX);
      state.vx = 0;
    }

    state.onGround = false;
    let impactSpeed = 0;
    let landedEl = null;
    let landedTop = null;
    let landedZone = null;

    if (state.vy >= 0) {
      const prevBottom = state.y + state.height;
      const nextBottom = nextY + state.height;
      const landing = findLandingPlatform(prevBottom, nextBottom, nextX);

      if (landing) {
        impactSpeed = Math.abs(state.vy);
        nextY = landing.top - state.height;
        state.vy = 0;
        state.onGround = true;
        state.currentPlatform = landing.el ? landing : null;
        landedEl = landing.el || null;
        landedTop = landing.top;
        if (landedEl) {
          landedZone = getZoneEntryForElement(landedEl);
        }
      } else {
        state.currentPlatform = null;
      }
    } else {
      state.currentPlatform = null;
    }

    const maxY = Math.max(0, window.innerHeight - state.height);
    state.x = nextX;
    state.y = clamp(nextY, 0, maxY);

    if (gravity < 0 && state.y <= 0 && state.vy < 0) {
      state.y = 0;
      state.vy = 0;
    }

    if (!state.onGround && state.y >= maxY) {
      impactSpeed = Math.abs(state.vy);
      state.vy = 0;
      state.onGround = true;
    }

    if (!wasOnGround && state.onGround) {
      state.airJumpUsed = false;
      if (state.diving) {
        state.diving = false;
        stickman.classList.remove("is-diving");
        if (!reducedMotion) {
          spawnBurstParticles(state.x + state.width / 2, state.y + state.height, 9, "#ffc0ed");
        }
        if (!encoreShown && landedEl?.matches("#linksList > .link-btn:nth-child(3)")) {
          encoreShown = true;
          const encore = document.createElement("span");
          encore.className = "stickman-encore";
          encore.setAttribute("aria-hidden", "true");
          encore.textContent = "♪ afters? ♫";
          stickman.appendChild(encore);
          window.setTimeout(() => encore.remove(), 2200);
        }
      }
      const strength = Math.min(1, impactSpeed / MAX_FALL_SPEED);
      state.landSquashUntil = now + LAND_SQUASH_DURATION;
      state.landSquashStrength = strength;
      if (impactSpeed > LAND_DUST_THRESHOLD) {
        state.dustUntil = now + LAND_DUST_DURATION;
        if (!reducedMotion) {
          spawnBurstParticles(
            state.x + state.width / 2,
            state.y + state.height - 2,
            2,
            "rgba(230, 230, 238, 0.6)"
          );
        }
      }
      if (landedEl) {
        triggerImpactFeedback(landedEl, impactSpeed, now);
        maybeTriggerBomb(landedEl, landedTop, now);
        deferredEventManager.arm(landedEl, now);
      }
      if (landedZone && landedZone.type === "heavyGravity") {
        const count = reducedMotion ? 0 : 3;
        if (count) {
          spawnBurstParticles(
            state.x + state.width * 0.5,
            state.y + state.height - 2,
            count,
            getZoneTint(landedZone.el)
          );
        }
      }
    }
  }

  function updateFacing() {
    if (state.vx > 5) state.facing = 1;
    if (state.vx < -5) state.facing = -1;
  }

  // Pose selection based on physics and behavior state.
  function resolvePoseName(now) {
    if (state.stareUntil && now < state.stareUntil) return "stare";
    if (state.ragdollUntil && now < state.ragdollUntil) return "fall";
    if (state.behaviorState === "idleVibe" && state.vibeName) return state.vibeName;
    if (state.behaviorState === "stumble") return "stumble";
    if (state.diving) return "dive";
    if (!state.onGround) return state.vy < 0 ? "jump" : "fall";
    return "stand";
  }

  function updateArtTransform(now) {
    if (reducedMotion || now >= state.landSquashUntil) {
      if (art.style.transform) art.style.transform = "";
      return;
    }
    const t = 1 - (state.landSquashUntil - now) / LAND_SQUASH_DURATION;
    const ease = 1 - Math.pow(1 - t, 2);
    const squash = 0.18 * state.landSquashStrength * (1 - ease);
    art.style.transform = `scale(${1 + squash * 0.6}, ${1 - squash})`;
  }

  // Procedural walk: stride is driven by distance travelled, so feet keep pace
  // with the body at any speed and the pose blends smoothly between states.
  function updateAnimation(now) {
    const dt = state.lastAnimAt ? (now - state.lastAnimAt) / 1000 : 0;
    state.lastAnimAt = now;
    figure.update({
      dt,
      pose: resolvePoseName(now),
      speed: Math.abs(state.vx),
      maxSpeed: SPRINT_SPEED,
      grounded: state.onGround,
      direction: state.facing,
      reduced: reducedMotion,
      heightPx: state.height,
    });
    updateArtTransform(now);
  }

  function getShakeOffset(now) {
    if (!state.shakeUntil || now >= state.shakeUntil) return { x: 0, y: 0 };
    const mag = state.shakeMagnitude || 0;
    return { x: rand(-mag, mag), y: rand(-mag, mag) };
  }

  function render(now) {
    const shake = getShakeOffset(now);
    // Sub-pixel positions keep slow walks from stepping a whole pixel at a time.
    stickman.style.transform = `translate3d(${(state.x + shake.x).toFixed(2)}px, ${(
      state.y + shake.y
    ).toFixed(2)}px, 0)`;
    updateAnimation(now);
    updatePassThrough();
  }

  function step(now) {
    if (!state.running) return;

    if (!state.control && !idleEnabled) {
      stopLoop();
      return;
    }

    const dt = Math.min(0.05, (now - state.lastTime) / 1000);
    state.lastTime = now;

    updateZoneState(dt, now);

    if (state.control) {
      updateControl(dt, now);
    } else if (idleEnabled) {
      updateIdle(dt, now);
    }

    applyPhysics(dt, now);
    updateBomb(dt, now);
    deferredEventManager.update(now, dt);
    updateFacing();

    // Idle vibes and stumble state transitions.
       if (!state.control || !logoVisible) {
      resetLegacyJumpPresses();
    } else if (state.onGround && !isStandingOnLogo()) {
      resetLegacyJumpPresses();
    }
 
    if (state.behaviorState === "idleVibe") {
      if (state.control || !state.onGround || now >= state.vibeUntil) {
        endIdleVibe();
      }
    }

    if (state.behaviorState === "stumble") {
      if (!state.onGround) {
        state.behaviorState = "normal";
        state.animName = "";
        state.animFrame = 0;
        state.animNextAt = 0;
      } else if (now >= state.stumbleUntil) {
        state.behaviorState = "normal";
        state.animName = "";
        state.animFrame = 0;
        state.animNextAt = 0;
        if (Math.random() < 0.5) {
          state.pauseUntil = now + STUMBLE_RECOVER_PAUSE;
        }
      }
    }

    if (state.behaviorState === "normal") {
      maybeTriggerIdleVibe(now);
      maybeTriggerStumble(now, dt);
    }

    render(now);
    if (state.control && arcadeLaunch && !arcadeLaunch.hidden) {
      const deck = arcadeLaunch.getBoundingClientRect();
      const bump = state.x + state.width > deck.left && state.x < deck.right &&
        state.y + state.height > deck.top && state.y < deck.bottom;
      if (bump) {
        document.dispatchEvent(new Event("afterhours:bump"));
        if (!state.running) return;
      }
    }
    rafId = requestAnimationFrame(step);
  }

  function startLoop() {
    if (state.running || document.documentElement.classList.contains("crate-running")) return;
    state.running = true;
    state.lastTime = performance.now();
    rafId = requestAnimationFrame(step);
  }

  function stopLoop() {
    if (!state.running) return;
    state.running = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
  }

  function handleKeyDown(e) {
    if (!state.control || e.defaultPrevented) return;
    const key = e.key.toLowerCase();
    if (key === "escape") {
      e.preventDefault();
      setControlMode(false);
      if (e.target?.closest?.(".stickman-hud")) stickman.focus({ preventScroll: true });
      return;
    }
    if (
      e.ctrlKey || e.altKey || e.metaKey ||
      e.target?.isContentEditable ||
      e.target?.closest?.("input, textarea, select") ||
      (key === " " && (e.target === arcadeShortcut || e.target?.closest?.(".stickman-hud button")))
    ) return;

    if (key === "arrowleft" || key === "a") {
      input.left = true;
      e.preventDefault();
    }
    if (key === "arrowright" || key === "d") {
      input.right = true;
      e.preventDefault();
    }
    if (key === "arrowup" || key === "w" || key === " " || key === "spacebar") {
      if (!e.repeat) pressJump();
      e.preventDefault();
    }
    if (key === "arrowdown" || key === "s") {
      if (!e.repeat) input.dive = true;
      e.preventDefault();
    }
    if (key === "shift") {
      input.sprint = true;
      e.preventDefault();
    }
  }

  function handleKeyUp(e) {
    if (!state.control || e.defaultPrevented) return;
    const key = e.key.toLowerCase();

    if (key === "arrowleft" || key === "a") {
      input.left = false;
      e.preventDefault();
    }
    if (key === "arrowright" || key === "d") {
      input.right = false;
      e.preventDefault();
    }
    if (key === "arrowup" || key === "w" || key === " " || key === "spacebar") {
      if (!jumpSources.has("keyboard")) return;
      releaseJump();
      e.preventDefault();
    }
    if (key === "shift") {
      input.sprint = false;
      e.preventDefault();
    }
  }

  function handleResize() {
    measureStickman();
    state.x = clamp(state.x, 0, Math.max(0, window.innerWidth - state.width));
    state.y = clamp(state.y, 0, Math.max(0, window.innerHeight - state.height));
    schedulePlatformRefresh();
    updateTouchHudVisibility();
    if (!state.running) render(performance.now());
  }

  stickman.addEventListener("click", () => {
    setControlMode(!state.control);
  });

  stickman.addEventListener("keydown", (e) => {
    if (!state.control) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setControlMode(true);
      }
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      setControlMode(false);
    }
  });

  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", resetControlInput);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) resetControlInput();
  });
  coarsePointer.addEventListener("change", updateTouchHudVisibility);
  document.addEventListener("afterhours:approach", () => {
    if (!arcadeLaunch || arcadeLaunch.hidden) return;
    const deck = arcadeLaunch.getBoundingClientRect();
    setControlMode(true);
    refreshPlatforms();
    // Start on the deck's floor, a few steps to its left, so one move right
    // walks straight into it.
    state.x = Math.max(0, deck.left - state.width - 28);
    state.y = Math.max(0, deck.bottom - state.height);
    state.vx = state.vy = 0;
    state.onGround = true;
    state.currentPlatform = null;
    render(performance.now());
    stickman.focus({ preventScroll: true });
    flashHint(
      hasTouchInput()
        ? "Tap ▶ to walk into the deck and start the Gold Hunt."
        : "Press → or D to walk into the deck and start the Gold Hunt.",
      4500
    );
  });
  document.addEventListener("afterhours:open", () => {
    if (state.control) setControlMode(false);
    stopLoop();
  });
  document.addEventListener("afterhours:close", () => {
    if (idleEnabled) startLoop();
  });
  window.addEventListener("scroll", schedulePlatformRefresh, { passive: true });
  window.addEventListener("resize", handleResize, { passive: true });

  if (typeof prefersReducedMotionQuery.addEventListener === "function") {
    prefersReducedMotionQuery.addEventListener("change", (event) => {
      reducedMotion = event.matches;
      idleEnabled = !reducedMotion;
      if (reducedMotion && state.behaviorState === "idleVibe") {
        endIdleVibe();
      }
      if (!idleEnabled && !state.control) {
        stopLoop();
      } else {
        startLoop();
      }
    });
  } else if (typeof prefersReducedMotionQuery.addListener === "function") {
    prefersReducedMotionQuery.addListener((event) => {
      reducedMotion = event.matches;
      idleEnabled = !reducedMotion;
      if (reducedMotion && state.behaviorState === "idleVibe") {
        endIdleVibe();
      }
      if (!idleEnabled && !state.control) {
        stopLoop();
      } else {
        startLoop();
      }
    });
  }

  setupZoneElements();
  refreshPlatforms();
  placeInitial();
  render(performance.now());

  setupLogoObserver();
  setupHazardTarget();
  setupCursedTarget();

  window.setInterval(refreshPlatforms, 1600);
  window.addEventListener("load", () => {
    refreshPlatforms();
    handleResize();
  });

  if (idleEnabled) {
    startLoop();
  }
})();
