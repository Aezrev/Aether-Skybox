struct SkyParameters {
  AtmosphereParameters atmosphere;
  // Enabled cloud layers ordered from farthest to nearest along any ray.
  CloudParameters cloudLayers[MAX_CLOUD_LAYERS];
  int cloudCount;
  StarParameters stars;
  BodyParameters bodies[4];
  NebulaParameters nebula;
  GasParameters gas;
  DustParameters dust;
  FogParameters fog;
  GalaxyParameters galaxy;
  AuroraParameters aurora;
};

uniform int uCloudSteps;
uniform float uPixelAngle;

// Crepuscular rays: radial streaks around the sun that shine through gaps in
// the nearest cloud layer and fade with angular distance from the sun.
vec3 evaluateSunRays(vec3 direction, SkyParameters sky, float time, float cloudTransmission) {
  AtmosphereParameters a = sky.atmosphere;
  if (!a.sunEnabled || a.sunRays <= 0.0 || a.lightDirection.y < -0.08) return vec3(0);
  vec3 light = a.lightDirection;
  float alignment = dot(direction, light);
  if (alignment < 0.2) return vec3(0);
  // Angle around the sun, measured in a basis perpendicular to it.
  vec3 side = normalize(abs(light.y) < 0.95 ? cross(light, vec3(0, 1, 0)) : cross(light, vec3(1, 0, 0)));
  vec3 lift = cross(side, light);
  float around = atan(dot(direction, lift), dot(direction, side));
  float streaks = valueNoise(vec3(cos(around), sin(around), 0.0) * 9.0 + a.seedOffset) *
    valueNoise(vec3(cos(around), sin(around), 1.7) * 23.0 + a.seedOffset);
  streaks = smoothstep(0.12, 0.62, streaks);
  // Sample the nearest cloud layer between this direction and the sun. Rays
  // appear where that path is partly blocked: in gaps beside cloud edges.
  float shadow = 0.0;
  if (sky.cloudCount > 0) {
    CloudParameters nearest = sky.cloudLayers[sky.cloudCount - 1];
    for (int i = 1; i <= 3; i++) {
      vec3 toward = normalize(mix(direction, light, float(i) * 0.25));
      shadow += cloudShadowAlong(toward, nearest, time);
    }
    shadow /= 3.0;
  }
  float gaps = mix(0.35, 1.0, smoothstep(0.1, 0.6, shadow));
  // Rays show in open air and fade over the clouds they shine past.
  float air = mix(0.25, 1.0, cloudTransmission);
  float falloff = pow(max(alignment, 0.0), 4.0) * (0.35 + 0.65 * smoothstep(-0.08, 0.2, light.y));
  vec3 tint = mix(a.horizon, vec3(1.0, 0.9, 0.68), 0.6);
  return tint * a.sunRays * streaks * gaps * air * falloff * 0.3;
}

vec3 evaluateSky(vec3 direction, SkyParameters sky, float time) {
  vec3 atmosphere = evaluateAtmosphere(direction, sky.atmosphere, time);
  atmosphere += evaluateSun(direction, sky.atmosphere, uPixelAngle);
  float dark = 1.0 - smoothstep(0.04, 0.5, dot(atmosphere, vec3(0.2126, 0.7152, 0.0722)));
  vec3 space = vec3(0);
  if (dark > 0.0) {
    space = dark * (evaluateNebula(direction, sky.nebula, time) +
      evaluateGas(direction, sky.gas) + evaluateGalaxy(direction, sky.galaxy));
  }
  space += evaluateStars(direction, sky.stars, atmosphere + space, uPixelAngle, time, sky.nebula.enabled && sky.cloudCount == 0);
  vec3 radiance = atmosphere + compositeDust(space, direction, sky.dust, dark);
  #ifdef AETHER_SCENE_ELEMENTS
    ElementLayers elements = drawElements(direction, uPixelAngle, time);
    radiance = radiance * (1.0 - elements.celestial.a) + elements.celestial.rgb;
  #endif
  for (int body = 0; body < 4; body++) {
    radiance = compositeBody(radiance, direction, sky.bodies[body], uPixelAngle);
  }
  radiance += evaluateAurora(direction, sky.aurora, time) * dark;
  #ifdef AETHER_SCENE_ELEMENTS
    radiance = radiance * (1.0 - elements.scenery.a) + elements.scenery.rgb;
  #endif

  float cloudTransmission = 1.0;
  for (int layer = 0; layer < MAX_CLOUD_LAYERS; layer++) {
    if (layer >= sky.cloudCount) break;
    vec4 cloud = evaluateClouds(direction, sky.cloudLayers[layer], sky.atmosphere, uCloudSteps, time);
    radiance = radiance * cloud.a + cloud.rgb;
    cloudTransmission *= cloud.a;
  }
  radiance += evaluateSunRays(direction, sky, time, cloudTransmission);
  return compositeFog(radiance, direction, sky.fog);
}
