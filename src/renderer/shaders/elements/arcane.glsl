float runeSymbol(vec2 p, float seed) {
  float lean = 0.16 * (eRandom(seed, 9.0) - 0.5);
  float distance = eSegment(p, vec2(-lean, -0.63), vec2(lean, 0.57));
  for (int i = 0; i < 3; i++) {
    float index = float(i);
    float y = 0.4 - index * 0.35;
    float wing = eRandom(seed, index) < 0.45 ? -1.0 : 1.0;
    vec2 node = vec2(wing * (0.25 + 0.18 * eRandom(seed, index + 10.0)), y + 0.21);
    distance = min(distance, eSegment(p, vec2(lean * y, y - 0.20), node));
    if (eRandom(seed, index + 21.0) > 0.54) distance = min(distance, eSegment(p, node, vec2(lean * y, y + 0.14)));
  }
  return distance;
}

vec4 arcaneStroke(vec4 base, float distance, ElementStyle style, float intensity) {
  vec3 filament = mix(style.color, style.accent, 0.62) * intensity;
  base = eLight(base, distance, style.color, style.glow * 0.23 * intensity);
  return ePaint(base, filament * (0.88 + style.glow * 0.55), eFill(distance, style.aa) * 0.93);
}

float sigilPolygon(vec2 p, float radius, float rotation) {
  vec2 a = eRotate(vec2(0, radius), rotation);
  vec2 b = eRotate(vec2(0, radius), rotation + E_TAU / 3.0);
  vec2 c = eRotate(vec2(0, radius), rotation - E_TAU / 3.0);
  return abs(eTriangle(p, a, b, c));
}

vec4 magicInscription(int kind, vec2 p, ElementStyle style) {
  float radial = length(p);
  float angle = atan(p.y, p.x + 0.000001);
  float line = 2.0;
  if (kind == E_RUNES) {
    for (int i = 0; i < 3; i++) {
      float index = float(i) - 1.0;
      vec2 q = (p - vec2(index * 0.53, abs(index) * 0.08)) / 0.57;
      line = min(line, runeSymbol(q, style.seed + 11.2 * index) * 0.57);
    }
  } else if (kind == E_SIGIL) {
    line = min(sigilPolygon(p, 0.80, 0.0), sigilPolygon(p, 0.80, E_PI));
    line = min(line, abs(radial - 0.91));
    line = min(line, abs(abs(p.x) + 1.35 * abs(p.y) - 0.29) * 0.68);
  } else {
    line = min(abs(radial - 0.82), min(abs(radial - 0.58), abs(radial - 0.49)));
    float division = E_TAU / 12.0;
    float cell = floor((angle + division * 0.5) / division);
    vec2 q = eRotate(p, -cell * division);
    float glyph = runeSymbol((vec2(q.y, q.x) - vec2(0, 0.70)) / 0.145, style.seed + mod(cell, 12.0)) * 0.145;
    line = min(line, glyph);
    line = min(line, sigilPolygon(p, 0.48, style.time * 0.14));
  }
  return arcaneStroke(vec4(0), line - 0.013, style, 0.91);
}

vec4 arcaneOpening(int kind, vec2 p, ElementStyle style) {
  float inside;
  if (kind == E_PORTAL) {
    vec2 q = eRotate(p, -0.19);
    inside = eEllipse(q, vec2(0.48, 0.82));
    float ringWave = sin(atan(q.y, q.x + 0.000001) * 11.0 + style.time * 0.4);
    inside += ringWave * 0.010;
  } else {
    float winding = (eNoise(vec2(12.0 * p.y, 3.0), style.seed) - 0.5) * 0.18;
    float span = max(0.0, 1.0 - p.y * p.y * 1.68);
    float width = span * (0.031 + 0.15 * eNoise(p * vec2(2.0, 8.0), style.seed + 1.0));
    inside = max(abs(p.x - winding - p.y * 0.23) - width, abs(p.y) - 0.84);
  }
  float waves = eNoise(vec2(p.x * 17.0 + p.y * 4.0, p.y * 5.2 + style.time * 0.37), style.seed);
  vec3 aperture = mix(style.color * 0.12, style.color * 0.6 + style.accent * 0.12, waves * waves);
  vec4 image = eSolid(inside, aperture, style.aa);
  image = arcaneStroke(image, abs(inside) - 0.017, style, 1.14);
  if (kind == E_PORTAL) image = arcaneStroke(image, abs(inside - 0.081) - 0.008, style, 0.48);
  return image;
}

vec4 orbitalSeals(vec2 p, ElementStyle style) {
  vec4 image = vec4(0);
  for (int i = 0; i < 4; i++) {
    float index = float(i);
    float radius = 0.40 + index * 0.18;
    vec2 q = eRotate(p, 0.09 + index * 0.22 + style.time * (0.031 + index * 0.013));
    float line = abs(eEllipse(q, vec2(radius, radius * (0.73 - index * 0.12)))) - 0.010;
    float angle = atan(q.y + 0.00001, q.x);
    float marks = pow(0.5 + 0.5 * cos(angle * (6.0 + 2.0 * index) + style.seed), 17.0);
    image = arcaneStroke(image, line, style, 0.39 + index * 0.12 + marks * 0.23);
  }
  return image;
}

