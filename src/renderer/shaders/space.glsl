struct GasParameters {
  bool enabled;
  vec3 color;
  vec3 seedOffset;
  vec3 forward;
  float density;
  float glow;
  float scale;
};

vec3 evaluateGas(vec3 direction, GasParameters gas) {
  if (!gas.enabled || gas.density <= 0.0 || gas.glow <= 0.0) return vec3(0);
  float envelope = smoothstep(-0.15, 0.93, dot(direction, gas.forward));
  if (envelope <= 0.0) return vec3(0);

  // Integrate three depths in a common seed-defined volume for every world ray.
  vec3 ray = direction * (2.9 * gas.scale);
  vec3 origin = gas.seedOffset * 0.67;
  float opticalDepth = 0.0;
  for (int slice = 0; slice < 3; slice++) {
    float depth = 1.0 + float(slice) * 0.22;
    vec3 point = origin + ray * depth;
    float billow = valueNoise(point);
    float detail = valueNoise(point * 2.43 + vec3(3.2, 8.6, 6.1));
    float field = billow * 0.80 + detail * 0.20;
    opticalDepth += smoothstep(0.55 - 0.30 * gas.density, 0.86 - 0.19 * gas.density, field);
  }
  float emission = 1.0 - exp(-opticalDepth * gas.density * envelope * 0.73);
  return gas.color * gas.glow * emission;
}

struct DustParameters {
  bool enabled;
  vec3 color;
  vec3 seedOffset;
  vec3 axis;
  float density;
  float width;
  float scale;
};

vec3 compositeDust(vec3 space, vec3 direction, DustParameters dust, float visibility) {
  if (!dust.enabled || dust.density <= 0.0 || visibility <= 0.0) return space;
  float distance = abs(dot(direction, dust.axis));
  float envelope = 1.0 - smoothstep(dust.width * 0.22, dust.width, distance);
  if (envelope <= 0.0) return space;

  vec3 point = direction * (4.0 * dust.scale) + dust.seedOffset;
  float eddy = valueNoise(point * 0.44);
  point += dust.axis * (eddy - 0.5) * 3.6;
  point += dust.axis * dot(point, dust.axis) * 1.8;
  float grains = 0.69 * valueNoise(point) + 0.31 * valueNoise(point * 2.84);
  float lanes = smoothstep(0.26, 0.72, grains);
  float transmittance = exp(-dust.density * envelope * (0.25 + 2.1 * lanes));
  return mix(space, dust.color * (0.16 + 0.34 * eddy), visibility * (1.0 - transmittance));
}

struct FogParameters {
  bool enabled;
  vec3 color;
  vec3 seedOffset;
  float density;
  float height;
  float turbulence;
};

vec3 compositeFog(vec3 radiance, vec3 direction, FogParameters fog) {
  if (!fog.enabled || fog.density <= 0.0) return radiance;
  float vertical = direction.y / fog.height;
  float falloff = exp(-vertical * vertical * 2.1) * (1.0 - smoothstep(1.0, 1.7, abs(vertical)));
  if (falloff <= 0.0) return radiance;

  vec3 point = direction * vec3(9.0, 29.0, 9.0) + fog.seedOffset;
  float variations = 0.7 * valueNoise(point) + 0.3 * valueNoise(point * 2.1);
  float thickness = mix(1.0, 0.28 + 1.44 * variations, fog.turbulence);
  float transmittance = exp(-2.2 * fog.density * falloff * thickness);
  return mix(fog.color, radiance, transmittance);
}

struct GalaxyParameters {
  bool enabled;
  int profile;
  vec3 coreColor;
  vec3 armColor;
  vec3 seedOffset;
  vec3 forward;
  vec3 right;
  vec3 up;
  float brightness;
  float radiusScale;
  float minAlignment;
  float inclination;
  float arms;
};

vec3 evaluateGalaxy(vec3 direction, GalaxyParameters galaxy) {
  if (!galaxy.enabled || galaxy.brightness <= 0.0) return vec3(0);
  float alignment = dot(direction, galaxy.forward);
  if (alignment <= galaxy.minAlignment) return vec3(0);
  vec2 disk = vec2(dot(direction, galaxy.right), dot(direction, galaxy.up) * galaxy.inclination);
  disk *= galaxy.radiusScale / alignment;
  float radius = length(disk);
  float edge = 1.0 - smoothstep(0.70, 1.24, radius);
  if (edge <= 0.0) return vec3(0);

  vec3 point = vec3(disk * 9.0, 0.0) + galaxy.seedOffset;
  float knots = valueNoise(point);
  float detail = valueNoise(point * 3.18 + 1.7);
  float nucleus = exp(-radius * radius * 78.0) * 0.85;
  float halo = exp(-radius * 4.1) * 0.36;
  float diskLight = exp(-radius * 2.6) * (0.21 + 0.20 * knots);
  float streaks = 0.0;
  if (galaxy.profile <= 1) {
    float theta = radius > 0.004 ? atan(disk.y, disk.x) : 0.0;
    float armCount = galaxy.profile == 1 ? 2.0 : galaxy.arms;
    float winding = (galaxy.profile == 1 ? 3.8 : 2.7) * log(radius + 0.20);
    float phase = galaxy.profile == 1 ? -3.8 * log(0.49) : galaxy.seedOffset.x * 0.1;
    float ridge = 0.5 + 0.5 * cos(armCount * (theta - winding - phase + (knots - 0.5) * 0.18));
    float arms = pow(ridge, 5.3) * smoothstep(0.07, 0.29, radius);
    streaks = arms * exp(-radius * 1.04) * (0.31 + 1.03 * knots) * (0.48 + 0.83 * detail);
    diskLight *= 0.55;
    if (galaxy.profile == 1) {
      vec2 bar = disk * vec2(3.3, 14.0);
      halo += exp(-dot(bar, bar)) * 0.32;
    }
  } else {
    halo *= 1.22;
  }
  return edge * galaxy.brightness * (galaxy.coreColor * (nucleus + halo) + galaxy.armColor * (diskLight + streaks));
}
