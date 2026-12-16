import { initUNetFromURL } from "oidn-webgpu";
import { HalfFloatType, LinearSRGBColorSpace, NoToneMapping, UnsignedByteType, Vector2, Vector3, type Camera, type Scene } from "three";
import { OIDNDenoiser, WebGPUPathTracer } from "three-gpu-pathtracer/webgpu";
import { ao } from "three/examples/jsm/tsl/display/GTAONode.js";
import {
  agxToneMapping, mix, packNormalToRGB, unpackRGBToNormal, float, Fn, length, mrt, normalView, output, pass, sample, smoothstep, sRGBTransferOETF, texture, uniform, uv, vec2, vec3, vec4,
} from "three/tsl";
import { NodeMaterial, QuadMesh, RenderPipeline, RenderTarget, type WebGPURenderer } from "three/webgpu";
import type { Node, UniformNode } from "three/webgpu";
import { OIDN_WEIGHTS } from "../../lib/scene/presets";

/**
 * Rendering of the presentation scene. One look for every output: the scene's linear light is graded here (exposure,
 * white balance, AgX tone mapping, a slight vignette, sRGB), whether it comes from the interactive preview (rasterised,
 * soft shadows, GTAO ambient occlusion, the HDRI as image-based light) or from the path tracer (three-gpu-pathtracer,
 * progressive, global illumination; denoised by Open Image Denoise). Renders are captured at the output size from an
 * 8-bit target and encoded as PNG.
 *
 * The path tracer runs off the animation frame (a timeout loop paced by the GPU queue), so the interface stays
 * responsive while it renders; it is cancelled when Present mode closes and every GPU resource it made is released.
 */

export interface Grade {
  exposure: number;
  whiteBalance: [number, number, number];
  /** 0–1: darkening of the corners. */
  vignette: number;
}

export interface RenderProgress {
  stage: "building" | "compiling" | "rendering" | "denoising" | "capturing";
  samples: number;
  target: number;
  /** Render time so far, ms. */
  elapsed: number;
}

export interface RenderedImage {
  png: Uint8Array;
  width: number;
  height: number;
  samples: number;
  denoised: boolean;
  durationMs: number;
}

/** Linear light in, display sRGB out (opaque). */
function gradeNode(input: Node<"vec4">, exposure: UniformNode<"float", number>, balance: UniformNode<"vec3", Vector3>, vignette: UniformNode<"float", number>): Node {
  return Fn(() => {
    const c = vec3(input.rgb).mul(balance).mul(exposure);
    const agx = agxToneMapping(c, float(1)) as Node<"vec3">;
    // A gentle S-curve on the display values: AgX alone is a little flat next to an interior photograph.
    const mapped = mix(agx, smoothstep(float(0), float(1), agx) as Node<"vec3">, float(0.22));
    const d = length(uv().sub(vec2(0.5, 0.5))).mul(1.414) as Node<"float">;
    const v = float(1).sub(vignette.mul(smoothstep(float(0.45), float(1.05), d) as Node<"float">));
    return vec4(sRGBTransferOETF(mapped.mul(v)) as Node<"vec3">, 1);
  })();
}

export class SceneRenderer {
  private readonly exposure = uniform(1);
  private readonly balance = uniform(new Vector3(1, 1, 1));
  private readonly vignette = uniform(0.18);
  private pipeline: RenderPipeline | null = null;
  private pipelineFor: { scene: Scene; camera: Camera } | null = null;
  private hdr: RenderTarget | null = null;
  private display: QuadMesh | null = null;
  private tracer: WebGPUPathTracer | null = null;
  private run = 0;
  private stopRequested = false;
  /** True while the path tracer owns the canvas. */
  tracing = false;
  /** Samples the path tracer has drawn: until the first one, the preview keeps the canvas (its image would be black). */
  private traced = 0;

  constructor(private readonly renderer: WebGPURenderer) {}

  setGrade(g: Grade) {
    this.exposure.value = g.exposure;
    (this.balance.value as Vector3).set(...g.whiteBalance);
    this.vignette.value = g.vignette;
  }

