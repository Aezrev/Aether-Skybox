float airWhale(vec2 p) {
  vec2 q = eRotate(p, -0.12);
  float body = eEllipse(q - vec2(0.18, 0.06), vec2(0.63, 0.29));
  float head = eEllipse(q - vec2(0.54, 0.026), vec2(0.33, 0.23));
  float tail = eTriangle(q, vec2(-0.88, -0.012), vec2(-0.27, 0.18), vec2(-0.24, -0.14));
  float upperFluke = eTriangle(q, vec2(-0.79, 0.0), vec2(-1.13, 0.26), vec2(-1.02, -0.026));
  float lowerFluke = eTriangle(q, vec2(-0.79, 0.05), vec2(-1.14, -0.20), vec2(-1.05, 0.033));
  float fin = eTriangle(q, vec2(0.24, -0.11), vec2(0.02, -0.15), vec2(-0.22, -0.48));
  return min(min(body, head), min(min(tail, fin), min(upperFluke, lowerFluke)));
}

float dragonWing(vec2 p) {
  vec2 q = vec2(abs(p.x), p.y);
  float upper = eTriangle(q, vec2(0.02, -0.09), vec2(0.38, 0.67), vec2(1.08, 0.76));
  float outer = eTriangle(q, vec2(0.03, -0.04), vec2(1.08, 0.76), vec2(0.79, -0.02));
  float gap = eEllipse(q - vec2(0.64, -0.07), vec2(0.21, 0.23));
  gap = min(gap, eEllipse(q - vec2(0.22, -0.10), vec2(0.14, 0.19)));
  return max(min(upper, outer), -gap);
}

float cloudDragon(vec2 p, float time) {
  vec2 wings = p - vec2(0.0, abs(p.x) * sin(time * 0.8) * 0.11);
  float shape = dragonWing(wings);
  shape = min(shape, eEllipse(p - vec2(0.04, -0.09), vec2(0.18, 0.26)));
  shape = min(shape, eLine(p, vec2(0.10, -0.04), vec2(0.27, 0.27), 0.072));
  shape = min(shape, eEllipse(p - vec2(0.32, 0.29), vec2(0.14, 0.087)));
  shape = min(shape, eTriangle(p, vec2(0.19, 0.29), vec2(0.35, 0.32), vec2(0.20, 0.48)));
  shape = min(shape, eLine(p, vec2(-0.02, -0.25), vec2(-0.28, -0.49), 0.057));
  shape = min(shape, eLine(p, vec2(-0.28, -0.49), vec2(-0.62, -0.53), 0.029));
  shape = min(shape, eTriangle(p, vec2(-0.59, -0.58), vec2(-0.83, -0.43), vec2(-0.57, -0.51)));
  return shape;
}

float featherFans(vec2 p, float time, bool high) {
  vec2 q = vec2(abs(p.x), p.y - abs(p.x) * sin(time * 0.78) * 0.064);
  float wing = eEllipse(eRotate(q - vec2(0.29, 0.12), -0.66), vec2(0.36, 0.18));
  for (int i = 0; i < 7; i++) {
    float index = float(i);
    vec2 root = vec2(0.13 + index * 0.045, -0.07 + index * 0.058);
    vec2 tip = vec2(0.42 + index * 0.125, -0.33 + index * (high ? 0.18 : 0.134));
    float feather = eTriangle(q, root - vec2(0.018, 0.077), root + vec2(0.14, 0.058), tip);
    wing = min(wing, feather);
  }
  return wing;
}

float firebird(vec2 p, float time) {
  float shape = featherFans(p, time, true);
  shape = min(shape, eEllipse(p - vec2(0, -0.06), vec2(0.13, 0.32)));
  shape = min(shape, eEllipse(p - vec2(0.015, 0.27), vec2(0.092, 0.104)));
  shape = min(shape, eTriangle(p, vec2(0.05, 0.26), vec2(0.08, 0.35), vec2(0.23, 0.28)));
  for (int i = -1; i <= 1; i++) {
    float index = float(i);
    vec2 tip = vec2(index * 0.33 + sin(time * 0.42 + index) * 0.032, -0.99 + abs(index) * 0.17);
    shape = min(shape, eTriangle(p, vec2(-0.09, -0.24), vec2(0.11, -0.23), tip));
  }
  return shape;
}

