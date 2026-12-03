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
  float altitude;
  float thickness;
  float lighting;
};

const float PLANET_RADIUS = 44.0;
const int MAX_CLOUD_STEPS = 72;

float shellDistance(float vertical, float height) {
  float projection = PLANET_RADIUS * vertical;
  float radiusChange = height * (2.0 * PLANET_RADIUS + height);
  return sqrt(projection * projection + radiusChange) - projection;
}

vec3 cloudCoordinate(vec3 position, CloudParameters cloud) {
  vec3 field = position * (0.78 * cloud.scale);
  if (cloud.shape == 1) {
    field = vec3(field.x * 0.49 + field.z * 0.29, field.y * 1.75, field.z * 1.83);
  } else if (cloud.shape == 2) {
    field *= vec3(0.66, 0.93, 0.66);
  } else if (cloud.shape == 3) {
    field *= vec3(1.28, 0.49, 1.28);
  } else if (cloud.shape == 4) {
    field *= vec3(0.61, 2.58, 0.61);
  }
  return field + cloud.seedOffset;
}

float cloudBody(vec3 point) {
  return 0.68 * valueNoise(point) + 0.32 * valueNoise(point * 2.12 + vec3(9.4, 17.8, 4.3));
}

float cloudPockets(vec3 point) {
  vec3 cell = floor(point);
  vec3 jitter = vec3(hash31(cell + 17.1), hash31(cell + 61.9), hash31(cell + 41.3));
  vec3 center = 0.5 + (jitter - 0.5) * 0.24;
  float distance = length(fract(point) - center);
  return 1.0 - smoothstep(0.16, 0.36, distance);
}

float cloudExtinction(vec3 point, float body, float height, float threshold, float detailWeight, CloudParameters cloud) {
  float profile = smoothstep(0.0, 0.20, height) * (1.0 - smoothstep(0.54, 1.0, height));
  if (profile <= 0.0 || body < threshold - 0.05) return 0.0;

  float signal = body - threshold;
  if (detailWeight > 0.0) {
    float detail = valueNoise(point * 4.47 + vec3(7.5, 3.4, 21.3));
    signal += (detail - 0.5) * (0.10 * detailWeight);
  }
  if (signal <= 0.0) return 0.0;

  // Carve small rounded pockets in the surface. The interior needs no extra samples.
  if (signal < 0.23 && cloud.erosion * detailWeight > 0.0) {
    vec3 warp = vec3(18.9 + body * 2.8, 29.3 + signal * 2.1, 5.2 - body * 1.7);
    float pockets = cloudPockets(point * 11.6 + warp);
    signal -= pockets * cloud.erosion * detailWeight * 0.115 * (1.0 - smoothstep(0.06, 0.23, signal));
  }
  return smoothstep(0.0, mix(0.037, 0.19, cloud.softness), signal) * profile;
}

vec4 evaluateClouds(vec3 direction, CloudParameters cloud, AtmosphereParameters atmosphere, int steps, float time) {
  if (!cloud.enabled || cloud.coverage <= 0.0 || cloud.density <= 0.0 || direction.y <= -0.036) {
    return vec4(0, 0, 0, 1);
  }

  float entry = shellDistance(direction.y, cloud.altitude);
  float exitDistance = shellDistance(direction.y, cloud.altitude + cloud.thickness);
  float stepLength = (exitDistance - entry) / float(steps);
  float horizonFade = smoothstep(-0.036, 0.085, direction.y);
  float detailWeight = 1.0 - smoothstep(0.055, 0.22, stepLength * cloud.scale);
  // A continuous offset in world-direction space breaks up aligned samples.
  // It is independent of viewport pixels and cubemap face orientation.
  float sampleOffset = mix(0.12, 0.88, valueNoise(direction * 168.0 + cloud.seedOffset * 0.43));
  float threshold = mix(0.79, 0.26, cloud.coverage);
  if (cloud.shape == 1) threshold += 0.035;
  if (cloud.shape == 2) threshold -= 0.027;

  vec3 groundOrigin = vec3(0, PLANET_RADIUS, 0);
  vec3 light = atmosphere.lightDirection;
  vec3 lightStep = cloudCoordinate(light * 0.34, cloud) - cloud.seedOffset;
  float backlight = pow(max(dot(direction, light), 0.0), 9.0);
  vec3 color = vec3(0);
  float transmission = 1.0;
  for (int index = 0; index < MAX_CLOUD_STEPS; index++) {
    if (index >= steps || transmission < 0.002) break;
    float distance = entry + (float(index) + sampleOffset) * stepLength;
    vec3 position = direction * distance;
    float height = clamp((length(groundOrigin + position) - PLANET_RADIUS - cloud.altitude) / cloud.thickness, 0.0, 1.0);
    vec3 field = cloudCoordinate(position - cloud.wind * time, cloud);
    float body = cloudBody(field);
    float localThreshold = threshold + (1.0 - smoothstep(0.03, 0.5, height)) * 0.033 +
      smoothstep(0.53, 1.0, height) * 0.075;
    float density = cloudExtinction(field, body, height, localThreshold, detailWeight, cloud);
    if (density <= 0.00005) continue;

    float towardsLight = cloudBody(field + lightStep);
    float sunFacing = clamp(0.5 + (body - towardsLight) * 5.2, 0.0, 1.0);
    float lightDepth = max(0.0, towardsLight - localThreshold);
    if (cloud.shape >= 3) {
      float upperLight = valueNoise(field + lightStep * 2.55);
      lightDepth += max(0.0, upperLight - localThreshold) * 0.43;
    }
    float lightAttenuation = exp(-lightDepth * 3.1);
    float sunlight = clamp(0.12 + height * 0.35 + (0.16 + 0.51 * sunFacing) * lightAttenuation, 0.05, 0.98);
    float shade = mix(0.61, sunlight, cloud.lighting);
    vec3 scattering = mix(cloud.shadowColor, cloud.baseColor, shade);
    float edge = (1.0 - smoothstep(0.05, 0.63, density)) * (0.20 + 0.80 * sunFacing);
    float silverLining = edge * (0.115 + 1.11 * backlight) * cloud.lighting;
    scattering += cloud.edgeColor * silverLining;

    float extinction = density * cloud.density * (cloud.shape == 2 ? 7.4 : 5.4);
    float opacity = 1.0 - exp(-extinction * stepLength);
    color += scattering * transmission * opacity;
    transmission *= 1.0 - opacity;
  }
  // Fade the integrated layer through horizon haze. Scaling each density
  // would leave long, grazing rays almost opaque until close to the cutoff.
  return vec4(color * horizonFade, mix(1.0, transmission, horizonFade));
}
