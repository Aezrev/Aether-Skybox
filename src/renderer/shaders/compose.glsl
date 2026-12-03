in vec2 vNdc;
out vec4 skyColor;

uniform vec3 uForward;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec2 uRayScale;
uniform vec2 uRasterSize;
uniform vec2 uRasterOrigin;
uniform int uProjection;
uniform SkyParameters uSky;
uniform float uTime;
uniform float uExposure;
uniform bool uAxes;

vec3 displayColor(vec3 radiance, float exposure) {
  vec3 linear = max(vec3(0), radiance * exp2(exposure));
  float peak = max(linear.r, max(linear.g, linear.b));
  if (peak > 0.72) {
    float shoulder = 0.72 + 0.28 * (1.0 - exp(-(peak - 0.72) / 0.28));
    linear *= shoulder / peak;
  }
  vec3 low = linear * 12.92;
  vec3 high = 1.055 * pow(linear, vec3(1.0 / 2.4)) - 0.055;
  return clamp(mix(low, high, step(vec3(0.0031308), linear)), 0.0, 1.0);
}

vec3 panoramaDirection(vec2 plane) {
  float azimuth = plane.x * 3.14159265359;
  float elevation = plane.y * 1.57079632679;
  float horizontal = cos(elevation);
  return vec3(sin(azimuth) * horizontal, sin(elevation), -cos(azimuth) * horizontal);
}

bool crossDirection(vec2 plane, out vec3 direction) {
  vec2 grid = vec2((plane.x + 1.0) * 2.0, (1.0 - plane.y) * 1.5);
  ivec2 cell = ivec2(floor(grid));
  vec2 position = fract(grid) * vec2(2.0, -2.0) + vec2(-1, 1);
  int face = -1;
  if (cell.y == 1) {
    face = cell.x == 0 ? 3 : cell.x == 1 ? 0 : cell.x == 2 ? 2 : 1;
  } else if (cell.x == 1 && cell.y == 0) {
    face = 4;
    position = vec2(-position.y, position.x);
  } else if (cell.x == 1 && cell.y == 2) {
    face = 5;
    position = vec2(position.y, -position.x);
  }
  if (face < 0) return false;
  direction = normalize(AXIS_FORWARD[face] + position.x * AXIS_RIGHT[face] + position.y * AXIS_UP[face]);
  return true;
}

void main() {
  vec2 ndc = vNdc;
  if (uRasterSize.x > 0.0) {
    ndc = (gl_FragCoord.xy + uRasterOrigin) * 2.0 / uRasterSize - 1.0;
  }
  vec2 plane = ndc * uRayScale;
  vec3 direction;
  if (uProjection != 0 && any(greaterThan(abs(plane), vec2(1)))) {
    skyColor = vec4(0.067, 0.063, 0.091, 1);
    return;
  }
  if (uProjection == 1) {
    direction = panoramaDirection(plane);
  } else if (uProjection == 2) {
    if (!crossDirection(plane, direction)) {
      skyColor = vec4(0.067, 0.063, 0.091, 1);
      return;
    }
  } else {
    direction = normalize(uForward + plane.x * uRight + plane.y * uUp);
  }
  vec3 radiance = uAxes ? evaluateAxes(direction) : evaluateSky(direction, uSky, uTime);
  skyColor = vec4(displayColor(radiance, uAxes ? 0.0 : uExposure), 1.0);
}
