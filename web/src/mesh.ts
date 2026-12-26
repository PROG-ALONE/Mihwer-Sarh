/** عارض المجسمات: يقرأ ملفات Blender المضغوطة (tools/models.py) ويرسمها بضوء واحد وظل على الأرض. مشترك بين المسار وقصص الأهداف. */
export type V3 = [number, number, number];
export interface Mesh { vao: WebGLVertexArrayObject; n: number; parts: V3[] }
export const shader = (gl: WebGL2RenderingContext, vs: string, fs: string, names: string[]): { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> } => {
  const p = gl.createProgram()!; for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const x = gl.createShader(t)!; gl.shaderSource(x, '#version 300 es\n' + s); gl.compileShader(x); gl.attachShader(p, x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(x) || 'shader'); } gl.bindAttribLocation(p, 0, 'P'); gl.bindAttribLocation(p, 1, 'Pi'); gl.bindAttribLocation(p, 2, 'N'); gl.bindAttribLocation(p, 3, 'C'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(gl.getProgramInfoLog(p) || 'link'); const u: Record<string, WebGLUniformLocation | null> = {}; for (const n of names) u[n] = gl.getUniformLocation(p, n); return { p, u };
};
const VS = `precision highp float;in vec3 P;in float Pi;in vec3 N;in vec4 C;uniform mat4 V;uniform vec4 I;uniform vec2 Rt;uniform vec3 S;uniform vec2 W;uniform float G,sh,fl;uniform vec4 PC[48];out vec3 n,c;out float f,k,hh;
void main(){vec3 p=P*.01;int i=int(Pi+.5);k=1.;if(G<900.){k=clamp(G-float(i),0.,1.);float e=1.-pow(1.-k,3.);float o=k<1.?1.+sin(k*3.1416)*.12:1.;vec3 q=PC[i].xyz;p=q+(p-q)*mix(.2,1.,e)*vec3(1./o,o,1./o);p.y+=(1.-e)*46.;}
 float lf=1.-step(.02,abs(C.a-.1255));if(lf>.5||fl>.5){float a=W.x*1.7+I.x*.013+I.z*.021;p.x+=(sin(a)+.45*sin(a*2.3+p.z*.09+p.y*.05))*W.y*p.y*.017;p.z+=cos(a*1.3+p.x*.05)*W.y*p.y*.006;}
 p*=I.w;p=vec3(p.x*Rt.x+p.z*Rt.y,p.y,-p.x*Rt.y+p.z*Rt.x);hh=p.y;if(sh>.001){p.xz-=S.xz/max(S.y,.22)*p.y;p.y=.15;}p+=I.xyz;
 n=vec3(N.x*Rt.x+N.z*Rt.y,N.y,-N.x*Rt.y+N.z*Rt.x);c=C.rgb;f=C.a;gl_Position=V*vec4(p,1.);}`;
const FS = `precision highp float;in vec3 n,c;in float f,k,hh;uniform vec3 K,A,B,S,E,F;uniform vec4 lt;uniform float sh,nt,gh,fg;out vec4 o;
void main(){if(k<.004)discard;if(sh>.001){o=vec4(A*.12,sh*k);return;}vec3 m=normalize(n);vec3 al=pow(c,vec3(1.9));float d=dot(m,S);if(lt.a>0.&&abs(f-.1255)<.02)al=mix(al,pow(lt.rgb,vec3(1.9))*(.55+dot(c,vec3(.8))),lt.a);bool ne=abs(f-.3765)<.02,win=abs(f-.502)<.02,met=abs(f-.251)<.02,lf=abs(f-.1255)<.02;
 float df=lf?max(d*.62+.38,0.):max(d,0.);vec3 r=al*(K*df+mix(B,A,m.y*.5+.5));vec3 hv=normalize(S+E);float sp=pow(max(dot(m,hv),0.),met?26.:18.);r+=K*sp*(met?.95:.05);if(met){float fr=.5+.5*reflect(-E,m).y;r=r*.72+al*mix(B,A,fr)*1.5;}
 float rim=pow(1.-max(dot(m,E),0.),3.);r+=(K*.12+A*.22)*rim*al*2.;
 if(ne)r=mix(al*(K*df*.6+A)*1.2,pow(c,vec3(1.5))*1.75,max(nt,.18));
 if(win)r=mix(al*(K*df*.5+A*.8)*.55,vec3(1.5,1.02,.5),nt);
 r=mix(r,F,fg);r=r/(1.+max(r.r,max(r.g,r.b))*.16);r=pow(max(r,0.),vec3(1./2.05));
 if(gh>0.){float ed=pow(1.-abs(dot(m,E)),1.4);o=vec4(mix(vec3(.55,.8,.95),vec3(1.,.93,.74),ed),gh*(.16+.62*ed));return;}o=vec4(r,1.);}`;
