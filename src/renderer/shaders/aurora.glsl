struct AuroraParameters {
  bool enabled;
  vec3 baseColor;
  vec3 tipColor;
  vec3 forward;
  vec3 right;
  float strength;
  float height;
  float width;
  float ripple;
  float speed;
  float shift;
};

vec3 evaluateAurora(vec3 direction, AuroraParameters aurora, float time) {
  if (!aurora.enabled || aurora.strength <= 0.0 || direction.y <= 0.025) return vec3(0);
  float facing = dot(direction, aurora.forward);
  float sideways = dot(direction, aurora.right);
  float span = smoothstep(0.04, 0.62, facing);
  if (span <= 0.0) return vec3(0);

  float motion = time * aurora.speed * 0.45;
  float wave = 0.018 + aurora.ripple * 0.11;
  float curve = 0.25 + 0.18 * sideways + wave * sin(sideways * 8.6 + aurora.shift + motion);
  curve += wave * 0.39 * sin(sideways * 22.0 - aurora.shift + motion * 0.57);
  float height = max(aurora.height, 0.01);
  float width = mix(0.018, 0.13, aurora.width);
  vec3 light = vec3(0);
  for (int ribbon = 0; ribbon < 3; ribbon++) {
    float offset = float(ribbon);
    float base = curve + (offset - 1.0) * 0.086;
    float fold = sin(sideways * 14.0 + offset * 1.83 + aurora.shift) * width * 0.6;
    float vertical = (direction.y - base - fold) / height;
    float low = smoothstep(-width / height, 0.06, vertical);
    float high = 1.0 - smoothstep(0.15, 0.95 - offset * 0.09, vertical);
    float rib = valueNoise(vec3(sideways * 47.0 + offset * 5.3, direction.y * 1.7, aurora.shift + motion));
    float brightness = (0.29 + rib * 0.71) * (0.52 + 0.48 * sin(sideways * (22.0 + offset * 5.0) + motion + offset));
    float edgeLight = exp(-abs(vertical - 0.09) / (0.095 + aurora.width * 0.17));
    vec3 tint = mix(aurora.baseColor, aurora.tipColor, smoothstep(0.04, 0.8, vertical));
    light += tint * low * high * brightness * (0.28 + 0.74 * edgeLight) * (1.0 - offset * 0.19);
  }
  return light * aurora.strength * span * smoothstep(0.025, 0.125, direction.y);
}
