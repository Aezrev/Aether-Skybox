const float E_PI = 3.14159265359;
const float E_TAU = 6.28318530718;

struct ElementStyle {
  vec3 color;
  vec3 accent;
  float glow;
  float seed;
  float time;
  float aa;
};

vec2 eRotate(vec2 p, float angle) {
  vec2 rotation = vec2(cos(angle), sin(angle));
  return vec2(dot(p, vec2(rotation.x, -rotation.y)), dot(p, rotation.yx));
}

float eRandom(float seed, float n) {
  return hash31(vec3(seed * 1.19, n * 1.72 + 7.1, seed + n * 2.93));
}

float eNoise(vec2 p, float seed) {
  return valueNoise(vec3(p, seed));
}

float eEllipse(vec2 p, vec2 radii) {
  return (length(p / radii) - 1.0) * min(radii.x, radii.y);
}

float eBox(vec2 p, vec2 halfSize) {
  vec2 q = abs(p) - halfSize;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

float eSegment(vec2 p, vec2 a, vec2 b) {
  vec2 line = b - a;
  vec2 relative = p - a;
  return length(relative - line * clamp(dot(relative, line) / max(dot(line, line), 0.00001), 0.0, 1.0));
}

float eLine(vec2 p, vec2 a, vec2 b, float width) {
  return eSegment(p, a, b) - width;
}

float eCross(vec2 a, vec2 b) {
  return a.x * b.y - a.y * b.x;
}

float eTriangle(vec2 p, vec2 a, vec2 b, vec2 c) {
  float orientation = sign(eCross(b - a, c - a));
  float sides = min(orientation * eCross(b - a, p - a), orientation * eCross(c - b, p - b));
  sides = min(sides, orientation * eCross(a - c, p - c));
  float distance = min(eSegment(p, a, b), min(eSegment(p, b, c), eSegment(p, c, a)));
  return sides >= 0.0 ? -distance : distance;
}

float eArc(vec2 p, float radius, float halfAngle) {
  float angle = atan(abs(p.x) + 0.000001, p.y);
  if (angle <= halfAngle) return abs(length(p) - radius);
  return length(vec2(abs(p.x), p.y) - radius * vec2(sin(halfAngle), cos(halfAngle)));
}

float eFill(float distance, float aa) {
  return 1.0 - smoothstep(-aa, aa, distance);
}

vec4 ePaint(vec4 base, vec3 color, float coverage) {
  return vec4(base.rgb * (1.0 - coverage) + color * coverage, base.a + (1.0 - base.a) * coverage);
}

vec4 eSolid(float distance, vec3 color, float aa) {
  float coverage = eFill(distance, aa);
  return vec4(color * coverage, coverage);
}

vec4 eLight(vec4 base, float distance, vec3 color, float glow) {
  float halo = exp(-max(distance, 0.0) * 21.0) * glow;
  return vec4(base.rgb + color * halo, base.a);
}

float eRock(vec2 p, float seed) {
  vec2 shifted = p + vec2(eNoise(p * 4.2 + 11.0, seed), eNoise(p * 5.3 - 7.0, seed)) * 0.23 - 0.11;
  return max(abs(shifted.x) * 0.82 + abs(shifted.y + shifted.x * 0.41) * 0.63 - 0.53, abs(shifted.y) - 0.56);
}
