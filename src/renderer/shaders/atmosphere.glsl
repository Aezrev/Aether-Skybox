struct AtmosphereParameters {
  vec3 zenith;
  vec3 midSky;
  vec3 horizon;
  vec3 lowerSky;
  vec3 lightDirection;
  vec3 seedOffset;
  float horizonWidth;
  float haze;
  float scattering;
  bool sunEnabled;
  float sunRadius;
  float sunIntensity;
  float sunRays;
};

vec3 evaluateAtmosphere(vec3 direction, AtmosphereParameters sky, float time) {
  float elevation = direction.y;
  float bandWidth = mix(0.095, 0.61, sky.horizonWidth);
  float above = max(elevation, 0.0);
  float below = max(-elevation, 0.0);
  vec3 gradient = mix(sky.horizon, sky.midSky, smoothstep(0.0, bandWidth, above));
  gradient = mix(gradient, sky.zenith, smoothstep(bandWidth * 0.55, 0.83, above));
  gradient = mix(gradient, sky.lowerSky, smoothstep(0.0, bandWidth * 1.36, below));

  float scattering = sky.sunEnabled ? sky.scattering : 0.0;
  if (scattering <= 0.0 && sky.haze <= 0.0) return gradient;
  float alignment = sky.sunEnabled ? clamp(dot(direction, sky.lightDirection), 0.0, 1.0) : 0.0;
  float spread = max(1.0 - alignment, 0.0);
  float horizonFalloff = exp(-abs(elevation) / (bandWidth + 0.065));
  float nearLight = alignment * alignment;
  vec3 lightTint = mix(sky.horizon, vec3(1.0, 0.86, 0.63), 0.45);

  // The artistic gradient and this angular scattering lobe are independent.
  gradient *= 1.0 - scattering * horizonFalloff * (1.0 - nearLight) * 0.44;
  float broadGlow = exp(-spread * 11.0) * (0.095 + 0.13 * horizonFalloff);
  float forwardGlow = exp(-spread * 76.0) * 0.41;
  gradient += scattering * lightTint * (broadGlow + forwardGlow);

  float envelope = (1.0 - smoothstep(0.27, 0.86, above)) *
    (1.0 - smoothstep(0.12, 0.65, below));
  float haze = sky.haze * envelope;
  if (haze > 0.0) {
    // All particulate detail lives in direction space. The vertical stretch
    // creates long high-altitude streaks without a cloud layer or surface.
    float distortion = valueNoise(direction * vec3(5.2, 5.6, 5.2) + sky.seedOffset);
    vec3 field = direction * vec3(7.5, 28.0, 7.5) + sky.seedOffset;
    field.y += (distortion - 0.5) * 3.7 + dot(direction.xz, vec2(3.0, -1.7));
    field.xz += vec2(time * 0.013, 0.0);
    float particles = hazeNoise(field);
    float ribbon = smoothstep(0.40, 0.69, particles);
    float filament = smoothstep(0.53, 0.67, particles) - smoothstep(0.67, 0.79, particles);
    float shadow = ribbon * (0.82 - 0.27 * nearLight);
    vec3 sediment = mix(sky.zenith, sky.midSky, horizonFalloff * 0.47);
    gradient = mix(gradient, sediment, haze * shadow);
    vec3 glancingLight = mix(sky.midSky, lightTint, 0.64 * nearLight);
    gradient += haze * filament * glancingLight * (0.19 + 0.30 * scattering * nearLight);
    gradient += haze * (1.0 - ribbon) * horizonFalloff * lightTint * (0.035 + 0.12 * nearLight);
  }

  float innerGlow = exp(-spread * 840.0) * 0.65;
  float sourceGlow = exp(-spread * 9700.0) * 1.55;
  vec3 coreTint = mix(vec3(1.0), lightTint, 0.27);
  gradient += scattering * coreTint * (innerGlow + sourceGlow) * (1.0 - 0.26 * haze);
  return gradient;
}

vec3 evaluateSun(vec3 direction, AtmosphereParameters sky, float pixelAngle) {
  if (!sky.sunEnabled || sky.sunIntensity <= 0.0) return vec3(0);
  float separation = length(direction - sky.lightDirection);
  float radius = 2.0 * sin(sky.sunRadius * 0.5);
  float feather = max(pixelAngle * 0.45, 0.00015);
  float disk = 1.0 - smoothstep(max(0.0, radius - feather), radius + feather, separation);
  float diskLight = 0.78 + 0.22 * sqrt(max(1.0 - pow(min(separation / radius, 1.0), 2.0), 0.0));
  vec3 tint = mix(vec3(1.0, 0.75, 0.45), vec3(1.0, 0.96, 0.83), smoothstep(0.0, 0.45, sky.lightDirection.y));
  return tint * sky.sunIntensity * disk * diskLight;
}
