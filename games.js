"use strict";

(() => {
  const canvas = document.getElementById("foundry");
  const ctx = canvas.getContext("2d", { alpha: false });
  function createParticleSprite(kind) {
    const sprite = document.createElement("canvas");
    sprite.width = 48;
    sprite.height = 48;
    const spriteContext = sprite.getContext("2d");
    if (!spriteContext) {
      throw new Error(`Could not create the ${kind} particle sprite.`);
    }

    const glow = spriteContext.createRadialGradient(24, 24, 1, 24, 24, 23);
    if (kind === "smoke") {
      glow.addColorStop(0, "rgba(191, 184, 170, 0.3)");
      glow.addColorStop(0.42, "rgba(117, 121, 118, 0.19)");
      glow.addColorStop(1, "rgba(76, 80, 78, 0)");
      spriteContext.fillStyle = glow;
      spriteContext.fillRect(0, 0, 48, 48);
    } else {
      glow.addColorStop(0, "rgba(255, 247, 190, 1)");
      glow.addColorStop(0.2, "rgba(255, 208, 105, 0.9)");
      glow.addColorStop(0.55, "rgba(255, 119, 43, 0.42)");
      glow.addColorStop(1, "rgba(255, 87, 30, 0)");
      spriteContext.fillStyle = glow;
      spriteContext.fillRect(0, 0, 48, 48);
      if (kind === "sparkle") {
        spriteContext.strokeStyle = "rgba(255, 247, 198, 0.95)";
        spriteContext.lineWidth = 1.5;
        spriteContext.beginPath();
        spriteContext.moveTo(24, 13);
        spriteContext.lineTo(24, 35);
        spriteContext.moveTo(13, 24);
        spriteContext.lineTo(35, 24);
        spriteContext.stroke();
      }
    }
    return sprite;
  }

  const SMOKE_SPRITE = createParticleSprite("smoke");
  const SPARKLE_SPRITE = createParticleSprite("sparkle");
  const GLOW_SPRITE = createParticleSprite("glow");
  function createSlagCrustSprite(state) {
    const sprite = document.createElement("canvas");
    sprite.width = 96;
    sprite.height = 40;
    const spriteContext = sprite.getContext("2d");
    if (!spriteContext) {
      throw new Error(`Could not create the ${state} slag-crust sprite.`);
    }

    const colors = {
      normal: ["#6d4934", "#30231d", "rgba(255, 139, 54, 0.2)"],
      cooling: ["#ffd16a", "#b94f27", "rgba(255, 137, 54, 0.75)"],
      blocked: ["#8c8170", "#393833", "rgba(255, 105, 45, 0.48)"]
    };
    const gradient = spriteContext.createLinearGradient(0, 7, 0, 40);
    gradient.addColorStop(0, colors[state][0]);
    gradient.addColorStop(1, colors[state][1]);
    spriteContext.shadowColor = colors[state][2];
    spriteContext.shadowBlur = state === "cooling" ? 9 : 4;
    spriteContext.beginPath();
    spriteContext.moveTo(0, 39);
    spriteContext.lineTo(0, 25);
    spriteContext.lineTo(11, 20);
    spriteContext.lineTo(20, 23);
    spriteContext.lineTo(31, 13);
    spriteContext.lineTo(42, 20);
    spriteContext.lineTo(54, 10);
    spriteContext.lineTo(65, 19);
    spriteContext.lineTo(76, 14);
    spriteContext.lineTo(86, 22);
    spriteContext.lineTo(96, 17);
    spriteContext.lineTo(96, 39);
    spriteContext.closePath();
    spriteContext.fillStyle = gradient;
    spriteContext.fill();
    spriteContext.shadowBlur = 0;
    spriteContext.strokeStyle = state === "cooling"
      ? "rgba(255, 238, 158, 0.95)"
      : "rgba(255, 129, 58, 0.75)";
    spriteContext.lineWidth = state === "cooling" ? 2 : 1.4;
    spriteContext.beginPath();
    spriteContext.moveTo(30, 18);
    spriteContext.lineTo(36, 27);
    spriteContext.lineTo(32, 34);
    spriteContext.moveTo(62, 18);
    spriteContext.lineTo(57, 26);
    spriteContext.lineTo(63, 34);
    spriteContext.stroke();
    return sprite;
  }

  const SLAG_CRUST_SPRITES = {
    normal: createSlagCrustSprite("normal"),
    cooling: createSlagCrustSprite("cooling"),
    blocked: createSlagCrustSprite("blocked")
  };
  const moltenGlowSprite = document.createElement("canvas");
  moltenGlowSprite.width = 32;
  moltenGlowSprite.height = 96;
  const moltenGlowContext = moltenGlowSprite.getContext("2d");
  if (!moltenGlowContext) {
    throw new Error("Could not create the molten-slag glow sprite.");
  }
  const moltenGlow = moltenGlowContext.createLinearGradient(0, 0, 0, 96);
  moltenGlow.addColorStop(0, "rgba(255, 104, 35, 0)");
  moltenGlow.addColorStop(0.5, "rgba(255, 117, 38, 0.2)");
  moltenGlow.addColorStop(1, "rgba(255, 75, 24, 0)");
  moltenGlowContext.fillStyle = moltenGlow;
  moltenGlowContext.fillRect(0, 0, 32, 96);
  const WIDTH = 1280;
  const HEIGHT = 720;
  const PLAYER_WIDTH = 32;
  const PLAYER_HEIGHT = 48;
  const PLAYER_GROUND_Y = HEIGHT - 163;
  const UPPER_LANE_Y = 412;
  const SLAG_CHANNEL_Y = 588;
  const WATER_RISE_INTERVAL_MS = 10000;
  const WATER_RISE_STEP = 20;
  const WATER_START_SURFACE_Y = 660;
  const WATER_MAX_SURFACE_Y = 480;
  const MAX_PLAYER_HEALTH = 100;
  const WATER_DAMAGE_PER_SECOND = 12.5;
  const WATER_HEALTH_REGEN_PER_SECOND = 8;
  const WATER_BUOYANCY_SPEED = 120;
  const WATER_GAME_OVER_SECONDS = 8;
  const LOWER_CHORD_TIMEOUT_SECONDS = 9;
  const UPPER_CHORD_TIMEOUT_SECONDS = 8;
  const LEVEL_TWO_TARGET_TIMEOUT_SECONDS = 20;
  const SLAG_COOLING_DURATION_MS = 5000;
  const LEVEL_PROGRESS_KEY = "emberworks.progress.v1";

  function loadLevelProgress() {
    try {
      const saved = window.localStorage.getItem(LEVEL_PROGRESS_KEY);
      if (saved === null) {
        return { completedLevels: [], highestUnlockedLevel: 1, score: 0, levelStats: {} };
      }

      const progress = JSON.parse(saved);
      if (
        !progress ||
        typeof progress !== "object" ||
        !Array.isArray(progress.completedLevels) ||
        !Number.isInteger(progress.highestUnlockedLevel) ||
        (progress.score !== undefined && (!Number.isInteger(progress.score) || progress.score < 0))
      ) {
        throw new Error("Stored level progress has an invalid format.");
      }
      const levelStats = {};
      if (progress.levelStats !== undefined) {
        if (
          !progress.levelStats ||
          typeof progress.levelStats !== "object" ||
          Array.isArray(progress.levelStats)
        ) {
          throw new Error("Stored level results have an invalid format.");
        }
        for (const level of [1, 2, 3]) {
          const stats = progress.levelStats[level];
          if (stats === undefined) {
            continue;
          }
          if (
            !stats ||
            !Number.isInteger(stats.score) ||
            stats.score < 0 ||
            !Number.isInteger(stats.accuracy) ||
            stats.accuracy < 0 ||
            stats.accuracy > 100 ||
            !Number.isFinite(stats.completionSeconds) ||
            stats.completionSeconds < 0 ||
            !Number.isInteger(stats.attempts) ||
            stats.attempts < 0 ||
            !Number.isInteger(stats.correctInputs) ||
            stats.correctInputs < 0 ||
            stats.correctInputs > stats.attempts
          ) {
            throw new Error(`Stored Level ${level} results have an invalid format.`);
          }
          levelStats[level] = {
            score: stats.score,
            accuracy: stats.accuracy,
            completionSeconds: stats.completionSeconds,
            attempts: stats.attempts,
            correctInputs: stats.correctInputs
          };
        }
      }
      const completedLevels = progress.completedLevels.filter(
        (level) => Number.isInteger(level) && level >= 1 && level <= 3
      );
      const unlockedByCompletion = completedLevels.includes(2)
        ? 3
        : completedLevels.includes(1) ? 2 : 1;
      return {
        completedLevels,
        highestUnlockedLevel: Math.max(
          1,
          Math.min(3, Math.max(progress.highestUnlockedLevel, unlockedByCompletion))
        ),
        score: progress.score || 0,
        levelStats
      };
    } catch (error) {
      console.error("Could not load foundry level progress.", error);
      return { completedLevels: [], highestUnlockedLevel: 1, score: 0, levelStats: {} };
    }
  }

  const savedProgress = loadLevelProgress();
  const completedLevels = new Set(savedProgress.completedLevels);
  const levelStats = savedProgress.levelStats;
  let highestUnlockedLevel = savedProgress.highestUnlockedLevel;
  const savedScore = savedProgress.score;
  let currentLevel = 1;
  let levelComplete = completedLevels.has(1);
  const SLAG_HAZARD = {
    x: 0,
    y: SLAG_CHANNEL_Y + 4,
    width: WIDTH,
    height: 54
  };
  const HAZARDS = [SLAG_HAZARD];
  const GRAVITY = 1450;
  const JUMP_SPEED = 520;
  const MAX_RUN_SPEED = 220;
  const SAFE_WALKWAYS = [
    { x: 0, width: 380 },
    { x: 450, width: 370 },
    { x: 870, width: 410 }
  ];
  const WALKWAY_GAPS = SAFE_WALKWAYS.slice(0, -1).map((walkway, index) => ({
    x: walkway.x + walkway.width,
    width: SAFE_WALKWAYS[index + 1].x - walkway.x - walkway.width
  }));
  const HAZARD_WARNING_ZONES = WALKWAY_GAPS.map((gap) => ({
    x: gap.x - 64,
    y: PLAYER_GROUND_Y - 20,
    width: gap.width + 128,
    height: SLAG_HAZARD.y - PLAYER_GROUND_Y + 20
  }));
  const UPPER_LANE_PLATFORMS = [
    { x: 0, y: UPPER_LANE_Y, width: 500, height: 10, oneWay: true },
    { x: 540, y: UPPER_LANE_Y, width: 220, height: 10, oneWay: true },
    { x: 800, y: UPPER_LANE_Y, width: WIDTH - 800, height: 10, oneWay: true }
  ];
  const MOVING_METAL_PLATFORMS = [
    {
      x: 420, initialX: 420, y: 354, width: 116, height: 12,
      minX: 365, maxX: 488, speed: 42, direction: 1, initialDirection: 1, oneWay: true
    },
    {
      x: 716, initialX: 716, y: 354, width: 116, height: 12,
      minX: 672, maxX: 806, speed: 54, direction: -1, initialDirection: -1, oneWay: true
    }
  ];
  const SLAG_CRUSTS = [
    { x: 118, y: UPPER_LANE_Y, width: 72, height: 30, startsAt: 18000, state: "normal" },
    { x: 326, y: UPPER_LANE_Y, width: 72, height: 30, startsAt: 36000, state: "normal" },
    { x: 584, y: UPPER_LANE_Y, width: 72, height: 30, startsAt: 54000, state: "normal" },
    { x: 858, y: UPPER_LANE_Y, width: 72, height: 30, startsAt: 72000, state: "normal" },
    { x: 1084, y: UPPER_LANE_Y, width: 72, height: 30, startsAt: 90000, state: "normal" }
  ];
  const SLAG_CRUST_COLLIDERS = SLAG_CRUSTS.map((crust) => ({
    x: crust.x,
    y: crust.y - crust.height,
    width: crust.width,
    height: crust.height,
    crust
  }));
  const PLATFORMS = [
    ...SAFE_WALKWAYS.map((walkway) => ({
      ...walkway,
      y: PLAYER_GROUND_Y,
      height: HEIGHT - PLAYER_GROUND_Y
    })),
    { x: 38, y: 489, width: 260, height: 10, oneWay: true },
    ...UPPER_LANE_PLATFORMS
  ];
  const UPPER_FOUNDRY_PLATFORMS = [...PLATFORMS];
  const UPPER_FOUNDRY_HAZARDS = [SLAG_HAZARD];
  const UPPER_FOUNDRY_WARNING_ZONES = HAZARD_WARNING_ZONES;
  const UPPER_FOUNDRY_BELL_LAYOUT = [
    { x: 256, y: 270, mountY: 130, zoneY: 185, zoneHeight: 220 },
    { x: 640, y: 270, mountY: 130, zoneY: 185, zoneHeight: 220 },
    { x: 1024, y: 270, mountY: 130, zoneY: 185, zoneHeight: 220 }
  ];
  const UPPER_FOUNDRY_VENT_LAYOUT = [
    { x: 169, y: 242 },
    { x: 463, y: 211 },
    { x: 804, y: 231 },
    { x: 1092, y: 255 }
  ];
  const LEVEL_TWO_PLATFORMS = [
    { x: 0, y: PLAYER_GROUND_Y, width: 360, height: HEIGHT - PLAYER_GROUND_Y },
    { x: 430, y: PLAYER_GROUND_Y, width: 390, height: HEIGHT - PLAYER_GROUND_Y },
    { x: 900, y: PLAYER_GROUND_Y, width: WIDTH - 900, height: HEIGHT - PLAYER_GROUND_Y },
    { x: 115, y: 470, width: 335, height: 10, oneWay: true },
    { x: 470, y: 470, width: 360, height: 10, oneWay: true },
    { x: 850, y: 470, width: 340, height: 10, oneWay: true },
    { x: 280, y: 405, width: 190, height: 10, oneWay: true },
    { x: 770, y: 405, width: 190, height: 10, oneWay: true },
    { x: 0, y: 340, width: 350, height: 10, oneWay: true },
    { x: 390, y: 340, width: 410, height: 10, oneWay: true },
    { x: 850, y: 340, width: WIDTH - 850, height: 10, oneWay: true }
  ];
  const LEVEL_TWO_MOVING_METAL_PLATFORMS = [
    {
      x: 345, initialX: 345, y: 520, width: 110, height: 12,
      minX: 335, maxX: 395, speed: 48, direction: 1, initialDirection: 1, oneWay: true
    },
    {
      x: 800, initialX: 800, y: 430, width: 100, height: 12,
      minX: 790, maxX: 830, speed: 38, direction: -1, initialDirection: -1,
      minY: 395, maxY: 435, initialY: 430, verticalSpeed: 30, verticalDirection: -1,
      initialVerticalDirection: -1, oneWay: true
    },
    {
      x: 345, initialX: 345, y: 300, width: 96, height: 12,
      minX: 330, maxX: 375, speed: 32, direction: 1, initialDirection: 1, oneWay: true
    }
  ];
  const LEVEL_TWO_SLAG_CRUSTS = [
    { x: 178, y: 470, width: 72, height: 30, startsAt: 18000, state: "normal" },
    { x: 570, y: 340, width: 72, height: 30, startsAt: 38000, state: "normal" },
    { x: 980, y: 470, width: 72, height: 30, startsAt: 58000, state: "normal" }
  ];
  const LEVEL_TWO_SLAG_CRUST_COLLIDERS = LEVEL_TWO_SLAG_CRUSTS.map((crust) => ({
    x: crust.x,
    y: crust.y - crust.height,
    width: crust.width,
    height: crust.height,
    crust
  }));
  const LEVEL_TWO_HAZARDS = [
    { x: 360, y: SLAG_CHANNEL_Y + 4, width: 70, height: HEIGHT - SLAG_CHANNEL_Y - 4 },
    { x: 820, y: SLAG_CHANNEL_Y + 4, width: 80, height: HEIGHT - SLAG_CHANNEL_Y - 4 },
    { x: 550, y: 526, width: 92, height: 18 }
  ];
  const LEVEL_TWO_WARNING_ZONES = [
    { x: 330, y: 500, width: 100, height: 110 },
    { x: 790, y: 500, width: 110, height: 110 },
    { x: 520, y: 440, width: 150, height: 100 }
  ];
  const LEVEL_TWO_BELL_LAYOUT = [
    { id: "A", x: 210, y: 500, mountY: 438, zoneY: 450, zoneHeight: 110 },
    { id: "B", x: 570, y: 500, mountY: 438, zoneY: 450, zoneHeight: 110 },
    { id: "C", x: 900, y: 282, mountY: 220, zoneY: 230, zoneHeight: 110 },
    { id: "D", x: 1050, y: 282, mountY: 220, zoneY: 230, zoneHeight: 110 }
  ];
  const LEVEL_TWO_VENT_LAYOUT = [
    { x: 150, y: 232 },
    { x: 440, y: 207 },
    { x: 810, y: 223 },
    { x: 1114, y: 232 }
  ];
  const LEVEL_TWO_GATE_LAYOUT = [
    { x: 344, y: 400, width: 36, height: PLAYER_GROUND_Y - 400 },
    { x: 762, y: 315, width: 36, height: 470 - 315 },
    { x: 1152, y: 190, width: 36, height: 340 - 190 }
  ];
  const LEVEL_TWO_GATES = LEVEL_TWO_GATE_LAYOUT.map((layout, index) => ({
    id: String(index + 1),
    ...layout,
    state: "locked",
    unlocked: false,
    everOpened: false,
    openProgress: 0,
    countdown: 0,
    particleTimer: 0
  }));
  const LEVEL_TWO_GATE_COLLIDERS = LEVEL_TWO_GATES.map((gate) => ({
    x: gate.x,
    y: gate.y,
    width: gate.width,
    height: gate.height,
    gate
  }));
  const ACOUSTIC_GATE = {
    x: 1164,
    y: PLAYER_GROUND_Y - 97,
    width: 108,
    height: 97,
    state: levelComplete ? "unlocked" : "locked",
    openProgress: levelComplete ? 1 : 0,
    particleTimer: 0
  };
  const UPPER_ACOUSTIC_GATE = {
    x: 1164,
    y: 256,
    width: 108,
    height: UPPER_LANE_Y - 256,
    state: levelComplete ? "unlocked" : "locked",
    openProgress: levelComplete ? 1 : 0,
    particleTimer: 0
  };
  const ACOUSTIC_GATE_COLLIDER = {
    x: ACOUSTIC_GATE.x,
    y: ACOUSTIC_GATE.y,
    width: ACOUSTIC_GATE.width,
    height: ACOUSTIC_GATE.height * (1 - ACOUSTIC_GATE.openProgress)
  };
  const UPPER_ACOUSTIC_GATE_COLLIDER = {
    x: UPPER_ACOUSTIC_GATE.x,
    y: UPPER_ACOUSTIC_GATE.y,
    width: UPPER_ACOUSTIC_GATE.width,
    height: UPPER_ACOUSTIC_GATE.height * (1 - UPPER_ACOUSTIC_GATE.openProgress)
  };
  const SOLID_COLLIDERS = [
    ...PLATFORMS,
    ...MOVING_METAL_PLATFORMS,
    ACOUSTIC_GATE_COLLIDER,
    UPPER_ACOUSTIC_GATE_COLLIDER
  ];
  const acousticWaves = [];
  const CHECKPOINT = {
    x: 78,
    y: PLAYER_GROUND_Y,
    activationRadius: 30,
    active: false
  };
  const lowerControlLevers = [
    {
      id: "1",
      x: 180,
      y: 500,
      submergeY: 510,
      zone: { x: 125, y: 458, width: 110, height: 92 },
      isOn: false,
      submerged: false
    },
    {
      id: "2",
      x: 560,
      y: 520,
      submergeY: 530,
      zone: { x: 505, y: 478, width: 110, height: 92 },
      isOn: false,
      submerged: false
    },
    {
      id: "3",
      x: 1120,
      y: 540,
      submergeY: 550,
      zone: { x: 1065, y: 498, width: 110, height: 92 },
      isOn: false,
      submerged: false
    }
  ];
  const LEVEL_TWO_LEVER_ORDER = [
    "1-lower",
    "1-upper",
    "2-lower",
    "2-upper",
    "3-lower",
    "3-upper"
  ];
  const levelTwoControlLevers = [
    {
      id: "1-lower",
      gateId: "1",
      lane: "lower",
      x: 282,
      y: 532,
      submergeY: 530,
      zone: { x: 240, y: 486, width: 96, height: 92 },
      isOn: false,
      submerged: false
    },
    {
      id: "1-upper",
      gateId: "1",
      lane: "upper",
      x: 220,
      y: 314,
      submergeY: 330,
      zone: { x: 172, y: 268, width: 96, height: 80 },
      isOn: false,
      submerged: false
    },
    {
      id: "2-lower",
      gateId: "2",
      lane: "lower",
      x: 706,
      y: 532,
      submergeY: 510,
      zone: { x: 658, y: 486, width: 96, height: 92 },
      isOn: false,
      submerged: false
    },
    {
      id: "2-upper",
      gateId: "2",
      lane: "upper",
      x: 600,
      y: 314,
      submergeY: 330,
      zone: { x: 552, y: 268, width: 96, height: 80 },
      isOn: false,
      submerged: false
    },
    {
      id: "3-lower",
      gateId: "3",
      lane: "lower",
      x: 1090,
      y: 532,
      submergeY: 490,
      zone: { x: 1042, y: 486, width: 96, height: 92 },
      isOn: false,
      submerged: false
    },
    {
      id: "3-upper",
      gateId: "3",
      lane: "upper",
      x: 1020,
      y: 314,
      submergeY: 330,
      zone: { x: 972, y: 268, width: 96, height: 80 },
      isOn: false,
      submerged: false
    }
  ];
  let levelTwoLeverOrderProgress = 0;
  let waterSurfaceY = WATER_START_SURFACE_Y;
  const RISING_WATER_COLLIDER = {
    x: 0,
    y: waterSurfaceY,
    width: WIDTH,
    height: HEIGHT - waterSurfaceY,
    isWater: true
  };
  let waterWarningTimer = 0;
  let waterWarningText = "LOWER LEVERS ACTIVE";
  let underwaterDuration = 0;
  const embers = Array.from({ length: 34 }, (_, index) => ({
    x: (index * 197 + 83) % WIDTH,
    y: (index * 113 + 90) % 575,
    speed: 8 + (index % 5) * 4,
    size: 1 + (index % 3) * 0.45,
    phase: index * 1.71
  }));
  const FURNACE_VENTS = [
    { x: 169, y: 242 },
    { x: 463, y: 211 },
    { x: 804, y: 231 },
    { x: 1092, y: 255 }
  ];
  const furnaceSmoke = Array.from({ length: 32 }, (_, index) => ({
    vent: FURNACE_VENTS[index % FURNACE_VENTS.length],
    phase: index * 0.137,
    scale: 0.75 + (index % 5) * 0.12
  }));
  const gateParticles = Array.from({ length: 40 }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 1,
    size: 1
  }));
  let gateParticleCursor = 0;
  let gateParticleSeed = 0;
  const slagParticles = Array.from({ length: 26 }, (_, index) => ({
    x: (index * 173 + 49) % WIDTH,
    phase: index * 13.7,
    speed: 0.018 + (index % 4) * 0.004,
    size: 1 + (index % 3) * 0.45
  }));
  const bells = [
    {
      id: "A", frequency: 440, x: 430, y: 490,
      mountY: 438, active: true,
      zone: { x: 358, y: 460, width: 144, height: 97 },
      state: "idle", ringTimer: 0, cooldownTimer: 0,
      swingElapsed: 0, vibrationTimer: 0, waveTimer: 0, particles: []
    },
    {
      id: "B", frequency: 523.25, x: 700, y: 490,
      mountY: 438, active: true,
      zone: { x: 628, y: 460, width: 144, height: 97 },
      state: "idle", ringTimer: 0, cooldownTimer: 0,
      swingElapsed: 0, vibrationTimer: 0, waveTimer: 0, particles: []
    },
    {
      id: "C", frequency: 659.25, x: 970, y: 490,
      mountY: 438, active: true,
      zone: { x: 898, y: 460, width: 144, height: 97 },
      state: "idle", ringTimer: 0, cooldownTimer: 0,
      swingElapsed: 0, vibrationTimer: 0, waveTimer: 0, particles: []
    },
    {
      id: "D", frequency: 392, x: 256, y: 270,
      mountY: 130, active: true,
      zone: { x: 184, y: 185, width: 144, height: 220 },
      state: "idle", ringTimer: 0, cooldownTimer: 0,
      swingElapsed: 0, vibrationTimer: 0, waveTimer: 0, particles: []
    },
    {
      id: "E", frequency: 493.88, x: 640, y: 270,
      mountY: 130, active: true,
      zone: { x: 568, y: 185, width: 144, height: 220 },
      state: "idle", ringTimer: 0, cooldownTimer: 0,
      swingElapsed: 0, vibrationTimer: 0, waveTimer: 0, particles: []
    },
    {
      id: "F", frequency: 587.33, x: 1024, y: 270,
      mountY: 130, active: true,
      zone: { x: 952, y: 185, width: 144, height: 220 },
      state: "idle", ringTimer: 0, cooldownTimer: 0,
      swingElapsed: 0, vibrationTimer: 0, waveTimer: 0, particles: []
    }
  ];
  let CORRECT_BELL_SEQUENCE = ["A", "C", "B"];
  const UPPER_BELL_SEQUENCE = ["D", "F", "E"];
  const LEVEL_TWO_BELL_SEQUENCES = [
    { lower: ["A", "B"], upper: ["C", "D"] },
    { lower: ["B", "A", "B"], upper: ["D", "C", "D"] },
    { lower: ["A", "B", "A"], upper: ["C", "D", "C"] }
  ];
  const LEVEL_TWO_BELL_SEQUENCE = LEVEL_TWO_BELL_SEQUENCES[0].lower;
  const UPPER_FOUNDRY_BELL_SEQUENCE = ["C", "A", "B"];
  const levelTwoPuzzles = LEVEL_TWO_BELL_SEQUENCES.flatMap((sequences, gateIndex) =>
    ["lower", "upper"].map((lane) => ({
      id: `${gateIndex + 1}-${lane}`,
      gateId: String(gateIndex + 1),
      lane,
      sequence: sequences[lane].slice(),
      inputs: [],
      progress: 0,
      solved: false,
      feedbackTimer: 0,
      attempts: 0,
      correctInputs: 0,
      gate: LEVEL_TWO_GATES[gateIndex],
      levers: levelTwoControlLevers.filter((lever) => lever.gateId === String(gateIndex + 1))
    }))
  );
  const POINTS_PER_CORRECT_BELL = 100;
  const SEQUENCE_COMPLETION_BONUS = 500;
  const playerBellInputs = levelComplete ? CORRECT_BELL_SEQUENCE.slice() : [];
  let sequenceProgress = levelComplete ? CORRECT_BELL_SEQUENCE.length : 0;
  let puzzleSolved = levelComplete;
  let completionRewardGranted = levelComplete;
  const upperPlayerBellInputs = levelComplete ? UPPER_BELL_SEQUENCE.slice() : [];
  let upperSequenceProgress = levelComplete ? UPPER_BELL_SEQUENCE.length : 0;
  let upperPuzzleSolved = levelComplete;
  let upperCompletionRewardGranted = levelComplete;
  let upperPuzzleFeedbackTimer = 0;
  let puzzleCountdownTimer = 0;
  let upperPuzzleCountdownTimer = 0;
  let currentScore = savedScore;
  const initialLevelStats = levelStats[1];
  let puzzleAttempts = levelComplete && initialLevelStats ? initialLevelStats.attempts : 0;
  let correctBellInputs = levelComplete && initialLevelStats ? initialLevelStats.correctInputs : 0;
  let levelElapsedSeconds = levelComplete && initialLevelStats
    ? initialLevelStats.completionSeconds
    : 0;
  let gamePaused = false;
  let gameOver = false;
  let menuOpen = false;
  let finalActivationInProgress = false;
  let finalActivationElapsed = 0;
  const FINAL_ACTIVATION_DURATION_SECONDS = 3.5;
  let gameTime = 0;
  const scoredSequencePositions = new Set();
  const scoredSequenceBonuses = new Set();
  for (const completedLevel of completedLevels) {
    const sequences = completedLevel === 1
      ? [["lower", CORRECT_BELL_SEQUENCE], ["upper", UPPER_BELL_SEQUENCE]]
      : LEVEL_TWO_BELL_SEQUENCES.flatMap((sequences, index) => [
        [`gate-${index + 1}-lower`, sequences.lower],
        [`gate-${index + 1}-upper`, sequences.upper]
      ]);
    for (const [lane, sequence] of sequences) {
      scoredSequenceBonuses.add(`${completedLevel}:${lane}`);
      for (let position = 0; position < sequence.length; position += 1) {
        scoredSequencePositions.add(`${completedLevel}:${lane}:${position}`);
      }
    }
  }
  let puzzleFeedbackTimer = 0;
  let checkpointPuzzleSnapshot = {
    inputs: playerBellInputs.slice(),
    sequenceProgress,
    puzzleCountdownTimer,
    puzzleSolved,
    completionRewardGranted,
    upperInputs: upperPlayerBellInputs.slice(),
    upperSequenceProgress,
    upperPuzzleCountdownTimer,
    upperPuzzleSolved,
    upperCompletionRewardGranted,
    gateState: ACOUSTIC_GATE.state,
    gateOpenProgress: ACOUSTIC_GATE.openProgress,
    upperGateState: UPPER_ACOUSTIC_GATE.state,
    upperGateOpenProgress: UPPER_ACOUSTIC_GATE.openProgress,
    levelTwoPuzzles: levelTwoPuzzles.map((puzzle) => ({
      inputs: puzzle.inputs.slice(),
      progress: puzzle.progress,
      solved: puzzle.solved,
      feedbackTimer: puzzle.feedbackTimer
    })),
    levelTwoGates: LEVEL_TWO_GATES.map((gate) => ({
      state: gate.state,
      unlocked: gate.unlocked,
      everOpened: gate.everOpened,
      openProgress: gate.openProgress,
      countdown: gate.countdown
    })),
    levelTwoLevers: levelTwoControlLevers.map((lever) => ({
      isOn: lever.isOn,
      submerged: lever.submerged
    })),
    levelTwoLeverOrderProgress
  };
  let checkpointFeedbackTimer = 0;
  const puzzlePanel = document.getElementById("bell-puzzle");
  const puzzleCount = document.getElementById("puzzle-count");
  const puzzleMessage = document.getElementById("puzzle-message");
  const puzzleTitle = document.getElementById("puzzle-title");
  const puzzleSequence = document.getElementById("puzzle-sequence");
  const puzzleTimerOutput = document.getElementById("puzzle-timer");
  const scoreValue = document.getElementById("score-value");
  const gateStatus = document.getElementById("gate-status");
  const upperPuzzleCount = document.getElementById("upper-puzzle-count");
  const upperPuzzleMessage = document.getElementById("upper-puzzle-message");
  const upperPuzzleSequenceLabel = document.getElementById("upper-puzzle-sequence");
  const upperPuzzleTimerOutput = document.getElementById("upper-puzzle-timer");
  const upperPuzzleStatus = document.getElementById("upper-puzzle-status");
  const thirdPuzzleCount = document.getElementById("third-puzzle-count");
  const thirdPuzzleMessage = document.getElementById("third-puzzle-message");
  const thirdPuzzleSequenceLabel = document.getElementById("third-puzzle-sequence");
  const thirdPuzzleTimerOutput = document.getElementById("third-puzzle-timer");
  const thirdPuzzleStatus = document.getElementById("third-puzzle-status");
  const fourthPuzzleStatus = document.getElementById("fourth-puzzle-status");
  const fifthPuzzleStatus = document.getElementById("fifth-puzzle-status");
  const sixthPuzzleStatus = document.getElementById("sixth-puzzle-status");
  const levelTwoPuzzlePanels = [
    {
      sequence: puzzleSequence,
      count: puzzleCount,
      message: puzzleMessage,
      timer: puzzleTimerOutput,
      status: document.querySelector("#bell-puzzle .puzzle-status")
    },
    {
      sequence: upperPuzzleSequenceLabel,
      count: upperPuzzleCount,
      message: upperPuzzleMessage,
      timer: upperPuzzleTimerOutput,
      status: upperPuzzleStatus
    },
    {
      sequence: thirdPuzzleSequenceLabel,
      count: thirdPuzzleCount,
      message: thirdPuzzleMessage,
      timer: thirdPuzzleTimerOutput,
      status: thirdPuzzleStatus
    },
    {
      sequence: document.getElementById("fourth-puzzle-sequence"),
      count: document.getElementById("fourth-puzzle-count"),
      message: document.getElementById("fourth-puzzle-message"),
      timer: document.getElementById("fourth-puzzle-timer"),
      status: fourthPuzzleStatus
    },
    {
      sequence: document.getElementById("fifth-puzzle-sequence"),
      count: document.getElementById("fifth-puzzle-count"),
      message: document.getElementById("fifth-puzzle-message"),
      timer: document.getElementById("fifth-puzzle-timer"),
      status: fifthPuzzleStatus
    },
    {
      sequence: document.getElementById("sixth-puzzle-sequence"),
      count: document.getElementById("sixth-puzzle-count"),
      message: document.getElementById("sixth-puzzle-message"),
      timer: document.getElementById("sixth-puzzle-timer"),
      status: sixthPuzzleStatus
    }
  ];
  const upperGateStatus = document.getElementById("upper-gate-status");
  const thirdGateStatus = document.getElementById("third-gate-status");
  const thirdGateRow = document.getElementById("third-gate-row");
  const gateOneLabel = document.getElementById("gate-one-label");
  const gateTwoLabel = document.getElementById("gate-two-label");
  const gateThreeLabel = document.getElementById("gate-three-label");
  const levelMarker = document.getElementById("level-marker");
  const areaName = document.getElementById("area-name");
  const levelCompleteOverlay = document.getElementById("level-complete-overlay");
  const gameOverOverlay = document.getElementById("game-over-overlay");
  const gameOverTitle = document.getElementById("game-over-title");
  const retryGameOverButton = document.getElementById("retry-game-over");
  const gameOverMainMenuButton = document.getElementById("game-over-main-menu");
  const mainMenuOverlay = document.getElementById("main-menu-overlay");
  const mainMenuTitle = document.getElementById("main-menu-title");
  const openMainMenuButton = document.getElementById("open-main-menu");
  const closeMainMenuButton = document.getElementById("close-main-menu");
  const victoryMainMenuButton = document.getElementById("victory-main-menu");
  const menuLevelButtons = [
    document.getElementById("menu-level-1"),
    document.getElementById("menu-level-2"),
    document.getElementById("menu-level-3")
  ];
  const levelResultKicker = document.getElementById("level-result-kicker");
  const levelResultTitle = document.getElementById("level-result-title");
  const levelResultCopy = document.getElementById("level-result-copy");
  const levelResultScore = document.getElementById("level-result-score");
  const levelResultAccuracy = document.getElementById("level-result-accuracy");
  const levelResultTime = document.getElementById("level-result-time");
  const levelSaveStatus = document.getElementById("level-save-status");
  const continueLevelButton = document.getElementById("continue-level");
  const replayLevelButton = document.getElementById("replay-level");
  const checkpointFeedback = document.getElementById("checkpoint-feedback");
  const waterStatus = document.getElementById("water-status");
  const waterStatusTitle = document.querySelector(".water-status-title");
  const waterHeightOutput = document.getElementById("water-height");
  const waterCountdownOutput = document.getElementById("water-countdown");
  const waterWarningOutput = document.getElementById("water-warning");
  const waterHealthStatus = document.getElementById("water-health-status");
  const playerHealthValue = document.getElementById("player-health-value");
  const playerHealthFill = document.getElementById("player-health-fill");
  const leverOrderStatus = document.getElementById("lever-order-status");
  const environmentStatus = document.getElementById("environment-status");
  const TUTORIAL_STEPS = [
    {
      title: "Move around the foundry",
      text: "Walk with A / D or the arrow keys. Use Space to jump onto the moving lifts and clear hazards. The lower walkway stays open as a safe route."
    },
    {
      title: "Approach and ring a bell",
      text: "Move within a bell's range, then press E, J, or X. Tap the note button on touch screens. Press F near a lower control lever to toggle it; submerged levers are disabled."
    },
    {
      title: "Play the foundry tune",
      text: "Solve each lane separately before its chord timer expires. The lower and upper tunes have independent countdowns; a wrong note resets only that lane.",
      sequence: "LOWER A \u2192 C \u2192 B  |  UPPER D \u2192 F \u2192 E"
    },
    {
      title: "Open the acoustic gate",
      text: "Cooling slag spreads across the upper catwalk and becomes a solid barrier. Watch the warnings, ride the moving lifts, or return to the safe lower route."
    }
  ];
  let tutorialStepIndex = 0;
  let tutorialCompleted = false;
  const tutorialPanel = document.getElementById("game-tutorial");
  const tutorialStepView = document.getElementById("tutorial-step-view");
  const tutorialStepCount = document.getElementById("tutorial-step-count");
  const tutorialProgressFill = document.getElementById("tutorial-progress-fill");
  const tutorialTitle = document.getElementById("tutorial-title");
  const tutorialCopy = document.getElementById("tutorial-copy");
  const tutorialSequence = document.getElementById("tutorial-sequence");
  const tutorialCompleteView = document.getElementById("tutorial-complete-view");
  const tutorialCompletionTitle = document.getElementById("tutorial-completion-title");
  const tutorialCompletionCopy = document.getElementById("tutorial-completion-copy");
  const tutorialNavigation = document.getElementById("tutorial-navigation");
  const tutorialCompletionActions = document.getElementById("tutorial-completion-actions");
  const tutorialBackButton = document.getElementById("tutorial-back");
  const tutorialSkipButton = document.getElementById("tutorial-skip");
  const tutorialNextButton = document.getElementById("tutorial-next");
  const tutorialReviewButton = document.getElementById("tutorial-review");
  const tutorialCloseButton = document.getElementById("tutorial-close");
  const tutorialOpenButton = document.getElementById("tutorial-open");
  let audioContext;
  let masterGain;
  let bellVolume = 0.45;
  let bellAudioMuted = false;
  const activeBellVoices = [];
  const MAX_ACTIVE_BELL_VOICES = 2;
  const muteButton = document.getElementById("bell-mute");
  const pauseButton = document.getElementById("game-pause");
  const pauseOverlay = document.getElementById("pause-overlay");
  const resumeButton = document.getElementById("resume-game");
  const restartButton = document.getElementById("restart-game");
  const volumeSlider = document.getElementById("bell-volume");
  const volumeOutput = document.getElementById("bell-volume-value");
  const player = {
    x: WIDTH / 2,
    y: PLAYER_GROUND_Y - PLAYER_HEIGHT,
    vx: 0,
    vy: 0,
    facing: 1,
    state: "idle",
    motionState: "grounded",
    onGround: true,
    jumpRequested: false,
    health: MAX_PLAYER_HEALTH,
    hazardContactTimer: 0,
    nearbyBellId: null,
    animationTime: 0,
    strikeTimer: 0
  };
  let respawnPosition = { x: player.x, y: player.y };
  const pressedKeys = new Set();
  const movementKeys = new Set(["ArrowLeft", "ArrowRight", "KeyA", "KeyD"]);

  window.addEventListener("keydown", (event) => {
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (target && target.closest("input, select, textarea, [contenteditable='true']")) {
      return;
    }

    if (menuOpen) {
      if (event.code === "Escape" && !event.repeat) {
        event.preventDefault();
        closeMainMenu();
      } else if (event.code === "Tab") {
        event.preventDefault();
        const menuControls = [...menuLevelButtons, closeMainMenuButton]
          .filter((button) => !button.disabled);
        const focusedIndex = menuControls.indexOf(document.activeElement);
        const nextIndex = event.shiftKey
          ? (focusedIndex <= 0 ? menuControls.length - 1 : focusedIndex - 1)
          : (focusedIndex >= menuControls.length - 1 ? 0 : focusedIndex + 1);
        menuControls[nextIndex].focus();
      }
      return;
    }

    if (levelComplete) {
      return;
    }

    if (event.code === "KeyR" && !event.repeat) {
      event.preventDefault();
      restartCurrentLevel();
      return;
    }

    if (gameOver) {
      return;
    }

    if ((event.code === "KeyP" || event.code === "Escape") && !event.repeat) {
      event.preventDefault();
      togglePause();
      return;
    }

    if (gamePaused) {
      if (event.code === "Tab") {
        event.preventDefault();
        const pauseControls = [resumeButton, restartButton];
        const focusedIndex = pauseControls.indexOf(document.activeElement);
        const nextIndex = event.shiftKey
          ? (focusedIndex <= 0 ? pauseControls.length - 1 : focusedIndex - 1)
          : (focusedIndex >= pauseControls.length - 1 ? 0 : focusedIndex + 1);
        pauseControls[nextIndex].focus();
      } else if (event.code === "KeyM" && !event.repeat) {
        event.preventDefault();
        toggleBellMute();
      }
      return;
    }

    if (event.code === "Space" && target && target.closest("button")) {
      return;
    }

    if (movementKeys.has(event.code) || event.code === "Space" || event.code === "KeyE") {
      event.preventDefault();
      if (movementKeys.has(event.code)) {
        pressedKeys.add(event.code);
      } else if (event.code === "Space" && !event.repeat) {
        player.jumpRequested = true;
      } else if (event.code === "KeyE" && !event.repeat) {
        strikeNearbyBell();
      }
    }
    if (event.code === "KeyF" && !event.repeat) {
      event.preventDefault();
      toggleNearbyLever();
    }
    if ((event.code === "KeyJ" || event.code === "KeyX") && !event.repeat) {
      performStrike();
    }
    if (event.code === "KeyM" && !event.repeat) {
      event.preventDefault();
      toggleBellMute();
    }
  });

  window.addEventListener("keyup", (event) => {
    pressedKeys.delete(event.code);
  });

  window.addEventListener("blur", () => {
    pressedKeys.clear();
  });

  const touchKeyByControl = { left: "ArrowLeft", right: "ArrowRight" };
  document.querySelectorAll("[data-control]").forEach((button) => {
    const control = button.dataset.control;
    const key = touchKeyByControl[control];

    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      if (gamePaused || levelComplete) {
        return;
      }
      button.setPointerCapture(event.pointerId);
      if (key) {
        pressedKeys.add(key);
      } else if (control === "jump") {
        player.jumpRequested = true;
      } else if (control === "strike") {
        performStrike();
      } else if (control === "interact") {
        strikeNearbyBell();
      } else if (control === "lever") {
        toggleNearbyLever();
      }
    });

    const releaseControl = () => {
      if (key) {
        pressedKeys.delete(key);
      }
    };
    button.addEventListener("pointerup", releaseControl);
    button.addEventListener("pointercancel", releaseControl);
    button.addEventListener("lostpointercapture", releaseControl);
  });

  canvas.addEventListener("click", strikeNearbyBell);
  muteButton.addEventListener("click", toggleBellMute);
  pauseButton.addEventListener("click", togglePause);
  resumeButton.addEventListener("click", () => setGamePaused(false));
  restartButton.addEventListener("click", restartCurrentLevel);
  retryGameOverButton.addEventListener("click", restartCurrentLevel);
  continueLevelButton.addEventListener("click", continueToNextLevel);
  replayLevelButton.addEventListener("click", replayCurrentLevel);
  openMainMenuButton.addEventListener("click", openMainMenu);
  closeMainMenuButton.addEventListener("click", closeMainMenu);
  victoryMainMenuButton.addEventListener("click", openMainMenu);
  gameOverMainMenuButton.addEventListener("click", openMainMenu);
  menuLevelButtons.forEach((button, index) => {
    button.addEventListener("click", () => startLevelFromMenu(index + 1));
  });
  volumeSlider.addEventListener("input", () => {
    bellVolume = Number(volumeSlider.value);
    updateBellAudioOutput();
  });
  tutorialBackButton.addEventListener("click", () => {
    tutorialStepIndex = Math.max(0, tutorialStepIndex - 1);
    renderTutorialStep();
    tutorialTitle.focus();
  });
  tutorialNextButton.addEventListener("click", () => {
    if (tutorialStepIndex === TUTORIAL_STEPS.length - 1) {
      finishTutorial(false);
    } else {
      tutorialStepIndex += 1;
      renderTutorialStep();
      tutorialTitle.focus();
    }
  });
  tutorialSkipButton.addEventListener("click", () => finishTutorial(true));
  tutorialReviewButton.addEventListener("click", () => {
    tutorialStepIndex = 0;
    renderTutorialStep();
    tutorialTitle.focus();
  });
  tutorialCloseButton.addEventListener("click", () => {
    tutorialPanel.hidden = true;
    tutorialOpenButton.hidden = false;
    tutorialOpenButton.focus();
  });
  tutorialOpenButton.addEventListener("click", () => {
    tutorialStepIndex = 0;
    renderTutorialStep();
    tutorialTitle.focus();
  });
  updateBellAudioControls();
  updateScoreDisplay();
  renderTutorialStep();
  updateGateStatus();
  updateWaterSystem(0);
  if (levelComplete) {
    updatePuzzlePanel("Split-Lane Foundry complete - Level 2 unlocked", "solved");
    updateUpperPuzzlePanel("Upper tune complete - gate unlocked", "solved");
    levelSaveStatus.textContent = "COMPLETED PROGRESS RESTORED";
    tutorialPanel.hidden = true;
    tutorialOpenButton.hidden = true;
    showLevelCompletion();
  }

  function rect(x, y, width, height, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  }

  function path(points, color) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) {
      ctx.lineTo(points[i][0], points[i][1]);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function strokeLine(points, color, width) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) {
      ctx.lineTo(points[i][0], points[i][1]);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function roundedRect(x, y, width, height, radius, color) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function drawBackground(time) {
    const wall = ctx.createLinearGradient(0, 0, 0, 590);
    wall.addColorStop(0, "#111416");
    wall.addColorStop(0.52, "#20201d");
    wall.addColorStop(1, "#30251d");
    rect(0, 0, WIDTH, HEIGHT, wall);

    const haze = ctx.createRadialGradient(655, 420, 20, 650, 400, 520);
    haze.addColorStop(0, "rgba(201, 82, 27, 0.2)");
    haze.addColorStop(1, "rgba(201, 82, 27, 0)");
    rect(0, 0, WIDTH, 610, haze);

    path([[0, 0], [1280, 0], [1184, 102], [88, 102]], "#171a1a");
    rect(0, 96, WIDTH, 12, "#282a28");
    rect(0, 108, WIDTH, 5, "#080a0b");
    path([[0, 112], [1280, 112], [1280, 132], [0, 132]], "#252522");

    for (let row = 0; row < 7; row += 1) {
      const y = 145 + row * 49;
      rect(0, y, WIDTH, 1, "rgba(7, 9, 10, 0.43)");
      const offset = row % 2 === 0 ? 22 : 74;
      for (let x = offset; x < WIDTH; x += 116) {
        rect(x, y - 42, 1, 42, "rgba(7, 9, 10, 0.35)");
      }
    }

    for (let i = 0; i < 10; i += 1) {
      const x = 70 + i * 133;
      path([[x, 0], [x + 25, 0], [x + 9, 103], [x - 3, 103]], "#202322");
      rect(x - 6, 97, 40, 8, "#343430");
    }

    for (let i = 0; i < 6; i += 1) {
      const x = 110 + i * 212;
      rect(x, 130, 4, 289, "#111415");
      rect(x - 4, 128, 12, 8, "#4a4236");
      rect(x - 2, 410, 8, 6, "#514736");
    }

    for (const x of [198, 1085]) {
      roundedRect(x, 150, 68, 210, 4, "#111516");
      rect(x + 7, 158, 54, 194, "#0b1011");
      for (let slat = 0; slat < 8; slat += 1) {
        rect(x + 8, 170 + slat * 23, 52, 2, "#28302e");
      }
      rect(x - 5, 151, 78, 8, "#3b3931");
    }

    for (const x of [142, 1138]) {
      const glow = ctx.createRadialGradient(x, 195, 1, x, 195, 50);
      glow.addColorStop(0, "rgba(255, 171, 82, 0.3)");
      glow.addColorStop(1, "rgba(255, 171, 82, 0)");
      rect(x - 50, 145, 100, 100, glow);
      rect(x - 3, 167, 6, 24, "#d79753");
      rect(x - 8, 163, 16, 5, "#6f5640");
    }

    drawSmokeVent(time);
  }

  function drawSmokeVent(time) {
    ctx.save();
    ctx.globalAlpha = 0.14;
    for (let i = 0; i < 5; i += 1) {
      const offset = (time * 0.012 + i * 29) % 150;
      const x = 412 + Math.sin(time * 0.0004 + i) * 8;
      const gradient = ctx.createRadialGradient(x, 160 - offset, 2, x, 160 - offset, 26 + i * 2);
      gradient.addColorStop(0, "#9a8980");
      gradient.addColorStop(1, "rgba(108, 104, 98, 0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, 160 - offset, 26 + i * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFurnace(x, y, width, height, variant, time) {
    const mouthHeight = height * 0.39;
    const mouthY = y + height - mouthHeight - 22;
    const colors = variant === 0
      ? ["#34332e", "#4b463d", "#191a19"]
      : ["#3c3932", "#50483b", "#1a1b19"];

    path([[x + 12, y], [x + width - 12, y], [x + width, y + 32], [x + width, y + height], [x, y + height], [x, y + 32]], colors[0]);
    rect(x + 10, y + 8, width - 20, 15, colors[1]);
    rect(x + 7, y + 25, width - 14, 8, "#201f1b");
    rect(x - 8, y + height - 23, width + 16, 23, "#39362f");
    rect(x - 8, y + height - 26, width + 16, 5, "#625541");

    for (let i = 0; i < 4; i += 1) {
      rect(x + 16 + i * ((width - 38) / 4), y + 39, 3, height - 84, "rgba(17, 18, 17, 0.5)");
    }

    roundedRect(x + 15, mouthY - 7, width - 30, mouthHeight + 15, 5, "#161817");
    roundedRect(x + 21, mouthY, width - 42, mouthHeight, 3, "#080b0b");
    const furnaceGlow = ctx.createRadialGradient(
      x + width * 0.5, mouthY + mouthHeight * 0.7, 3,
      x + width * 0.5, mouthY + mouthHeight * 0.7, width * 0.5
    );
    furnaceGlow.addColorStop(0, `rgba(255, 185, 71, ${0.76 + Math.sin(time / 310 + x) * 0.07})`);
    furnaceGlow.addColorStop(0.32, "rgba(243, 93, 26, 0.72)");
    furnaceGlow.addColorStop(1, "rgba(105, 33, 15, 0)");
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x + 23, mouthY + 2, width - 46, mouthHeight - 4, 2);
    ctx.clip();
    rect(x + 20, mouthY, width - 40, mouthHeight, furnaceGlow);
    path([
      [x + 29, mouthY + mouthHeight * 0.72],
      [x + width * 0.32, mouthY + mouthHeight * 0.53],
      [x + width * 0.52, mouthY + mouthHeight * 0.69],
      [x + width * 0.78, mouthY + mouthHeight * 0.46],
      [x + width - 24, mouthY + mouthHeight * 0.73],
      [x + width - 24, mouthY + mouthHeight],
      [x + 29, mouthY + mouthHeight]
    ], "#ffb447");
    for (let i = 0; i < 3; i += 1) {
      const flameX = x + width * (0.25 + i * 0.25);
      const flicker = Math.sin(time / 115 + i * 2 + x) * 8;
      path([
        [flameX - 18, mouthY + mouthHeight * 0.78],
        [flameX + flicker, mouthY + mouthHeight * 0.25],
        [flameX + 18, mouthY + mouthHeight * 0.78]
      ], i % 2 === 0 ? "rgba(255, 224, 122, 0.75)" : "rgba(255, 145, 49, 0.78)");
    }
    ctx.restore();

    rect(x + 8, y + 43, 7, height - 77, "#676050");
    rect(x + width - 15, y + 43, 7, height - 77, "#676050");
    for (const bx of [x + 22, x + width - 22]) {
      for (const by of [y + 22, y + height - 32]) {
        ctx.beginPath();
        ctx.arc(bx, by, 2.4, 0, Math.PI * 2);
        ctx.fillStyle = "#b29b6b";
        ctx.fill();
      }
    }
    rect(x + width * 0.5 - 24, y + 39, 48, 4, "#b39864");
    rect(x + width * 0.5 - 17, y + 47, 34, 3, "#272722");
  }

  function drawFurnaces(time) {
    for (const furnace of [
      { x: 54, y: 242, w: 230, h: 259 },
      { x: 328, y: 211, w: 270, h: 290 },
      { x: 681, y: 231, w: 245, h: 270 },
      { x: 969, y: 255, w: 245, h: 246 }
    ]) {
      const glow = ctx.createRadialGradient(
        furnace.x + furnace.w / 2, furnace.y + furnace.h * 0.78, 4,
        furnace.x + furnace.w / 2, furnace.y + furnace.h * 0.78, furnace.w * 0.75
      );
      glow.addColorStop(0, "rgba(255, 101, 28, 0.16)");
      glow.addColorStop(1, "rgba(255, 101, 28, 0)");
      rect(furnace.x - 100, furnace.y - 60, furnace.w + 200, furnace.h + 120, glow);
    }

    drawFurnace(54, 242, 230, 259, 0, time);
    drawFurnace(328, 211, 270, 290, 1, time);
    drawFurnace(681, 231, 245, 270, 0, time);
    drawFurnace(969, 255, 245, 246, 1, time);
  }

  function drawUpperFoundryBackground(time) {
    const wall = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    wall.addColorStop(0, "#111719");
    wall.addColorStop(0.55, "#202522");
    wall.addColorStop(1, "#34251c");
    rect(0, 0, WIDTH, HEIGHT, wall);
    path([[0, 0], [WIDTH, 0], [WIDTH - 110, 108], [110, 108]], "#171d1d");
    rect(0, 103, WIDTH, 13, "#303430");
    rect(0, 116, WIDTH, 5, "#080b0c");

    for (let row = 0; row < 8; row += 1) {
      const y = 138 + row * 47;
      rect(0, y, WIDTH, 1, "rgba(4, 8, 9, 0.48)");
      const offset = row % 2 === 0 ? 34 : 92;
      for (let x = offset; x < WIDTH; x += 116) {
        rect(x, y - 45, 1, 45, "rgba(4, 8, 9, 0.38)");
      }
    }

    for (const x of [74, 300, 526, 752, 978, 1204]) {
      path([[x, 0], [x + 25, 0], [x + 10, 106], [x - 3, 106]], "#272d2a");
      rect(x - 7, 101, 42, 8, "#47473e");
    }
    rect(0, 175, WIDTH, 12, "#353932");
    rect(0, 188, WIDTH, 4, "#111514");
    for (const x of [245, 522, 800, 1078]) {
      rect(x, 180, 8, 370, "#42443d");
      rect(x - 4, 178, 16, 5, "#92805f");
    }

    const haze = ctx.createRadialGradient(640, 450, 30, 640, 450, 570);
    haze.addColorStop(0, "rgba(235, 105, 36, 0.16)");
    haze.addColorStop(1, "rgba(235, 105, 36, 0)");
    rect(0, 150, WIDTH, 460, haze);

    drawFurnace(38, 236, 218, 264, 0, time);
    drawFurnace(1024, 236, 218, 264, 1, time);
    drawFurnaceSmoke(time);

    rect(278, 242, 724, 8, "#4c5048");
    rect(278, 250, 724, 4, "#181d1b");
    for (let x = 300; x < 1000; x += 94) {
      rect(x, 254, 4, 165, "#45483f");
      rect(x - 4, 414, 12, 6, "#86785d");
    }
    for (const x of [308, 640, 972]) {
      ctx.beginPath();
      ctx.arc(x, 223, 25 + Math.sin(time / 300 + x) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = "#625b49";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, 223, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#e3a65b";
      ctx.fill();
    }
  }

  function drawFurnaceSmoke(time) {
    ctx.save();
    for (const particle of furnaceSmoke) {
      const phase = (time / 4200 + particle.phase) % 1;
      const rise = phase * 94;
      const size = (13 + phase * 24) * particle.scale;
      const x = particle.vent.x + Math.sin(time / 650 + particle.phase * 9) * (5 + phase * 14);
      const y = particle.vent.y - rise;
      ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.58;
      ctx.drawImage(SMOKE_SPRITE, x - size, y - size, size * 2, size * 2);
    }
    ctx.restore();
  }

  function drawPipesAndGauges(time) {
    const pipe = "#4a4b45";
    const pipeEdge = "#777363";
    rect(286, 187, 7, 287, pipe);
    rect(284, 187, 11, 5, pipeEdge);
    rect(587, 163, 8, 315, pipe);
    rect(585, 163, 12, 5, pipeEdge);
    rect(923, 183, 8, 294, pipe);
    rect(921, 183, 12, 5, pipeEdge);
    rect(286, 180, 307, 7, pipe);
    rect(587, 157, 344, 7, pipe);
    rect(286, 178, 307, 2, pipeEdge);
    rect(587, 155, 344, 2, pipeEdge);

    for (const x of [348, 482, 739, 836, 1052]) {
      rect(x, 176, 5, 44, "#525149");
      rect(x - 3, 213, 11, 5, "#887d62");
    }

    for (const [x, y] of [[306, 226], [618, 195], [951, 224]]) {
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.fillStyle = "#151918";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#8b8068";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 9, Math.PI, Math.PI * 2);
      ctx.strokeStyle = "#d69a58";
      ctx.lineWidth = 1;
      ctx.stroke();
      strokeLine([[x, y], [x + 5, y - 5]], "#f0d18a", 1.5);
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fillStyle = "#d7c89e";
      ctx.fill();
    }

    const warning = 0.5 + Math.sin(time / 420) * 0.5;
    for (const x of [311, 593, 927, 1214]) {
      ctx.beginPath();
      ctx.arc(x, 196, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 80, 31, ${0.35 + warning * 0.65})`;
      ctx.fill();
    }
  }

  function updateBellAudioControls() {
    muteButton.textContent = bellAudioMuted ? "UNMUTE (M)" : "MUTE (M)";
    muteButton.setAttribute("aria-pressed", String(bellAudioMuted));
    volumeOutput.textContent = `${Math.round(bellVolume * 100)}%`;
  }

  function updateBellAudioOutput() {
    if (masterGain && audioContext) {
      masterGain.gain.setTargetAtTime(
        bellAudioMuted ? 0 : bellVolume,
        audioContext.currentTime,
        0.025
      );
    }
    updateBellAudioControls();
  }

  function toggleBellMute() {
    bellAudioMuted = !bellAudioMuted;
    updateBellAudioOutput();
  }

  function togglePause() {
    setGamePaused(!gamePaused);
  }

  function setGamePaused(paused) {
    if (gamePaused === paused) {
      return;
    }

    gamePaused = paused;
    pressedKeys.clear();
    pauseOverlay.hidden = !paused;
    pauseButton.textContent = paused ? "RESUME (P)" : "PAUSE (P)";
    pauseButton.setAttribute("aria-pressed", String(paused));
    if (paused) {
      resumeButton.focus();
    } else {
      pauseButton.focus();
    }

    if (audioContext) {
      const audioAction = paused ? audioContext.suspend() : audioContext.resume();
      audioAction.catch((error) => {
        console.error(`Could not ${paused ? "pause" : "resume"} foundry audio.`, error);
      });
    }
  }

  function updateMainMenuLevelButtons() {
    menuLevelButtons.forEach((button, index) => {
      const unlocked = index + 1 <= highestUnlockedLevel;
      button.disabled = !unlocked;
      if (index === 0) {
        button.textContent = `LEVEL 1 · SPLIT-LANE FOUNDRY${unlocked ? "" : " · LOCKED"}`;
      } else if (index === 1) {
        button.textContent = `LEVEL 2 · UPPER FOUNDRY${unlocked ? "" : " · LOCKED"}`;
      } else {
        button.textContent = `LEVEL 3 · FINAL CHAMBER${unlocked ? "" : " · LOCKED"}`;
      }
    });
  }

  function openMainMenu() {
    if (!gamePaused) {
      setGamePaused(true);
    }
    pauseOverlay.hidden = true;
    pressedKeys.clear();
    menuOpen = true;
    updateMainMenuLevelButtons();
    mainMenuOverlay.hidden = false;
    mainMenuTitle.focus();
  }

  function closeMainMenu() {
    menuOpen = false;
    mainMenuOverlay.hidden = true;
    if (gamePaused) {
      setGamePaused(false);
    } else {
      openMainMenuButton.focus();
    }
  }

  function startLevelFromMenu(level) {
    if (level > highestUnlockedLevel) {
      return;
    }
    if (level === 1) {
      enterLevelOne();
    } else if (level === 2) {
      enterLevelTwo();
    } else {
      enterLevelThree();
    }
  }

  function stopBellVoice(voice, time) {
    if (voice.stopping) {
      return;
    }

    voice.stopping = true;
    voice.gain.gain.cancelScheduledValues(time);
    voice.gain.gain.setValueAtTime(voice.gain.gain.value, time);
    voice.gain.gain.linearRampToValueAtTime(0.0001, time + 0.05);
    for (const oscillator of voice.oscillators) {
      oscillator.stop(time + 0.06);
    }
  }

  function playBellNotes(frequencies, fundamentalVolume, harmonicVolume, duration) {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) {
      console.error("Web Audio is unavailable; bell tones cannot be played.");
      return;
    }

    if (!audioContext) {
      audioContext = new AudioContextConstructor();
      masterGain = audioContext.createGain();
      masterGain.gain.value = bellAudioMuted ? 0 : bellVolume;
      masterGain.connect(audioContext.destination);
    }

    const startTone = () => {
      const startTime = audioContext.currentTime;
      for (let index = activeBellVoices.length - 1; index >= 0; index -= 1) {
        if (activeBellVoices[index].remaining === 0) {
          activeBellVoices.splice(index, 1);
        }
      }

      const currentVoices = activeBellVoices.filter((voice) => !voice.stopping);
      if (currentVoices.length >= MAX_ACTIVE_BELL_VOICES) {
        stopBellVoice(currentVoices[0], startTime);
      }

      const partials = [];
      for (const frequency of frequencies) {
        partials.push(
          [frequency, fundamentalVolume],
          [frequency * 2.76, harmonicVolume]
        );
      }

      const voiceGain = audioContext.createGain();
      voiceGain.gain.setValueAtTime(1, startTime);
      voiceGain.connect(masterGain);
      const oscillators = [];
      const voice = { gain: voiceGain, oscillators, remaining: partials.length, stopping: false };
      activeBellVoices.push(voice);

      for (const [partialFrequency, volume] of partials) {
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(partialFrequency, startTime);
        gain.gain.setValueAtTime(0.0001, startTime);
        gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration - 0.05);
        oscillator.connect(gain);
        gain.connect(voiceGain);
        oscillator.onended = () => {
          voice.remaining -= 1;
          if (voice.remaining === 0) {
            const voiceIndex = activeBellVoices.indexOf(voice);
            if (voiceIndex !== -1) {
              activeBellVoices.splice(voiceIndex, 1);
            }
          }
        };
        oscillators.push(oscillator);
        oscillator.start(startTime);
        oscillator.stop(startTime + duration);
      }
    };

    if (audioContext.state === "suspended") {
      audioContext.resume().then(startTone).catch((error) => {
        console.error("Could not resume audio for the foundry bells.", error);
      });
    } else {
      startTone();
    }
  }

  function playBellTone(frequency) {
    playBellNotes([frequency], 0.13, 0.035, 1.4);
  }

  function playPuzzleCompletionChord(sequence) {
    const frequencies = sequence.map((id) => bells.find((bell) => bell.id === id).frequency);
    playBellNotes(frequencies, 0.055, 0.015, 2.1);
  }

  function playGateUnlockSound() {
    playBellNotes([783.99, 1046.5], 0.035, 0.008, 0.65);
  }

  function updateAcousticGate(deltaSeconds) {
    if (currentLevel === 3) {
      for (let index = 0; index < LEVEL_TWO_GATES.length; index += 1) {
        updateLevelTwoGateAnimation(
          LEVEL_TWO_GATES[index],
          LEVEL_TWO_GATE_COLLIDERS[index],
          levelTwoControlLevers.filter((lever) => lever.gateId === LEVEL_TWO_GATES[index].id),
          deltaSeconds
        );
      }
    } else {
      updateGateAnimation(ACOUSTIC_GATE, ACOUSTIC_GATE_COLLIDER, deltaSeconds, "lower");
    }
    if (currentLevel === 1) {
      updateGateAnimation(
        UPPER_ACOUSTIC_GATE,
        UPPER_ACOUSTIC_GATE_COLLIDER,
        deltaSeconds,
        "upper"
      );
    }

    for (const particle of gateParticles) {
      if (!particle.active) {
        continue;
      }
      particle.x += particle.vx * deltaSeconds;
      particle.y += particle.vy * deltaSeconds;
      particle.vy -= 10 * deltaSeconds;
      particle.life -= deltaSeconds;
      if (particle.life <= 0) {
        particle.active = false;
      }
    }
  }

  function updateLevelTwoGateAnimation(gate, collider, levers, deltaSeconds) {
    const targetProgress = gate.unlocked && levers.every((lever) => lever.isOn) ? 1 : 0;
    const previousState = gate.state;
    if (gate.openProgress < targetProgress) {
      gate.state = "opening";
      gate.openProgress = Math.min(1, gate.openProgress + deltaSeconds / 1.25);
      gate.particleTimer -= deltaSeconds;
      if (gate.particleTimer <= 0) {
        spawnGateOpeningParticles(gate, 3);
        gate.particleTimer += 0.12;
      }
    } else if (gate.openProgress > targetProgress) {
      gate.state = "closing";
      gate.openProgress = Math.max(0, gate.openProgress - deltaSeconds / 1.25);
      gate.particleTimer = 0;
    } else {
      gate.state = gate.unlocked ? targetProgress === 1 ? "open" : "unlocked" : "locked";
      gate.particleTimer = 0;
    }

    collider.height = gate.height * (1 - gate.openProgress);
    if (gate.openProgress === 1) {
      gate.everOpened = true;
    }
    if (gate.state !== previousState) {
      updateGateStatus();
      for (const puzzle of levelTwoPuzzles.filter((target) => target.gate === gate)) {
        updateLevelTwoPuzzlePanel(
          puzzle,
          gate.openProgress === 1
            ? `Gate ${gate.id} open - both lanes complete.`
            : gate.unlocked
              ? `Gate ${gate.id} dual-lane chord complete - use its lever.`
              : `Gate ${gate.id} locked - solve both lane chords.`,
          gate.unlocked ? "solved" : ""
        );
      }
    }
  }

  function updateGateAnimation(gate, collider, deltaSeconds, lane) {
    if (gate.state === "opening") {
      gate.openProgress = Math.min(1, gate.openProgress + deltaSeconds / 1.5);
      collider.height = gate.height * (1 - gate.openProgress);
      if (gate.openProgress === 1) {
        gate.state = "unlocked";
        updateGateStatus();
        if (lane === "upper") {
          updateUpperPuzzlePanel("Upper acoustic gate unlocked", "solved");
        } else {
          updatePuzzlePanel("Lower acoustic gate unlocked", "solved");
        }
      }

      gate.particleTimer -= deltaSeconds;
      if (gate.particleTimer <= 0) {
        spawnGateOpeningParticles(gate, 3);
        gate.particleTimer += 0.12;
      }
    } else {
      gate.particleTimer = 0;
    }
  }

  function spawnGateOpeningParticles(gate, count) {
    const doorBottom = gate.y + gate.height * (1 - gate.openProgress);
    for (let index = 0; index < count; index += 1) {
      gateParticleSeed += 1;
      const particleSeed = gateParticleSeed;
      const particle = gateParticles[gateParticleCursor];
      gateParticleCursor = (gateParticleCursor + 1) % gateParticles.length;
      const spread = ((particleSeed * 37) % 101) / 100;
      particle.active = true;
      particle.x = gate.x + 8 + spread * (gate.width - 16);
      particle.y = doorBottom - ((particleSeed * 19) % 18);
      particle.vx = Math.sin(particleSeed * 2.17) * 34;
      particle.vy = -18 - (particleSeed % 5) * 8;
      particle.maxLife = 0.65 + (particleSeed % 4) * 0.12;
      particle.life = particle.maxLife;
      particle.size = 3 + (particleSeed % 3);
    }
  }

  function emitAcousticWave(bell, type, gate = ACOUSTIC_GATE) {
    const startX = bell.x + 29;
    const distance = gate.x - startX;
    const speed = type === "correct" ? 720 : 520;
    acousticWaves.push({
      startX,
      endX: gate.x,
      y: bell.y + 20,
      elapsed: 0,
      duration: Math.max(0.12, distance / speed),
      linger: 0.16,
      type
    });
  }

  function updateAcousticWaves(deltaSeconds) {
    for (let index = acousticWaves.length - 1; index >= 0; index -= 1) {
      const wave = acousticWaves[index];
      wave.elapsed += deltaSeconds;
      if (wave.elapsed >= wave.duration + wave.linger) {
        acousticWaves.splice(index, 1);
      }
    }
  }

  function playPuzzleErrorTone() {
    playBellNotes([196], 0.035, 0.008, 0.3);
  }

  function getBellInRange(playerBounds = getPlayerBounds()) {
    return bells.find((bell) => bell.active && rectanglesOverlap(playerBounds, bell.zone)) || null;
  }

  function strikeNearbyBell() {
    if (gamePaused || levelComplete) {
      return false;
    }

    const bell = getBellInRange();
    if (!bell || bell.cooldownTimer > 0) {
      player.nearbyBellId = bell ? bell.id : null;
      return false;
    }
    player.nearbyBellId = bell.id;

    player.strikeTimer = 0.34;
    if (bell.x !== player.x) {
      player.facing = bell.x > player.x ? 1 : -1;
    }
    bell.ringTimer = 1.35;
    bell.cooldownTimer = 0.65;
    bell.swingElapsed = 0;
    bell.vibrationTimer = 0.3;
    bell.waveTimer = 0.85;
    bell.particles.push(...Array.from({ length: 10 }, (_, index) => {
      const angle = (Math.PI * 2 * index) / 10;
      const speed = 34 + (index % 4) * 11;
      return {
        x: bell.x,
        y: bell.y + 12,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 16,
        life: 0.62,
        maxLife: 0.62,
        size: 1.5 + (index % 3) * 0.6
      };
    }));
    bell.state = "ringing";
    if (currentLevel === 3) {
      const results = recordLevelTwoBellInput(bell);
      const completedPuzzles = results.filter((result) => result.status === "completed");
      if (completedPuzzles.length === 0) {
        playBellTone(bell.frequency);
      }

      for (const result of results) {
        if (result.status === "incorrect") {
          emitAcousticWave(bell, "incorrect", result.puzzle.gate);
          playPuzzleErrorTone();
        } else if (result.status === "progress") {
          emitAcousticWave(bell, "correct", result.puzzle.gate);
        } else if (result.status === "completed") {
          playPuzzleCompletionChord(result.puzzle.sequence);
          if (result.gateUnlocked) {
            playGateUnlockSound();
          }
          for (const sourceId of result.puzzle.sequence) {
            const sourceBell = bells.find((source) => source.id === sourceId);
            emitAcousticWave(sourceBell, "correct", result.puzzle.gate);
          }
        }
      }
      return true;
    }

    const upperLane = currentLevel === 1 && UPPER_BELL_SEQUENCE.includes(bell.id);
    const targetGate = upperLane ? UPPER_ACOUSTIC_GATE : ACOUSTIC_GATE;
    const sequence = upperLane ? UPPER_BELL_SEQUENCE : CORRECT_BELL_SEQUENCE;
    const puzzleResult = recordBellInput(bell.id);
    if (puzzleResult !== "completed") {
      playBellTone(bell.frequency);
    }
    if (puzzleResult === "incorrect") {
      emitAcousticWave(bell, "incorrect", targetGate);
      playPuzzleErrorTone();
    } else if (puzzleResult === "completed") {
      for (const sourceId of sequence) {
        const sourceBell = bells.find((source) => source.id === sourceId);
        emitAcousticWave(sourceBell, "correct", targetGate);
      }
    }
    return true;
  }

  function updatePuzzlePanel(message, state, flashError = false) {
    const progress = currentLevel === 3 ? levelTwoPuzzles[0].progress : sequenceProgress;
    const sequenceLength = currentLevel === 3
      ? levelTwoPuzzles[0].sequence.length
      : CORRECT_BELL_SEQUENCE.length;
    const countdown = currentLevel === 3
      ? levelTwoPuzzles[0].gate.countdown
      : puzzleCountdownTimer;
    puzzleCount.textContent = `${progress} / ${sequenceLength}`;
    puzzleMessage.textContent = message;
    updateChordCountdownDisplay(puzzleTimerOutput, countdown);
    puzzlePanel.classList.remove("is-error", "is-progress", "is-solved");
    puzzlePanel.classList.remove("is-error-flash");
    if (state) {
      puzzlePanel.classList.add(`is-${state}`);
    }
    if (flashError) {
      void puzzlePanel.offsetWidth;
      puzzlePanel.classList.add("is-error-flash");
    }
  }

  function updateUpperPuzzlePanel(message, state) {
    const levelTwoPuzzle = currentLevel === 3 ? levelTwoPuzzles[1] : null;
    const progress = levelTwoPuzzle ? levelTwoPuzzle.progress : upperSequenceProgress;
    const sequenceLength = levelTwoPuzzle
      ? levelTwoPuzzle.sequence.length
      : UPPER_BELL_SEQUENCE.length;
    const countdown = levelTwoPuzzle
      ? levelTwoPuzzle.lane === "lower" ? levelTwoPuzzle.gate.countdown : 0
      : upperPuzzleCountdownTimer;
    upperPuzzleCount.textContent = `${progress} / ${sequenceLength}`;
    upperPuzzleMessage.textContent = message;
    updateChordCountdownDisplay(upperPuzzleTimerOutput, countdown);
    upperPuzzleStatus.dataset.state = state || "idle";
    upperPuzzleStatus.classList.remove("is-error", "is-progress", "is-solved", "is-error-flash");
    if (state) {
      upperPuzzleStatus.classList.add(`is-${state}`);
    }
  }

  function updateScoreDisplay() {
    scoreValue.textContent = currentScore.toLocaleString();
  }

  function updateGateStatus() {
    if (currentLevel === 3) {
      for (let index = 0; index < LEVEL_TWO_GATES.length; index += 1) {
        const gate = LEVEL_TWO_GATES[index];
        const output = [gateStatus, upperGateStatus, thirdGateStatus][index];
        output.textContent = gate.state.toUpperCase();
        output.dataset.state = gate.state;
      }
      return;
    }

    gateStatus.textContent = ACOUSTIC_GATE.state.toUpperCase();
    gateStatus.dataset.state = ACOUSTIC_GATE.state;
    upperGateStatus.textContent = UPPER_ACOUSTIC_GATE.state.toUpperCase();
    upperGateStatus.dataset.state = UPPER_ACOUSTIC_GATE.state;
  }

  function updateChordCountdownDisplay(output, remainingSeconds) {
    output.hidden = remainingSeconds <= 0;
    if (remainingSeconds <= 0) {
      output.textContent = "";
      delete output.dataset.state;
      return;
    }

    output.textContent = `CHORD ${String(Math.ceil(remainingSeconds)).padStart(2, "0")}s`;
    output.dataset.state = remainingSeconds <= 3 ? "urgent" : "active";
  }

  function getPuzzleAccuracy() {
    return puzzleAttempts === 0
      ? 100
      : Math.round((correctBellInputs / puzzleAttempts) * 100);
  }

  function formatCompletionTime(seconds) {
    const wholeSeconds = Math.floor(seconds);
    const minutes = Math.floor(wholeSeconds / 60);
    const remainder = wholeSeconds % 60;
    const tenths = Math.floor((seconds - wholeSeconds) * 10);
    return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}.${tenths}`;
  }

  function persistLevelProgress() {
    levelStats[currentLevel] = {
      score: currentScore,
      accuracy: getPuzzleAccuracy(),
      completionSeconds: Math.round(levelElapsedSeconds * 10) / 10,
      attempts: puzzleAttempts,
      correctInputs: correctBellInputs
    };
    try {
      window.localStorage.setItem(
        LEVEL_PROGRESS_KEY,
        JSON.stringify({
          completedLevels: Array.from(completedLevels).sort((first, second) => first - second),
          highestUnlockedLevel,
          score: currentScore,
          levelStats
        })
      );
      return true;
    } catch (error) {
      console.error("Could not save foundry level progress.", error);
      return false;
    }
  }

  function showLevelCompletion() {
    const levelName = currentLevel === 1
      ? "Split-Lane Foundry"
      : currentLevel === 2 ? "Upper Foundry" : "Final Foundry Chamber";
    const stats = levelStats[currentLevel] || {
      score: currentScore,
      accuracy: getPuzzleAccuracy(),
      completionSeconds: levelElapsedSeconds
    };
    levelResultKicker.textContent = currentLevel === 3
      ? "FINAL FOUNDRY ACTIVATED"
      : `LEVEL 0${currentLevel} COMPLETE`;
    levelResultTitle.textContent = currentLevel === 3
      ? "The Emberworks Are Reignited"
      : `${levelName} Cleared`;
    levelResultScore.textContent = stats.score.toLocaleString();
    levelResultAccuracy.textContent = `${stats.accuracy}%`;
    levelResultTime.textContent = formatCompletionTime(stats.completionSeconds);
    if (currentLevel === 3) {
      levelResultCopy.textContent = "All three harmonic targets and ordered controls are complete. The foundry core is alive again.";
      continueLevelButton.textContent = "MAIN MENU";
    } else if (currentLevel === 2) {
      levelResultCopy.textContent = completedLevels.has(3)
        ? "Level 3 is unlocked and complete. Continue to replay the Final Foundry Chamber."
        : "Level 3 is unlocked. Continue into the Final Foundry Chamber.";
      continueLevelButton.textContent = completedLevels.has(3)
        ? "REPLAY LEVEL 3"
        : "CONTINUE TO LEVEL 3";
    } else if (completedLevels.has(2)) {
      levelResultCopy.textContent = "Level 2 is unlocked and complete. Continue to replay the Upper Foundry.";
      continueLevelButton.textContent = "REPLAY UPPER FOUNDRY";
    } else {
      levelResultCopy.textContent = "Level 2 is unlocked. Continue into the Upper Foundry.";
      continueLevelButton.textContent = "CONTINUE TO LEVEL 2";
    }
    replayLevelButton.textContent = `REPLAY LEVEL 0${currentLevel}`;
    continueLevelButton.disabled =
      currentLevel < 3 && highestUnlockedLevel < currentLevel + 1;
    levelCompleteOverlay.hidden = false;
    levelResultTitle.focus();
  }

  function completeCurrentLevel() {
    if (levelComplete) {
      return;
    }

    levelComplete = true;
    completedLevels.add(currentLevel);
    highestUnlockedLevel = Math.max(
      highestUnlockedLevel,
      Math.min(3, currentLevel + 1)
    );
    updatePuzzlePanel(
      currentLevel === 1
        ? "Split-Lane Foundry complete"
        : currentLevel === 2 ? "Upper Foundry complete" : "Final Foundry Chamber complete",
      "solved"
    );
    const saved = persistLevelProgress();
    levelSaveStatus.textContent = saved
      ? "PROGRESS SAVED"
      : "Progress could not be saved in this browser.";
    showLevelCompletion();
    pressedKeys.clear();
  }

  function resetBellPuzzle(sequence) {
    CORRECT_BELL_SEQUENCE = sequence.slice();
    playerBellInputs.length = 0;
    sequenceProgress = 0;
    puzzleSolved = false;
    completionRewardGranted = false;
    puzzleFeedbackTimer = 0;
    puzzleCountdownTimer = 0;
    puzzleAttempts = 0;
    correctBellInputs = 0;
    levelElapsedSeconds = 0;
    puzzleSequence.textContent = currentLevel === 3
      ? `GATE 1 LOWER: ${levelTwoPuzzles[0].sequence.join(" \u2192 ")}`
      : CORRECT_BELL_SEQUENCE.join(" \u2192 ");
    updatePuzzlePanel(
      currentLevel === 3 ? "Ring the Gate 1 lower-lane bells in order" : "Ring the bells in order",
      ""
    );
    updateScoreDisplay();
  }

  function resetLevelTwoPuzzles() {
    for (const puzzle of levelTwoPuzzles) {
      puzzle.inputs.length = 0;
      puzzle.progress = 0;
      puzzle.solved = false;
      puzzle.feedbackTimer = 0;
      puzzle.attempts = 0;
      puzzle.correctInputs = 0;
    }

    for (let index = 0; index < LEVEL_TWO_GATES.length; index += 1) {
      const gate = LEVEL_TWO_GATES[index];
      gate.state = "locked";
      gate.unlocked = false;
      gate.everOpened = false;
      gate.openProgress = 0;
      gate.countdown = 0;
      gate.particleTimer = 0;
      LEVEL_TWO_GATE_COLLIDERS[index].height = gate.height;

    }

    for (const lever of levelTwoControlLevers) {
      lever.isOn = false;
      lever.submerged = false;
    }
    levelTwoLeverOrderProgress = 0;
    player.health = MAX_PLAYER_HEALTH;
    underwaterDuration = 0;

    for (const puzzle of levelTwoPuzzles) {
      updateLevelTwoPuzzlePanel(
        puzzle,
        `Ring the Gate ${puzzle.gateId} ${puzzle.lane}-lane bells in order`,
        ""
      );
    }
    updateGateStatus();
    updateLeverOrderStatus();
  }

  function enterLevelOne() {
    currentLevel = 1;
    levelComplete = false;
    gameOver = false;
    menuOpen = false;
    finalActivationInProgress = false;
    finalActivationElapsed = 0;
    mainMenuOverlay.hidden = true;
    gameOverOverlay.hidden = true;
    gamePaused = false;
    pauseOverlay.hidden = true;
    pauseButton.textContent = "PAUSE (P)";
    pauseButton.setAttribute("aria-pressed", "false");
    levelCompleteOverlay.hidden = true;
    waterStatus.hidden = false;
    environmentStatus.hidden = false;
    levelMarker.textContent = "LEVEL 01";
    areaName.textContent = "SPLIT-LANE FOUNDRY";
    puzzleTitle.textContent = "DUAL-LANE FOUNDRY CHIME";
    canvas.setAttribute(
      "aria-label",
      "A dark foundry with upper and lower metal lanes, six bells, two acoustic gates, moving metal platforms, spreading cooling slag, and flooding lower control levers"
    );
    TUTORIAL_STEPS[0].text = "Walk with A / D or the arrow keys. Use Space to jump onto the moving lifts and clear hazards. The lower walkway stays open as a safe route.";
    TUTORIAL_STEPS[2].text = "Solve each lane separately before its chord timer expires. The lower and upper tunes have independent countdowns; a wrong note resets only that lane.";
    TUTORIAL_STEPS[3].text = "Cooling slag spreads across the upper catwalk and becomes a solid barrier. Watch the warnings, ride the moving lifts, or return to the safe lower route.";
    TUTORIAL_STEPS[2].sequence = "LOWER A \u2192 C \u2192 B  |  UPPER D \u2192 F \u2192 E";
    TUTORIAL_STEPS[1].text = "Move within a bell's range, then press E, J, or X. Tap the note button on touch screens. Press F near a lower control lever to toggle it; submerged levers are disabled.";

    ACOUSTIC_GATE.x = 1164;
    ACOUSTIC_GATE.y = PLAYER_GROUND_Y - 97;
    ACOUSTIC_GATE.width = 108;
    ACOUSTIC_GATE.height = 97;
    ACOUSTIC_GATE.state = "locked";
    ACOUSTIC_GATE.openProgress = 0;
    ACOUSTIC_GATE.particleTimer = 0;
    ACOUSTIC_GATE_COLLIDER.x = ACOUSTIC_GATE.x;
    ACOUSTIC_GATE_COLLIDER.y = ACOUSTIC_GATE.y;
    ACOUSTIC_GATE_COLLIDER.width = ACOUSTIC_GATE.width;
    ACOUSTIC_GATE_COLLIDER.height = ACOUSTIC_GATE.height;
    UPPER_ACOUSTIC_GATE.x = 1164;
    UPPER_ACOUSTIC_GATE.y = 256;
    UPPER_ACOUSTIC_GATE.width = 108;
    UPPER_ACOUSTIC_GATE.height = UPPER_LANE_Y - UPPER_ACOUSTIC_GATE.y;
    UPPER_ACOUSTIC_GATE.state = "locked";
    UPPER_ACOUSTIC_GATE.openProgress = 0;
    UPPER_ACOUSTIC_GATE.particleTimer = 0;
    UPPER_ACOUSTIC_GATE_COLLIDER.x = UPPER_ACOUSTIC_GATE.x;
    UPPER_ACOUSTIC_GATE_COLLIDER.y = UPPER_ACOUSTIC_GATE.y;
    UPPER_ACOUSTIC_GATE_COLLIDER.width = UPPER_ACOUSTIC_GATE.width;
    UPPER_ACOUSTIC_GATE_COLLIDER.height = UPPER_ACOUSTIC_GATE.height;
    setCollisionLayout(
      [...PLATFORMS, ...MOVING_METAL_PLATFORMS],
      [SLAG_HAZARD],
      HAZARD_WARNING_ZONES,
      [ACOUSTIC_GATE_COLLIDER, UPPER_ACOUSTIC_GATE_COLLIDER]
    );

    const levelOneBellLayout = [
      { x: 430, y: 490, mountY: 438, zoneY: 460, zoneHeight: 97 },
      { x: 700, y: 490, mountY: 438, zoneY: 460, zoneHeight: 97 },
      { x: 970, y: 490, mountY: 438, zoneY: 460, zoneHeight: 97 },
      { x: 256, y: 270, mountY: 130, zoneY: 185, zoneHeight: 220 },
      { x: 640, y: 270, mountY: 130, zoneY: 185, zoneHeight: 220 },
      { x: 1024, y: 270, mountY: 130, zoneY: 185, zoneHeight: 220 }
    ];
    for (let index = 0; index < bells.length; index += 1) {
      const bell = bells[index];
      const layout = levelOneBellLayout[index];
      bell.x = layout.x;
      bell.y = layout.y;
      bell.mountY = layout.mountY;
      bell.active = true;
      bell.zone = {
        x: bell.x - 72,
        y: layout.zoneY,
        width: 144,
        height: layout.zoneHeight
      };
      bell.state = "idle";
      bell.ringTimer = 0;
      bell.cooldownTimer = 0;
      bell.swingElapsed = 0;
      bell.vibrationTimer = 0;
      bell.waveTimer = 0;
      bell.particles.length = 0;
    }
    resetBellPuzzle(["A", "C", "B"]);
    upperPuzzleStatus.hidden = false;
    fourthPuzzleStatus.hidden = true;
    fifthPuzzleStatus.hidden = true;
    sixthPuzzleStatus.hidden = true;
    upperPuzzleSequenceLabel.textContent = "UPPER D \u2192 F \u2192 E";
    thirdPuzzleStatus.hidden = true;
    thirdGateRow.hidden = true;
    upperGateStatus.parentElement.hidden = false;
    gateOneLabel.textContent = "LOWER GATE";
    gateTwoLabel.textContent = "UPPER GATE";
    upperPlayerBellInputs.length = 0;
    upperSequenceProgress = 0;
    upperPuzzleCountdownTimer = 0;
    upperPuzzleSolved = false;
    upperCompletionRewardGranted = false;
    upperPuzzleFeedbackTimer = 0;
    updateUpperPuzzlePanel("Ring the upper bells in order", "");
    updateGateStatus();

    const levelOneVentLayout = [
      { x: 169, y: 242 },
      { x: 463, y: 211 },
      { x: 804, y: 231 },
      { x: 1092, y: 255 }
    ];
    for (let index = 0; index < FURNACE_VENTS.length; index += 1) {
      FURNACE_VENTS[index].x = levelOneVentLayout[index].x;
      FURNACE_VENTS[index].y = levelOneVentLayout[index].y;
    }

    CHECKPOINT.x = 78;
    CHECKPOINT.y = PLAYER_GROUND_Y;
    CHECKPOINT.active = false;
    checkpointPuzzleSnapshot = capturePuzzleState();
    checkpointFeedback.hidden = true;
    checkpointFeedbackTimer = 0;
    respawnPosition = { x: 78, y: PLAYER_GROUND_Y - PLAYER_HEIGHT };
    player.x = respawnPosition.x;
    player.y = respawnPosition.y;
    player.vx = 0;
    player.vy = 0;
    player.facing = 1;
    player.state = "idle";
    player.motionState = "grounded";
    player.onGround = true;
    player.jumpRequested = false;
    player.hazardContactTimer = 0;
    player.nearbyBellId = null;
    player.animationTime = 0;
    player.strikeTimer = 0;
    player.health = MAX_PLAYER_HEALTH;
    underwaterDuration = 0;
    pressedKeys.clear();

    for (let index = 0; index < gateParticles.length; index += 1) {
      gateParticles[index].active = false;
    }
    gateParticleCursor = 0;
    acousticWaves.length = 0;
    gameTime = 0;
    resetMovingMetalPlatforms();
    resetSlagCrusts();
    waterSurfaceY = WATER_START_SURFACE_Y;
    waterWarningTimer = 0;
    waterWarningText = "LOWER LEVERS ACTIVE";
    for (const lever of lowerControlLevers) {
      lever.isOn = false;
      lever.submerged = false;
    }
    updateWaterSystem(0);
    tutorialPanel.hidden = true;
    tutorialOpenButton.hidden = false;
    levelSaveStatus.textContent = "";
    pauseButton.focus();
  }

  function enterLevelThree() {
    if (highestUnlockedLevel < 3) {
      console.error("Level 3 is still locked.");
      return;
    }

    currentLevel = 3;
    levelComplete = false;
    gameOver = false;
    menuOpen = false;
    finalActivationInProgress = false;
    finalActivationElapsed = 0;
    mainMenuOverlay.hidden = true;
    gameOverOverlay.hidden = true;
    gamePaused = false;
    pauseOverlay.hidden = true;
    pauseButton.textContent = "PAUSE (P)";
    pauseButton.setAttribute("aria-pressed", "false");
    levelCompleteOverlay.hidden = true;
    waterStatus.hidden = false;
    environmentStatus.hidden = false;
    levelMarker.textContent = "LEVEL 03";
    areaName.textContent = "FINAL FOUNDRY CHAMBER";
    puzzleTitle.textContent = "THREE-GATE HARMONIC CHAMBER";
    canvas.setAttribute(
      "aria-label",
      "The Final Foundry Chamber: upper, middle, and lower platforms with four musical bells, three acoustic gates, control levers, molten slag, and rising water"
    );
    TUTORIAL_STEPS[0].text = "Walk with A / D or the arrow keys. Jump between the lower, middle, and upper platforms; moving lifts bridge the wider gaps. Keep a safe route as slag cools and water rises.";
    TUTORIAL_STEPS[1].text = "Strike lower bells A-B and upper bells C-D with E, J, or X. Each gate needs both lane sequences; its own 20-second target timer starts on the first correct note.";
    TUTORIAL_STEPS[2].text = "Each lane tracks its sequence independently. A wrong note resets that lane; if a gate's timer expires, both of its sequences reset. Solve both to unlock that gate.";
    TUTORIAL_STEPS[2].sequence = "G1: A \u2192 B / C \u2192 D  |  G2: B \u2192 A \u2192 B / D \u2192 C \u2192 D  |  G3: A \u2192 B \u2192 A / C \u2192 D \u2192 C";
    TUTORIAL_STEPS[3].text = "Activate levers in this order: Gate 1 lower, Gate 1 upper, Gate 2 lower, Gate 2 upper, Gate 3 lower, Gate 3 upper. Submerged switches are disabled; jump to higher platforms to escape the water.";

    ACOUSTIC_GATE.state = "locked";
    ACOUSTIC_GATE.openProgress = 0;
    ACOUSTIC_GATE.particleTimer = 0;
    UPPER_ACOUSTIC_GATE.state = "locked";
    UPPER_ACOUSTIC_GATE.openProgress = 0;
    UPPER_ACOUSTIC_GATE.particleTimer = 0;
    thirdPuzzleStatus.hidden = false;
    thirdGateRow.hidden = false;
    upperPuzzleStatus.hidden = false;
    fourthPuzzleStatus.hidden = false;
    fifthPuzzleStatus.hidden = false;
    sixthPuzzleStatus.hidden = false;
    upperGateStatus.parentElement.hidden = false;
    gateOneLabel.textContent = "GATE 1";
    gateTwoLabel.textContent = "GATE 2";
    gateThreeLabel.textContent = "GATE 3";
    setCollisionLayout(
      [...LEVEL_TWO_PLATFORMS, ...LEVEL_TWO_MOVING_METAL_PLATFORMS],
      LEVEL_TWO_HAZARDS,
      LEVEL_TWO_WARNING_ZONES,
      LEVEL_TWO_GATE_COLLIDERS
    );

    resetMovingMetalPlatforms();
    resetSlagCrusts();
    for (let index = 0; index < bells.length; index += 1) {
      const bell = bells[index];
      const layout = LEVEL_TWO_BELL_LAYOUT[index];
      bell.active = Boolean(layout);
      if (!layout) {
        bell.state = "idle";
        bell.ringTimer = 0;
        bell.cooldownTimer = 0;
        bell.particles.length = 0;
        continue;
      }
      bell.x = layout.x;
      bell.y = layout.y;
      bell.mountY = layout.mountY;
      bell.zone = {
        x: bell.x - 65,
        y: layout.zoneY,
        width: 130,
        height: layout.zoneHeight
      };
      bell.state = "idle";
      bell.ringTimer = 0;
      bell.cooldownTimer = 0;
      bell.swingElapsed = 0;
      bell.vibrationTimer = 0;
      bell.waveTimer = 0;
      bell.particles.length = 0;
    }
    resetLevelTwoPuzzles();
    resetBellPuzzle(LEVEL_TWO_BELL_SEQUENCE);
    upperPlayerBellInputs.length = 0;
    upperSequenceProgress = 0;
    upperPuzzleCountdownTimer = 0;
    upperPuzzleSolved = false;
    upperCompletionRewardGranted = false;
    upperPuzzleFeedbackTimer = 0;
    updateGateStatus();

    for (let index = 0; index < FURNACE_VENTS.length; index += 1) {
      FURNACE_VENTS[index].x = LEVEL_TWO_VENT_LAYOUT[index].x;
      FURNACE_VENTS[index].y = LEVEL_TWO_VENT_LAYOUT[index].y;
    }

    CHECKPOINT.x = 62;
    CHECKPOINT.y = PLAYER_GROUND_Y;
    CHECKPOINT.active = false;
    checkpointPuzzleSnapshot = capturePuzzleState();
    checkpointFeedback.hidden = true;
    checkpointFeedbackTimer = 0;
    respawnPosition = { x: 62, y: PLAYER_GROUND_Y - PLAYER_HEIGHT };
    player.x = respawnPosition.x;
    player.y = respawnPosition.y;
    player.vx = 0;
    player.vy = 0;
    player.facing = 1;
    player.state = "idle";
    player.motionState = "grounded";
    player.onGround = true;
    player.jumpRequested = false;
    player.hazardContactTimer = 0;
    player.nearbyBellId = null;
    player.animationTime = 0;
    player.strikeTimer = 0;
    player.health = MAX_PLAYER_HEALTH;
    underwaterDuration = 0;
    pressedKeys.clear();

    for (let index = 0; index < gateParticles.length; index += 1) {
      gateParticles[index].active = false;
    }
    gateParticleCursor = 0;
    acousticWaves.length = 0;
    gameTime = 0;
    waterSurfaceY = WATER_START_SURFACE_Y;
    waterWarningTimer = 0;
    waterWarningText = "ALL THREE GATE CONTROLS READY";
    updateWaterSystem(0);
    updateChordCountdownDisplay(puzzleTimerOutput, puzzleCountdownTimer);
    updateChordCountdownDisplay(upperPuzzleTimerOutput, upperPuzzleCountdownTimer);
    tutorialPanel.hidden = true;
    tutorialOpenButton.hidden = false;
    levelSaveStatus.textContent = "";
    pauseButton.focus();
  }

  function enterLevelTwo() {
    if (highestUnlockedLevel < 2) {
      console.error("Level 2 is still locked.");
      return;
    }

    currentLevel = 2;
    levelComplete = false;
    gameOver = false;
    menuOpen = false;
    finalActivationInProgress = false;
    finalActivationElapsed = 0;
    mainMenuOverlay.hidden = true;
    gameOverOverlay.hidden = true;
    gamePaused = false;
    pauseOverlay.hidden = true;
    pauseButton.textContent = "PAUSE (P)";
    pauseButton.setAttribute("aria-pressed", "false");
    levelCompleteOverlay.hidden = true;
    waterStatus.hidden = false;
    environmentStatus.hidden = false;
    levelMarker.textContent = "LEVEL 02";
    areaName.textContent = "UPPER FOUNDRY";
    puzzleTitle.textContent = "UPPER FOUNDRY HARMONIC CHALLENGE";
    canvas.setAttribute(
      "aria-label",
      "The Upper Foundry: an elevated metal catwalk with three tuned bells, one acoustic gate, moving lifts, and rising water"
    );
    TUTORIAL_STEPS[0].text = "Walk with A / D or the arrow keys. Jump onto the upper catwalk using the step and moving lifts.";
    TUTORIAL_STEPS[1].text = "Approach each of the three bells and press E, J, or X to strike it. The tune is C, then A, then B.";
    TUTORIAL_STEPS[2].text = "A correct note advances the sequence. A wrong note resets it; finish the tune before the chord timer expires.";
    TUTORIAL_STEPS[2].sequence = "C \u2192 A \u2192 B";
    TUTORIAL_STEPS[3].text = "Open the acoustic gate and cross the upper catwalk. Rising water disables submerged lower levers.";

    ACOUSTIC_GATE.x = 1164;
    ACOUSTIC_GATE.y = 256;
    ACOUSTIC_GATE.width = 108;
    ACOUSTIC_GATE.height = UPPER_LANE_Y - ACOUSTIC_GATE.y;
    ACOUSTIC_GATE.state = "locked";
    ACOUSTIC_GATE.openProgress = 0;
    ACOUSTIC_GATE.particleTimer = 0;
    ACOUSTIC_GATE_COLLIDER.x = ACOUSTIC_GATE.x;
    ACOUSTIC_GATE_COLLIDER.y = ACOUSTIC_GATE.y;
    ACOUSTIC_GATE_COLLIDER.width = ACOUSTIC_GATE.width;
    ACOUSTIC_GATE_COLLIDER.height = ACOUSTIC_GATE.height;
    UPPER_ACOUSTIC_GATE.state = "locked";
    UPPER_ACOUSTIC_GATE.openProgress = 0;
    UPPER_ACOUSTIC_GATE_COLLIDER.height = UPPER_ACOUSTIC_GATE.height;
    setCollisionLayout(
      [...UPPER_FOUNDRY_PLATFORMS, ...MOVING_METAL_PLATFORMS],
      UPPER_FOUNDRY_HAZARDS,
      UPPER_FOUNDRY_WARNING_ZONES,
      [ACOUSTIC_GATE_COLLIDER]
    );

    for (let index = 0; index < bells.length; index += 1) {
      const bell = bells[index];
      const layout = UPPER_FOUNDRY_BELL_LAYOUT[index];
      bell.active = Boolean(layout);
      if (!layout) {
        bell.state = "idle";
        bell.ringTimer = 0;
        bell.cooldownTimer = 0;
        bell.particles.length = 0;
        continue;
      }
      bell.x = layout.x;
      bell.y = layout.y;
      bell.mountY = layout.mountY;
      bell.zone = {
        x: bell.x - 72,
        y: layout.zoneY,
        width: 144,
        height: layout.zoneHeight
      };
      bell.state = "idle";
      bell.ringTimer = 0;
      bell.cooldownTimer = 0;
      bell.swingElapsed = 0;
      bell.vibrationTimer = 0;
      bell.waveTimer = 0;
      bell.particles.length = 0;
    }

    resetBellPuzzle(UPPER_FOUNDRY_BELL_SEQUENCE);
    upperPlayerBellInputs.length = 0;
    upperSequenceProgress = 0;
    upperPuzzleCountdownTimer = 0;
    upperPuzzleSolved = false;
    upperCompletionRewardGranted = false;
    upperPuzzleFeedbackTimer = 0;
    upperPuzzleStatus.hidden = true;
    thirdPuzzleStatus.hidden = true;
    fourthPuzzleStatus.hidden = true;
    fifthPuzzleStatus.hidden = true;
    sixthPuzzleStatus.hidden = true;
    thirdGateRow.hidden = true;
    upperGateStatus.parentElement.hidden = true;
    gateOneLabel.textContent = "ACOUSTIC GATE";
    for (const lever of lowerControlLevers) {
      lever.isOn = false;
      lever.submerged = false;
    }
    updateGateStatus();

    for (let index = 0; index < FURNACE_VENTS.length; index += 1) {
      FURNACE_VENTS[index].x = UPPER_FOUNDRY_VENT_LAYOUT[index].x;
      FURNACE_VENTS[index].y = UPPER_FOUNDRY_VENT_LAYOUT[index].y;
    }

    CHECKPOINT.x = 78;
    CHECKPOINT.y = PLAYER_GROUND_Y;
    CHECKPOINT.active = false;
    checkpointPuzzleSnapshot = capturePuzzleState();
    checkpointFeedback.hidden = true;
    checkpointFeedbackTimer = 0;
    respawnPosition = { x: 78, y: PLAYER_GROUND_Y - PLAYER_HEIGHT };
    player.x = respawnPosition.x;
    player.y = respawnPosition.y;
    player.vx = 0;
    player.vy = 0;
    player.facing = 1;
    player.state = "idle";
    player.motionState = "grounded";
    player.onGround = true;
    player.jumpRequested = false;
    player.hazardContactTimer = 0;
    player.nearbyBellId = null;
    player.animationTime = 0;
    player.strikeTimer = 0;
    player.health = MAX_PLAYER_HEALTH;
    underwaterDuration = 0;
    pressedKeys.clear();
    for (const particle of gateParticles) {
      particle.active = false;
    }
    gateParticleCursor = 0;
    acousticWaves.length = 0;
    gameTime = 0;
    resetMovingMetalPlatforms();
    resetSlagCrusts();
    waterSurfaceY = WATER_START_SURFACE_Y;
    waterWarningTimer = 0;
    waterWarningText = "LOWER LEVERS ACTIVE";
    updateWaterSystem(0);
    tutorialPanel.hidden = true;
    tutorialOpenButton.hidden = false;
    levelSaveStatus.textContent = "";
    pauseButton.focus();
  }

  function continueToNextLevel() {
    if (currentLevel === 1) {
      enterLevelTwo();
    } else if (currentLevel === 2) {
      enterLevelThree();
    } else {
      openMainMenu();
    }
  }

  function replayCurrentLevel() {
    if (currentLevel === 1) {
      enterLevelOne();
    } else if (currentLevel === 2) {
      enterLevelTwo();
    } else {
      enterLevelThree();
    }
  }

  function restartCurrentLevel() {
    if (gamePaused) {
      setGamePaused(false);
    }
    replayCurrentLevel();
  }

  function awardCorrectBellStrike(sequencePosition, lane) {
    const scoringKey = `${currentLevel}:${lane}:${sequencePosition}`;
    if (scoredSequencePositions.has(scoringKey)) {
      return;
    }

    scoredSequencePositions.add(scoringKey);
    currentScore += POINTS_PER_CORRECT_BELL;
    updateScoreDisplay();
  }

  function awardSequenceCompletionBonus(lane) {
    const scoringKey = `${currentLevel}:${lane}`;
    if (scoredSequenceBonuses.has(scoringKey)) {
      return;
    }

    scoredSequenceBonuses.add(scoringKey);
    currentScore += SEQUENCE_COMPLETION_BONUS;
    updateScoreDisplay();
  }

  function renderTutorialStep() {
    const step = TUTORIAL_STEPS[tutorialStepIndex];
    tutorialPanel.hidden = false;
    tutorialOpenButton.hidden = true;
    tutorialPanel.setAttribute("aria-labelledby", "tutorial-title");
    tutorialPanel.classList.remove("is-complete");
    tutorialPanel.dataset.state = "active";
    tutorialPanel.dataset.completed = String(tutorialCompleted);
    tutorialStepView.hidden = false;
    tutorialCompleteView.hidden = true;
    tutorialNavigation.hidden = false;
    tutorialCompletionActions.hidden = true;
    tutorialStepCount.textContent = `STEP ${tutorialStepIndex + 1} OF ${TUTORIAL_STEPS.length}`;
    tutorialProgressFill.style.width = `${((tutorialStepIndex + 1) / TUTORIAL_STEPS.length) * 100}%`;
    tutorialTitle.textContent = step.title;
    tutorialCopy.textContent = step.text;
    tutorialSequence.hidden = !step.sequence;
    tutorialSequence.textContent = step.sequence || "";
    tutorialBackButton.disabled = tutorialStepIndex === 0;
    tutorialNextButton.textContent = tutorialStepIndex === TUTORIAL_STEPS.length - 1
      ? "Finish"
      : "Next";
  }

  function finishTutorial(skipped) {
    if (!skipped) {
      tutorialCompleted = true;
    }

    tutorialPanel.hidden = false;
    tutorialPanel.classList.toggle("is-complete", !skipped);
    tutorialPanel.dataset.state = skipped ? "skipped" : "completed";
    tutorialPanel.dataset.completed = String(tutorialCompleted);
    tutorialPanel.setAttribute("aria-labelledby", "tutorial-completion-title");
    tutorialStepView.hidden = true;
    tutorialCompleteView.hidden = false;
    tutorialNavigation.hidden = true;
    tutorialCompletionActions.hidden = false;
    tutorialCompletionTitle.textContent = skipped ? "Guide skipped" : "Tutorial complete";
    tutorialCompletionCopy.textContent = skipped
      ? "You can explore now. Open How to Play anytime to review the controls and bell sequence."
      : "You know the controls, tune, and gate. You can reopen this guide anytime.";
    tutorialOpenButton.hidden = true;
    tutorialCompletionTitle.focus();
  }

  function updateLevelTwoPuzzlePanel(puzzle, message, state) {
    const panel = levelTwoPuzzlePanels[levelTwoPuzzles.indexOf(puzzle)];
    panel.sequence.textContent =
      `GATE ${puzzle.gateId} ${puzzle.lane.toUpperCase()}: ${puzzle.sequence.join(" \u2192 ")}`;
    panel.count.textContent = `${puzzle.progress} / ${puzzle.sequence.length}`;
    panel.message.textContent = message;
    updateChordCountdownDisplay(
      panel.timer,
      puzzle.lane === "lower" ? puzzle.gate.countdown : 0
    );
    panel.status.dataset.state = state || "idle";
    panel.status.classList.remove("is-error", "is-progress", "is-solved", "is-error-flash");
    if (state) {
      panel.status.classList.add(`is-${state}`);
    }

    if (panel.status === levelTwoPuzzlePanels[0].status) {
      puzzlePanel.classList.remove("is-error", "is-progress", "is-solved", "is-error-flash");
      if (state) {
        puzzlePanel.classList.add(`is-${state}`);
      }
      if (state === "error") {
        void puzzlePanel.offsetWidth;
        puzzlePanel.classList.add("is-error-flash");
      }
    } else if (state === "error") {
      void panel.status.offsetWidth;
      panel.status.classList.add("is-error-flash");
    }
  }

  function recordLevelTwoBellInput(bell) {
    if (!bell) {
      return [];
    }

    const results = [];
    for (const puzzle of levelTwoPuzzles) {
      if (puzzle.solved) {
        continue;
      }

      const expectedBell = puzzle.sequence[puzzle.progress];
      if (bell.id !== expectedBell) {
        if (puzzle.progress === 0) {
          continue;
        }

        puzzle.attempts += 1;
        puzzleAttempts += 1;
        puzzle.inputs.length = 0;
        puzzle.progress = 0;
        puzzle.feedbackTimer = 1.2;
        updateLevelTwoPuzzlePanel(
          puzzle,
          `Wrong bell ${bell.id} - Gate ${puzzle.gateId} ${puzzle.lane} sequence reset.`,
          "error"
        );
        results.push({ puzzle, status: "incorrect" });
        continue;
      }

      puzzle.attempts += 1;
      puzzleAttempts += 1;
      const sequencePosition = puzzle.progress;
      puzzle.inputs.push(bell.id);
      puzzle.progress = puzzle.inputs.length;
      puzzle.correctInputs += 1;
      correctBellInputs += 1;
      if (puzzle.progress === 1 && puzzle.gate.countdown === 0) {
        puzzle.gate.countdown = LEVEL_TWO_TARGET_TIMEOUT_SECONDS;
      }
      awardCorrectBellStrike(sequencePosition, `gate-${puzzle.id}`);

      if (puzzle.progress === puzzle.sequence.length) {
        puzzle.solved = true;
        const gatePuzzles = levelTwoPuzzles.filter((target) => target.gate === puzzle.gate);
        const gateUnlocked = gatePuzzles.every((target) => target.solved);
        if (gateUnlocked) {
          puzzle.gate.countdown = 0;
          puzzle.gate.unlocked = true;
          puzzle.gate.state = puzzle.levers.every((lever) => lever.isOn) ? "opening" : "unlocked";
          puzzle.gate.particleTimer = 0;
          updateGateStatus();
        }
        updateChordCountdownDisplay(
          levelTwoPuzzlePanels[(Number(puzzle.gateId) - 1) * 2].timer,
          puzzle.gate.countdown
        );
        awardSequenceCompletionBonus(`gate-${puzzle.id}`);
        updateLevelTwoPuzzlePanel(
          puzzle,
          gateUnlocked
            ? `Gate ${puzzle.gateId} dual-lane chord complete - operate its lever.`
            : `Gate ${puzzle.gateId} ${puzzle.lane} chord complete - the other lane is still required.`,
          "solved"
        );
        results.push({ puzzle, status: "completed", gateUnlocked });
      } else {
        puzzle.feedbackTimer = 0.9;
        updateLevelTwoPuzzlePanel(
          puzzle,
          `Gate ${puzzle.gateId} ${puzzle.lane}: bell ${bell.id} accepted`,
          "progress"
        );
        results.push({ puzzle, status: "progress" });
      }
    }
    return results;
  }

  function recordBellInput(bellId) {
    if (currentLevel === 3) {
      return recordLevelTwoBellInput(bells.find((bell) => bell.id === bellId));
    }
    if (currentLevel === 1 && UPPER_BELL_SEQUENCE.includes(bellId)) {
      return recordUpperBellInput(bellId);
    }

    return recordLowerBellInput(bellId);
  }

  function recordLowerBellInput(bellId) {
    if (puzzleSolved || completionRewardGranted) {
      return "ignored";
    }

    puzzleAttempts += 1;
    const expectedBell = CORRECT_BELL_SEQUENCE[sequenceProgress];
    if (bellId !== expectedBell) {
      playerBellInputs.length = 0;
      sequenceProgress = 0;
      puzzleCountdownTimer = 0;
      puzzleFeedbackTimer = 1.2;
      updatePuzzlePanel(`Wrong bell ${bellId} - sequence reset. Try again.`, "error", true);
      return "incorrect";
    }

    const sequencePosition = sequenceProgress;
    correctBellInputs += 1;
    playerBellInputs.push(bellId);
    sequenceProgress = playerBellInputs.length;
    if (sequenceProgress === 1) {
      puzzleCountdownTimer = LOWER_CHORD_TIMEOUT_SECONDS;
    }
    awardCorrectBellStrike(sequencePosition, "lower");
    if (sequenceProgress === CORRECT_BELL_SEQUENCE.length) {
      puzzleCountdownTimer = 0;
      awardSequenceCompletionBonus("lower");
      puzzleSolved = true;
      ACOUSTIC_GATE.state = "opening";
      ACOUSTIC_GATE.openProgress = 0;
      ACOUSTIC_GATE.particleTimer = 0;
      ACOUSTIC_GATE_COLLIDER.height = ACOUSTIC_GATE.height;
      updateGateStatus();
      if (!completionRewardGranted) {
        completionRewardGranted = true;
        puzzleFeedbackTimer = 0;
        updatePuzzlePanel("Lower tune complete - gate opening!", "solved");
        playPuzzleCompletionChord(CORRECT_BELL_SEQUENCE);
        playGateUnlockSound();
      }
      return "completed";
    }

    puzzleFeedbackTimer = 0.9;
    updatePuzzlePanel(`Bell ${bellId} accepted`, "progress");
    return "progress";
  }

  function recordUpperBellInput(bellId) {
    if (upperPuzzleSolved || upperCompletionRewardGranted) {
      return "ignored";
    }

    puzzleAttempts += 1;
    const expectedBell = UPPER_BELL_SEQUENCE[upperSequenceProgress];
    if (bellId !== expectedBell) {
      upperPlayerBellInputs.length = 0;
      upperSequenceProgress = 0;
      upperPuzzleCountdownTimer = 0;
      upperPuzzleFeedbackTimer = 1.2;
      updateUpperPuzzlePanel(`Wrong upper bell ${bellId} - retry the upper tune`, "error");
      void upperPuzzleStatus.offsetWidth;
      upperPuzzleStatus.classList.add("is-error-flash");
      return "incorrect";
    }

    const sequencePosition = upperSequenceProgress;
    correctBellInputs += 1;
    upperPlayerBellInputs.push(bellId);
    upperSequenceProgress = upperPlayerBellInputs.length;
    if (upperSequenceProgress === 1) {
      upperPuzzleCountdownTimer = UPPER_CHORD_TIMEOUT_SECONDS;
    }
    awardCorrectBellStrike(sequencePosition, "upper");
    if (upperSequenceProgress === UPPER_BELL_SEQUENCE.length) {
      upperPuzzleCountdownTimer = 0;
      awardSequenceCompletionBonus("upper");
      upperPuzzleSolved = true;
      UPPER_ACOUSTIC_GATE.state = "opening";
      UPPER_ACOUSTIC_GATE.openProgress = 0;
      UPPER_ACOUSTIC_GATE.particleTimer = 0;
      UPPER_ACOUSTIC_GATE_COLLIDER.height = UPPER_ACOUSTIC_GATE.height;
      updateGateStatus();
      if (!upperCompletionRewardGranted) {
        upperCompletionRewardGranted = true;
        upperPuzzleFeedbackTimer = 0;
        updateUpperPuzzlePanel("Upper tune complete - gate opening!", "solved");
        playPuzzleCompletionChord(UPPER_BELL_SEQUENCE);
        playGateUnlockSound();
      }
      return "completed";
    }

    upperPuzzleFeedbackTimer = 0.9;
    updateUpperPuzzlePanel(`Upper bell ${bellId} accepted`, "progress");
    return "progress";
  }

  function updatePuzzle(deltaSeconds) {
    if (currentLevel === 3) {
      for (const puzzle of levelTwoPuzzles) {
        if (puzzle.feedbackTimer > 0) {
          puzzle.feedbackTimer = Math.max(0, puzzle.feedbackTimer - deltaSeconds);
          if (puzzle.feedbackTimer === 0 && !puzzle.solved) {
            updateLevelTwoPuzzlePanel(
              puzzle,
              `Ring the Gate ${puzzle.gateId} ${puzzle.lane}-lane bells in order`,
              puzzle.progress > 0 ? "progress" : ""
            );
          }
        }

      }

      for (let gateIndex = 0; gateIndex < LEVEL_TWO_GATES.length; gateIndex += 1) {
        const gate = LEVEL_TWO_GATES[gateIndex];
        if (gate.unlocked || gate.countdown <= 0) {
          continue;
        }

        gate.countdown = Math.max(0, gate.countdown - deltaSeconds);
        const gatePuzzles = levelTwoPuzzles.filter((puzzle) => puzzle.gate === gate);
        if (gate.countdown === 0) {
          for (const puzzle of gatePuzzles) {
            puzzle.inputs.length = 0;
            puzzle.progress = 0;
            puzzle.solved = false;
            puzzle.feedbackTimer = 1.8;
            updateLevelTwoPuzzlePanel(
              puzzle,
              `Gate ${gate.id} target timer expired - both lane sequences reset.`,
              "error"
            );
          }
        }

        updateChordCountdownDisplay(
          levelTwoPuzzlePanels[gateIndex * 2].timer,
          gate.countdown
        );
      }
      return;
    }

    if (!puzzleSolved && puzzleFeedbackTimer > 0) {
      puzzleFeedbackTimer = Math.max(0, puzzleFeedbackTimer - deltaSeconds);
      if (puzzleFeedbackTimer === 0) {
        updatePuzzlePanel("Ring the bells in order", "");
      }
    }

    if (!upperPuzzleSolved && upperPuzzleFeedbackTimer > 0) {
      upperPuzzleFeedbackTimer = Math.max(0, upperPuzzleFeedbackTimer - deltaSeconds);
      if (upperPuzzleFeedbackTimer === 0) {
        updateUpperPuzzlePanel("Ring the upper bells in order", "");
      }
    }

    if (!puzzleSolved && sequenceProgress > 0) {
      puzzleCountdownTimer = Math.max(0, puzzleCountdownTimer - deltaSeconds);
      if (puzzleCountdownTimer === 0) {
        playerBellInputs.length = 0;
        sequenceProgress = 0;
        puzzleFeedbackTimer = 1.8;
        updatePuzzlePanel(
          currentLevel === 1 ? "Lower chord expired - sequence reset." : "Chord expired - sequence reset.",
          "error",
          true
        );
      }
    }

    if (!upperPuzzleSolved && upperSequenceProgress > 0) {
      upperPuzzleCountdownTimer = Math.max(0, upperPuzzleCountdownTimer - deltaSeconds);
      if (upperPuzzleCountdownTimer === 0) {
        upperPlayerBellInputs.length = 0;
        upperSequenceProgress = 0;
        upperPuzzleFeedbackTimer = 1.8;
        updateUpperPuzzlePanel("Upper chord expired - sequence reset.", "error");
        void upperPuzzleStatus.offsetWidth;
        upperPuzzleStatus.classList.add("is-error-flash");
      }
    }

    updateChordCountdownDisplay(puzzleTimerOutput, puzzleCountdownTimer);
    updateChordCountdownDisplay(upperPuzzleTimerOutput, upperPuzzleCountdownTimer);
  }

  function updateEnvironmentalStatus() {
    if (currentLevel !== 1 && currentLevel !== 2 && currentLevel !== 3) {
      environmentStatus.hidden = true;
      return;
    }

    environmentStatus.hidden = false;
    if (currentLevel === 2) {
      environmentStatus.textContent = "UPPER FOUNDRY CATWALK - RING THE THREE BELLS";
      environmentStatus.dataset.state = "active";
      return;
    }
    if (currentLevel === 3) {
      const coolingCrust = LEVEL_TWO_SLAG_CRUSTS.find((crust) => crust.state === "cooling");
      const blockedCount = LEVEL_TWO_SLAG_CRUSTS.filter((crust) => crust.state === "blocked").length;
      const upcomingCrust = LEVEL_TWO_SLAG_CRUSTS.find((crust) => crust.state === "normal");
      const secondsUntilSpread = upcomingCrust
        ? Math.max(0, Math.ceil((upcomingCrust.startsAt - gameTime) / 1000))
        : 0;
      const message = coolingCrust
        ? `WARNING: COOLING SLAG AT X=${coolingCrust.x} - PLATFORM WILL BLOCK`
        : upcomingCrust && secondsUntilSpread <= 10
          ? `WARNING: SLAG SPREADING IN 00:${String(secondsUntilSpread).padStart(2, "0")}`
          : blockedCount > 0
            ? `${blockedCount} SLAG CRUST${blockedCount === 1 ? "" : "S"} BLOCKED - USE MOVING LIFTS OR SAFE ROUTES`
            : "MOVING LIFTS ACTIVE - LOWER AND UPPER ROUTES AVAILABLE";
      if (environmentStatus.textContent !== message) {
        environmentStatus.textContent = message;
      }
      environmentStatus.dataset.state = coolingCrust || (upcomingCrust && secondsUntilSpread <= 10)
        ? "warning"
        : blockedCount > 0 ? "blocked" : "active";
      return;
    }

    const coolingCrust = SLAG_CRUSTS.find((crust) => crust.state === "cooling");
    const blockedCount = SLAG_CRUSTS.filter((crust) => crust.state === "blocked").length;
    const upcomingCrust = SLAG_CRUSTS.find((crust) => crust.state === "normal");
    let message = "UPPER ROUTE CLEAR";
    let state = "active";

    if (coolingCrust) {
      message = `WARNING: SLAG COOLING AT X=${coolingCrust.x} - ROUTE WILL BLOCK`;
      state = "warning";
    } else if (upcomingCrust && upcomingCrust.startsAt - gameTime <= 10000) {
      const secondsUntilSpread = Math.max(0, Math.ceil((upcomingCrust.startsAt - gameTime) / 1000));
      message = `WARNING: SLAG SPREADING IN 00:${String(secondsUntilSpread).padStart(2, "0")}`;
      state = "warning";
    } else if (blockedCount > 0) {
      message = `UPPER CATWALK BLOCKED IN ${blockedCount} SPOT${blockedCount === 1 ? "" : "S"} - USE LIFTS OR LOWER ROUTE`;
      state = "blocked";
    }

    if (environmentStatus.textContent !== message) {
      environmentStatus.textContent = message;
    }
    environmentStatus.dataset.state = state;
  }

  function syncSlagCrustColliders() {
    const crusts = currentLevel === 3 ? LEVEL_TWO_SLAG_CRUSTS : SLAG_CRUSTS;
    const colliders = currentLevel === 3
      ? LEVEL_TWO_SLAG_CRUST_COLLIDERS
      : SLAG_CRUST_COLLIDERS;
    const allCrustColliders = [...SLAG_CRUST_COLLIDERS, ...LEVEL_TWO_SLAG_CRUST_COLLIDERS];
    const activeColliders = crusts.flatMap((crust, index) => {
      if (crust.state !== "blocked") {
        return [];
      }
      const collider = colliders[index];
      collider.x = crust.x;
      collider.y = crust.y - crust.height;
      collider.width = crust.width;
      collider.height = crust.height;
      return [collider];
    });
    const persistentColliders = SOLID_COLLIDERS.filter(
      (collider) => !allCrustColliders.includes(collider)
    );
    SOLID_COLLIDERS.splice(0, SOLID_COLLIDERS.length, ...persistentColliders, ...activeColliders);
  }

  function updateSlagCrusts() {
    if (currentLevel !== 1 && currentLevel !== 3) {
      return;
    }

    const crusts = currentLevel === 3 ? LEVEL_TWO_SLAG_CRUSTS : SLAG_CRUSTS;
    const colliders = currentLevel === 3
      ? LEVEL_TWO_SLAG_CRUST_COLLIDERS
      : SLAG_CRUST_COLLIDERS;
    let stateChanged = false;
    const newlyBlocked = [];
    for (let index = 0; index < crusts.length; index += 1) {
      const crust = crusts[index];
      const elapsed = gameTime - crust.startsAt;
      const nextState = elapsed < 0
        ? "normal"
        : elapsed < SLAG_COOLING_DURATION_MS
          ? "cooling"
          : "blocked";
      if (crust.state !== nextState) {
        crust.state = nextState;
        stateChanged = true;
        if (nextState === "blocked") {
          newlyBlocked.push(colliders[index]);
        }
      }
    }

    if (stateChanged) {
      syncSlagCrustColliders();
      for (const collider of newlyBlocked) {
        if (!rectanglesOverlap(getPlayerBounds(), collider)) {
          continue;
        }
        const playerIsLeft = player.x < collider.x + collider.width / 2;
        const candidateCenters = playerIsLeft
          ? [collider.x - PLAYER_WIDTH / 2, collider.x + collider.width + PLAYER_WIDTH / 2]
          : [collider.x + collider.width + PLAYER_WIDTH / 2, collider.x - PLAYER_WIDTH / 2];
        const safeCenter = candidateCenters.find((centerX) => {
          const candidateBounds = getPlayerBounds(centerX);
          return !SOLID_COLLIDERS.some(
            (solid) => solid !== collider && rectanglesOverlap(candidateBounds, solid)
          );
        });
        player.x = safeCenter === undefined ? candidateCenters[0] : safeCenter;
        player.vx = 0;
      }
    }
    updateEnvironmentalStatus();
  }

  function resetSlagCrusts() {
    for (const crust of [...SLAG_CRUSTS, ...LEVEL_TWO_SLAG_CRUSTS]) {
      crust.state = "normal";
    }
    syncSlagCrustColliders();
    updateEnvironmentalStatus();
  }

  function updateMovingMetalPlatforms(deltaSeconds) {
    if (currentLevel !== 1 && currentLevel !== 2 && currentLevel !== 3) {
      return;
    }

    const platforms = currentLevel === 3
      ? LEVEL_TWO_MOVING_METAL_PLATFORMS
      : MOVING_METAL_PLATFORMS;
    for (const platform of platforms) {
      const playerBounds = getPlayerBounds();
      const wasRiding = player.onGround &&
        Math.abs(playerBounds.y + playerBounds.height - platform.y) <= 2 &&
        playerBounds.x < platform.x + platform.width &&
        playerBounds.x + playerBounds.width > platform.x;
      const previousX = platform.x;
      const previousY = platform.y;
      platform.x += platform.speed * platform.direction * deltaSeconds;
      if (platform.x < platform.minX) {
        platform.x = platform.minX;
        platform.direction = 1;
      } else if (platform.x > platform.maxX) {
        platform.x = platform.maxX;
        platform.direction = -1;
      }

      if (platform.minY !== undefined && platform.maxY !== undefined) {
        platform.y += platform.verticalSpeed * platform.verticalDirection * deltaSeconds;
        if (platform.y < platform.minY) {
          platform.y = platform.minY;
          platform.verticalDirection = 1;
        } else if (platform.y > platform.maxY) {
          platform.y = platform.maxY;
          platform.verticalDirection = -1;
        }
      }

      if (wasRiding) {
        player.x += platform.x - previousX;
        player.y += platform.y - previousY;
      }
    }
  }

  function resetMovingMetalPlatforms() {
    for (const platform of [...MOVING_METAL_PLATFORMS, ...LEVEL_TWO_MOVING_METAL_PLATFORMS]) {
      platform.x = platform.initialX;
      platform.direction = platform.initialDirection;
      if (platform.initialY !== undefined) {
        platform.y = platform.initialY;
        platform.verticalDirection = platform.initialVerticalDirection;
      }
    }
  }

  function getLowerLeverInRange() {
    if (currentLevel !== 1 && currentLevel !== 2 && currentLevel !== 3) {
      return null;
    }

    const playerBounds = getPlayerBounds();
    const activeLevers = currentLevel === 3 ? levelTwoControlLevers : lowerControlLevers;
    return activeLevers.find((lever) => rectanglesOverlap(playerBounds, lever.zone)) || null;
  }

  function getLeverDisplayName(lever) {
    return `GATE ${lever.gateId} ${lever.lane.toUpperCase()}`;
  }

  function updateLeverOrderStatus(message) {
    if (currentLevel !== 3) {
      leverOrderStatus.hidden = true;
      return;
    }

    leverOrderStatus.hidden = false;
    const nextLeverId = LEVEL_TWO_LEVER_ORDER[levelTwoLeverOrderProgress];
    const nextLever = levelTwoControlLevers.find((lever) => lever.id === nextLeverId);
    const sequence = LEVEL_TWO_LEVER_ORDER
      .map((id) => getLeverDisplayName(levelTwoControlLevers.find((lever) => lever.id === id)))
      .join(" \u2192 ");
    leverOrderStatus.textContent = message || [
      `ORDER: ${sequence}`,
      nextLever
        ? `PROGRESS ${levelTwoLeverOrderProgress}/6 - NEXT: ${getLeverDisplayName(nextLever)}`
        : "ORDER COMPLETE - CONTROLS LATCHED"
    ].join("\n");
  }

  function updateWaterSystem(deltaSeconds) {
    if (currentLevel !== 1 && currentLevel !== 2 && currentLevel !== 3) {
      return;
    }

    waterSurfaceY = Math.max(
      WATER_MAX_SURFACE_Y,
      WATER_START_SURFACE_Y -
        Math.floor(gameTime / WATER_RISE_INTERVAL_MS) * WATER_RISE_STEP
    );
    if (currentLevel === 3) {
      RISING_WATER_COLLIDER.y = waterSurfaceY;
      RISING_WATER_COLLIDER.height = HEIGHT - waterSurfaceY;
    } else {
      RISING_WATER_COLLIDER.y = HEIGHT;
      RISING_WATER_COLLIDER.height = 0;
    }
    waterWarningTimer = Math.max(0, waterWarningTimer - deltaSeconds);

    const activeLevers = currentLevel === 3 ? levelTwoControlLevers : lowerControlLevers;
    for (const lever of activeLevers) {
      const submerged = waterSurfaceY <= lever.submergeY;
      if (submerged && !lever.submerged) {
        if (currentLevel !== 3) {
          lever.isOn = false;
        }
        waterWarningText = currentLevel === 3
          ? `${getLeverDisplayName(lever)} SUBMERGED - CONTROL DISABLED`
          : `LOWER LEVER ${lever.id} SUBMERGED - CONTROL DISABLED`;
        waterWarningTimer = 4;
      }
      lever.submerged = submerged;
    }

    const allLeversSubmerged = activeLevers.every((lever) => lever.submerged);
    const elapsedInCycle = gameTime % WATER_RISE_INTERVAL_MS;
    const millisecondsUntilRise = WATER_RISE_INTERVAL_MS - elapsedInCycle;
    const atMaximumLevel = waterSurfaceY === WATER_MAX_SURFACE_Y;
    if (allLeversSubmerged) {
      waterWarningText = "ALL CONTROL LEVERS SUBMERGED - GATES CANNOT BE OPERATED";
    } else if (waterWarningTimer <= 0) {
      waterWarningText = millisecondsUntilRise <= 3000
        ? "WARNING: WATER RISING SOON"
        : currentLevel === 3
          ? "LOWER CONTROLS WILL SUBMERGE - REACH THE NEXT ORDERED LEVER"
          : "LOWER LEVERS ACTIVE";
    }

    waterStatusTitle.textContent = currentLevel === 3 ? "CHAMBER WATER" : "LOWER WATER";
    waterHealthStatus.hidden = currentLevel !== 3;
    waterHeightOutput.textContent =
      `WATER HEIGHT ${Math.round(HEIGHT - waterSurfaceY)} PX`;
    waterCountdownOutput.textContent = atMaximumLevel
      ? "MAXIMUM WATER LEVEL"
      : `NEXT RISE IN 00:${String(Math.ceil(millisecondsUntilRise / 1000)).padStart(2, "0")}`;
    waterWarningOutput.textContent = waterWarningText;
    playerHealthValue.textContent = `${Math.ceil(player.health)}%`;
    playerHealthFill.style.width = `${player.health}%`;
    waterStatus.dataset.state = allLeversSubmerged
      ? "flooded"
      : player.health <= 35 || waterWarningTimer > 0 || millisecondsUntilRise <= 3000
        ? "warning"
        : "active";
    if (currentLevel === 3) {
      updateEnvironmentalStatus();
      updateLeverOrderStatus();
    }
  }

  function toggleNearbyLever() {
    if (gamePaused || levelComplete || (currentLevel !== 1 && currentLevel !== 2 && currentLevel !== 3)) {
      return false;
    }

    const lever = getLowerLeverInRange();
    if (!lever) {
      return false;
    }
    if (lever.submerged) {
      waterWarningText = currentLevel === 3
        ? `${getLeverDisplayName(lever)} IS SUBMERGED - CONTROL DISABLED`
        : `LEVER ${lever.id} IS SUBMERGED - CONTROL DISABLED`;
      waterWarningTimer = 2;
      updateWaterSystem(0);
      return false;
    }

    if (currentLevel === 3) {
      const expectedId = LEVEL_TWO_LEVER_ORDER[levelTwoLeverOrderProgress];
      if (lever.isOn) {
        waterWarningText = `${getLeverDisplayName(lever)} IS LATCHED ON`;
        waterWarningTimer = 2;
        updateWaterSystem(0);
        return false;
      }
      if (lever.id !== expectedId) {
        const nextLever = levelTwoControlLevers.find((control) => control.id === expectedId);
        waterWarningText = nextLever
          ? `WRONG ORDER - ACTIVATE ${getLeverDisplayName(nextLever)} NEXT`
          : "LEVER SEQUENCE COMPLETE";
        waterWarningTimer = 2;
        updateWaterSystem(0);
        return false;
      }

      lever.isOn = true;
      levelTwoLeverOrderProgress += 1;
      const gate = LEVEL_TWO_GATES[Number(lever.gateId) - 1];
      if (gate.unlocked && levelTwoControlLevers
        .filter((control) => control.gateId === gate.id)
        .every((control) => control.isOn)) {
        gate.state = "opening";
      }
      waterWarningText = `${getLeverDisplayName(lever)} ACTIVATED IN ORDER`;
      waterWarningTimer = 2.5;
      updateGateStatus();
      updateLeverOrderStatus();
      updateWaterSystem(0);
      return true;
    }

    lever.isOn = !lever.isOn;
    waterWarningText = `LEVER ${lever.id} ${lever.isOn ? "ACTIVATED" : "DEACTIVATED"}`;
    waterWarningTimer = 2;
    updateWaterSystem(0);
    return true;
  }

  function drawLowerControlLevers(time) {
    const nearbyLever = getLowerLeverInRange();
    const activeLevers = currentLevel === 3 ? levelTwoControlLevers : lowerControlLevers;
    for (const lever of activeLevers) {
      const submerged = lever.submerged;
      const casing = submerged ? "#28363a" : "#343a36";
      const metal = submerged ? "#52646a" : "#8a8068";
      const lamp = submerged
        ? "#39515a"
        : lever.isOn ? "#8ef0ad" : "#d88549";

      rect(lever.x - 22, lever.y - 22, 44, 44, casing);
      rect(lever.x - 18, lever.y - 18, 36, 36, "#171d1c");
      rect(lever.x - 14, lever.y - 14, 28, 4, metal);
      for (const boltX of [lever.x - 15, lever.x + 15]) {
        ctx.beginPath();
        ctx.arc(boltX, lever.y - 15, 2, 0, Math.PI * 2);
        ctx.fillStyle = "#d0bd8c";
        ctx.fill();
      }

      ctx.save();
      ctx.translate(lever.x, lever.y + 3);
      ctx.rotate(lever.isOn && !submerged ? -0.62 : 0.32);
      ctx.strokeStyle = metal;
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -22);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -24, 6, 0, Math.PI * 2);
      ctx.fillStyle = lamp;
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(lever.x, lever.y + 17, 4, 0, Math.PI * 2);
      ctx.fillStyle = lamp;
      ctx.fill();
      ctx.textAlign = "center";
      ctx.font = "700 9px Segoe UI, Arial, sans-serif";
      ctx.fillStyle = submerged ? "#9ab0b3" : "#d5c29a";
      ctx.fillText(
        currentLevel === 3 ? `${getLeverDisplayName(lever)} LEVER` : `LOWER LEVER ${lever.id}`,
        lever.x,
        lever.y - 30
      );
      if (nearbyLever === lever) {
        ctx.fillStyle = submerged ? "#ff9a76" : "#ffd08a";
        ctx.font = "700 8px Segoe UI, Arial, sans-serif";
        const gate = currentLevel === 3 ? LEVEL_TWO_GATES[Number(lever.gateId) - 1] : null;
        const nextLever = currentLevel === 3
          ? levelTwoControlLevers.find((control) =>
            control.id === LEVEL_TWO_LEVER_ORDER[levelTwoLeverOrderProgress])
          : null;
        ctx.fillText(
          submerged
            ? "SUBMERGED - DISABLED"
            : currentLevel === 3
              ? lever.isOn
                ? "ACTIVATED - LATCHED"
                : lever.id === LEVEL_TWO_LEVER_ORDER[levelTwoLeverOrderProgress]
                  ? `F TO ACTIVATE - ${gate.unlocked ? "READY" : "RING BELLS"}`
                  : nextLever
                    ? `ORDER: ${nextLever.lane.toUpperCase()} GATE ${nextLever.gateId}`
                    : "ORDER COMPLETE"
              : "F TO TOGGLE",
          lever.x,
          lever.y - 40
        );
      }
    }
  }

  function drawRisingWater(time) {
    if (currentLevel !== 1 && currentLevel !== 2 && currentLevel !== 3) {
      return;
    }

    const waveHeight = 2 + Math.sin(time / 420) * 1.2;
    const wavePhase = time / 320;
    const water = ctx.createLinearGradient(0, waterSurfaceY, 0, HEIGHT);
    water.addColorStop(0, "rgba(54, 145, 158, 0.78)");
    water.addColorStop(0.16, "rgba(22, 103, 126, 0.82)");
    water.addColorStop(1, "rgba(5, 37, 56, 0.9)");

    ctx.save();
    ctx.beginPath();
    for (let x = 0; x <= WIDTH; x += 16) {
      const y = waterSurfaceY +
        Math.sin(x / 54 + wavePhase) * waveHeight +
        Math.sin(x / 113 - wavePhase * 0.64) * 1.4;
      if (x === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.lineTo(WIDTH, HEIGHT);
    ctx.lineTo(0, HEIGHT);
    ctx.closePath();
    ctx.fillStyle = water;
    ctx.fill();

    ctx.beginPath();
    for (let x = 0; x <= WIDTH; x += 16) {
      const y = waterSurfaceY +
        Math.sin(x / 54 + wavePhase) * waveHeight +
        Math.sin(x / 113 - wavePhase * 0.64) * 1.4;
      if (x === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.strokeStyle = "rgba(181, 238, 230, 0.72)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.globalAlpha = 0.46;
    for (let index = 0; index < 12; index += 1) {
      const x = (index * 127 + time * (0.008 + (index % 3) * 0.002)) % WIDTH;
      const depth = 14 + (index * 31) % Math.max(24, HEIGHT - waterSurfaceY - 18);
      const y = waterSurfaceY + depth;
      if (y < HEIGHT - 8) {
        ctx.beginPath();
        ctx.ellipse(x, y, 3 + (index % 3), 5 + (index % 4), 0, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(148, 222, 219, 0.62)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function performStrike() {
    if (gamePaused || levelComplete) {
      return;
    }

    if (!strikeNearbyBell()) {
      player.strikeTimer = 0.34;
    }
  }

  function updateBells(deltaSeconds) {
    const playerBounds = getPlayerBounds();
    const nearbyBell = getBellInRange(playerBounds);
    player.nearbyBellId = nearbyBell ? nearbyBell.id : null;
    for (const bell of bells) {
      if (!bell.active) {
        continue;
      }

      bell.ringTimer = Math.max(0, bell.ringTimer - deltaSeconds);
      bell.cooldownTimer = Math.max(0, bell.cooldownTimer - deltaSeconds);
      bell.vibrationTimer = Math.max(0, bell.vibrationTimer - deltaSeconds);
      bell.waveTimer = Math.max(0, bell.waveTimer - deltaSeconds);
      if (bell.ringTimer > 0) {
        bell.swingElapsed += deltaSeconds;
      }
      let activeParticles = 0;
      for (const particle of bell.particles) {
        particle.x += particle.vx * deltaSeconds;
        particle.y += particle.vy * deltaSeconds;
        particle.vy += 68 * deltaSeconds;
        particle.life -= deltaSeconds;
        if (particle.life > 0) {
          bell.particles[activeParticles] = particle;
          activeParticles += 1;
        }
      }
      bell.particles.length = activeParticles;
      const nearby = bell === nearbyBell;
      bell.state = bell.ringTimer > 0
        ? "ringing"
        : nearby
          ? bell.cooldownTimer > 0 ? "cooldown" : "nearby"
          : "idle";
    }
  }

  function drawBells(time) {
    for (const bell of bells) {
      if (!bell.active) {
        continue;
      }

      const ringing = bell.state === "ringing";
      const nearby = bell.state === "nearby" || bell.state === "cooldown";
      const swing = ringing
        ? Math.sin(bell.swingElapsed * 18) * 0.18 * Math.exp(-3.2 * bell.swingElapsed)
        : 0;
      const vibration = bell.vibrationTimer > 0
        ? Math.sin(time * 0.11 + bell.x) * 1.6 * (bell.vibrationTimer / 0.3)
        : 0;
      const drawX = bell.x + vibration;
      const glow = ctx.createRadialGradient(drawX, bell.y + 3, 3, drawX, bell.y + 3, 75);
      glow.addColorStop(0, ringing ? "rgba(255, 197, 86, 0.42)" : "rgba(255, 174, 76, 0.12)");
      glow.addColorStop(1, "rgba(255, 145, 46, 0)");
      rect(drawX - 75, bell.y - 72, 150, 150, glow);
      strokeLine([[bell.x, bell.mountY], [bell.x, bell.y - 30]], "#777364", 3);
      rect(bell.x - 8, bell.y - 34, 16, 7, "#756b54");

      ctx.save();
      ctx.translate(drawX, bell.y - 23);
      ctx.rotate(swing);
      const metal = ctx.createLinearGradient(-30, -20, 30, 20);
      metal.addColorStop(0, ringing ? "#f5c46b" : "#84775a");
      metal.addColorStop(0.45, ringing ? "#b97736" : "#514d40");
      metal.addColorStop(1, ringing ? "#ffe09a" : "#a18a5e");
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(14, 0);
      ctx.lineTo(16, 15);
      ctx.quadraticCurveTo(20, 28, 28, 43);
      ctx.lineTo(29, 47);
      ctx.lineTo(-29, 47);
      ctx.lineTo(-28, 43);
      ctx.quadraticCurveTo(-20, 28, -16, 15);
      ctx.closePath();
      ctx.fillStyle = metal;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = ringing ? "#ffe39b" : "#c2a66f";
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 46, 29, 5, 0, 0, Math.PI * 2);
      ctx.fillStyle = ringing ? "#e6a84d" : "#8b7954";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 52, 4, 0, Math.PI * 2);
      ctx.fillStyle = "#d4bd80";
      ctx.fill();
      ctx.restore();

      ctx.textAlign = "center";
      ctx.font = "600 10px Segoe UI, Arial, sans-serif";
      ctx.fillStyle = ringing ? "#ffe6b0" : "#c0ad87";
      ctx.fillText(`BELL ${bell.id} / ${bell.frequency.toFixed(0)} Hz`, bell.x, bell.y - 42);
      if (nearby) {
        ctx.fillStyle = bell.state === "cooldown" ? "#bba681" : "#ffc46b";
        ctx.font = "700 10px Segoe UI, Arial, sans-serif";
        ctx.fillText(
          bell.state === "cooldown" ? "COOLDOWN" : "E / J / X TO STRIKE",
          bell.x,
          bell.y + 43
        );
      }

      if (bell.waveTimer > 0) {
        const progress = 1 - bell.waveTimer / 0.85;
        const radius = 25 + progress * 56;
        ctx.strokeStyle = `rgba(255, 218, 147, ${(1 - progress) * 0.8})`;
        ctx.lineWidth = 2;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(
            bell.x + side * 16,
            bell.y + 2,
            radius,
            side < 0 ? -0.95 : Math.PI - 0.95,
            side < 0 ? 0.95 : Math.PI + 0.95
          );
          ctx.stroke();
        }
      }

      if (bell.particles.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (const particle of bell.particles) {
          ctx.globalAlpha = particle.life / particle.maxLife;
          const size = particle.size * 3;
          ctx.drawImage(SPARKLE_SPRITE, particle.x - size, particle.y - size, size * 2, size * 2);
        }
        ctx.restore();
      }
    }
  }

  function drawAcousticWaves() {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const wave of acousticWaves) {
      const progress = Math.min(1, wave.elapsed / wave.duration);
      const fade = wave.elapsed > wave.duration
        ? 1 - (wave.elapsed - wave.duration) / wave.linger
        : 1;
      const alpha = Math.max(0, fade * (1 - progress * 0.3));
      const headX = wave.startX + (wave.endX - wave.startX) * progress;
      const radius = 5 + progress * 17;
      const correct = wave.type === "correct";
      const color = correct ? "#ffd78a" : "#ff705a";

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.shadowColor = color;
      ctx.shadowBlur = correct ? 14 : 6;
      ctx.strokeStyle = color;
      ctx.lineWidth = correct ? 2.5 : 2;
      ctx.setLineDash(correct ? [] : [7, 5]);
      ctx.beginPath();
      ctx.moveTo(wave.startX, wave.y);
      ctx.lineTo(headX, wave.y);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.ellipse(headX, wave.y, radius, Math.max(3, radius * 0.45), 0, 0, Math.PI * 2);
      ctx.stroke();
      if (correct) {
        ctx.beginPath();
        ctx.ellipse(headX, wave.y, radius + 7, Math.max(4, radius * 0.62), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawPlatforms() {
    for (const platform of UPPER_LANE_PLATFORMS) {
      path(
        [
          [platform.x, platform.y],
          [platform.x + platform.width, platform.y],
          [platform.x + platform.width, platform.y + 23],
          [platform.x, platform.y + 23]
        ],
        "#353631"
      );
      rect(platform.x, platform.y - 1, platform.width, 5, "#a09472");
      rect(platform.x, platform.y + 21, platform.width, 4, "#141717");
      for (let x = platform.x + 18; x < platform.x + platform.width - 22; x += 38) {
        path(
          [[x, platform.y + 5], [x + 19, platform.y + 5],
            [x + 15, platform.y + 13], [x - 4, platform.y + 13]],
          "#4d4b43"
        );
      }
    }

    for (const platform of PLATFORMS) {
      if (!platform.oneWay) {
        continue;
      }
      rect(platform.x, platform.y - 2, platform.width, 3, "#a09472");
      rect(platform.x, platform.y + 1, platform.width, 6, "#55534a");
      rect(platform.x, platform.y + 7, platform.width, 3, "#202422");
      for (const boltX of [platform.x + 7, platform.x + platform.width - 7]) {
        ctx.beginPath();
        ctx.arc(boltX, platform.y + 2, 1.8, 0, Math.PI * 2);
        ctx.fillStyle = "#d0b77b";
        ctx.fill();
      }
    }
    for (const x of [20, 320, 590, 850, 1114, 1244]) {
      rect(x, UPPER_LANE_Y + 23, 9, PLAYER_GROUND_Y - UPPER_LANE_Y - 23, "#272a28");
      rect(x - 5, 548, 19, 7, "#5b5548");
    }
    ctx.fillStyle = "rgba(214, 193, 148, 0.62)";
    ctx.font = "700 8px Segoe UI, Arial, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("UPPER CATWALK", 320, UPPER_LANE_Y - 9);
    ctx.fillText("LOWER WALKWAY", 320, 546);

    path([[0, 557], [1280, 557], [1280, 720], [0, 720]], "#202322");
    path([[0, 551], [1280, 551], [1280, 567], [0, 567]], "#656052");
    rect(0, 566, WIDTH, 8, "#121616");
    for (let x = -18; x < WIDTH + 40; x += 34) {
      strokeLine([[x, 578], [x + 42, 720]], "rgba(107, 105, 92, 0.22)", 2);
    }
    for (let y = 594; y < 720; y += 31) {
      rect(0, y, WIDTH, 1, "rgba(10, 13, 13, 0.48)");
    }

    path([[0, 655], [1280, 655], [1280, 684], [0, 684]], "#343631");
    rect(0, 653, WIDTH, 4, "#77715e");
    for (let x = 10; x < WIDTH; x += 145) {
      rect(x, 660, 1, 20, "#171a19");
      ctx.beginPath();
      ctx.arc(x + 13, 669, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = "#a08e68";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + 118, 669, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCoolingSlagCrusts(time) {
    const crusts = currentLevel === 3 ? LEVEL_TWO_SLAG_CRUSTS : SLAG_CRUSTS;
    for (const crust of crusts) {
      if (crust.state === "normal") {
        const timeUntilCooling = crust.startsAt - time;
        if (timeUntilCooling >= 0 && timeUntilCooling <= 10000) {
          const pulse = 0.55 + Math.sin(time / 100) * 0.3;
          const markerX = crust.x + crust.width / 2;
          const markerY = crust.y - crust.height - 18;
          ctx.save();
          ctx.globalAlpha = pulse;
          ctx.beginPath();
          ctx.moveTo(markerX, markerY - 8);
          ctx.lineTo(markerX - 7, markerY + 5);
          ctx.lineTo(markerX + 7, markerY + 5);
          ctx.closePath();
          ctx.fillStyle = "#ffb95d";
          ctx.shadowColor = "#ff7d32";
          ctx.shadowBlur = 10;
          ctx.fill();
          ctx.restore();
        }
        continue;
      }

      const spreadProgress = crust.state === "cooling"
        ? Math.min(1, (time - crust.startsAt) / SLAG_COOLING_DURATION_MS)
        : 1;
      const drawWidth = crust.width * (0.25 + spreadProgress * 0.75);
      const drawX = crust.x + (crust.width - drawWidth) / 2;
      ctx.save();
      if (crust.state === "cooling") {
        ctx.globalAlpha = 0.78 + Math.sin(time / 95 + crust.x) * 0.18;
      }
      ctx.drawImage(
        SLAG_CRUST_SPRITES[crust.state],
        drawX,
        crust.y - crust.height - 6,
        drawWidth,
        crust.height + 6
      );
      ctx.restore();
    }
  }

  function drawMovingMetalPlatforms(time) {
    const platforms = currentLevel === 3
      ? LEVEL_TWO_MOVING_METAL_PLATFORMS
      : MOVING_METAL_PLATFORMS;
    for (let index = 0; index < platforms.length; index += 1) {
      const platform = platforms[index];
      const glint = 0.55 + Math.sin(time / 170 + index * 1.8) * 0.18;
      if (currentLevel === 3) {
        strokeLine(
          [[platform.minX + platform.width / 2, platform.y - 8], [platform.maxX + platform.width / 2, platform.y - 8]],
          "rgba(151, 155, 141, 0.42)",
          2
        );
        if (platform.minY !== undefined && platform.maxY !== undefined) {
          strokeLine(
            [[platform.x + platform.width / 2, platform.minY - 8], [platform.x + platform.width / 2, platform.maxY - 8]],
            "rgba(151, 155, 141, 0.42)",
            2
          );
        }
      }
      rect(platform.x - 4, platform.y + platform.height, platform.width + 8, 3, "#171b1b");
      rect(platform.x, platform.y + 4, platform.width, platform.height - 4, "#3b403d");
      rect(platform.x, platform.y, platform.width, 4, "#b2a27b");
      rect(platform.x + 3, platform.y + 4, platform.width - 6, 2, "#777361");
      for (let markerX = platform.x + 14; markerX < platform.x + platform.width - 8; markerX += 25) {
        rect(markerX, platform.y + 7, 2, 3, `rgba(224, 204, 157, ${glint})`);
      }
      for (const boltX of [platform.x + 7, platform.x + platform.width - 7]) {
        ctx.beginPath();
        ctx.arc(boltX, platform.y + 2, 2, 0, Math.PI * 2);
        ctx.fillStyle = "#ead6a1";
        ctx.fill();
      }
      strokeLine(
        [[platform.x + 10, platform.y - 5], [platform.x + platform.width - 10, platform.y - 5]],
        "rgba(144, 151, 139, 0.48)",
        1
      );
    }
  }

  function drawLevelTwoPlatforms() {
    for (const platform of LEVEL_TWO_PLATFORMS) {
      if (platform.oneWay) {
        const supportBottom = PLAYER_GROUND_Y - 4;
        for (const supportX of [platform.x + 18, platform.x + platform.width - 26]) {
          rect(supportX, platform.y + platform.height, 8, supportBottom - platform.y, "#353a36");
          rect(supportX - 3, supportBottom, 14, 5, "#746950");
        }
      }

      rect(platform.x, platform.y, platform.width, platform.height, "#353a36");
      rect(platform.x, platform.y, platform.width, 4, "#b0a078");
      rect(platform.x, platform.y + 4, platform.width, 3, "#67614f");
      rect(platform.x, platform.y + platform.height - 2, platform.width, 2, "#151a19");

      if (platform.oneWay) {
        for (let x = platform.x + 12; x < platform.x + platform.width - 8; x += 38) {
          path([[x, platform.y + 5], [x + 23, platform.y + 5], [x + 19, platform.y + 9], [x - 3, platform.y + 9]], "#55574e");
        }
      } else {
        for (let x = platform.x + 22; x < platform.x + platform.width; x += 82) {
          rect(x, platform.y + 14, 2, Math.max(0, platform.height - 18), "#242a27");
          ctx.beginPath();
          ctx.arc(x + 13, platform.y + 18, 2, 0, Math.PI * 2);
          ctx.fillStyle = "#b09c6e";
          ctx.fill();
        }
      }

      for (const boltX of [platform.x + 8, platform.x + platform.width - 8]) {
        ctx.beginPath();
        ctx.arc(boltX, platform.y + 2, 2, 0, Math.PI * 2);
        ctx.fillStyle = "#e0c58c";
        ctx.fill();
      }
    }

    for (const x of [278, 880]) {
      rect(x, 516, 5, 39, "#4a4b43");
      rect(x - 5, 552, 15, 5, "#8f805f");
    }

    ctx.fillStyle = "rgba(214, 193, 148, 0.72)";
    ctx.font = "700 8px Segoe UI, Arial, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("UPPER FURNACE WALK", 52, 326);
    ctx.fillText("MIDDLE BELL CATWALK", 486, 456);
    ctx.fillText("LOWER WATERLINE", 472, 545);
  }

  function drawLevelTwoMoltenPatches(time) {
    for (const hazard of LEVEL_TWO_HAZARDS) {
      if (hazard.y >= SLAG_CHANNEL_Y) {
        continue;
      }

      const pool = ctx.createLinearGradient(0, hazard.y, 0, hazard.y + hazard.height);
      pool.addColorStop(0, "#ffd26b");
      pool.addColorStop(0.3, "#ff8630");
      pool.addColorStop(1, "#a33219");
      rect(hazard.x, hazard.y, hazard.width, hazard.height, pool);
      rect(hazard.x, hazard.y, hazard.width, 3, "#ffd77d");
      for (let index = 0; index < 5; index += 1) {
        const x = hazard.x + ((index * 29 + time * 0.035) % hazard.width);
        const y = hazard.y + 5 + Math.sin(time / 160 + index) * (hazard.height * 0.25);
        ctx.beginPath();
        ctx.ellipse(x, y, 7 + (index % 2) * 4, 2, 0, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 222, 130, 0.72)";
        ctx.fill();
      }
    }
  }

  function drawWalkwayHazardGaps() {
    const pit = ctx.createLinearGradient(0, PLAYER_GROUND_Y - 6, 0, SLAG_HAZARD.y);
    pit.addColorStop(0, "#090d0e");
    pit.addColorStop(1, "#17110e");
    for (const gap of WALKWAY_GAPS) {
      rect(gap.x, PLAYER_GROUND_Y - 6, gap.width, SLAG_HAZARD.y - PLAYER_GROUND_Y + 6, pit);
      rect(gap.x - 3, PLAYER_GROUND_Y - 8, 3, 21, "#9a7950");
      rect(gap.x + gap.width, PLAYER_GROUND_Y - 8, 3, 21, "#9a7950");
      rect(gap.x - 3, PLAYER_GROUND_Y - 8, 6, 3, "#c29b5d");
      rect(gap.x + gap.width - 3, PLAYER_GROUND_Y - 8, 6, 3, "#c29b5d");
    }
  }

  function drawSlagChannel(time) {
    const channelY = SLAG_CHANNEL_Y;
    const channelH = 56;
    rect(0, channelY - 9, WIDTH, 8, "#514b3d");
    rect(0, channelY - 2, WIDTH, channelH + 10, "#0d1110");
    rect(0, channelY, WIDTH, 4, "#92805a");

    const molten = ctx.createLinearGradient(0, channelY + 2, 0, channelY + channelH);
    molten.addColorStop(0, "#ffd26b");
    molten.addColorStop(0.14, "#ff8c35");
    molten.addColorStop(0.54, "#df4b1f");
    molten.addColorStop(1, "#622414");
    rect(0, channelY + 4, WIDTH, channelH - 2, molten);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, channelY + 4, WIDTH, channelH - 2);
    ctx.clip();
    for (let i = 0; i < 24; i += 1) {
      const x = ((i * 181 + time * (0.025 + (i % 3) * 0.008)) % (WIDTH + 120)) - 60;
      const y = channelY + 15 + Math.sin(time / 210 + i * 1.8) * 11;
      const length = 22 + (i % 5) * 13;
      ctx.beginPath();
      ctx.ellipse(x, y, length, 2 + (i % 2), 0, 0, Math.PI * 2);
      ctx.fillStyle = i % 3 === 0 ? "rgba(255, 226, 138, 0.66)" : "rgba(255, 158, 60, 0.55)";
      ctx.fill();
    }
    ctx.restore();

    for (let x = 0; x < WIDTH; x += 108) {
      rect(x, channelY - 12, 5, channelH + 27, "#55564f");
      rect(x - 3, channelY - 13, 11, 5, "#958668");
      rect(x - 3, channelY + channelH + 12, 11, 5, "#958668");
    }
    rect(0, channelY - 5, WIDTH, 3, "#b4a17a");
    rect(0, channelY + channelH + 7, WIDTH, 5, "#4f4b40");

    const spill = ctx.createLinearGradient(0, 559, 0, 593);
    spill.addColorStop(0, "rgba(255, 91, 28, 0)");
    spill.addColorStop(1, "rgba(255, 91, 28, 0.16)");
    rect(0, 559, WIDTH, 34, spill);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const particle of slagParticles) {
      const rise = (time * particle.speed + particle.phase) % 46;
      const x = (particle.x + time * particle.speed * 0.8) % WIDTH;
      const y = SLAG_HAZARD.y + 7 - rise;
      const alpha = Math.max(0.08, 1 - rise / 48);
      ctx.globalAlpha = alpha;
      const size = particle.size * 5 + 6;
      ctx.drawImage(GLOW_SPRITE, x - size / 2, y - size / 2, size, size);
    }
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.72 + Math.sin(time / 360) * 0.1;
    ctx.drawImage(moltenGlowSprite, 0, channelY - 30, WIDTH, 90);
    ctx.restore();
  }

  function drawForegroundMachinery() {
    rect(0, 379, 17, 178, "#282b29");
    rect(0, 374, 151, 12, "#4e4d45");
    rect(20, 384, 8, 73, "#74705d");
    rect(20, 451, 84, 7, "#47473f");
    strokeLine([[70, 386], [116, 432]], "#78715e", 6);
    strokeLine([[111, 429], [157, 451]], "#5a574c", 5);
    path([[97, 448], [160, 448], [152, 485], [110, 485]], "#353733");
    path([[104, 454], [154, 454], [148, 477], [113, 477]], "#b84d20");
    rect(108, 449, 43, 4, "#d6a858");
    ctx.beginPath();
    ctx.arc(106, 484, 5, 0, Math.PI * 2);
    ctx.arc(153, 484, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#171a19";
    ctx.fill();

    rect(1170, 119, 68, 10, "#4e4c44");
    rect(1181, 128, 5, 85, "#5b584e");
    rect(1202, 128, 5, 85, "#5b584e");
    rect(1172, 207, 42, 8, "#7a705b");
    for (let i = 0; i < 7; i += 1) {
      ctx.beginPath();
      ctx.ellipse(1201, 225 + i * 8, 3, 5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "#89816c";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    path([[1192, 280], [1210, 280], [1205, 294], [1197, 294]], "#82765d");

    rect(0, 704, WIDTH, 16, "#171a19");
    rect(0, 704, WIDTH, 3, "#565448");
    for (let x = 28; x < WIDTH; x += 88) {
      ctx.beginPath();
      ctx.arc(x, 713, 2, 0, Math.PI * 2);
      ctx.fillStyle = "#94876a";
      ctx.fill();
    }
  }

  function drawAcousticGate(gate, time) {
    const locked = gate.state === "locked";
    const opening = gate.state === "opening";
    const closing = gate.state === "closing";
    const { x, y, width, height } = gate;
    const doorHeight = height * (1 - gate.openProgress);
    const frameX = x - 12;
    const frameY = y - 15;
    const frameWidth = width + 24;
    const frameHeight = height + 15;

    rect(frameX, frameY, frameWidth, frameHeight, "#171b1a");
    rect(frameX + 5, frameY + 5, frameWidth - 10, frameHeight - 5, "#3b3d37");
    rect(x - 4, y - 5, width + 8, height + 5, "#101414");
    rect(frameX - 4, frameY + 12, 9, frameHeight - 12, "#595548");
    rect(x + width + 7, frameY + 12, 9, frameHeight - 12, "#595548");
    rect(frameX - 7, frameY + frameHeight - 8, frameWidth + 14, 8, "#77705b");
    rect(frameX - 8, frameY, frameWidth + 16, 8, "#8d8063");

    ctx.textAlign = "center";
    ctx.font = "700 10px Segoe UI, Arial, sans-serif";
    ctx.fillStyle = "#d9c99e";
    ctx.fillText("ACOUSTIC GATE", x + width / 2, frameY - 5);
    ctx.font = "700 8px Segoe UI, Arial, sans-serif";
    ctx.fillStyle = locked ? "#ff9470" : opening || closing ? "#ffd078" : "#a4e89a";
    ctx.fillText(
      locked ? "LOCKED" : opening ? "OPENING" : closing ? "CLOSING" : gate.openProgress === 1 ? "OPEN" : "UNLOCKED",
      x + width / 2,
      frameY + 3
    );

    const leaves = [{ x, width: width / 2 }, { x: x + width / 2, width: width / 2 }];
    for (const leaf of leaves) {
      if (doorHeight <= 4) {
        continue;
      }

      const metal = ctx.createLinearGradient(leaf.x, y, leaf.x + leaf.width, y);
      metal.addColorStop(0, "#272d2b");
      metal.addColorStop(0.5, locked ? "#4b5048" : "#5b6255");
      metal.addColorStop(1, "#222725");
      rect(leaf.x, y, leaf.width, doorHeight, metal);
      ctx.strokeStyle = locked ? "#93866a" : "#82906f";
      ctx.lineWidth = 2;
      ctx.strokeRect(leaf.x + 2, y + 2, leaf.width - 4, doorHeight - 4);
      if (doorHeight > 24) {
        rect(leaf.x + 7, y + 12, Math.max(3, leaf.width - 14), doorHeight - 24, "#343a36");
      }
      for (let barY = y + 30; barY < y + doorHeight - 16; barY += 34) {
        rect(leaf.x + 9, barY, Math.max(2, leaf.width - 18), 4, "#74715f");
        rect(leaf.x + 9, barY + 4, Math.max(2, leaf.width - 18), 2, "#1c2220");
      }
      if (doorHeight > 20) {
        for (const boltY of [y + 10, y + doorHeight - 10]) {
          ctx.beginPath();
          ctx.arc(leaf.x + leaf.width / 2, boltY, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = locked ? "#c2a66f" : "#a9ba8d";
          ctx.fill();
        }
      }
    }

    const lampX = x + width / 2;
    const lampY = y + 14;
    ctx.save();
    ctx.shadowColor = locked ? "#ff6448" : opening ? "#ffc45e" : "#83e895";
    ctx.shadowBlur = 12 + Math.sin(time / 180) * 3;
    ctx.beginPath();
    ctx.arc(lampX, lampY, 5, 0, Math.PI * 2);
    ctx.fillStyle = locked ? "#ff6248" : opening ? "#ffc45e" : "#9aff9d";
    ctx.fill();
    ctx.restore();

    if (locked) {
      const lockX = x + width / 2;
      const lockY = y + height / 2;
      ctx.beginPath();
      ctx.arc(lockX, lockY - 7, 9, Math.PI, 0);
      ctx.strokeStyle = "#d3bd82";
      ctx.lineWidth = 4;
      ctx.stroke();
      rect(lockX - 11, lockY - 8, 22, 21, "#a94c32");
      ctx.beginPath();
      ctx.arc(lockX, lockY, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = "#f3d28b";
      ctx.fill();
      rect(lockX - 1, lockY + 1, 2, 6, "#f3d28b");
    }
  }

  function drawGateParticles() {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const particle of gateParticles) {
      if (!particle.active) {
        continue;
      }
      ctx.globalAlpha = particle.life / particle.maxLife;
      const size = particle.size * 2.5;
      ctx.drawImage(SPARKLE_SPRITE, particle.x - size, particle.y - size, size * 2, size * 2);
    }
    ctx.restore();
  }

  function drawCheckpoint(time) {
    const color = CHECKPOINT.active ? "#8cf0b7" : "#eab45f";
    const pulse = 0.72 + Math.sin(time / 190) * 0.18;
    const markerY = CHECKPOINT.y;
    const glow = ctx.createRadialGradient(CHECKPOINT.x, markerY - 38, 2, CHECKPOINT.x, markerY - 38, 42);
    glow.addColorStop(0, CHECKPOINT.active ? "rgba(102, 240, 178, 0.4)" : "rgba(240, 170, 72, 0.28)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = pulse;
    rect(CHECKPOINT.x - 42, markerY - 80, 84, 84, glow);
    ctx.beginPath();
    ctx.arc(CHECKPOINT.x, markerY - 49, 8 + pulse, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CHECKPOINT.x, markerY - 49, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();

    rect(CHECKPOINT.x - 4, markerY - 43, 8, 36, "#54564d");
    rect(CHECKPOINT.x - 10, markerY - 12, 20, 7, "#343a35");
    rect(CHECKPOINT.x - 20, markerY - 5, 40, 5, "#746b54");
    rect(CHECKPOINT.x - 15, markerY - 2, 30, 2, "#c19c60");
    ctx.textAlign = "center";
    ctx.font = "700 8px Segoe UI, Arial, sans-serif";
    ctx.fillStyle = color;
    ctx.fillText(CHECKPOINT.active ? "RESPAWN SAVED" : "CHECKPOINT", CHECKPOINT.x, markerY - 63);
  }

  function drawEmbers(deltaSeconds) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const ember of embers) {
      ember.y -= ember.speed * deltaSeconds;
      ember.x += Math.sin(ember.phase + ember.y * 0.018) * deltaSeconds * 7;
      if (ember.y < 172) {
        ember.y = 565 + (ember.phase % 35);
        ember.x = (ember.x + WIDTH + 37) % WIDTH;
      }
      const alpha = 0.25 + (Math.sin(ember.phase + ember.y * 0.05) + 1) * 0.25;
      ctx.globalAlpha = alpha;
      const size = ember.size * 5 + 2;
      ctx.drawImage(GLOW_SPRITE, ember.x - size / 2, ember.y - size / 2, size, size);
    }
    ctx.restore();
  }

  function drawAtmosphere() {
    const vignette = ctx.createRadialGradient(640, 380, 260, 640, 360, 790);
    vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignette.addColorStop(1, "rgba(0, 0, 0, 0.62)");
    rect(0, 0, WIDTH, HEIGHT, vignette);

    const topShade = ctx.createLinearGradient(0, 0, 0, 175);
    topShade.addColorStop(0, "rgba(0, 0, 0, 0.4)");
    topShade.addColorStop(1, "rgba(0, 0, 0, 0)");
    rect(0, 0, WIDTH, 175, topShade);
  }

  function getPlayerBounds(x = player.x, y = player.y) {
    return {
      x: x - PLAYER_WIDTH / 2,
      y,
      width: PLAYER_WIDTH,
      height: PLAYER_HEIGHT
    };
  }

  function rectanglesOverlap(first, second) {
    return first.x < second.x + second.width &&
      first.x + first.width > second.x &&
      first.y < second.y + second.height &&
      first.y + first.height > second.y;
  }

  function capturePuzzleState() {
    return {
      inputs: playerBellInputs.slice(),
      sequenceProgress,
      puzzleCountdownTimer,
      puzzleSolved,
      completionRewardGranted,
      upperInputs: upperPlayerBellInputs.slice(),
      upperSequenceProgress,
      upperPuzzleCountdownTimer,
      upperPuzzleSolved,
      upperCompletionRewardGranted,
      gateState: ACOUSTIC_GATE.state,
      gateOpenProgress: ACOUSTIC_GATE.openProgress,
      upperGateState: UPPER_ACOUSTIC_GATE.state,
      upperGateOpenProgress: UPPER_ACOUSTIC_GATE.openProgress,
      levelTwoPuzzles: levelTwoPuzzles.map((puzzle) => ({
        inputs: puzzle.inputs.slice(),
        progress: puzzle.progress,
        solved: puzzle.solved,
        feedbackTimer: puzzle.feedbackTimer
      })),
      levelTwoGates: LEVEL_TWO_GATES.map((gate) => ({
        state: gate.state,
        unlocked: gate.unlocked,
        everOpened: gate.everOpened,
        openProgress: gate.openProgress,
        countdown: gate.countdown
      })),
      levelTwoLevers: levelTwoControlLevers.map((lever) => ({
        isOn: lever.isOn,
        submerged: lever.submerged
      })),
      levelTwoLeverOrderProgress
    };
  }

  function setCollisionLayout(platforms, hazards, warningZones, gateColliders = [ACOUSTIC_GATE_COLLIDER]) {
    SOLID_COLLIDERS.splice(0, SOLID_COLLIDERS.length, ...platforms, ...gateColliders);
    HAZARDS.splice(
      0,
      HAZARDS.length,
      ...hazards,
      ...(currentLevel === 3 ? [RISING_WATER_COLLIDER] : [])
    );
    HAZARD_WARNING_ZONES.splice(0, HAZARD_WARNING_ZONES.length, ...warningZones);
    syncSlagCrustColliders();
  }

  function restorePuzzleState(snapshot) {
    if (currentLevel === 3) {
      levelTwoLeverOrderProgress = snapshot.levelTwoLeverOrderProgress;
      for (let index = 0; index < levelTwoPuzzles.length; index += 1) {
        const puzzle = levelTwoPuzzles[index];
        const savedPuzzle = snapshot.levelTwoPuzzles[index];
        puzzle.inputs.splice(0, puzzle.inputs.length, ...savedPuzzle.inputs);
        puzzle.progress = savedPuzzle.progress;
        puzzle.solved = savedPuzzle.solved;
        puzzle.feedbackTimer = savedPuzzle.feedbackTimer;
      }

      for (let index = 0; index < LEVEL_TWO_GATES.length; index += 1) {
        const gate = LEVEL_TWO_GATES[index];
        const savedGate = snapshot.levelTwoGates[index];
        gate.state = savedGate.state;
        gate.unlocked = savedGate.unlocked;
        gate.everOpened = savedGate.everOpened;
        gate.openProgress = savedGate.openProgress;
        gate.countdown = savedGate.countdown;
        gate.particleTimer = 0;
        LEVEL_TWO_GATE_COLLIDERS[index].height = gate.height * (1 - gate.openProgress);
      }

      for (let index = 0; index < levelTwoControlLevers.length; index += 1) {
        const lever = levelTwoControlLevers[index];
        lever.isOn = snapshot.levelTwoLevers[index].isOn;
        lever.submerged = snapshot.levelTwoLevers[index].submerged;
      }

      updateGateStatus();
      for (const puzzle of levelTwoPuzzles) {
        const message = puzzle.solved
          ? `Gate ${puzzle.gateId} ${puzzle.lane} chord complete.`
          : puzzle.progress > 0
            ? `Checkpoint restored - ${puzzle.progress} / ${puzzle.sequence.length} notes saved`
            : `Ring the Gate ${puzzle.gateId} ${puzzle.lane}-lane bells in order`;
        updateLevelTwoPuzzlePanel(puzzle, message, puzzle.solved ? "solved" : puzzle.progress > 0 ? "progress" : "");
      }
      acousticWaves.length = 0;
      updateWaterSystem(0);
      return;
    }

    playerBellInputs.splice(0, playerBellInputs.length, ...snapshot.inputs);
    sequenceProgress = snapshot.sequenceProgress;
    puzzleCountdownTimer = snapshot.puzzleCountdownTimer;
    puzzleSolved = snapshot.puzzleSolved;
    completionRewardGranted = snapshot.completionRewardGranted;
    upperPlayerBellInputs.splice(0, upperPlayerBellInputs.length, ...snapshot.upperInputs);
    upperSequenceProgress = snapshot.upperSequenceProgress;
    upperPuzzleCountdownTimer = snapshot.upperPuzzleCountdownTimer;
    upperPuzzleSolved = snapshot.upperPuzzleSolved;
    upperCompletionRewardGranted = snapshot.upperCompletionRewardGranted;
    ACOUSTIC_GATE.state = snapshot.gateState;
    ACOUSTIC_GATE.openProgress = snapshot.gateOpenProgress;
    ACOUSTIC_GATE.particleTimer = 0;
    ACOUSTIC_GATE_COLLIDER.height = ACOUSTIC_GATE.height * (1 - ACOUSTIC_GATE.openProgress);
    UPPER_ACOUSTIC_GATE.state = snapshot.upperGateState;
    UPPER_ACOUSTIC_GATE.openProgress = snapshot.upperGateOpenProgress;
    UPPER_ACOUSTIC_GATE.particleTimer = 0;
    UPPER_ACOUSTIC_GATE_COLLIDER.height =
      UPPER_ACOUSTIC_GATE.height * (1 - UPPER_ACOUSTIC_GATE.openProgress);
    updateGateStatus();
    acousticWaves.length = 0;

    if (puzzleSolved) {
      puzzleFeedbackTimer = 0;
      updatePuzzlePanel(
        ACOUSTIC_GATE.state === "unlocked" ? "Acoustic gate unlocked!" : "Tune complete - gate opening!",
        "solved"
      );
    } else if (sequenceProgress > 0) {
      puzzleFeedbackTimer = 1.5;
      updatePuzzlePanel(
        `Checkpoint restored - ${sequenceProgress} / ${CORRECT_BELL_SEQUENCE.length} notes saved`,
        "progress"
      );
    } else {
      puzzleFeedbackTimer = 0;
      updatePuzzlePanel("Ring the bells in order", "");
    }

    if (upperPuzzleSolved) {
      upperPuzzleFeedbackTimer = 0;
      updateUpperPuzzlePanel(
        UPPER_ACOUSTIC_GATE.state === "unlocked"
          ? "Upper acoustic gate unlocked"
          : "Upper tune complete - gate opening!",
        "solved"
      );
    } else if (upperSequenceProgress > 0) {
      upperPuzzleFeedbackTimer = 1.5;
      updateUpperPuzzlePanel(
        `Checkpoint restored - ${upperSequenceProgress} / ${UPPER_BELL_SEQUENCE.length} upper notes saved`,
        "progress"
      );
    } else {
      upperPuzzleFeedbackTimer = 0;
      updateUpperPuzzlePanel("Ring the upper bells in order", "");
    }
  }

  function showCheckpointFeedback(message) {
    checkpointFeedback.textContent = message;
    checkpointFeedback.hidden = false;
    checkpointFeedbackTimer = 2.4;
  }

  function updateCheckpointFeedback(deltaSeconds) {
    if (checkpointFeedbackTimer <= 0) {
      return;
    }

    checkpointFeedbackTimer = Math.max(0, checkpointFeedbackTimer - deltaSeconds);
    if (checkpointFeedbackTimer === 0) {
      checkpointFeedback.hidden = true;
    }
  }

  function updateCheckpoint() {
    if (
      CHECKPOINT.active ||
      !player.onGround ||
      Math.abs(player.x - CHECKPOINT.x) > CHECKPOINT.activationRadius ||
      Math.abs(player.y - (CHECKPOINT.y - PLAYER_HEIGHT)) > 8
    ) {
      return;
    }

    CHECKPOINT.active = true;
    respawnPosition = {
      x: CHECKPOINT.x,
      y: CHECKPOINT.y - PLAYER_HEIGHT
    };
    checkpointPuzzleSnapshot = capturePuzzleState();
    showCheckpointFeedback("CHECKPOINT ACTIVATED - RESPAWN POINT SAVED");
  }

  function respawnPlayer() {
    player.x = respawnPosition.x;
    player.y = respawnPosition.y;
    player.vx = 0;
    player.vy = 0;
    player.onGround = true;
    player.jumpRequested = false;
    player.strikeTimer = 0;
    player.nearbyBellId = null;
    underwaterDuration = 0;
  }

  function checkHazardContact() {
    const playerBounds = getPlayerBounds();
    if (!HAZARDS.some((hazard) =>
      hazard !== RISING_WATER_COLLIDER && rectanglesOverlap(playerBounds, hazard)
    )) {
      return;
    }

    player.hazardContactTimer = 1.5;
    respawnPlayer();
    restorePuzzleState(checkpointPuzzleSnapshot);
    if (CHECKPOINT.active) {
      showCheckpointFeedback("RESPAWNED AT CHECKPOINT - PUZZLE STATE RESTORED");
    }
  }

  function updateWaterPlayerContact(deltaSeconds) {
    if (currentLevel !== 3) {
      return false;
    }

    const submerged = rectanglesOverlap(getPlayerBounds(), RISING_WATER_COLLIDER);
    if (submerged) {
      underwaterDuration += deltaSeconds;
      player.health = Math.max(0, player.health - WATER_DAMAGE_PER_SECOND * deltaSeconds);
      player.vy = Math.min(player.vy, -WATER_BUOYANCY_SPEED);
      player.onGround = false;

      if (waterWarningTimer <= 0) {
        waterWarningText = player.health <= 35
          ? "LOW HEALTH - JUMP TO A HIGHER PLATFORM"
          : "WATER CONTACT - JUMP TO ESCAPE";
        waterWarningTimer = 1;
        waterWarningOutput.textContent = waterWarningText;
      }
    } else {
      underwaterDuration = 0;
      player.health = Math.min(
        MAX_PLAYER_HEALTH,
        player.health + WATER_HEALTH_REGEN_PER_SECOND * deltaSeconds
      );
    }

    playerHealthValue.textContent = `${Math.ceil(player.health)}%`;
    playerHealthFill.style.width = `${player.health}%`;
    if (player.health <= 35) {
      waterStatus.dataset.state = "warning";
    }
    if (player.health === 0 || underwaterDuration >= WATER_GAME_OVER_SECONDS) {
      player.health = 0;
      showWaterGameOver();
      return true;
    }
    return false;
  }

  function showWaterGameOver() {
    gameOver = true;
    retryGameOverButton.textContent = `RETRY LEVEL 0${currentLevel}`;
    gameOverOverlay.hidden = false;
    gameOverTitle.focus();
  }

  function isHazardApproaching() {
    const playerBounds = getPlayerBounds();
    return HAZARD_WARNING_ZONES.some((zone) => rectanglesOverlap(playerBounds, zone));
  }

  function isGateColliderOpen(collider) {
    if (currentLevel === 3) {
      const gateIndex = LEVEL_TWO_GATE_COLLIDERS.indexOf(collider);
      return gateIndex !== -1 && LEVEL_TWO_GATES[gateIndex].openProgress === 1;
    }
    if (collider === ACOUSTIC_GATE_COLLIDER) {
      return ACOUSTIC_GATE.state === "unlocked";
    }
    return collider === UPPER_ACOUSTIC_GATE_COLLIDER &&
      UPPER_ACOUSTIC_GATE.state === "unlocked";
  }

  function resolveHorizontalCollisions(movement) {
    const previousX = player.x;
    const playerBounds = getPlayerBounds();
    const exitGateOpen = currentLevel === 3
      ? LEVEL_TWO_GATES[2].openProgress === 1 &&
        playerBounds.y < LEVEL_TWO_GATES[2].y + LEVEL_TWO_GATES[2].height &&
        playerBounds.y + playerBounds.height > LEVEL_TWO_GATES[2].y
      : currentLevel === 2
        ? ACOUSTIC_GATE.state === "unlocked" &&
          playerBounds.y < ACOUSTIC_GATE.y + ACOUSTIC_GATE.height &&
          playerBounds.y + playerBounds.height > ACOUSTIC_GATE.y
        : ACOUSTIC_GATE.state === "unlocked" ||
          (currentLevel === 1 && UPPER_ACOUSTIC_GATE.state === "unlocked");
    const rightBoundary = exitGateOpen
      ? WIDTH + PLAYER_WIDTH / 2
      : WIDTH - PLAYER_WIDTH / 2;
    player.x = Math.max(
      PLAYER_WIDTH / 2,
      Math.min(rightBoundary, player.x + movement)
    );

    for (const platform of SOLID_COLLIDERS) {
      if (
        isGateColliderOpen(platform) ||
        platform.oneWay ||
        !rectanglesOverlap(getPlayerBounds(), platform)
      ) {
        continue;
      }

      if (movement > 0) {
        player.x = platform.x - PLAYER_WIDTH / 2;
        player.vx = 0;
      } else if (movement < 0) {
        player.x = platform.x + platform.width + PLAYER_WIDTH / 2;
        player.vx = 0;
      } else {
        player.x = previousX;
      }
    }

    if (player.x === PLAYER_WIDTH / 2 && player.vx < 0) {
      player.vx = 0;
    } else if (player.x === rightBoundary && player.vx > 0) {
      player.vx = 0;
    }
  }

  function resolveVerticalCollisions(previousY) {
    const previousBounds = getPlayerBounds(player.x, previousY);
    const currentBounds = getPlayerBounds();
    player.onGround = false;

    for (const platform of SOLID_COLLIDERS) {
      if (isGateColliderOpen(platform)) {
        continue;
      }

      if (
        currentBounds.x >= platform.x + platform.width ||
        currentBounds.x + currentBounds.width <= platform.x
      ) {
        continue;
      }

      const previousBottom = previousBounds.y + previousBounds.height;
      const currentBottom = currentBounds.y + currentBounds.height;
      if (player.vy >= 0 && previousBottom <= platform.y && currentBottom >= platform.y) {
        player.y = platform.y - PLAYER_HEIGHT;
        player.vy = 0;
        player.onGround = true;
        currentBounds.y = player.y;
      } else if (
        !platform.oneWay &&
        player.vy < 0 &&
        previousBounds.y >= platform.y + platform.height &&
        currentBounds.y <= platform.y + platform.height
      ) {
        player.y = platform.y + platform.height;
        player.vy = 0;
        currentBounds.y = player.y;
      }
    }
  }

  function updatePlayer(deltaSeconds) {
    if (gameOver || finalActivationInProgress) {
      return;
    }

    player.hazardContactTimer = Math.max(0, player.hazardContactTimer - deltaSeconds);
    const movingLeft = pressedKeys.has("ArrowLeft") || pressedKeys.has("KeyA");
    const movingRight = pressedKeys.has("ArrowRight") || pressedKeys.has("KeyD");
    const direction = Number(movingRight) - Number(movingLeft);
    const acceleration = player.onGround ? 1700 : 850;

    if (direction !== 0) {
      player.vx = Math.max(
        -MAX_RUN_SPEED,
        Math.min(MAX_RUN_SPEED, player.vx + direction * acceleration * deltaSeconds)
      );
      player.facing = direction;
    } else {
      const friction = player.onGround ? 1900 : 450;
      const slowing = friction * deltaSeconds;
      player.vx = Math.abs(player.vx) <= slowing
        ? 0
        : player.vx - Math.sign(player.vx) * slowing;
    }

    if (player.jumpRequested && player.onGround) {
      player.vy = -JUMP_SPEED;
      player.onGround = false;
    }
    player.jumpRequested = false;

    resolveHorizontalCollisions(player.vx * deltaSeconds);

    const previousY = player.y;
    if (!player.onGround) {
      player.vy = Math.min(player.vy + GRAVITY * deltaSeconds, 900);
      player.y += player.vy * deltaSeconds;
    }
    resolveVerticalCollisions(previousY);
    if (updateWaterPlayerContact(deltaSeconds)) {
      return;
    }
    checkHazardContact();
    updateCheckpoint();

    player.strikeTimer = Math.max(0, player.strikeTimer - deltaSeconds);
    player.motionState = player.onGround ? "grounded" : "airborne";
    player.state = player.strikeTimer > 0
      ? "striking"
      : player.onGround
        ? Math.abs(player.vx) > 8 ? "walking" : "idle"
        : player.vy < 0 ? "jumping" : "falling";
    player.animationTime += deltaSeconds;
    const requiredGatesUnlocked = currentLevel === 1
      ? ACOUSTIC_GATE.state === "unlocked" && UPPER_ACOUSTIC_GATE.state === "unlocked"
      : currentLevel === 3
        ? LEVEL_TWO_GATES.every((gate) => gate.everOpened) && LEVEL_TWO_GATES[2].openProgress === 1
        : ACOUSTIC_GATE.state === "unlocked";
    if (requiredGatesUnlocked && getPlayerBounds().x >= WIDTH) {
      if (currentLevel === 3) {
        beginFinalActivationSequence();
      } else {
        completeCurrentLevel();
      }
    }
  }

  function beginFinalActivationSequence() {
    if (finalActivationInProgress || levelComplete) {
      return;
    }
    finalActivationInProgress = true;
    finalActivationElapsed = 0;
    player.vx = 0;
    player.vy = 0;
    pressedKeys.clear();
    waterWarningText = "FINAL FOUNDRY CORE ACTIVATING";
    waterWarningOutput.textContent = waterWarningText;
  }

  function drawFinalActivationEffect() {
    if (!finalActivationInProgress) {
      return;
    }

    const progress = Math.min(1, finalActivationElapsed / FINAL_ACTIVATION_DURATION_SECONDS);
    const pulse = 0.72 + Math.sin(finalActivationElapsed * 9) * 0.18;
    const radius = 30 + progress * 520;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const glow = ctx.createRadialGradient(640, 347, 8, 640, 347, radius);
    glow.addColorStop(0, `rgba(255, 236, 164, ${0.34 * pulse})`);
    glow.addColorStop(0.28, `rgba(255, 147, 54, ${0.24 * pulse})`);
    glow.addColorStop(1, "rgba(255, 89, 26, 0)");
    rect(0, 0, WIDTH, HEIGHT, glow);
    ctx.globalAlpha = 0.25 + progress * 0.55;
    ctx.strokeStyle = "#ffd780";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(640, 347, 24 + progress * 108, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(640, 347, 38 + progress * 154, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = Math.min(1, progress * 1.8);
    ctx.fillStyle = "#ffe4a0";
    ctx.font = "700 20px Segoe UI, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("FOUNDRY CORE ACTIVATED", 640, 154);
    ctx.restore();
  }

  function drawPlayer() {
    const walking = player.state === "walking";
    const striking = player.state === "striking";
    const jumping = player.motionState === "airborne";
    const walkCycle = Math.sin(player.animationTime * 13);
    const idleBob = player.state === "idle" ? Math.sin(player.animationTime * 3.2) * 0.7 : 0;
    const left = player.x - PLAYER_WIDTH / 2;
    const top = player.y + idleBob;

    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.52)";
    ctx.beginPath();
    const shadowY = currentLevel !== 1 && player.onGround
      ? player.y + PLAYER_HEIGHT + 2
      : PLAYER_GROUND_Y + 2;
    ctx.ellipse(player.x, shadowY, 15, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(left, top);
    if (player.facing < 0) {
      ctx.translate(PLAYER_WIDTH, 0);
      ctx.scale(-1, 1);
    }

    // Compact furnace-worker armor, with leg and arm movement for the walk cycle.
    const legSwing = walking ? walkCycle * 3 : 0;
    const leftLegOffset = striking ? 0 : legSwing;
    const rightLegOffset = striking ? 1 : -legSwing;
    if (jumping) {
      rect(8, 31, 7, 9, "#39413e");
      rect(6, 37, 10, 5, "#252b29");
      rect(18, 30, 7, 10, "#303835");
      rect(19, 38, 10, 5, "#202624");
    } else {
      rect(8 + leftLegOffset, 31, 7, 12, "#39413e");
      rect(6 + leftLegOffset, 42, 10, 5, "#252b29");
      rect(18 + rightLegOffset, 31, 7, 12, "#303835");
      rect(17 + rightLegOffset, 42, 10, 5, "#202624");
      rect(7 + leftLegOffset, 42, 4, 2, "#c27738");
      rect(18 + rightLegOffset, 42, 4, 2, "#c27738");
    }

    rect(7, 14, 18, 19, "#4e5952");
    rect(9, 16, 14, 14, "#667166");
    rect(10, 17, 12, 2, "#a08e68");
    rect(13, 20, 6, 8, "#3d4943");
    rect(14, 21, 4, 5, "#e07b37");
    rect(6, 30, 20, 3, "#202725");

    if (striking) {
      rect(3, 17, 6, 12, "#39413e");
      rect(1, 26, 7, 5, "#202725");
      rect(23, 16, 7, 6, "#566159");
      rect(28, 17, 9, 5, "#c77a3b");
      rect(35, 16, 3, 7, "#f7bd61");
      ctx.strokeStyle = "rgba(255, 195, 91, 0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(31, 21, 11, -0.9, 0.75);
      ctx.stroke();
    } else if (jumping) {
      rect(2, 14, 6, 12, "#39413e");
      rect(1, 12, 7, 5, "#bb7138");
      rect(24, 14, 6, 12, "#424c46");
      rect(24, 12, 7, 5, "#bb7138");
      rect(2, 15, 5, 2, "#899080");
      rect(25, 15, 4, 2, "#899080");
    } else {
      const armSwing = walking ? walkCycle * 2 : 0;
      rect(2, 17 + armSwing, 6, 13, "#39413e");
      rect(1, 28 + armSwing, 7, 5, "#bb7138");
      rect(24, 17 - armSwing, 6, 13, "#424c46");
      rect(24, 28 - armSwing, 7, 5, "#bb7138");
      rect(2, 18 + armSwing, 5, 2, "#899080");
      rect(25, 18 - armSwing, 4, 2, "#899080");
    }

    rect(6, 8, 20, 8, "#303833");
    rect(7, 3, 18, 9, "#707466");
    rect(10, 1, 12, 3, "#9a9075");
    rect(8, 6, 16, 3, "#d08b48");
    rect(12, 9, 9, 3, "#202725");
    rect(14, 9, 5, 2, "#ffd17a");
    rect(5, 12, 3, 3, "#c0783c");
    rect(24, 12, 3, 3, "#c0783c");

    ctx.restore();
  }

  function drawControls() {
    ctx.save();
    ctx.fillStyle = "rgba(9, 11, 12, 0.62)";
    ctx.fillRect(1000, 14, 250, 86);
    ctx.fillStyle = "#d4c3a5";
    ctx.font = "600 10px Segoe UI, Arial, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("MOVE   A / D  OR  \u2190 / \u2192", 1236, 32);
    ctx.fillStyle = "#b87943";
    ctx.fillText("JUMP   SPACE", 1236, 50);
    ctx.fillStyle = "#d4c3a5";
    ctx.fillText("STRIKE   J / X", 1236, 68);
    ctx.fillStyle = "#e2bd76";
    ctx.fillText("BELL  E    LEVER  F", 1236, 86);
    ctx.restore();
  }

  function drawHazardWarning(time) {
    const contact = player.hazardContactTimer > 0;
    if (!contact && !isHazardApproaching()) {
      return;
    }

    const pulse = 0.72 + Math.sin(time / 100) * 0.12;
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = contact ? "rgba(91, 24, 15, 0.94)" : "rgba(66, 42, 17, 0.93)";
    ctx.fillRect(366, 88, 548, 42);
    ctx.strokeStyle = contact ? "#ff7745" : "#efb653";
    ctx.lineWidth = 2;
    ctx.strokeRect(366, 88, 548, 42);
    ctx.beginPath();
    ctx.moveTo(389, 120);
    ctx.lineTo(400, 98);
    ctx.lineTo(411, 120);
    ctx.closePath();
    ctx.fillStyle = "#ffb94e";
    ctx.fill();
    ctx.fillStyle = "#31190e";
    ctx.font = "700 14px Segoe UI, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("!", 400, 113);
    ctx.fillStyle = "#ffe1aa";
    ctx.font = "700 13px Segoe UI, Arial, sans-serif";
    const warningMessage = contact
      ? (CHECKPOINT.active
        ? "SLAG CONTACT - RETURNED TO CHECKPOINT"
        : "SLAG CONTACT - RETURNED TO SAFE WALKWAY")
      : "WARNING - MOLTEN SLAG AHEAD";
    ctx.fillText(
      warningMessage,
      650,
      109
    );
    ctx.restore();
  }

  let lastTime = null;
  let renderFrameRequest = null;

  function scheduleRender() {
    if (renderFrameRequest !== null) {
      return;
    }

    renderFrameRequest = requestAnimationFrame((timestamp) => {
      renderFrameRequest = null;
      render(timestamp);
    });
  }

  function render(timestamp) {
    const deltaSeconds = lastTime === null ? 0 : Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;
    if (!gamePaused && !levelComplete && !gameOver && !menuOpen) {
      if (finalActivationInProgress) {
        finalActivationElapsed += deltaSeconds;
        if (finalActivationElapsed >= FINAL_ACTIVATION_DURATION_SECONDS) {
          finalActivationInProgress = false;
          completeCurrentLevel();
        }
      } else {
        gameTime += deltaSeconds * 1000;
        levelElapsedSeconds += deltaSeconds;
        updateMovingMetalPlatforms(deltaSeconds);
        updateSlagCrusts();
        updateWaterSystem(deltaSeconds);
        updatePlayer(deltaSeconds);
        updateBells(deltaSeconds);
        updatePuzzle(deltaSeconds);
        updateAcousticGate(deltaSeconds);
        updateAcousticWaves(deltaSeconds);
        updateCheckpointFeedback(deltaSeconds);
      }
    }

    if (currentLevel === 1) {
      drawBackground(gameTime);
      drawPipesAndGauges(gameTime);
      drawFurnaces(gameTime);
      drawFurnaceSmoke(gameTime);
      drawBells(gameTime);
      drawPlatforms();
      drawWalkwayHazardGaps();
      drawSlagChannel(gameTime);
      drawForegroundMachinery();
      drawCoolingSlagCrusts(gameTime);
      drawMovingMetalPlatforms(gameTime);
      drawLowerControlLevers(gameTime);
      drawRisingWater(gameTime);
    } else if (currentLevel === 2) {
      drawUpperFoundryBackground(gameTime);
      drawSlagChannel(gameTime);
      drawPlatforms();
      drawWalkwayHazardGaps();
      drawMovingMetalPlatforms(gameTime);
      drawBells(gameTime);
      drawLowerControlLevers(gameTime);
      drawRisingWater(gameTime);
    } else {
      drawUpperFoundryBackground(gameTime);
      drawSlagChannel(gameTime);
      drawLevelTwoPlatforms();
      drawMovingMetalPlatforms(gameTime);
      drawLevelTwoMoltenPatches(gameTime);
      drawBells(gameTime);
      drawCoolingSlagCrusts(gameTime);
      drawLowerControlLevers(gameTime);
      drawRisingWater(gameTime);
    }

    if (currentLevel === 3) {
      for (const gate of LEVEL_TWO_GATES) {
        drawAcousticGate(gate, gameTime);
      }
    } else {
      drawAcousticGate(ACOUSTIC_GATE, gameTime);
    }
    if (currentLevel === 1) {
      drawAcousticGate(UPPER_ACOUSTIC_GATE, gameTime);
    }
    drawGateParticles();
    drawCheckpoint(gameTime);
    drawEmbers(gamePaused || levelComplete ? 0 : deltaSeconds);
    drawAtmosphere();
    drawFinalActivationEffect();
    drawAcousticWaves();
    drawPlayer();
    drawControls();
    drawHazardWarning(gameTime);

    scheduleRender();
  }

  scheduleRender();
})();
