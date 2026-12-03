struct BodyParameters {
  bool enabled;
  vec3 color;
  vec3 forward;
  vec3 right;
  vec3 up;
  vec3 seedOffset;
  float radius;
  float phase;
  float glow;
  float textureScale;
  bool planet;
  bool rings;
  float ringTilt;
};

float craterRelief(vec3 point) {
  vec3 cell = floor(point);
  vec3 shift = vec3(hash31(cell + 17.7), hash31(cell + 39.4), hash31(cell + 77.3));
  vec3 center = 0.5 + (shift - 0.5) * 0.20;
  float radial = length(fract(point) - center);
  float radius = mix(0.14, 0.32, hash31(cell + 14.5));
  float basin = 1.0 - smoothstep(radius * 0.62, radius, radial);
  float rim = smoothstep(radius * 0.72, radius * 0.97, radial) *
    (1.0 - smoothstep(radius * 0.97, radius * 1.15, radial));
  return rim * 0.22 - basin * 0.29;
}

vec3 moonSurface(vec3 normal, BodyParameters moon) {
  vec3 surface = normal * moon.textureScale + moon.seedOffset * 0.15;
  float continents = valueNoise(surface * 3.8) * 0.68 + valueNoise(surface * 9.1 + 8.0) * 0.32;
  float maria = smoothstep(0.39, 0.70, continents);
  float grain = valueNoise(surface * 38.0 + 29.6) - 0.5;
  float largeCraters = craterRelief(surface * 5.8 + 24.9);
  float smallCraters = craterRelief(surface * 14.7 + 7.3);
  float albedo = clamp(0.89 - maria * 0.46 + grain * 0.15 + largeCraters + smallCraters * 0.55, 0.25, 1.12);
  if (moon.planet) {
    float bands = sin(normal.y * (27.0 * moon.textureScale) + continents * 2.9 + grain * 0.31);
    albedo = clamp(0.63 + bands * 0.19 + continents * 0.33 + grain * 0.10, 0.32, 1.15);
  }

  // The illuminated fraction parameter maps to front/back light direction.
  float towardsViewer = moon.phase * 2.0 - 1.0;
  float sideLight = sqrt(max(1.0 - towardsViewer * towardsViewer, 0.0));
  vec3 light = normalize(vec3(-0.93 * sideLight, 0.37 * sideLight, towardsViewer));
  float lambert = max(dot(normal, light), 0.0);
  float litSurface = smoothstep(0.0, 0.11, lambert) * (0.28 + 0.93 * pow(lambert, 0.58));
  float limb = mix(0.61, 1.0, pow(normal.z, 0.55));
  return moon.color * albedo * limb * (0.032 + litSurface);
}

vec3 compositeBody(vec3 background, vec3 direction, BodyParameters moon, float pixelAngle) {
  if (!moon.enabled) return background;
  float alignment = dot(direction, moon.forward);
  float feather = clamp(pixelAngle * 0.38, 0.0001, moon.radius * 0.4);
  const float haloLimit = 0.115;
  float ringAngle = moon.rings ? atan(tan(moon.radius) * 2.35) : 0.0;
  if (alignment <= cos(max(moon.radius + haloLimit, ringAngle) + feather)) return background;

  float angle = acos(clamp(alignment, -1.0, 1.0));
  float fromLimb = max(0.0, angle - moon.radius);
  float falloff = exp(-fromLimb * 55.0) * (1.0 - smoothstep(0.065, haloLimit, fromLimb));
  vec3 withHalo = background + moon.color * moon.glow * falloff * 0.23;
  vec2 tangential = vec2(dot(direction, moon.right), dot(direction, moon.up));
  vec2 ringPosition = tangential / max(0.001, alignment * tan(moon.radius));
  float ringOpacity = 0.0;
  vec3 ringTint = vec3(0);
  bool nearRing = false;
  if (moon.rings) {
    float flatness = max(0.065, abs(sin(moon.ringTilt)));
    float radial = length(ringPosition / vec2(1.0, flatness));
    float ringFeather = clamp(pixelAngle / max(0.001, moon.radius * flatness), 0.008, 0.13);
    float inner = smoothstep(1.2 - ringFeather, 1.2 + ringFeather, radial);
    float outer = 1.0 - smoothstep(2.22 - ringFeather, 2.22 + ringFeather, radial);
    float gap = exp(-pow((radial - 1.73) * 31.0, 2.0));
    float striation = 0.60 + 0.16 * sin(radial * 82.0) + 0.21 * sin(radial * 26.0 + 1.1);
    ringOpacity = inner * outer * (1.0 - gap * 0.92) * striation;
    ringTint = mix(moon.color, vec3(1.0, 0.80, 0.60), 0.34) * (0.47 + 0.53 * moon.phase);
    nearRing = ringPosition.y * (moon.ringTilt < 0.0 ? -1.0 : 1.0) < 0.0;
    if (!nearRing) withHalo = mix(withHalo, ringTint, ringOpacity);
  }

  float disk = 1.0 - smoothstep(moon.radius - feather, moon.radius + feather, angle);
  if (disk > 0.0) {
    vec2 projected = tangential / sin(moon.radius);
    projected /= max(1.0, length(projected));
    vec3 normal = vec3(projected, sqrt(max(0.0, 1.0 - dot(projected, projected))));
    withHalo = mix(withHalo, moonSurface(normal, moon), disk);
  }
  return nearRing ? mix(withHalo, ringTint, ringOpacity) : withHalo;
}