/** الضوء عند مكان ما: شمس أو قمر، ولون السماء، وما ترده الأرض */
export interface Lit { K: V3; A: V3; B: V3; S: V3; nt: number; F?: V3; fg?: number }
export interface Put { x: number; y?: number; z: number; s: number; r?: number; grow?: number; ghost?: number; sway?: number }
export class Kit {
  gl: WebGL2RenderingContext; pr: ReturnType<typeof shader>; m = new Map<string, Mesh>(); t = 0;
  constructor(gl: WebGL2RenderingContext) { this.gl = gl; this.pr = shader(gl, VS, FS, ['V', 'I', 'Rt', 'S', 'W', 'G', 'sh', 'fl', 'PC', 'K', 'A', 'B', 'E', 'F', 'nt', 'gh', 'fg', 'lt']); }
  async load(url: string): Promise<void> {
    const r = await fetch(url); if (!r.ok || typeof DecompressionStream === 'undefined') throw Error('models'); const b = await new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), h = new DataView(b).getUint32(0, true), hd = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, h))) as Record<string, [number, number, number, V3[]]>, gl = this.gl;
    for (const [k, [o, nv, ni, parts]] of Object.entries(hd)) { const at = 4 + h + o, vao = gl.createVertexArray()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(b, at, nv * 16), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(b, at + nv * 16, ni * 2), gl.STATIC_DRAW);
      gl.vertexAttribPointer(0, 3, gl.SHORT, false, 16, 0); gl.vertexAttribPointer(1, 1, gl.UNSIGNED_BYTE, false, 16, 6); gl.vertexAttribPointer(2, 3, gl.BYTE, true, 16, 8); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 16, 12); for (const i of [0, 1, 2, 3]) gl.enableVertexAttribArray(i); gl.bindVertexArray(null); this.m.set(k, { vao, n: ni, parts }); }
  }
  /** قبل مجموعة رسم: الكاميرا واتجاه النظر */
  begin(V: Float32Array, E: V3, t: number): void { const { gl, pr } = this; gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u.V, false, V); gl.uniform3fv(pr.u.E, E); this.t = t; }
  light(l: Lit): void { const { gl, pr: { u } } = this; gl.uniform3fv(u.K, l.K); gl.uniform3fv(u.A, l.A); gl.uniform3fv(u.B, l.B); gl.uniform3fv(u.S, l.S); gl.uniform1f(u.nt, l.nt); gl.uniform3fv(u.F, l.F || [0, 0, 0]); gl.uniform1f(u.fg, l.fg || 0); }
  /** لون ورق الفصل وشدته */
  leaf(c: [number, number, number, number] | null): void { this.gl.uniform4fv(this.pr.u.lt, c || [0, 0, 0, 0]); }
  /** shadow: شفافية الظل، وصفر يرسم المجسم نفسه */
  draw(name: string, p: Put, shadow = 0): void { const m = this.m.get(name); if (!m) return; const { gl, pr: { u } } = this, r = p.r || 0; gl.uniform4f(u.I, p.x, p.y || 0, p.z, p.s); gl.uniform2f(u.Rt, Math.cos(r), Math.sin(r)); gl.uniform2f(u.W, this.t, p.sway ?? 1); gl.uniform1f(u.G, p.grow ?? 999); gl.uniform1f(u.sh, shadow); gl.uniform1f(u.gh, p.ghost || 0); gl.uniform1f(u.fl, 0); if (p.grow !== undefined) { const a = new Float32Array(192); m.parts.slice(0, 48).forEach((c, i) => a.set(c, i * 4)); gl.uniform4fv(u.PC, a); } gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); }
}
export const norm = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/* ---------- الناس ---------- */
/** لقطات متتابعة لمجسم واحد، يمزج المظلّل بين اثنتين منها فتتحرك المفاصل بنعومة */
const PV = `precision highp float;in vec3 P;in vec3 N;in vec3 C;in vec3 Q;in vec3 M;in float T;uniform mat4 V;uniform vec4 I;uniform vec2 Rt;uniform vec3 S;uniform float sh,mx;out vec3 n,c;out float f;
void main(){vec3 p=mix(P,Q,mx)*I.w/24000.;vec3 m=mix(N,M,mx);p=vec3(p.x*Rt.x+p.z*Rt.y,p.y,-p.x*Rt.y+p.z*Rt.x);if(sh>.001){p.xz-=S.xz/max(S.y,.22)*p.y;p.y=.15;}p+=I.xyz;n=vec3(m.x*Rt.x+m.z*Rt.y,m.y,-m.x*Rt.y+m.z*Rt.x);c=C;f=T;gl_Position=V*vec4(p,1.);}`;
const PF = `precision highp float;in vec3 n,c;in float f;uniform vec3 K,A,B,S,E,F,cl,sk;uniform float sh,fg,gl;out vec4 o;
void main(){if(sh>.001){o=vec4(A*.12,sh);return;}vec3 m=normalize(n);if(dot(m,E)<-.2)m=-m;vec3 al=pow(f>1.5?sk:f>.5?cl:c,vec3(1.9));float d=dot(m,S);vec3 r=al*(K*max(d*.86+.14,0.)+mix(B,A,m.y*.5+.5)*1.1);float rim=pow(1.-max(dot(m,E),0.),2.6);r+=(K*.3+A*.3+vec3(1.,.72,.34)*gl)*rim*(.12+al);r+=al*vec3(1.,.72,.4)*gl*.5;r=mix(r,F,fg);r=r/(1.+max(r.r,max(r.g,r.b))*.16);o=vec4(pow(max(r,0.),vec3(1./2.05)),1.);}`;
interface Body { v: WebGLBuffer; c: WebGLBuffer; i: WebGLBuffer; nv: number; n: number; f: number }
export interface Walker { x: number; y?: number; z: number; s: number; r: number; a: number; b: number; mx: number; cl: V3; sk: V3; glow?: number }
export class People {
  gl: WebGL2RenderingContext; p: WebGLProgram; u: Record<string, WebGLUniformLocation | null>; m = new Map<string, Body>(); vao: WebGLVertexArrayObject;
  constructor(gl: WebGL2RenderingContext) { this.gl = gl; const p = gl.createProgram()!; for (const [t, s] of [[gl.VERTEX_SHADER, PV], [gl.FRAGMENT_SHADER, PF]] as const) { const x = gl.createShader(t)!; gl.shaderSource(x, '#version 300 es\n' + s); gl.compileShader(x); gl.attachShader(p, x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(x) || 'people'); } ['P', 'N', 'C', 'Q', 'M', 'T'].forEach((k, i) => gl.bindAttribLocation(p, i, k)); gl.linkProgram(p); this.p = p; this.u = {}; for (const k of ['V', 'I', 'Rt', 'S', 'sh', 'mx', 'K', 'A', 'B', 'E', 'F', 'cl', 'sk', 'fg', 'gl']) this.u[k] = gl.getUniformLocation(p, k); this.vao = gl.createVertexArray()!; }
  async load(url: string, pre = ''): Promise<void> {
    const r = await fetch(url); if (!r.ok) throw Error('people'); const b = await new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), h = new DataView(b).getUint32(0, true), hd = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, h))) as Record<string, [number, number, number, number]>, gl = this.gl; gl.bindVertexArray(null);
    for (const [k, [o, nv, n, f]] of Object.entries(hd)) { const at = 4 + h + o, mk = (t: number, from: number, len: number): WebGLBuffer => { const q = gl.createBuffer()!; gl.bindBuffer(t, q); gl.bufferData(t, new Uint8Array(b, from, len), gl.STATIC_DRAW); return q; }; this.m.set(pre + k, { v: mk(gl.ARRAY_BUFFER, at, nv * f * 12), c: mk(gl.ARRAY_BUFFER, at + nv * f * 12, nv * 4), i: mk(gl.ELEMENT_ARRAY_BUFFER, at + nv * f * 12 + nv * 4, n * 2), nv, n, f }); }
  }
  begin(V: Float32Array, E: V3): void { const { gl, u } = this; gl.useProgram(this.p); gl.uniformMatrix4fv(u.V, false, V); gl.uniform3fv(u.E, E); gl.bindVertexArray(this.vao); for (let i = 0; i < 6; i++) gl.enableVertexAttribArray(i); }
  light(l: Lit): void { const { gl, u } = this; gl.uniform3fv(u.K, l.K); gl.uniform3fv(u.A, l.A); gl.uniform3fv(u.B, l.B); gl.uniform3fv(u.S, l.S); gl.uniform3fv(u.F, l.F || [0, 0, 0]); }
  draw(k: string, w: Walker, shadow = 0, fg = 0): void { const m = this.m.get(k); if (!m) return; const { gl, u } = this; gl.bindBuffer(gl.ARRAY_BUFFER, m.v); const a = (w.a % m.f) * m.nv * 12, b = (w.b % m.f) * m.nv * 12; gl.vertexAttribPointer(0, 3, gl.SHORT, false, 12, a); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 12, a + 8); gl.vertexAttribPointer(3, 3, gl.SHORT, false, 12, b); gl.vertexAttribPointer(4, 3, gl.BYTE, true, 12, b + 8); gl.bindBuffer(gl.ARRAY_BUFFER, m.c); gl.vertexAttribPointer(2, 3, gl.UNSIGNED_BYTE, true, 4, 0); gl.vertexAttribPointer(5, 1, gl.UNSIGNED_BYTE, false, 4, 3); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.uniform4f(u.I, w.x, w.y || 0, w.z, w.s); gl.uniform2f(u.Rt, Math.cos(w.r), Math.sin(w.r)); gl.uniform1f(u.mx, w.mx); gl.uniform1f(u.sh, shadow); gl.uniform1f(u.fg, fg); gl.uniform3fv(u.cl, w.cl); gl.uniform3fv(u.sk, w.sk); gl.uniform1f(u.gl, w.glow || 0); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); }
}
