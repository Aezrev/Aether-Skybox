uniform sampler2D uElementAtlas;
uniform int uCelestialElements;
uniform int uElementCount;

struct ElementLayers {
  vec4 celestial;
  vec4 scenery;
};

ElementLayers drawElements(vec3 direction, float pixelAngle, float time) {
  ElementLayers layers = ElementLayers(vec4(0), vec4(0));
  for (int index = 0; index < uElementCount; index++) {
    vec4 bearing = texelFetch(uElementAtlas, ivec2(0, index), 0);
    float alignment = dot(direction, bearing.xyz);
    if (alignment <= bearing.w) continue;

    vec4 right = texelFetch(uElementAtlas, ivec2(1, index), 0);
    vec4 up = texelFetch(uElementAtlas, ivec2(2, index), 0);
    float scale = right.w / alignment;
    vec2 p = vec2(dot(direction, right.xyz), dot(direction, up.xyz)) * scale;
    float edge = 1.0 - smoothstep(1.37, 1.52, length(p));
    vec4 base = texelFetch(uElementAtlas, ivec2(3, index), 0);
    vec4 accent = texelFetch(uElementAtlas, ivec2(4, index), 0);
    vec2 variation = texelFetch(uElementAtlas, ivec2(5, index), 0).xy;
    float motionTime = time * variation.y;
    p -= variation.y * 0.062 * vec2(sin(motionTime * 0.67), cos(motionTime * 0.44) - 1.0);
    float aa = clamp(pixelAngle * scale * 0.62, 0.0007, 0.092);
    ElementStyle style = ElementStyle(base.rgb, accent.rgb, accent.a, variation.x, motionTime, aa);
    int kind = int(up.w);

    vec4 drawing;
    if (kind <= E_ARCHES) drawing = landscapeElement(kind, p, style);
    else if (kind <= E_RIBBONS) drawing = arcaneElement(kind, p, style);
    else if (kind <= E_ARTIFICIAL) drawing = celestialElement(kind, p, style);
    else drawing = creatureElement(kind, p, style);
    drawing *= base.a * edge;
    if (index < uCelestialElements) layers.celestial = layers.celestial * (1.0 - drawing.a) + drawing;
    else layers.scenery = layers.scenery * (1.0 - drawing.a) + drawing;
  }
  return layers;
}
