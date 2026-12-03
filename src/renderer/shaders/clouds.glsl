struct CloudParameters {
  bool enabled;
  int shape;
  vec3 baseColor;
  vec3 shadowColor;
  vec3 edgeColor;
  vec3 seedOffset;
  vec3 wind;
  float coverage;
  float density;
  float scale;
  float softness;
  float erosion;
  // Height of the bottom of the shell relative to the viewer. Negative for a
  // cloud sea below the viewer.
  float altitude;
  float thickness;
  float lighting;
};

const float PLANET_RADIUS = 44.0;
const int MAX_CLOUD_STEPS = 72;
const int MAX_CLOUD_LAYERS = 4;
// Rays toward the horizon cross a shell for a long way. Marching only the
// nearest part keeps detail sharp; aerial perspective hides the cutoff.
const float MAX_CLOUD_SPAN = 9.0;
const float AERIAL_DENSITY = 0.05;

// Distances along a ray from the viewer to where it enters and leaves a
// spherical shell. x < 0 means the ray misses the shell.
vec2 shellSpan(vec3 direction, float bottom, float top) {
  float projection = PLANET_RADIUS * direction.y;
  float topDisc = projection * projection + top * (2.0 * PLANET_RADIUS + top);
  if (bottom >= 0.0) {
    float bottomDisc = projection * projection + bottom * (2.0 * PLANET_RADIUS + bottom);
    return vec2(sqrt(bottomDisc) - projection, sqrt(topDisc) - projection);
  }
  // The viewer is above the shell and looks down onto its top.
  if (direction.y >= 0.0 || topDisc < 0.0) return vec2(-1.0);
  float entry = -projection - sqrt(topDisc);
  float bottomDisc = projection * projection + bottom * (2.0 * PLANET_RADIUS + bottom);
  float exit = bottomDisc >= 0.0 ? -projection - sqrt(bottomDisc) : -projection + sqrt(topDisc);
  return vec2(entry, exit);
}

vec3 cloudCoordinate(vec3 position, CloudParameters cloud) {
  vec3 field = position * (0.78 * cloud.scale);
  if (cloud.shape == 1) {
    field = vec3(field.x * 0.49 + field.z * 0.29, field.y * 1.75, field.z * 1.83);
  } else if (cloud.shape == 2) {
    field *= vec3(0.66, 0.93, 0.66);
  } else if (cloud.shape == 3) {
    field *= vec3(1.05, 0.82, 1.05);
  } else if (cloud.shape == 4) {
    field *= vec3(0.61, 2.58, 0.61);
  }
  return field + cloud.seedOffset;
}

// Large rounded forms: two octaves of smooth noise.
float cloudBody(vec3 point) {
  return 0.66 * valueNoise(point) + 0.34 * valueNoise(point * 2.03 + vec3(9.4, 17.8, 4.3));
}

// Cauliflower detail: folded noise is bright on rounded lumps and dark in the
// creases between them.
float cloudBillows(vec3 point) {
  float first = 1.0 - abs(valueNoise(point) * 2.0 - 1.0);
  float second = 1.0 - abs(valueNoise(point * 2.17 + vec3(3.1, 7.7, 1.9)) * 2.0 - 1.0);
  return first * 0.62 + second * 0.38;
}

// Vertical density profile of each shape, from the base (0) to the top (1).
float cloudProfile(float height, int shape) {
  if (shape == 1) return smoothstep(0.0, 0.3, height) * (1.0 - smoothstep(0.45, 0.9, height));
  if (shape == 3) {
    // Towering clouds: flat bases, a narrow column and a wider anvil.
    return smoothstep(0.0, 0.1, height) * (1.0 - smoothstep(0.85, 1.0, height));
  }
  if (shape == 4) return smoothstep(0.0, 0.18, height) * (1.0 - smoothstep(0.35, 0.75, height));
  return smoothstep(0.0, 0.08, height) * (1.0 - smoothstep(0.5, 1.0, height));
}

// Height-dependent rounding: tops shrink so that clouds form domes.
float cloudTaper(float height, int shape) {
  // Towers narrow steadily, so they rise as stacked domes rather than columns.
  if (shape == 3) return 0.21 * pow(height, 1.15) + 0.05 * (1.0 - smoothstep(0.0, 0.15, height));
  if (shape == 1 || shape == 4) return 0.0;
  // Narrow from the base upward and round the bottom edge, so cloud sides
  // curve instead of standing as vertical walls.
  return 0.17 * pow(height, 1.2) + 0.05 * (1.0 - smoothstep(0.0, 0.18, height));
}

