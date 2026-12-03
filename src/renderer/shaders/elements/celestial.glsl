vec4 lunarDisk(vec2 p, float radius, ElementStyle style, bool banded) {
  float distance = length(p) - radius;
  if (distance > style.aa) return vec4(0);
  vec2 position = p / radius;
  float face = sqrt(max(0.0, 1.0 - dot(position, position)));
  float light = clamp(dot(vec3(position, face), normalize(vec3(-0.54, 0.41, 0.67))), 0.0, 1.0);
  float patina = eNoise(position * 11.6, style.seed);
  float mineral = eNoise(position * 27.1 + 8.7, style.seed + 11.8);
  float strata = banded
    ? 0.53 + 0.47 * cos(position.y * 22.0 + 1.6 * patina + position.x * 2.8)
    : mix(patina, mineral, 0.41);
  vec3 pigment = mix(style.color, style.accent, 0.08 + 0.52 * strata);
  return eSolid(distance, pigment * (0.26 + 0.69 * light) + style.color * 0.12, style.aa);
}

vec4 shatteredSatellite(vec2 p, ElementStyle style) {
  vec2 q = p + vec2(0.085, 0.053);
  float gap = eSegment(q, vec2(-0.45, 0.72), vec2(0.14, 0.23));
  gap = min(gap, eSegment(q, vec2(0.14, 0.23), vec2(-0.022, -0.05)));
  gap = min(gap, eSegment(q, vec2(-0.022, -0.05), vec2(0.22, -0.66)));
  gap = min(gap, eSegment(q, vec2(-0.022, -0.05), vec2(0.59, 0.025)));
  vec4 disk = lunarDisk(q, 0.61, style, false) * smoothstep(0.031, 0.05 + style.aa, gap);
  for (int i = 0; i < 7; i++) {
    float index = float(i);
    float size = 0.05 + eRandom(style.seed, index + 16.0) * 0.16;
    vec2 center = vec2(0.57 + 0.11 * index, (eRandom(style.seed, 7.0 + index) - 0.5) * 1.32);
    vec2 chip = eRotate((p - center) / size, index * 0.83);
    float fragment = eRock(chip, style.seed + index) * size;
    vec3 grain = mix(style.color, style.accent, 0.26 + 0.32 * eNoise(chip * 6.4, style.seed));
    disk = ePaint(disk, grain, eFill(fragment, style.aa));
  }
  return disk;
}

vec4 lunarCrescent(vec2 p, ElementStyle style) {
  float disk = length(p) - 0.69;
  float cut = length(p - vec2(0.27, 0.12)) - 0.66;
  float crescent = max(disk, -cut);
  vec4 image = eLight(vec4(0), abs(crescent) - 0.021, style.accent, 0.28 * style.glow);
  float rim = eFill(abs(disk + 0.012) - 0.017, style.aa);
  vec3 tint = mix(style.color * 0.61, style.accent, 0.52 + 0.43 * eNoise(p * 18.0, style.seed));
  return ePaint(image, tint + style.accent * rim * (0.36 + style.glow), eFill(crescent, style.aa));
}

vec4 sunDisk(vec4 base, vec2 p, float radius, vec3 tint, ElementStyle style) {
  float distance = length(p) - radius;
  vec4 image = eLight(base, distance, tint, style.glow * 0.44);
  float limb = sqrt(max(0.0, 1.0 - pow(length(p) / radius, 2.0)));
  return ePaint(image, tint * (0.66 + 0.66 * limb + style.glow * 0.55), eFill(distance, style.aa));
}

vec4 neighboringWorlds(int kind, vec2 p, ElementStyle style) {
  if (kind == E_SUNS) {
    vec4 far = sunDisk(vec4(0), p - vec2(0.46, 0.26), 0.23, mix(style.color, style.accent, 0.69), style);
    return sunDisk(far, p + vec2(0.32, 0.10), 0.43, style.accent, style);
  }
  vec4 big = lunarDisk(p + vec2(0.29, 0.08), 0.39, style, false);
  vec4 middle = lunarDisk(p - vec2(0.35, 0.25), 0.25, style, false);
  vec4 small = lunarDisk(p - vec2(0.74, -0.24), 0.14, style, false);
  return big + middle + small;
}

