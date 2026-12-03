float landTop(vec2 p, float seed) {
  return 0.13 - 0.12 * p.x * p.x + 0.11 * (eNoise(p * vec2(5.2, 1.0), seed) - 0.5);
}

float islandRock(vec2 p, float top, float seed) {
  float drop = clamp((top - p.y) / 0.80, 0.0, 1.0);
  float fractures = eNoise(vec2(p.x * 13.0 + p.y * 5.0, p.y * 4.1), seed + 2.1);
  float width = 0.89 * (1.0 - pow(drop, 1.15)) + 0.06 * (fractures - 0.5);
  float sides = abs(p.x + drop * 0.13 + (fractures - 0.5) * 0.049) - width;
  return max(sides, max(p.y - top, top - 0.83 - p.y));
}

float conifer(vec2 p, float height, float width) {
  float lower = eTriangle(p, vec2(-width, 0.02), vec2(width, 0.02), vec2(0, height * 0.85));
  float upper = eTriangle(p, vec2(-width * 0.58, height * 0.36), vec2(width * 0.58, height * 0.36), vec2(0.01, height));
  return min(lower, upper);
}

vec4 floatingIsland(vec2 p, ElementStyle style, bool foliage) {
  float top = landTop(p, style.seed);
  float distance = islandRock(p, top, style.seed);
  vec3 strataPoint = vec3(p.x * 19.0 + 5.0 * p.y, p.y * 4.2, style.seed);
  float strata = 0.70 * valueNoise(strataPoint) + 0.30 * valueNoise(strataPoint * 2.14);
  float ledges = eNoise(p * vec2(3.2, 17.0), style.seed + 8.0);
  float face = smoothstep(-0.75, 0.26, p.x - p.y * 0.45);
  vec3 terrain = style.color * (0.54 + 0.51 * strata + 0.41 * face) + style.accent * (0.05 + 0.08 * ledges);
  float grass = smoothstep(-0.12, -0.024, p.y - top + (strata - 0.51) * 0.105);
  terrain = mix(terrain, style.accent * (0.18 + 0.41 * strata + 0.15 * face), grass * (foliage ? 1.0 : 0.27));
  vec4 island = eSolid(distance, terrain, style.aa);
  if (!foliage || p.y < -0.06 || p.y > 0.46) return island;

  float trees = 1.0;
  for (int i = 0; i < 13; i++) {
    float index = float(i);
    float jitter = eRandom(style.seed, index);
    float x = -0.73 + index * 0.12 + (jitter - 0.5) * 0.07;
    float ground = landTop(vec2(x, 0.13), style.seed) - 0.032;
    vec2 tree = p - vec2(x, ground);
    float height = 0.061 + 0.24 * jitter * (0.38 + 0.62 * (1.0 - abs(x)));
    if (abs(tree.x) < 0.13) trees = min(trees, conifer(tree, height, 0.032 + jitter * 0.032));
  }
  vec3 canopy = mix(style.color * 0.69, style.accent * 0.45, strata * 0.57 + face * 0.37);
  return ePaint(island, canopy, eFill(trees, style.aa));
}

vec4 fallingWater(vec4 image, vec2 p, ElementStyle style) {
  float span = smoothstep(-1.07, -0.63, p.y) * (1.0 - smoothstep(0.10, 0.16, p.y));
  float x = p.x - 0.26 - 0.061 * p.y;
  float curtain = eFill(abs(x) - (0.045 + 0.03 * (0.14 - p.y)), style.aa);
  float thread = eFill(abs(x + 0.098 - 0.041 * p.y) - 0.012, style.aa);
  float ripples = eNoise(vec2(x * 103.0, p.y * 8.0 + style.time * 2.8), style.seed + 9.0);
  vec3 water = mix(vec3(0.53, 0.72, 0.92), style.accent, 0.14) * (0.49 + 0.53 * ripples);
  float vapor = exp(-dot((p - vec2(0.21, -0.90)) * vec2(7.5, 6.7), (p - vec2(0.21, -0.90)) * vec2(7.5, 6.7)));
  image = ePaint(image, water, span * (curtain * 0.83 + thread * 0.17));
  return ePaint(image, water * 1.09, vapor * 0.32);
}

