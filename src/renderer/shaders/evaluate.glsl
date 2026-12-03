struct SkyParameters {
  AtmosphereParameters atmosphere;
  CloudParameters clouds;
  CloudParameters highClouds;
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

vec3 evaluateSky(vec3 direction, SkyParameters sky, float time) {
  vec3 atmosphere = evaluateAtmosphere(direction, sky.atmosphere, time);
  atmosphere += evaluateSun(direction, sky.atmosphere, uPixelAngle);
  float dark = 1.0 - smoothstep(0.04, 0.5, dot(atmosphere, vec3(0.2126, 0.7152, 0.0722)));
  vec3 space = vec3(0);
  if (dark > 0.0) {
    space = dark * (evaluateNebula(direction, sky.nebula, time) +
      evaluateGas(direction, sky.gas) + evaluateGalaxy(direction, sky.galaxy));
  }
  space += evaluateStars(direction, sky.stars, atmosphere + space, uPixelAngle, time, sky.nebula.enabled && !sky.clouds.enabled);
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

  vec4 lower = evaluateClouds(direction, sky.clouds, sky.atmosphere, uCloudSteps, time);
  vec4 upper = evaluateClouds(direction, sky.highClouds, sky.atmosphere, max(10, uCloudSteps * 3 / 4), time);
  radiance = sky.highClouds.altitude < sky.clouds.altitude
    ? (radiance * lower.a + lower.rgb) * upper.a + upper.rgb
    : (radiance * upper.a + upper.rgb) * lower.a + lower.rgb;
  return compositeFog(radiance, direction, sky.fog);
}