  /** The interactive preview: rasterised with soft shadows, GTAO and the grade. */
  preview(scene: Scene, camera: Camera) {
    // Until its first sample the canvas keeps the last preview: the scene now holds lights made for the path tracer only.
    if (this.tracing) {
      if (this.traced > 0) this.showTrace();
      return;
    }
    if (!this.pipeline || this.pipelineFor?.scene !== scene || this.pipelineFor.camera !== camera) {
      this.pipeline?.dispose();
      const scenePass = pass(scene, camera);
      scenePass.setMRT(mrt({ output, normal: packNormalToRGB(normalView) }));
      const color = scenePass.getTextureNode("output");
      const normals = scenePass.getTextureNode("normal");
      const depth = scenePass.getTextureNode("depth");
      const aoPass = ao(depth, sample((u: Node) => unpackRGBToNormal(normals.sample(u))), camera);
      aoPass.resolutionScale = 1;
      aoPass.radius.value = 0.35;
      const lit = vec4(color.rgb.mul(mix(float(1), aoPass.getTextureNode().r, float(0.7))), 1);
      this.pipeline = new RenderPipeline(this.renderer, gradeNode(lit, this.exposure, this.balance, this.vignette));
      this.pipeline.outputColorTransform = false;
      this.pipelineFor = { scene, camera };
    }
    this.pipeline.render();
  }

  /** Draws the path tracer's current image to the canvas, graded. */
  private showTrace() {
    if (!this.tracer || !this.hdr || !this.display) return;
    this.tracer.renderTo(this.hdr, { output: "beauty" });
    this.drawQuad(this.display, null);
  }

  private drawQuad(quad: QuadMesh, target: RenderTarget | null) {
    const r = this.renderer;
    const tone = r.toneMapping;
    const space = r.outputColorSpace;
    const before = r.getRenderTarget();
    r.toneMapping = NoToneMapping;
    r.outputColorSpace = LinearSRGBColorSpace;
    r.setRenderTarget(target);
    quad.render(r);
    r.setRenderTarget(before);
    r.toneMapping = tone;
    r.outputColorSpace = space;
  }

