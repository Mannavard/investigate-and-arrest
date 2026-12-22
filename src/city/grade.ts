/**
 * The town's colour: warm neo-noir laid over the finished picture (worked out on a still in lab/hud/grade.py).
 * Nothing is snapped to a palette, so things keep their own colour; lamplight goes to honey, shadows to indigo
 * or wine instead of black, the blue of the snow calms down. One pass on the graphics card, at the scene's own
 * small size. No WebGL — the picture stays as painted.
 */
const VERT = 'attribute vec2 p; varying vec2 uv; void main() { uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
const FRAG = `precision highp float;
varying vec2 uv; uniform sampler2D t; uniform float k; uniform float edge;
vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
void main() {
  vec3 s = texture2D(t, uv).rgb, c = lin(s);
  vec3 m = pow(vec3(dot(c, vec3(.4122214708, .5363325363, .0514459929)), dot(c, vec3(.2119034982, .6806995451, .1073969566)), dot(c, vec3(.0883024619, .2817188376, .6299787005))), vec3(1. / 3.));
  float L = dot(m, vec3(.2104542553, .7936177850, -.0040720468));
  float A = dot(m, vec3(1.9779984951, -2.4285922050, .4505937099));
  float B = dot(m, vec3(.0259040371, .7827717662, -.8086757660));
  float warm = smoothstep(-.10, .06, s.r - s.b), blue = smoothstep(.02, .10, -B);
  float light = smoothstep(.42, .78, L), dark = 1. - smoothstep(.12, .42, L);
  A = A * (1. - .30 * blue) + .016 * warm * light + dark * (.010 + .012 * warm);
  B = B * (1. - .42 * blue) + .062 * warm * light + .022 * warm * (1. - light) - .016 * dark * (1. - warm);
  L = .055 + L * .955 + .02 * warm * light;
  vec3 q = vec3(L + .3963377774 * A + .2158037573 * B, L - .1055613458 * A - .0638541728 * B, L - .0894841775 * A - 1.2914855480 * B);
  q = q * q * q;
  vec3 o = srgb(clamp(vec3(dot(q, vec3(4.0767416621, -3.3077115913, .2309699292)), dot(q, vec3(-1.2684380046, 2.6097574011, -.3413193965)), dot(q, vec3(-.0041960863, -.7034186147, 1.7076147010))), 0., 1.));
  // The corners sink a little, to violet.
  float d = length((uv - vec2(.5, .54)) * 1.38);
  o = mix(o, vec3(.11, .08, .165), edge * .45 * clamp((d - .55) / .45, 0., 1.));
  gl_FragColor = vec4(mix(s, o, k), 1.);
}`;

const STORE = 'city.grade';
/** What G goes through: as chosen, half, as painted. */
const STEPS = [85, 50, 0];

export class Grade {
  /** 0–100. */
  strength: number;
  private c = document.createElement('canvas');
  private gl: WebGLRenderingContext | null;
  private at: { k: WebGLUniformLocation | null; edge: WebGLUniformLocation | null } | null = null;

  constructor() {
    const q = new URLSearchParams(location.search).get('grade');
    const kept = Number(q ?? localStorage.getItem(STORE) ?? STEPS[0]);
    this.strength = Number.isFinite(kept) ? Math.max(0, Math.min(100, kept)) : STEPS[0];
    this.gl = this.c.getContext('webgl', { alpha: false, antialias: false, depth: false });
    this.c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.at = null; });
    this.c.addEventListener('webglcontextrestored', () => this.build());
    this.build();
  }

  get works() { return !!this.at; }

  private build() {
    const gl = this.gl;
    this.at = null;
    if (!gl) return;
    const pr = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(pr, s);
    }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn('grade:', gl.getProgramInfoLog(pr)); return; }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [n, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_2D, n, v);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    this.at = { k: gl.getUniformLocation(pr, 'k'), edge: gl.getUniformLocation(pr, 'edge') };
  }

  /** The picture in the town's colour, same size; good until the next call. `edge`: the corners sink too. */
  apply(src: HTMLCanvasElement, edge = true): HTMLCanvasElement {
    const gl = this.gl;
    if (!gl || !this.at || !this.strength) return src;
    if (this.c.width !== src.width || this.c.height !== src.height) { this.c.width = src.width; this.c.height = src.height; }
    gl.viewport(0, 0, src.width, src.height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
    gl.uniform1f(this.at.k, this.strength / 100);
    gl.uniform1f(this.at.edge, edge ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return this.c;
  }

  /** G: the next strength round. */
  next() {
    this.strength = STEPS[(STEPS.indexOf(this.strength) + 1) % STEPS.length];
    localStorage.setItem(STORE, String(this.strength));
  }
}