float aetherSerpent(vec2 p, ElementStyle style) {
  float shape = 2.0;
  float phase = style.seed * 0.02 + style.time * 0.39;
  vec2 last = vec2(-1.04, sin(phase) * 0.32 - 0.10);
  for (int i = 1; i <= 16; i++) {
    float position = float(i) / 16.0;
    float bend = sin(position * 8.6 + phase);
    vec2 next = vec2(-1.04 + position * 1.94, bend * 0.32 + position * 0.19 - 0.10);
    shape = min(shape, eLine(p, last, next, 0.026 + 0.076 * position));
    last = next;
  }
  shape = min(shape, eEllipse(p - last - vec2(0.06, 0.01), vec2(0.18, 0.12)));
  shape = min(shape, eTriangle(p - last, vec2(-0.13, -0.02), vec2(0.13, 0.10), vec2(-0.20, 0.25)));
  return shape;
}

vec4 skyJelly(vec2 p, ElementStyle style) {
  vec2 q = p - vec2(0, 0.18);
  float dome = eEllipse(q, vec2(0.52, 0.31));
  float edge = -0.11 + 0.018 * sin(p.x * 23.0);
  float form = max(dome, edge - q.y);
  float veins = 0.5 + 0.5 * sin(q.x * 26.0 + q.y * q.y * 8.0);
  float inlet = smoothstep(0.00, 0.28, q.y) * 0.33;
  vec3 bell = mix(style.color, style.accent, 0.20 + 0.30 * veins + inlet);
  vec4 image = eLight(vec4(0), form, style.color, style.glow * 0.34);
  image = ePaint(image, bell, eFill(form, style.aa) * 0.91);
  for (int i = 0; i < 7; i++) {
    float index = float(i) - 3.0;
    float phase = index * 0.57 + style.time * 1.1 + style.seed * 0.11;
    float tendril = q.x - index * 0.13 - (sin(q.y * 6.0 + phase) - sin(edge * 6.0 + phase)) * 0.085;
    float end = -0.95 + 0.18 * abs(index) + eRandom(style.seed, index + 10.0) * 0.11;
    float mask = smoothstep(end, end + 0.19, q.y) * (1.0 - smoothstep(edge, edge + 0.044, q.y));
    float distance = abs(tendril) - 0.013 + 0.007 * (1.0 - mask);
    image = ePaint(image, mix(style.color, style.accent, 0.66), eFill(distance, style.aa) * mask * 0.74);
  }
  return image;
}

float skyManta(vec2 p, float time) {
  vec2 q = vec2(abs(p.x), p.y);
  float flip = sin(time * 0.75) * 0.12;
  float wing = eTriangle(q, vec2(0, 0.38), vec2(1.14, 0.54 + flip), vec2(0.54, -0.21));
  wing = min(wing, eTriangle(q, vec2(0, 0.37), vec2(0.56, -0.21), vec2(0.06, -0.30)));
  float carving = eEllipse(q - vec2(0.78, -0.16), vec2(0.40, 0.24));
  float body = eEllipse(p - vec2(0.015, 0.04), vec2(0.28, 0.36));
  float tail = eLine(p, vec2(0.05, -0.21), vec2(-0.06, -0.56), 0.035);
  tail = min(tail, eLine(p, vec2(-0.06, -0.55), vec2(-0.41, -0.88), 0.013));
  return min(min(max(wing, -carving), body), tail);
}