vec4 celestialShadow(int kind, vec2 p, ElementStyle style) {
  if (kind == E_LUNAR_ECLIPSE) {
    vec4 surface = lunarDisk(p, 0.64, style, false);
    float shadow = length(p - vec2(-0.25 + 0.14 * sin(style.time * 0.15), 0.15));
    float umbra = 1.0 - smoothstep(0.36, 0.64, shadow);
    vec3 ember = mix(vec3(0.23, 0.032, 0.013), style.accent * vec3(0.56, 0.13, 0.055), eNoise(p * 17.0, style.seed));
    surface.rgb = mix(surface.rgb, ember * surface.a, umbra * 0.93);
    return surface;
  }

  float radius = length(p);
  float theta = atan(p.y, p.x + 0.00001);
  float stream = eNoise(vec2(cos(theta) * 5.2, sin(theta) * 5.2), style.seed);
  float corona = exp(-max(0.0, radius - 0.55) * (8.5 + 15.0 * stream));
  corona *= (0.14 + 0.57 * pow(stream, 2.0)) * (0.37 + style.glow) * smoothstep(0.46, 0.61, radius);
  vec4 image = vec4(style.accent * corona, 0);
  if (kind == E_BLACK_SUN) {
    float ring = abs(radius - 0.57) - 0.013;
    image = ePaint(image, style.accent * (0.57 + 0.64 * style.glow), eFill(ring, style.aa));
    return ePaint(image, style.color * 0.015, eFill(radius - 0.55, style.aa));
  }
  image = sunDisk(image, p, 0.57, style.accent, style);
  vec2 center = vec2(0.13 + 0.17 * sin(style.time * 0.26), 0.068);
  return ePaint(image, style.color * 0.017, eFill(length(p - center) - 0.55, style.aa));
}

vec4 ringedWorld(vec2 p, ElementStyle style) {
  vec2 bands = eRotate(p, -0.28);
  float ellipse = length(bands * vec2(1.0, 3.48));
  float distance = max(ellipse - 1.16, 0.56 - ellipse) * 0.32;
  float filaments = smoothstep(0.07, 0.82, 0.47 + 0.34 * cos(ellipse * 49.0) + 0.21 * sin(ellipse * 86.0));
  vec3 dust = mix(style.color, style.accent, 0.32 + 0.47 * filaments);
  float ring = eFill(distance, style.aa) * (0.46 + 0.47 * filaments);
  vec4 disk = lunarDisk(p, 0.53, style, true);
  if (bands.y < 0.0) return ePaint(disk, dust, ring);
  return vec4(dust * ring, ring) * (1.0 - disk.a) + disk;
}

vec4 facetedWorld(int kind, vec2 p, ElementStyle style) {
  float radius = length(p);
  float mineral = eNoise(floor(p * vec2(11.0, 9.0) + 0.61), style.seed);
  float f = eNoise(p * 8.4, style.seed + 11.0);
  if (kind == E_ORB) {
    float plasma = 0.5 + 0.5 * sin(p.x * 13.0 + p.y * 13.0 + f * 7.4 + style.time * 0.78);
    float core = exp(-radius * radius * 9.7);
    vec3 color = mix(style.color, style.accent, plasma * 0.64 + core * 0.31);
    vec4 image = eLight(vec4(0), radius - 0.53, style.accent, style.glow * 0.35);
    image = ePaint(image, color * (0.57 + core * 0.9), eFill(radius - 0.53, style.aa) * 0.87);
    return ePaint(image, style.accent * 1.1, eFill(abs(radius - 0.515) - 0.009, style.aa) * 0.86);
  }
  float facet = 0.54 * mineral + 0.46 * f;
  float edge = radius + (f - 0.48) * 0.087 - 0.62;
  float gloss = smoothstep(-0.61, 0.13, -p.x + p.y) * 0.54;
  float face = sqrt(max(0.0, 1.0 - pow(radius / 0.68, 2.0)));
  vec3 pigment = mix(style.color * 0.72, style.accent, facet * 0.61 + gloss * 0.38);
  vec4 image = eLight(vec4(0), abs(edge) - 0.012, style.color, style.glow * 0.33);
  return ePaint(image, pigment * (0.46 + 0.52 * face + 0.24 * gloss), eFill(edge, style.aa));
}

vec4 orbitalDebris(vec2 p, ElementStyle style) {
  vec4 image = vec4(0);
  for (int i = 0; i < 11; i++) {
    float index = float(i);
    float radius = 0.061 + 0.27 * pow(eRandom(style.seed, index + 2.4), 2.0);
    float x = -1.02 + index * 0.195;
    float y = (eRandom(style.seed, index + 19.0) - 0.5) * 0.68 + x * 0.39;
    vec2 chip = eRotate((p - vec2(x, y)) / radius, index * 0.81 + style.time * 0.12);
    float distance = eRock(chip, style.seed + index * 0.47) * radius;
    float light = eNoise(chip * 3.7, style.seed) * 0.74 + smoothstep(-0.8, 0.32, chip.y) * 0.26;
    image = ePaint(image, mix(style.color, style.accent, light * 0.56), eFill(distance, style.aa));
  }
  return image;
}