float cloudCoverageThreshold(CloudParameters cloud) {
  float threshold = mix(0.78, 0.24, cloud.coverage);
  if (cloud.shape == 1) threshold += 0.035;
  if (cloud.shape == 2) threshold -= 0.03;
  return threshold;
}

// Density without fine detail, for light samples and empty-space skipping.
float cloudCoarse(vec3 field, float height, float threshold, CloudParameters cloud) {
  float profile = cloudProfile(height, cloud.shape);
  if (profile <= 0.0) return 0.0;
  float body = cloudBody(field);
  // Steeper than the raw noise, so cloud edges are defined rather than misty.
  return (body - threshold - cloudTaper(height, cloud.shape)) * 1.7 * profile;
}

float cloudDensity(vec3 field, float coarse, float detailWeight, CloudParameters cloud) {
  // The coarse field already includes a margin, so billows can carve rounded
  // lumps into the edges. Detail only removes cloud; it never adds any to
  // clear air, which would speckle the sky.
  float signal = coarse - 0.05;
  if (detailWeight > 0.0 && coarse > 0.0) {
    float billows = cloudBillows(field * 6.3 + vec3(7.5, 3.4, 21.3));
    float fine = valueNoise(field * 17.0 + vec3(1.3, 9.1, 4.4));
    float edge = 1.0 - smoothstep(0.0, 0.35, coarse);
    float carve = (1.0 - billows) * 0.8 + (1.0 - fine) * 0.2;
    signal -= carve * mix(0.06, 0.3, cloud.erosion) * detailWeight * (0.3 + 0.7 * edge);
  }
  if (signal <= 0.0) return 0.0;
  return smoothstep(0.0, mix(0.025, 0.15, cloud.softness), signal);
}

// Henyey-Greenstein phase function, normalized so isotropic scattering is 1.
float cloudPhase(float cosine, float g) {
  float g2 = g * g;
  return (1.0 - g2) / pow(1.0 + g2 - 2.0 * g * cosine, 1.5);
}

