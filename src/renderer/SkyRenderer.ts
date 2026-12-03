import {
  Camera,
  GLSL3,
  Mesh,
  NoColorSpace,
  NoToneMapping,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import type { SkyProject } from '../model/schema';
import { rayScale, viewBasis } from './directions';
import type { CameraView, Projection, ProjectionOptions, RayBasis } from './directions';
import { buildFragmentShader, elementShaderKinds, vertexShader } from './shaders';
import { makeUniforms, setRayUniforms, setSkyUniforms } from './uniforms';
import { setElementUniforms } from './elementUniforms';

/** Element shaders kept compiled, one per combination of element kinds. */
const ELEMENT_SHADER_CACHE = 4;

function elementShaderKey(project: SkyProject) {
  return elementShaderKinds(project.elements.filter((item) => item.enabled && item.opacity > 0).map((item) => item.kind)).join(',');
}

export class SkyRenderer {
  private renderer: WebGLRenderer;
  private camera = new Camera();
  private scene = new Scene();
  private geometry = new PlaneGeometry(2, 2);
  private uniforms = makeUniforms();
  private material = this.makeMaterial(buildFragmentShader());
  private elementMaterials = new Map<string, ShaderMaterial>();
  private compiled = new WeakSet<ShaderMaterial>();
  private compiling = new Map<ShaderMaterial, Promise<void>>();
  private screen = new Mesh(this.geometry, this.material);
  private target: WebGLRenderTarget | null = null;
  private currentProject: SkyProject | null = null;

  constructor(canvas: HTMLCanvasElement | OffscreenCanvas) {
    try {
      this.renderer = new WebGLRenderer({
        canvas,
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
      });
    } catch {
      this.geometry.dispose();
      this.material.dispose();
      this.uniforms.uElementAtlas.value.dispose();
      throw new Error('WebGL 2 is unavailable. Enable browser hardware acceleration to render a sky.');
    }

    this.renderer.toneMapping = NoToneMapping;
    const gl = this.renderer.getContext();
    gl.disable(gl.DITHER);
    this.renderer.debug.onShaderError = (context, program, vertex, fragment) => {
      const details = [
        context.getProgramInfoLog(program),
        context.getShaderInfoLog(vertex),
        context.getShaderInfoLog(fragment),
      ].filter(Boolean);
      throw new Error(`The sky shader could not compile. ${details.join(' ')}`);
    };
    this.screen.frustumCulled = false;
    this.scene.add(this.screen);
  }

  private makeMaterial(fragmentShader: string) {
    return new ShaderMaterial({
      glslVersion: GLSL3, uniforms: this.uniforms, vertexShader, fragmentShader,
      depthTest: false, depthWrite: false, toneMapped: false,
    });
  }

  /** The shader that draws this project: the plain sky, or one built for its element kinds. */
  private materialFor(project: SkyProject, axes: boolean) {
    const key = axes ? '' : elementShaderKey(project);
    if (!key) return this.material;
    let material = this.elementMaterials.get(key);
    if (material) {
      // Refresh the entry so the least recently used shader is evicted first.
      this.elementMaterials.delete(key);
    } else {
      material = this.makeMaterial(buildFragmentShader(key.split(',') as Parameters<typeof buildFragmentShader>[0]));
    }
    this.elementMaterials.set(key, material);
    for (const [oldKey, old] of this.elementMaterials) {
      if (this.elementMaterials.size <= ELEMENT_SHADER_CACHE) break;
      if (old === this.screen.material || this.compiling.has(old)) continue;
      this.elementMaterials.delete(oldKey);
      old.dispose();
    }
    return material;
  }

  /** Whether drawing this project would use a shader that has finished compiling. */
  isReady(project: SkyProject, axes = false) {
    return this.compiled.has(this.materialFor(project, axes));
  }

  /**
   * Compiles the project's shader without blocking the page, where the browser
   * supports KHR_parallel_shader_compile. Elsewhere it compiles immediately.
   */
  prepare(project: SkyProject, axes = false): Promise<void> {
    const material = this.materialFor(project, axes);
    if (this.compiled.has(material)) return Promise.resolve();
    const pending = this.compiling.get(material);
    if (pending) return pending;
    const previous = this.screen.material;
    this.screen.material = material;
    let started: Promise<unknown>;
    try {
      started = this.renderer.compileAsync(this.scene, this.camera);
    } finally {
      this.screen.material = previous;
    }
    const done = started.then(() => {
      this.compiled.add(material);
      this.compiling.delete(material);
    });
    this.compiling.set(material, done);
    return done;
  }

  get contextLost() {
    return this.renderer.getContext().isContextLost();
  }

  private draw(
    project: SkyProject,
    basis: RayBasis,
    scale: readonly [number, number],
    axes: boolean,
    height: number,
    steps: number,
    options: ProjectionOptions = {},
  ) {
    if (this.contextLost) throw new Error('The WebGL context is currently unavailable.');
    if (this.currentProject !== project) {
      setSkyUniforms(this.uniforms, project);
      if (this.currentProject?.elements !== project.elements || this.currentProject.seed !== project.seed) {
        setElementUniforms(this.uniforms, project);
      }
      this.currentProject = project;
    }
    setRayUniforms(this.uniforms, basis, scale, axes, height, steps, options);
    const material = this.materialFor(project, axes);
    this.screen.material = material;
    this.renderer.render(this.scene, this.camera);
    // A synchronous draw compiles the shader if it was not ready yet.
    this.compiled.add(material);
  }

  preview(
    project: SkyProject,
    view: CameraView,
    width: number,
    height: number,
    axes: boolean,
    interactive = false,
    projection: Projection = 'perspective',
    cloudSteps = 48,
  ) {
    const canvas = this.renderer.domElement;
    if (canvas.width !== width || canvas.height !== height) {
      this.renderer.setSize(width, height, false);
    }
    const aspect = width / height;
    const targetAspect = projection === 'panorama' ? 2 : 4 / 3;
    const scale = projection === 'perspective'
      ? rayScale(view.fov, aspect)
      : ([Math.max(1, aspect / targetAspect), Math.max(1, targetAspect / aspect)] as const);
    const basis = projection === 'perspective' ? viewBasis(view.yaw, view.pitch) : viewBasis(0, 0);
    this.draw(project, basis, scale, axes, height, interactive ? Math.min(14, cloudSteps) : cloudSteps, { projection });
  }

  capture(
    project: SkyProject,
    basis: RayBasis,
    scale: readonly [number, number],
    width: number,
    height: number,
    axes: boolean,
    pass: 'export' | 'thumbnail' = 'export',
    options: ProjectionOptions = {},
  ) {
    const maxSize = this.renderer.capabilities.maxTextureSize;
    if (width > maxSize || height > maxSize) {
      throw new Error(`This GPU supports export images up to ${maxSize} pixels per side.`);
    }
    if (this.contextLost) throw new Error('The WebGL context was lost during capture.');
    if (this.target?.width !== width || this.target.height !== height) {
      this.target?.dispose();
      // The shader writes sRGB bytes itself. An untagged RGBA8 target
      // preserves those bytes without applying another colorspace transform.
      this.target = new WebGLRenderTarget(width, height, {
        format: RGBAFormat,
        type: UnsignedByteType,
        colorSpace: NoColorSpace,
        depthBuffer: false,
        stencilBuffer: false,
      });
    }

    const pixels = new Uint8Array(width * height * 4);
    try {
      this.renderer.setRenderTarget(this.target);
      this.draw(project, basis, scale, axes, height, pass === 'export' ? 64 : 30, options);
      this.renderer.readRenderTargetPixels(this.target, 0, 0, width, height, pixels);
      if (this.contextLost) throw new Error('The WebGL context was lost during capture.');
      if (pixels[3] !== 255 || pixels[pixels.length - 1] !== 255) {
        throw new Error('The GPU could not read back the sky face.');
      }
      return pixels;
    } finally {
      this.renderer.setRenderTarget(null);
    }
  }

  dispose() {
    this.target?.dispose();
    this.geometry.dispose();
    this.material.dispose();
    for (const material of this.elementMaterials.values()) material.dispose();
    this.elementMaterials.clear();
    this.uniforms.uElementAtlas.value.dispose();
    this.renderer.dispose();
  }
}