  /**
   * Reads an 8-bit target into PNG bytes (WebGPU pads rows to 256 bytes; the WebGL 2 fallback, used where WebGPU is
   * missing, reads rows bottom up).
   */
  private async capture(target: RenderTarget, width: number, height: number): Promise<Uint8Array> {
    const raw = (await this.renderer.readRenderTargetPixelsAsync(target, 0, 0, width, height)) as Uint8Array;
    const stride = raw.length / height;
    const bottomUp = (this.renderer.backend as { isWebGLBackend?: boolean }).isWebGLBackend === true;
    const pixels = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) pixels.set(raw.subarray(y * stride, y * stride + width * 4), (bottomUp ? height - 1 - y : y) * width * 4);
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext("2d")!.putImageData(new ImageData(pixels, width, height), 0, 0);
    const blob = await canvas.convertToBlob({ type: "image/png" });
    return new Uint8Array(await blob.arrayBuffer());
  }

  /**
   * A fast render: the preview at the output size (rasterised), captured. The canvas is resized for the time of one
   * frame and given back.
   */
  async fast(scene: Scene, camera: Camera, width: number, height: number): Promise<RenderedImage> {
    const t0 = performance.now();
    const r = this.renderer;
    const ratio = r.getPixelRatio();
    const size = r.getSize(new Vector2());
    const target = new RenderTarget(width, height, { type: UnsignedByteType, depthBuffer: false });
    try {
      r.setPixelRatio(1);
      r.setSize(width, height, false);
      r.setRenderTarget(target);
      this.preview(scene, camera);
      r.setRenderTarget(null);
      const png = await this.capture(target, width, height);
      return { png, width, height, samples: 1, denoised: false, durationMs: performance.now() - t0 };
    } finally {
      r.setRenderTarget(null);
      r.setPixelRatio(ratio);
      r.setSize(size.x, size.y, false);
      target.dispose();
    }
  }

  /**
   * A path-traced render to `samples` per pixel at the output size, shown on the canvas as it converges. Resolves with
   * the image, or null when cancelled. `stop()` ends it early with the samples reached (denoised, kept).
   */
  async pathTrace(scene: Scene, camera: Camera, opts: { width: number; height: number; samples: number; denoise: boolean; exposure: number; onProgress: (p: RenderProgress) => void }): Promise<RenderedImage | null> {
    this.cancel();
    const run = ++this.run;
    const { width, height, samples, denoise, onProgress } = opts;
    // A path-traced room is lit by its window only: it is exposed for the inside, as a photographer would.
    const previewExposure = this.exposure.value;
    this.exposure.value = previewExposure * opts.exposure;
    const r = this.renderer;
    const tracer = new WebGPUPathTracer(r);
    const device = (r.backend as unknown as { device: GPUDevice }).device;
    this.tracer = tracer;
    this.stopRequested = false;
    tracer.renderToCanvas = false;
    tracer.synchronizeRenderSize = false;
    tracer.setSize(width, height);
    tracer.maxSamples = samples;
    tracer.maxBounces = 10;
    tracer.dynamicLowRes = false;
    tracer.minSamples = 1;
    tracer.renderDelay = 0;
    tracer.fadeDuration = 0;
    tracer.filterGlossyFactor = 0.35;
    tracer.clampIndirect = 6;
    let denoiser: OIDNDenoiser | null = null;
    if (denoise) {
      denoiser = new OIDNDenoiser({ initUNetFromURL, auxWeightsUrl: OIDN_WEIGHTS });
      tracer.setDenoiser(denoiser);
    }
    this.hdr = new RenderTarget(width, height, { type: HalfFloatType, depthBuffer: false });
    const material = new NodeMaterial();
    material.fragmentNode = gradeNode(texture(this.hdr.texture), this.exposure, this.balance, this.vignette);
    this.display = new QuadMesh(material);
    const out = new RenderTarget(width, height, { type: UnsignedByteType, depthBuffer: false });
    let reached = 0;
    let stage: RenderProgress["stage"] = "building";
    let renderTime = 0;
    let complete = false;
    tracer.addEventListener("progress", (e) => {
      stage = e.stage;
      if (e.samples) {
        reached = Math.floor(e.samples.min);
        renderTime = e.samples.renderTime;
      }
      if (run === this.run) onProgress({ stage, samples: reached, target: tracer.maxSamples, elapsed: renderTime });
    });
    tracer.addEventListener("complete", () => {
      complete = true;
    });
    const t0 = performance.now();
    this.tracing = true;
    try {
      onProgress({ stage: "building", samples: 0, target: samples, elapsed: 0 });
      await tracer.setScene(scene, camera);
      if (run !== this.run) return null;
      let lastShown = 0;
      while (!complete) {
        if (run !== this.run) return null;
        if (this.stopRequested) {
          // Ends at the samples every pixel has; the denoiser still runs on them.
          tracer.maxSamples = Math.max(1, reached);
          this.stopRequested = false;
        }
        tracer.renderSample();
        await device.queue.onSubmittedWorkDone();
        this.traced++;
        const now = performance.now();
        if (now - lastShown > 200) {
          lastShown = now;
          this.showTrace();
        }
        // Gives the interface a turn between samples.
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      if (run !== this.run) return null;
      onProgress({ stage: "capturing", samples: reached, target: tracer.maxSamples, elapsed: performance.now() - t0 });
      tracer.renderTo(this.hdr, { output: "beauty" });
      this.drawQuad(this.display, out);
      this.drawQuad(this.display, null);
      const png = await this.capture(out, width, height);
      return { png, width, height, samples: Math.max(reached, tracer.maxSamples), denoised: !!denoiser, durationMs: performance.now() - t0 };
    } finally {
      this.exposure.value = previewExposure;
      out.dispose();
      if (run === this.run) this.release();
      denoiser?.dispose();
    }
  }

  /** Ends the path-traced render early, keeping the samples reached. */
  stop() {
    this.stopRequested = true;
  }

  /** Abandons the path-traced render; the preview takes the canvas back. */
  cancel() {
    this.run++;
    this.release();
  }

  private release() {
    this.tracing = false;
    this.traced = 0;
    this.tracer?.dispose();
    this.tracer = null;
    this.hdr?.dispose();
    this.hdr = null;
    (this.display?.material as NodeMaterial | undefined)?.dispose();
    this.display = null;
  }

  dispose() {
    this.cancel();
    this.pipeline?.dispose();
    this.pipeline = null;
  }
}