vec4 aetherSpirit(vec2 p, ElementStyle style) {
  float drift = sin(4.0 * p.y + style.time * 0.6) * 0.14;
  vec2 q = p - vec2(drift * smoothstep(0.32, 0.85, 0.25 - p.y), 0.0);
  float head = eEllipse(q - vec2(0.03, 0.44), vec2(0.22, 0.28));
  float cloak = eTriangle(q, vec2(-0.58, -0.62), vec2(0.46, -0.26), vec2(0.03, 0.57));
  float tail = eTriangle(q, vec2(-0.30, -0.26), vec2(0.27, -0.18), vec2(0.27, -0.91));
  float distance = min(head, min(cloak, tail));
  float mist = eNoise(q * vec2(9.0, 10.0), style.seed) * smoothstep(-1.0, 0.43, q.y);
  vec4 image = eLight(vec4(0), distance, style.accent, 0.30 * style.glow * mist);
  image = ePaint(image, mix(style.color, style.accent, 0.45 + 0.46 * mist), eFill(distance, style.aa) * (0.12 + mist * 0.68));
  float eyes = eEllipse(vec2(abs(q.x - 0.04) - 0.082, q.y - 0.47), vec2(0.029, 0.016));
  return ePaint(image, style.accent * (0.55 + 0.52 * style.glow), eFill(eyes, style.aa) * 0.7);
}

float wingedFlock(vec2 p, ElementStyle style) {
  float distance = 2.0;
  for (int i = 0; i < 6; i++) {
    float index = float(i);
    float size = 0.19 + eRandom(style.seed, index + 1.0) * 0.11;
    vec2 center = vec2(-0.85 + index * 0.32, -0.34 + 0.29 * sin(index * 2.3) + index * 0.125);
    vec2 q = (p - center) / size;
    q.x = abs(q.x);
    float bend = 0.45 + 0.30 * sin(style.time * 1.08 + index * 2.0);
    float wing = eLine(q, vec2(0, 0), vec2(0.38, bend), 0.095);
    wing = min(wing, eLine(q, vec2(0.37, bend), vec2(0.92, bend + 0.18), 0.046));
    distance = min(distance, wing * size);
  }
  return distance;
}

float cloudColossus(vec2 p) {
  float head = eEllipse(p - vec2(0.027, 0.75), vec2(0.175, 0.202));
  float torso = eEllipse(p - vec2(-0.014, 0.30), vec2(0.34, 0.41));
  float robe = eTriangle(p, vec2(-0.40, -0.83), vec2(0.44, -0.87), vec2(0.04, 0.48));
  float left = eLine(p, vec2(-0.26, 0.55), vec2(-0.49, 0.13), 0.096);
  left = min(left, eLine(p, vec2(-0.49, 0.13), vec2(-0.62, -0.17), 0.074));
  float right = eLine(p, vec2(0.24, 0.49), vec2(0.52, 0.23), 0.093);
  right = min(right, eLine(p, vec2(0.52, 0.23), vec2(0.71, 0.51), 0.070));
  return min(min(head, torso), min(robe, min(left, right)));
}

vec4 creatureElement(int kind, vec2 p, ElementStyle style) {
  p.y -= 0.043 * sin(style.time * 0.83);
  if (kind == E_JELLYFISH) return skyJelly(p, style);
  if (kind == E_SPIRIT) return aetherSpirit(p, style);

  float distance;
  if (kind == E_WHALE) distance = airWhale(p);
  else if (kind == E_DRAGON) distance = cloudDragon(p, style.time);
  else if (kind == E_PHOENIX) distance = firebird(p, style.time);
  else if (kind == E_SERPENT) distance = aetherSerpent(p, style);
  else if (kind == E_MANTA) distance = skyManta(p, style.time);
  else if (kind == E_BIRDS) distance = wingedFlock(p, style);
  else if (kind == E_COLOSSUS) distance = cloudColossus(p);
  else distance = featherFans(p, style.time, false);

  float light = smoothstep(-0.75, 0.85, p.y + 0.31 * p.x);
  float detail = eNoise(p * vec2(14.2, 15.8), style.seed);
  vec3 pigment = mix(style.color * (0.71 + detail * 0.32), style.accent * 0.70, light * (kind == E_PHOENIX ? 0.63 : 0.29));
  float rimDistance = abs(distance + 0.012) - 0.015;
  vec4 image = eLight(vec4(0), rimDistance, style.accent, style.glow * light * 0.18);
  return ePaint(image, pigment + style.accent * eFill(rimDistance, style.aa) * style.glow * light * 0.36, eFill(distance, style.aa));
}
