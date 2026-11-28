// WebGL setup: scene, lights, fog, sky dome and a colour-grading pass
// (tone mapping, lift/gain, saturation, vignette and a hint of grain).
import * as THREE from 'three';
import { sample } from './palette.js';

const GRADE_VS = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const GRADE_FS = /* glsl */`
precision highp float;
uniform sampler2D tScene;
uniform float exposure;
uniform vec3 lift;
uniform vec3 gain;
uniform float sat;
uniform float contrast;
uniform float vignette;
uniform vec3 vignetteTint;
uniform float time;
uniform vec2 resolution;
uniform float fade;
uniform float bloomStrength;
uniform vec3 fadeColor;
varying vec2 vUv;

vec3 neutralTonemap(vec3 color) {
  const float startCompression = 0.8 - 0.04;
  const float desaturation = 0.15;
  float x = min(color.r, min(color.g, color.b));
  float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= offset;
  float peak = max(color.r, max(color.g, color.b));
  if (peak < startCompression) return color;
  float d = 1.0 - startCompression;
  float newPeak = 1.0 - d * d / (peak + d - startCompression);
  color *= newPeak / peak;
  float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
  return mix(color, vec3(newPeak), g);
}
vec3 toSRGB(vec3 c) {
  c = max(c, vec3(0.0));
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec3 c = texture2D(tScene, vUv).rgb * exposure;
  // A restrained glow around bright lanterns and windows, before tone mapping.
  // Keep normal wood, foliage and shaded edges crisp.
  if (bloomStrength > 0.0) {
    vec3 glow = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      float angle = float(i) * 0.78539816;
      vec2 offset = vec2(cos(angle), sin(angle)) * 3.5 / resolution;
      glow += max(texture2D(tScene, vUv + offset).rgb * exposure - vec3(1.2), vec3(0.0));
    }
    c += glow * bloomStrength / 8.0;
  }
  c = neutralTonemap(c);
  c = toSRGB(c);
  c = c + lift * (1.0 - c);
  c *= gain;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, sat);
  c = (c - 0.5) * contrast + 0.5;
  vec2 d = (vUv - 0.5) * vec2(resolution.x / resolution.y, 1.0);
  float v = smoothstep(1.05, 0.35, length(d));
  c = mix(c * vignetteTint, c, mix(1.0 - vignette, 1.0, v));
  c += (hash(vUv * resolution + fract(time) * 31.7) - 0.5) * 0.014;
  c = mix(c, fadeColor, fade);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

export class Renderer {
  constructor(canvas, quality = 'high') {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 600);
    this.scene.fog = new THREE.Fog(0xa9cdc2, 60, 220);

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x445533, 1.4);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.035;
    this.scene.add(this.sun, this.sun.target);

    // sky dome with a vertical gradient (fog colour at the horizon)
    const skyGeo = new THREE.SphereGeometry(450, 24, 12);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } },
      vertexShader: 'varying float vH; void main(){ vH = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying float vH; void main(){ float t = smoothstep(-0.02, 0.55, vH); gl_FragColor = vec4(mix(bottom, top, t), 1.0); }',
    });
    this.sky = new THREE.Mesh(skyGeo, this.skyMat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);

    this.post = new THREE.Scene();
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.gradeMat = new THREE.ShaderMaterial({
      vertexShader: GRADE_VS, fragmentShader: GRADE_FS, depthTest: false, depthWrite: false,
      uniforms: {
        tScene: { value: null }, exposure: { value: 1 }, lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) },
        sat: { value: 0.9 }, contrast: { value: 1 }, vignette: { value: 0.28 }, vignetteTint: { value: new THREE.Color(0x2a3a35) },
        time: { value: 0 }, resolution: { value: new THREE.Vector2(1, 1) }, fade: { value: 0 }, fadeColor: { value: new THREE.Color(0x101814) },
        bloomStrength: { value: 0.1 },
      },
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.gradeMat);
    quad.frustumCulled = false;
    this.post.add(quad);

    this.lighting = null;
    this.focus = new THREE.Vector3();
    this.setQuality(quality);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(canvas);
  }

  setQuality(q) {
    this.quality = q;
    const high = q === 'high';
    this.gradeMat.uniforms.bloomStrength.value = high ? 0.1 : 0;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, high ? 2 : 1.25);
    this.msaa = high ? 4 : 0;
    this.renderer.shadowMap.enabled = true;
    const size = high ? 2048 : 1024;
    this.sun.shadow.mapSize.set(size, size);
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.rt?.dispose();
    this.rt = null;
    this.resize();
  }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth), h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // An upright phone would see a sliver at 30°: keep at least ~22° across and widen upwards instead.
    this.camera.fov = Math.max(30, (2 * Math.atan(Math.tan((11 * Math.PI) / 180) / this.camera.aspect) * 180) / Math.PI);
    this.camera.updateProjectionMatrix();
    const pw = Math.floor(w * this.pixelRatio), ph = Math.floor(h * this.pixelRatio);
    if (!this.rt || this.rt.width !== pw || this.rt.height !== ph) {
      this.rt?.dispose();
      this.rt = new THREE.WebGLRenderTarget(pw, ph, { type: THREE.HalfFloatType, samples: this.msaa, depthBuffer: true });
    }
    this.gradeMat.uniforms.resolution.value.set(pw, ph);
    this.width = w; this.height = h;
  }

  // Apply sky, fog, lights and grading for a biome at an hour of the day.
  applyLighting(kind, hour, season=null) {
    const s = sample(kind, hour,season);
    this.lighting = s;
    this.skyMat.uniforms.top.value.copy(s.sky);
    this.skyMat.uniforms.bottom.value.copy(s.fog);
    this.scene.fog.color.copy(s.fog);
    this.hemi.color.copy(s.hemiSky);
    this.hemi.groundColor.copy(s.hemiGround);
    this.hemi.intensity = s.hemi;
    this.sun.color.copy(s.sun);
    this.sun.intensity = s.sunI;
    this.sunDir = s.sunDir;
    const u = this.gradeMat.uniforms;
    u.exposure.value = s.exposure;
    u.lift.value.set(...s.lift);
    u.gain.value.set(...s.gain);
    u.sat.value = s.sat;
    u.contrast.value = s.contrast;
    u.vignetteTint.value.copy(s.fog).multiplyScalar(0.45);
    return s;
  }

  // Keeps the shadow frustum centred on what the camera is looking at.
  updateShadowFrame(target, radius) {
    const dir = this.sunDir || new THREE.Vector3(0.3, 1, 0.4).normalize();
    this.sun.position.set(target.x + dir.x * 80, dir.y * 80, target.z + dir.z * 80);
    this.sun.target.position.set(target.x, 0, target.z);
    const cam = this.sun.shadow.camera;
    const r = Math.min(70, Math.max(30, radius));
    if (cam.right !== r) {
      cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r;
      cam.near = 1; cam.far = 200;
      cam.updateProjectionMatrix();
    }
  }

  setFog(near, far) {
    this.scene.fog.near = near;
    this.scene.fog.far = far;
  }

  render(time) {
    const r = this.renderer;
    this.sky.position.copy(this.camera.position);
    r.setRenderTarget(this.rt);
    r.render(this.scene, this.camera);
    r.setRenderTarget(null);
    this.gradeMat.uniforms.tScene.value = this.rt.texture;
    this.gradeMat.uniforms.time.value = time;
    r.render(this.post, this.postCam);
  }

  set fade(v) { this.gradeMat.uniforms.fade.value = v; }
  get fade() { return this.gradeMat.uniforms.fade.value; }
}
