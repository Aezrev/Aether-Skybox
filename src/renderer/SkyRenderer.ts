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
import { fragmentShader, vertexShader } from './shaders';
import { makeUniforms, setRayUniforms, setSkyUniforms } from './uniforms';
import { setElementUniforms } from './elementUniforms';

export class SkyRenderer {
  private renderer: WebGLRenderer;
  private camera = new Camera();
  private scene = new Scene();
  private geometry = new PlaneGeometry(2, 2);
  private uniforms = makeUniforms();
  private material = this.makeMaterial({});
  private elementMaterial = this.makeMaterial({ AETHER_SCENE_ELEMENTS: 1 });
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
      this.elementMaterial.dispose();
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

  private makeMaterial(defines: Record<string, number>) {
    return new ShaderMaterial({
      glslVersion: GLSL3, uniforms: this.uniforms, vertexShader, fragmentShader, defines,
      depthTest: false, depthWrite: false, toneMapped: false,
    });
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
    this.screen.material = this.uniforms.uElementCount.value > 0 && !axes ? this.elementMaterial : this.material;
    this.renderer.render(this.scene, this.camera);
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
    this.elementMaterial.dispose();
    this.uniforms.uElementAtlas.value.dispose();
    this.renderer.dispose();
  }
}
