struct NebulaParameters {
  bool enabled;
  vec3 primaryColor;
  vec3 secondaryColor;
  vec3 seedOffset;
  vec3 axis;
  float density;
  float strength;
  float scale;
  float warp;
  float filament;
};

vec3 evaluateNebula(vec3 direction, NebulaParameters nebula, float time) {
  if (!nebula.enabled || nebula.strength <= 0.0 || nebula.density <= 0.0) return vec3(0);

  vec3 point = direction * (2.05 * nebula.scale) + nebula.seedOffset * 0.51;
  point.z += time * 0.007;
  vec3 warp = vec3(
    valueNoise(point + vec3(9.2, 1.1, 3.8)),
    valueNoise(point + vec3(2.4, 17.1, 7.6)),
    valueNoise(point + vec3(13.7, 4.5, 23.1))
  ) - 0.5;
  float planeDistance = abs(dot(direction, nebula.axis) + warp.x * nebula.warp * 0.43);
  float band = 1.0 - smoothstep(0.06, 0.54, planeDistance);
  if (band <= 0.0) return vec3(0);

  vec3 warped = point + warp * (0.25 + 2.45 * nebula.warp);
  float gas = hazeNoise(warped);
  float clumps = smoothstep(0.66 - 0.4 * nebula.density, 0.79 - 0.20 * nebula.density, gas);
  float lanes = valueNoise(warped * 1.8 + vec3(4.0, 9.5, 13.2));
  float dust = 0.34 + 0.66 * smoothstep(0.20, 0.64, lanes);
  float ridge = pow(max(0.0, 1.0 - abs(hazeNoise(warped * 2.85 + 14.3) - 0.48) * 3.6), 7.0);
  float colorMix = smoothstep(0.25, 0.72, gas * 0.72 + lanes * 0.39);
  vec3 gasColor = mix(nebula.secondaryColor, nebula.primaryColor, colorMix);
  vec3 filaments = mix(nebula.primaryColor, vec3(1.0, 0.82, 0.96), 0.32);
  return nebula.strength * band * band * clumps * (
    gasColor * dust * 0.72 + filaments * ridge * nebula.filament * (0.26 + 0.17 * band)
  );
}