vec4 cometStreak(vec4 base, vec2 q, float lengthScale, float width, float intensity, ElementStyle style) {
  float taper = clamp(1.0 + q.x / lengthScale, 0.0, 1.0);
  float mask = taper * taper * (1.0 - smoothstep(0.0, width * 0.9, q.x));
  float wake = exp(-abs(q.y) / (width * (0.23 + taper * 0.77) + 0.001));
  vec3 tail = mix(style.color, style.accent, min(0.84, taper));
  float core = eFill(length(q) - width * 0.38, style.aa);
  base.rgb += tail * intensity * wake * mask * (0.59 + style.glow * 0.49);
  return ePaint(base, style.accent * (0.74 + intensity * 0.84), core);
}

vec4 movingStars(int kind, vec2 p, ElementStyle style) {
  vec4 image = vec4(0);
  vec2 q = eRotate(p, -0.62);
  if (kind == E_COMET) {
    q -= vec2(0.45 + sin(style.time * 0.24) * 0.1, 0.07);
    image = cometStreak(image, q, 1.4, 0.086, 0.73, style);
    return cometStreak(image, vec2(q.x + 0.012, q.y - q.x * 0.071), 1.13, 0.036, 0.41, style);
  }
  for (int i = 0; i < 7; i++) {
    float index = float(i);
    float x = 0.47 - 0.91 * eRandom(style.seed, index) + sin(style.time * 0.72 + index) * 0.17;
    float y = (index - 3.0) * 0.21;
    float trail = 0.22 + 0.48 * eRandom(style.seed, index + 11.0);
    image = cometStreak(image, q - vec2(x, y), trail, 0.015 + 0.014 * trail, 0.34 + 0.39 * trail, style);
  }
  return image;
}

vec4 eyeOfNight(vec2 p, ElementStyle style) {
  float eye = max(length(p - vec2(0, 0.72)), length(p + vec2(0, 0.72))) - 1.0;
  float rim = abs(eye) - 0.020;
  vec4 image = eLight(vec4(0), rim, style.color, style.glow * 0.34);
  image = ePaint(image, style.color * 0.22, eFill(eye, style.aa));
  float radial = length(p);
  float theta = atan(p.y, p.x + 0.000001);
  float fibers = 0.53 + 0.47 * sin(theta * 41.0 + eNoise(p * 19.0, style.seed) * 11.0);
  vec3 iris = mix(style.color * 0.59, style.accent, 0.31 + fibers * 0.59);
  image = ePaint(image, iris, eFill(max(radial - 0.27, eye), style.aa));
  image = ePaint(image, style.color * 0.042, eFill(eEllipse(p, vec2(0.061, 0.23)), style.aa));
  image = ePaint(image, style.accent * (0.55 + style.glow), eFill(rim, style.aa));
  return ePaint(image, vec3(0.92, 0.88, 0.95), eFill(eEllipse(p - vec2(-0.078, 0.112), vec2(0.048, 0.021)), style.aa) * 0.88);
}

vec4 mechanicalWorld(vec2 p, ElementStyle style) {
  vec2 q = eRotate(p, 0.44 + style.time * 0.027);
  float radial = length(q);
  float theta = atan(q.y, q.x + 0.000001);
  float ring = max(abs(radial - 0.86) - 0.052, 0.12 - abs(cos(theta * 4.0 + 0.20)));
  float struts = max(abs(q.y) - 0.039, abs(q.x) - 0.86);
  float panels = eBox(vec2(abs(q.x) - 0.66, q.y), vec2(0.15, 0.18));
  vec4 image = eSolid(min(ring, min(struts, panels)), style.color * 0.86 + style.accent * 0.14, style.aa);
  vec4 vessel = lunarDisk(q, 0.48, style, true);
  image = image * (1.0 - vessel.a) + vessel;
  float docking = abs(radial - 0.27) - 0.018;
  float lights = max(docking, 0.72 - cos(theta * 14.0));
  lights = min(lights, eBox(vec2(abs(q.x) - 0.66, mod(q.y + 0.035, 0.07) - 0.035), vec2(0.117, 0.011)));
  lights = max(lights, abs(q.y) - 0.18);
  return ePaint(image, style.accent * (0.48 + style.glow), eFill(lights, style.aa));
}

vec4 celestialElement(int kind, vec2 p, ElementStyle style) {
  if (kind == E_SHATTERED) return shatteredSatellite(p, style);
  if (kind == E_CRESCENT) return lunarCrescent(p, style);
  if (kind == E_SUNS || kind == E_MOONS) return neighboringWorlds(kind, p, style);
  if (kind <= E_LUNAR_ECLIPSE) return celestialShadow(kind, p, style);
  if (kind == E_RINGED) return ringedWorld(p, style);
  if (kind == E_CRYSTALLINE || kind == E_ORB) return facetedWorld(kind, p, style);
  if (kind == E_DEBRIS) return orbitalDebris(p, style);
  if (kind == E_COMET || kind == E_METEORS) return movingStars(kind, p, style);
  if (kind == E_EYE) return eyeOfNight(p, style);
  return mechanicalWorld(p, style);
}
