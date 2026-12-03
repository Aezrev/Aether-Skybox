float stroke(vec2 point, vec2 start, vec2 end, float width, float feather) {
  vec2 line = end - start;
  float t = clamp(dot(point - start, line) / dot(line, line), 0.0, 1.0);
  return 1.0 - smoothstep(width, width + feather, length(point - start - line * t));
}

float arrow(vec2 p, float feather) {
  float stem = stroke(p, vec2(0, -0.19), vec2(0, 0.19), 0.011, feather);
  float left = stroke(p, vec2(-0.070, 0.115), vec2(0, 0.19), 0.011, feather);
  float right = stroke(p, vec2(0.070, 0.115), vec2(0, 0.19), 0.011, feather);
  return max(stem, max(left, right));
}

float axisLetter(vec2 p, int axis, float feather) {
  if (axis == 0) {
    return max(
      stroke(p, vec2(-0.115, -0.16), vec2(0.115, 0.16), 0.027, feather),
      stroke(p, vec2(-0.115, 0.16), vec2(0.115, -0.16), 0.027, feather)
    );
  }
  if (axis == 1) {
    return max(
      max(
        stroke(p, vec2(-0.115, 0.16), vec2(0, 0), 0.027, feather),
        stroke(p, vec2(0.115, 0.16), vec2(0, 0), 0.027, feather)
      ),
      stroke(p, vec2(0, -0.16), vec2(0, 0), 0.027, feather)
    );
  }
  return max(
    max(
      stroke(p, vec2(-0.115, 0.16), vec2(0.115, 0.16), 0.027, feather),
      stroke(p, vec2(0.115, 0.16), vec2(-0.115, -0.16), 0.027, feather)
    ),
    stroke(p, vec2(-0.115, -0.16), vec2(0.115, -0.16), 0.027, feather)
  );
}

vec3 evaluateAxes(vec3 direction) {
  vec3 absolute = abs(direction);
  int axis = absolute.x >= max(absolute.y, absolute.z) ? 0 :
    (absolute.y >= absolute.z ? 1 : 2);
  bool positive = direction[axis] >= 0.0;
  int face = AXIS_FACES[axis * 2 + (positive ? 0 : 1)];
  float distanceToFace = dot(direction, AXIS_FORWARD[face]);
  vec2 p = vec2(dot(direction, AXIS_RIGHT[face]), dot(direction, AXIS_UP[face])) / distanceToFace;
  float feather = max(length(fwidth(p)) * 0.38, 0.002);

  vec3 base = axis == 0 ? vec3(0.41, 0.069, 0.106) :
    (axis == 1 ? vec3(0.045, 0.285, 0.172) : vec3(0.058, 0.15, 0.39));
  base *= positive ? 1.14 : 0.73;
  vec3 grid = abs(sin(direction * 25.132741));
  float line = 1.0 - smoothstep(0.015, 0.105, min(grid.x, min(grid.y, grid.z)));
  float border = smoothstep(0.978 - feather, 0.978, max(abs(p.x), abs(p.y)));
  vec3 cornerDistances = abs(abs(direction) - vec3(0.57735027));
  float corner = 1.0 - smoothstep(0.017, 0.046, length(cornerDistances));
  float glyph = axisLetter(p - vec2(0.085, 0.045), axis, feather);
  glyph = max(glyph, stroke(p, vec2(-0.25, 0.045), vec2(-0.092, 0.045), 0.022, feather));
  if (positive) {
    glyph = max(glyph, stroke(p, vec2(-0.171, -0.034), vec2(-0.171, 0.124), 0.022, feather));
  }
  float upArrow = arrow(p - vec2(0.0, 0.56), feather);
  vec2 rightArrowPoint = p - vec2(0.0, -0.46);
  float rightArrow = arrow(vec2(-rightArrowPoint.y, rightArrowPoint.x), feather);

  vec3 diagram = mix(base * (0.91 + 0.14 * p.y), vec3(0.38, 0.47, 0.52), line * 0.25);
  diagram = mix(diagram, vec3(0.72, 0.79, 0.83), border * 0.74);
  diagram = mix(diagram, vec3(1.0, 0.73, 0.24), corner);
  return mix(diagram, vec3(0.91, 0.94, 1.0), max(glyph, max(upArrow, rightArrow)));
}
