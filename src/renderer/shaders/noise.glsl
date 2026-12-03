float hash31(vec3 point) {
  point = fract(point * vec3(0.1031, 0.1030, 0.0973));
  point += dot(point, point.yxz + 33.33);
  return fract((point.x + point.y) * point.z);
}

float valueNoise(vec3 point) {
  vec3 cell = floor(point);
  vec3 f = fract(point);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float lower = mix(
    mix(hash31(cell), hash31(cell + vec3(1, 0, 0)), u.x),
    mix(hash31(cell + vec3(0, 1, 0)), hash31(cell + vec3(1, 1, 0)), u.x), u.y
  );
  float upper = mix(
    mix(hash31(cell + vec3(0, 0, 1)), hash31(cell + vec3(1, 0, 1)), u.x),
    mix(hash31(cell + vec3(0, 1, 1)), hash31(cell + vec3(1, 1, 1)), u.x), u.y
  );
  return mix(lower, upper, u.z);
}

float hazeNoise(vec3 point) {
  const mat3 turn = mat3(0.8, 0, -0.6, 0, 1, 0, 0.6, 0, 0.8);
  float sum = 0.0;
  float weight = 0.51;
  for (int octave = 0; octave < 5; octave++) {
    sum += valueNoise(point) * weight;
    point = turn * point * 2.06 + vec3(14.2, 8.3, 5.7);
    weight *= 0.48;
  }
  return sum;
}