vec4 runeStones(vec2 p, ElementStyle style) {
  vec4 image = vec4(0);
  for (int i = 0; i < 3; i++) {
    float index = float(i) - 1.0;
    vec2 q = eRotate(p - vec2(index * 0.59, sin(index * 2.7 + style.seed) * 0.24), index * 0.31);
    float monolith = max(abs(q.x + q.y * 0.07) - 0.154, abs(q.y) + abs(q.x) * 0.60 - 0.45 + abs(index) * 0.13);
    monolith += (eNoise(q * 22.0, style.seed) - 0.5) * 0.017;
    image = ePaint(image, mix(style.color * 0.43, style.accent * 0.23, smoothstep(-0.2, 0.15, q.x)), eFill(monolith, style.aa));
    float glyph = runeSymbol(q * 3.5, style.seed + index * 7.3) / 3.5 - 0.012;
    image = arcaneStroke(image, max(glyph, monolith), style, 0.85);
  }
  return image;
}

vec4 fluxColumns(vec2 p, ElementStyle style) {
  vec4 image = vec4(0);
  for (int i = 0; i < 3; i++) {
    float index = float(i) - 1.0;
    vec2 q = p - vec2(index * 0.55, -0.11 * abs(index));
    float rate = eNoise(vec2(q.x * 24.0, q.y * 6.0 - style.time * 3.2), style.seed + index);
    float fade = 1.0 - smoothstep(0.34 - 0.1 * abs(index), 0.99 - 0.17 * abs(index), abs(q.y));
    float wave = 0.035 * sin(q.y * 14.0 - style.time + index);
    float shaft = abs(q.x + wave) - (0.023 + 0.038 * rate);
    float core = eFill(shaft, style.aa) * fade * (0.52 + rate * 0.38);
    float halo = exp(-max(shaft, 0.0) * 11.0) * style.glow * fade * 0.22;
    image = ePaint(image, mix(style.color, style.accent, rate * 0.65) * 1.35, core);
    image.rgb += style.color * halo;
  }
  return image;
}

vec4 arcaneCracks(vec2 p, ElementStyle style) {
  vec2 a = vec2(-1.06, 0.53);
  vec2 b = vec2(-0.43, 0.24);
  vec2 c = vec2(-0.08, 0.37);
  vec2 d = vec2(0.16, -0.17);
  vec2 e = vec2(0.55, -0.22);
  vec2 f = vec2(0.94, -0.67);
  float trunk = min(eSegment(p, a, b), min(eSegment(p, b, c), eSegment(p, c, d)));
  trunk = min(trunk, min(eSegment(p, d, e), eSegment(p, e, f)));
  float branch = min(eSegment(p, b, vec2(-0.61, -0.47)), eSegment(p, d, vec2(-0.20, -0.55)));
  branch = min(branch, min(eSegment(p, e, vec2(0.76, 0.57)), eSegment(p, c, vec2(0.29, 0.63))));
  float fractal = 0.018 * (eNoise(p * 33.0, style.seed) - 0.5);
  float taper = 0.94 - 0.44 * smoothstep(0.40, 1.3, length(p));
  return arcaneStroke(vec4(0), min(trunk - 0.018, branch - 0.008) + fractal, style, taper);
}

vec4 arcaneConstellation(vec2 p, ElementStyle style) {
  vec2 nodes[7] = vec2[7](vec2(-0.78, -0.22), vec2(-0.52, 0.24), vec2(-0.12, 0.11),
    vec2(0.06, 0.65), vec2(0.42, 0.25), vec2(0.77, -0.41), vec2(0.08, -0.26));
  float pin = 2.0;
  float line = 2.0;
  for (int i = 0; i < 7; i++) {
    nodes[i] += vec2(eRandom(style.seed, float(i)), eRandom(style.seed, float(i) + 9.0)) * 0.1 - 0.05;
    float size = 0.031 + 0.012 * sin(style.time + float(i) * 2.31);
    pin = min(pin, length(p - nodes[i]) - size);
    if (i > 0) line = min(line, eSegment(p, nodes[i - 1], nodes[i]));
  }
  line = min(line, min(eSegment(p, nodes[6], nodes[0]), eSegment(p, nodes[6], nodes[2])));
  vec4 lines = arcaneStroke(vec4(0), line - 0.0065, style, 0.36);
  return arcaneStroke(lines, pin, style, 1.22);
}

vec4 etherealRibbons(vec2 p, ElementStyle style) {
  vec4 image = vec4(0);
  for (int i = 0; i < 3; i++) {
    float index = float(i);
    float amplitude = (1.0 - smoothstep(0.50, 1.17, abs(p.x))) * (0.68 + index * 0.12);
    float wave = sin(4.2 * p.x + index * 0.92 + style.time * 0.44) * 0.25;
    float waveDetail = sin(9.0 * p.x + 2.0 * index - style.time) * 0.069;
    float center = p.x * 0.26 + 0.12 * (index - 1.0) + wave + waveDetail;
    float separation = abs(p.y - center);
    float coverage = eFill(separation - 0.023 * amplitude, style.aa) * amplitude * 0.83;
    image = ePaint(image, mix(style.color, style.accent, index * 0.36) * 1.16, coverage);
    image.rgb += mix(style.color, style.accent, index * 0.24) * exp(-separation * 26.0) * amplitude * style.glow * 0.27;
  }
  return image;
}

vec4 arcaneElement(int kind, vec2 p, ElementStyle style) {
  if (kind <= E_SIGIL) return magicInscription(kind, p, style);
  if (kind == E_RIFT || kind == E_PORTAL) return arcaneOpening(kind, p, style);
  if (kind == E_CONCENTRIC) return orbitalSeals(p, style);
  if (kind == E_RUNESTONES) return runeStones(p, style);
  if (kind == E_PILLARS) return fluxColumns(p, style);
  if (kind == E_CRACKS) return arcaneCracks(p, style);
  if (kind == E_CONSTELLATION) return arcaneConstellation(p, style);
  return etherealRibbons(p, style);
}