vec4 mountainousFragments(vec2 p, ElementStyle style) {
  float fragments = 2.0;
  for (int i = 0; i < 6; i++) {
    float index = float(i);
    float y = eRandom(style.seed, index + 8.0) * 1.16 - 0.65;
    float x = -0.97 + index * 0.39;
    float radius = 0.07 + 0.21 * eRandom(style.seed, index + 17.0);
    vec2 chip = eRotate((p - vec2(x, y)) / radius, index * 3.61);
    fragments = min(fragments, eRock(chip, style.seed + index) * radius);
  }
  vec4 image = eSolid(fragments, mix(style.color, style.accent, 0.11), style.aa);
  vec2 q = p - vec2(-0.11, 0.03);
  float spire = eTriangle(q, vec2(-0.74, 0.03), vec2(0.67, -0.04), vec2(-0.23, 0.82));
  float ridge = eTriangle(q, vec2(-0.05, 0.11), vec2(0.72, -0.12), vec2(0.39, 0.47));
  float tooth = eTriangle(q, vec2(-0.64, 0.07), vec2(0.71, 0.01), vec2(0.17, -0.82));
  float rough = 0.095 * (eNoise(q * 22.0, style.seed) - 0.5);
  float facets = eNoise(q * vec2(8.7, 3.7), style.seed) * 0.63 + smoothstep(-0.2, 0.3, q.x + 0.29 * q.y) * 0.37;
  vec3 stone = mix(style.color * 0.68, style.accent * 0.91, facets * 0.63);
  return ePaint(image, stone, eFill(min(spire, min(ridge, tooth)) + rough, style.aa));
}

float castleTower(vec2 p, float height, float width) {
  float shaft = eBox(p - vec2(0, height * 0.5), vec2(width, height * 0.5));
  vec2 spire = p - vec2(0, height);
  float roof = eTriangle(spire, vec2(-width * 1.38, -0.012), vec2(width * 1.38, -0.012), vec2(-0.014, 0.20 + width));
  return min(shaft, roof);
}

vec4 islandKingdom(vec2 p, ElementStyle style, bool ruined) {
  vec4 image = floatingIsland(p + vec2(0, 0.14), style, true);
  vec2 q = p - vec2(0.02, -0.08);
  float structure;
  float windows = 2.0;
  if (ruined) {
    structure = min(eBox(q - vec2(0, 0.12), vec2(0.58, 0.067)), eBox(q - vec2(0, 0.068), vec2(0.64, 0.033)));
    for (int i = 0; i < 6; i++) {
      float index = float(i);
      float h = 0.13 + 0.36 * eRandom(style.seed, index + 69.0);
      float x = (index - 2.5) * 0.176;
      structure = min(structure, eBox(q - vec2(x, 0.18 + h * 0.5), vec2(0.042, h * 0.5)));
    }
    float lintel = eTriangle(q, vec2(-0.57, 0.55), vec2(0.25, 0.55), vec2(-0.15, 0.76));
    structure = min(structure, max(lintel, q.x - 0.12 + 0.2 * (q.y - 0.53)));
  } else {
    structure = eBox(q - vec2(0, 0.26), vec2(0.50, 0.26));
    float battlements = eBox(vec2(mod(q.x + 0.056, 0.112) - 0.056, q.y - 0.53), vec2(0.033, 0.046));
    structure = min(structure, max(battlements, abs(q.x) - 0.48));
    structure = min(structure, castleTower(q - vec2(-0.43, 0.02), 0.57, 0.102));
    structure = min(structure, castleTower(q - vec2(0.46, 0.02), 0.49, 0.114));
    structure = min(structure, castleTower(q - vec2(-0.05, 0.03), 0.76, 0.14));
    structure = min(structure, castleTower(q - vec2(0.23, 0.15), 0.48, 0.075));
    windows = eBox(vec2(mod(q.x + 0.09, 0.22) - 0.09, q.y - 0.37), vec2(0.014, 0.047));
    windows = min(windows, eBox(q - vec2(-0.045, 0.62), vec2(0.024, 0.061)));
  }
  float surface = eNoise(q * vec2(13.0, 19.0), style.seed);
  vec3 masonry = mix(style.color * 0.69, style.accent * 0.67, 0.24 + 0.47 * surface + 0.15 * smoothstep(-0.3, 0.5, q.x));
  image = ePaint(image, masonry, eFill(structure, style.aa));
  return ePaint(image, vec3(1.0, 0.66, 0.32) * (0.54 + style.glow), eFill(max(windows, structure), style.aa));
}

vec4 crystalGrowth(vec2 p, ElementStyle style) {
  vec4 image = vec4(0);
  for (int i = 0; i < 5; i++) {
    float index = float(i);
    float width = 0.06 + 0.09 * eRandom(style.seed, index + 2.0);
    float height = 0.24 + 0.45 * eRandom(style.seed, index + 10.0);
    float x = -0.57 + index * 0.285;
    vec2 q = eRotate(p - vec2(x, -0.18 + (index == 2.0 ? 0.30 : x * 0.39)), 0.21 + x * 0.95);
    float diamond = max(abs(q.x) - width, abs(q.y) + abs(q.x) * 1.5 - height - width * 0.68);
    float face = smoothstep(-width * 0.2, width * 0.12, q.x + 0.04 * q.y);
    float strata = eNoise(q * vec2(58.0, 8.0), style.seed + index);
    vec3 tint = mix(style.color, style.accent, 0.22 + 0.41 * face + 0.23 * strata);
    image = eLight(image, diamond, style.accent, style.glow * 0.055);
    image = ePaint(image, tint, eFill(diamond, style.aa));
  }
  return image;
}

