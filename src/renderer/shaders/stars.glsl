struct StarParameters {
  bool enabled;
  vec3 seedOffset;
  float density;
  float brightness;
  float size;
  float sparkle;
  float band;
  float twinkle;
  vec3 bandAxis;
};

vec3 evaluateStars(vec3 direction, StarParameters stars, vec3 atmosphere, float pixelAngle, float time, bool deepSpace) {
  if (!stars.enabled || stars.density <= 0.0 || stars.brightness <= 0.0 || (direction.y <= -0.055 && !deepSpace)) {
    return vec3(0);
  }

  float luminance = dot(atmosphere, vec3(0.2126, 0.7152, 0.0722));
  float visibility = (1.0 - smoothstep(0.023, 0.235, luminance)) *
    (deepSpace ? 1.0 : smoothstep(-0.055, 0.16, direction.y));
  if (visibility <= 0.0) return vec3(0);

  const float gridRadius = 43.0;
  vec3 spherePoint = direction * gridRadius + stars.seedOffset;
  vec3 firstCenter = floor(spherePoint - 0.5) + 0.5;
  float footprint = clamp(pixelAngle * gridRadius * 0.40, 0.012, 0.11);
  vec3 radiance = vec3(0);
  float bandWeight = mix(1.0, 0.21 + 0.79 * exp(-pow(dot(direction, stars.bandAxis) * 3.9, 2.0)), stars.band);
  for (int index = 0; index < 8; index++) {
    vec3 center = firstCenter + vec3(float(index & 1), float((index >> 1) & 1), float((index >> 2) & 1));
    float chance = hash31(center);
    if (chance > stars.density * 0.46 * bandWeight) continue;

    vec3 jitter = vec3(
      hash31(center + vec3(11.6, 47.8, 18.9)),
      hash31(center + vec3(34.1, 21.3, 10.1)),
      hash31(center + vec3(5.1, 61.5, 37.2))
    ) * 0.22 - 0.11;
    vec3 starPosition = center + jitter - stars.seedOffset;
    float radialDistance = length(starPosition);
    float radialFade = 1.0 - smoothstep(0.035, 0.15, abs(radialDistance - gridRadius));
    if (radialFade <= 0.0) continue;

    // The .22-cell glow, .15 radial window and .11 jitter fit within the
    // eight-center search, including when a ray crosses a grid boundary.
    vec3 angularDelta = (direction - starPosition / radialDistance) * gridRadius;
    float distanceInCells = length(angularDelta);
    if (distanceInCells >= 0.22) continue;

    float tier = pow(hash31(center + 92.4), 6.0);
    float radius = min(0.13, mix(0.026, 0.10, tier) * stars.size);
    float width = sqrt(radius * radius + footprint * footprint);
    float core = exp(-pow(distanceInCells / width, 2.0)) * (radius * radius) / (width * width);
    float halo = exp(-pow(distanceInCells / 0.114, 2.0)) * tier * 0.17;
    float edge = 1.0 - smoothstep(0.155, 0.22, distanceInCells);
    float crossLight = 0.0;
    if (stars.sparkle > 0.0 && tier > 0.62) {
      vec3 across = normalize(cross(abs(direction.y) > 0.96 ? vec3(1, 0, 0) : vec3(0, 1, 0), direction));
      vec3 vertical = cross(direction, across);
      vec2 distance = abs(vec2(dot(angularDelta, across), dot(angularDelta, vertical)));
      crossLight = exp(-min(distance.x, distance.y) * 95.0 - max(distance.x, distance.y) * 10.0) * stars.sparkle * 0.78;
    }
    float shimmer = 1.0 - stars.twinkle * 0.36 * (0.5 + 0.5 * sin(time * (1.3 + chance * 8.2) + chance * 612.0));
    float energy = (core * mix(0.27, 4.7, tier) + halo + crossLight) * radialFade * edge * shimmer;
    vec3 tint = mix(
      vec3(0.54, 0.76, 1.0),
      vec3(1.0, 0.83, 0.64),
      hash31(center + 126.7)
    );
    radiance += tint * energy;
  }
  return radiance * visibility * stars.brightness;
}