vec4 evaluateClouds(vec3 direction, CloudParameters cloud, AtmosphereParameters atmosphere, int steps, float time) {
  if (!cloud.enabled || cloud.coverage <= 0.0 || cloud.density <= 0.0) return vec4(0, 0, 0, 1);
  bool below = cloud.altitude < 0.0;
  if (!below && direction.y <= -0.036) return vec4(0, 0, 0, 1);

  vec2 span = shellSpan(direction, cloud.altitude, cloud.altitude + cloud.thickness);
  if (span.x < 0.0) return vec4(0, 0, 0, 1);
  span.y = min(span.y, span.x + MAX_CLOUD_SPAN);
  // Thick layers need more samples to avoid slicing.
  steps = min(MAX_CLOUD_STEPS, int(float(steps) * clamp(sqrt(cloud.thickness / 1.3), 1.0, 1.6)));
  float stepLength = (span.y - span.x) / float(steps);
  float horizonFade = below
    ? smoothstep(0.0, 0.05, -direction.y - 0.02)
    : smoothstep(-0.036, 0.085, direction.y);
  float detailWeight = 1.0 - smoothstep(0.12, 0.45, stepLength * cloud.scale);
  // A continuous offset in world-direction space breaks up aligned samples.
  // It is independent of viewport pixels and cubemap face orientation.
  // A high-frequency hash turns slicing bands into fine grain.
  float sampleOffset = hash31(floor(direction * 4096.0) + cloud.seedOffset);
  float threshold = cloudCoverageThreshold(cloud);

  vec3 viewer = vec3(0, PLANET_RADIUS, 0);
  vec3 light = atmosphere.lightDirection;
  float sunHeight = clamp(light.y * 4.0 + 0.4, 0.0, 1.0);
  float cosine = dot(direction, light);
  // Forward scattering makes edges near the sun glow; a weak backward lobe
  // keeps the far side of the sky from going flat.
  float phase = mix(cloudPhase(cosine, -0.15), cloudPhase(cosine, 0.72), 0.55);
  float extinctionScale = cloud.density * (cloud.shape == 2 ? 7.4 : 5.4);
  // Ambient light: sky from above, horizon glow from below.
  vec3 skyAbove = mix(atmosphere.zenith, atmosphere.midSky, 0.5);
  vec3 skyBelow = mix(atmosphere.horizon, atmosphere.lowerSky, 0.35);
  vec3 haze = mix(atmosphere.horizon, atmosphere.midSky, 0.25);

  vec3 color = vec3(0);
  float transmission = 1.0;
  for (int index = 0; index < MAX_CLOUD_STEPS; index++) {
    if (index >= steps || transmission < 0.003) break;
    float distance = span.x + (float(index) + sampleOffset) * stepLength;
    vec3 position = direction * distance;
    float height = clamp((length(viewer + position) - PLANET_RADIUS - cloud.altitude) / cloud.thickness, 0.0, 1.0);
    vec3 field = cloudCoordinate(position - cloud.wind * time, cloud);
    float coarse = cloudCoarse(field, height, threshold, cloud);
    if (coarse <= 0.0) continue;
    float density = cloudDensity(field, coarse, detailWeight, cloud);
    if (density <= 0.00005) continue;

    // March toward the light through the coarse field.
    // The first, short sample includes the billows, so lumps shade each other.
    vec3 nearPosition = position + light * (cloud.thickness * 0.035);
    vec3 nearField = cloudCoordinate(nearPosition - cloud.wind * time, cloud);
    float nearHeight = clamp((length(viewer + nearPosition) - PLANET_RADIUS - cloud.altitude) / cloud.thickness, 0.0, 1.0);
    float nearCoarse = cloudCoarse(nearField, nearHeight, threshold, cloud);
    float opticalDepth = nearCoarse > 0.0
      ? cloudDensity(nearField, nearCoarse, detailWeight, cloud) * cloud.thickness * 0.06
      : 0.0;
    for (int sampleIndex = 1; sampleIndex <= 3; sampleIndex++) {
      float reach = cloud.thickness * (0.07 * float(sampleIndex * sampleIndex));
      vec3 samplePosition = position + light * reach;
      float sampleHeight = clamp((length(viewer + samplePosition) - PLANET_RADIUS - cloud.altitude) / cloud.thickness, 0.0, 1.0);
      vec3 sampleField = cloudCoordinate(samplePosition - cloud.wind * time, cloud);
      opticalDepth += max(0.0, cloudCoarse(sampleField, sampleHeight, threshold, cloud)) * reach;
    }
    float lightDepth = opticalDepth * extinctionScale * 4.2;
    // Beer's law with a softer second term approximates light scattered many times.
    float direct = exp(-lightDepth) + 0.32 * exp(-lightDepth * 0.25);
    // Dense interiors look darker when seen toward the light (the powder effect).
    float powder = 1.0 - 0.55 * exp(-density * 6.0);
    float sunlight = direct * powder * phase * sunHeight;

    float lit = clamp(sunlight, 0.0, 1.6);
    vec3 ambient = mix(mix(cloud.shadowColor, skyBelow, 0.18),
      mix(cloud.shadowColor, skyAbove, 0.25) * 0.75 + cloud.baseColor * 0.25, height * height);
    vec3 scattering = mix(ambient, cloud.baseColor, clamp(lit, 0.0, 1.0) * cloud.lighting + (1.0 - cloud.lighting) * 0.55);
    // Thin, lit edges catch the sun: the silver lining.
    float edge = (1.0 - smoothstep(0.04, 0.55, density)) * direct;
    scattering += cloud.edgeColor * (edge * (0.25 + 0.7 * min(max(phase - 1.0, 0.0), 4.0)) + max(lit - 1.0, 0.0)) * cloud.lighting;

    // Aerial perspective: distant cloud fades toward the horizon haze.
    scattering = mix(scattering, haze, (1.0 - exp(-distance * AERIAL_DENSITY)) * 0.6);
    float opacity = 1.0 - exp(-density * extinctionScale * stepLength);
    color += scattering * transmission * opacity;
    transmission *= 1.0 - opacity;
  }
  // Fade the integrated layer through horizon haze. Scaling each density
  // would leave long, grazing rays almost opaque until close to the cutoff.
  return vec4(color * horizonFade, mix(1.0, transmission, horizonFade));
}

// Cheap coverage of the lowest enabled layer toward a direction, for sun rays.
float cloudShadowAlong(vec3 direction, CloudParameters cloud, float time) {
  if (!cloud.enabled || cloud.altitude < 0.0 || direction.y <= 0.0) return 0.0;
  vec2 span = shellSpan(direction, cloud.altitude, cloud.altitude + cloud.thickness);
  vec3 position = direction * mix(span.x, span.y, 0.35);
  vec3 field = cloudCoordinate(position - cloud.wind * time, cloud);
  float coarse = cloudBody(field) - cloudCoverageThreshold(cloud);
  return smoothstep(-0.04, 0.08, coarse) * min(1.0, cloud.density * 1.6);
}