vec4 islandLink(vec2 p, ElementStyle style, bool chain) {
  float span = abs(p.x) - 0.72;
  float height = chain ? -0.34 + 0.53 * p.x * p.x : -0.04 + 0.25 * p.x * p.x;
  float distance;
  if (chain) {
    float cell = floor((p.x + 0.045) / 0.091);
    float local = p.x - cell * 0.091;
    vec2 ring = eRotate(vec2(local, p.y - height), mod(cell, 2.0) * 0.69 - 0.35);
    distance = abs(eEllipse(ring, vec2(0.062, 0.038))) - 0.013;
  } else {
    float deck = abs(p.y - height) - 0.035;
    float rail = abs(p.y - height - 0.11) - 0.011;
    float stiles = eBox(vec2(mod(p.x + 0.055, 0.11) - 0.055, p.y - height - 0.057), vec2(0.012, 0.054));
    distance = min(deck, min(rail, stiles));
  }
  vec4 bridge = eSolid(max(distance, span), mix(style.color, style.accent, 0.36), style.aa);
  vec4 left = floatingIsland((p - vec2(-0.80, 0.05)) / 0.43, style, true);
  vec4 right = floatingIsland((p - vec2(0.84, 0.08)) / 0.47, style, true);
  bridge = bridge * (1.0 - left.a) + left;
  return bridge * (1.0 - right.a) + right;
}

vec4 cosmicTree(vec2 p, ElementStyle style) {
  vec4 image = floatingIsland((p + vec2(0, 0.45)) * 1.34, style, false);
  float trunk = eLine(p, vec2(-0.01, -0.39), vec2(0.06, 0.35), 0.078);
  trunk = min(trunk, eLine(p, vec2(0.04, 0.03), vec2(-0.42, 0.43), 0.043));
  trunk = min(trunk, eLine(p, vec2(0.04, 0.11), vec2(0.47, 0.49), 0.035));
  trunk = min(trunk, eLine(p, vec2(-0.02, -0.22), vec2(-0.29, -0.39), 0.052));
  trunk = min(trunk, eLine(p, vec2(0.02, -0.21), vec2(0.37, -0.42), 0.051));
  image = ePaint(image, mix(style.color, style.accent, 0.18), eFill(trunk, style.aa));
  float crown = eEllipse(p - vec2(0.04, 0.52), vec2(0.48, 0.33));
  crown = min(crown, eEllipse(p - vec2(-0.39, 0.44), vec2(0.32, 0.20)));
  crown = min(crown, eEllipse(p - vec2(0.41, 0.46), vec2(0.34, 0.23)));
  float leaves = eNoise(p * 33.0, style.seed) * 0.54 + eNoise(p * 13.0, style.seed + 1.0) * 0.46;
  float backlight = smoothstep(-0.31, 0.64, p.x + p.y * 0.35);
  vec3 canopy = mix(style.color * 0.69, style.accent, 0.12 + leaves * 0.38 + backlight * 0.29);
  return ePaint(image, canopy, eFill(crown + (leaves - 0.51) * 0.15, style.aa));
}

vec4 brokenArches(vec2 p, ElementStyle style) {
  vec4 image = floatingIsland(p + vec2(0, 0.20), style, false);
  vec2 q = p - vec2(0, 0.15);
  float arch = eArc(q, 0.51, 1.56) - 0.084;
  arch = max(arch, -abs(q.x - 0.21 + 0.23 * q.y) + 0.066);
  float supports = eBox(vec2(abs(q.x) - 0.51, q.y + 0.18), vec2(0.082, 0.18));
  float distance = min(arch, supports);
  float seams = smoothstep(0.91, 0.99, abs(sin(atan(q.x, q.y + 0.00001) * 10.0)));
  vec3 sandstone = mix(style.color * 0.73, style.accent, 0.29 + 0.34 * eNoise(p * 21.3, style.seed) - 0.14 * seams);
  return ePaint(image, sandstone, eFill(distance, style.aa));
}

vec4 landscapeElement(int kind, vec2 p, ElementStyle style) {
  if (kind == E_ISLAND) return floatingIsland(p, style, true);
  if (kind == E_WATERFALL) return fallingWater(floatingIsland(p, style, true), p, style);
  if (kind == E_MOUNTAINS) return mountainousFragments(p, style);
  if (kind == E_RUINS || kind == E_CASTLE) return islandKingdom(p, style, kind == E_RUINS);
  if (kind == E_CRYSTALS) return crystalGrowth(p, style);
  if (kind == E_BRIDGES || kind == E_CHAINS) return islandLink(p, style, kind == E_CHAINS);
  if (kind == E_TREE) return cosmicTree(p, style);
  return brokenArches(p, style);
}
