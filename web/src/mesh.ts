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
const FS = `precision highp float;in vec3 n,c;in float f,k,hh;uniform vec3 K,A,B,S,E,F;uniform float sh,nt,gh,fg;out vec4 o;
void main(){if(k<.004)discard;if(sh>.001){o=vec4(A*.12,sh*k);return;}vec3 m=normalize(n);vec3 al=pow(c,vec3(1.9));float d=dot(m,S);bool win=abs(f-.502)<.02,met=abs(f-.251)<.02,lf=abs(f-.1255)<.02;
 float df=lf?max(d*.62+.38,0.):max(d,0.);vec3 r=al*(K*df+mix(B,A,m.y*.5+.5));vec3 hv=normalize(S+E);float sp=pow(max(dot(m,hv),0.),met?26.:18.);r+=K*sp*(met?.95:.05);if(met){float fr=.5+.5*reflect(-E,m).y;r=r*.72+al*mix(B,A,fr)*1.5;}
 float rim=pow(1.-max(dot(m,E),0.),3.);r+=(K*.12+A*.22)*rim*al*2.;
 if(win)r=mix(al*(K*df*.5+A*.8)*.55,vec3(1.5,1.02,.5),nt);
 r=mix(r,F,fg);r=r/(1.+max(r.r,max(r.g,r.b))*.16);r=pow(max(r,0.),vec3(1./2.05));
 if(gh>0.){float ed=pow(1.-abs(dot(m,E)),1.4);o=vec4(mix(vec3(.55,.8,.95),vec3(1.,.93,.74),ed),gh*(.16+.62*ed));return;}o=vec4(r,1.);}`;
/** الضوء عند مكان ما: شمس أو قمر، ولون السماء، وما ترده الأرض */
export interface Lit { K: V3; A: V3; B: V3; S: V3; nt: number; F?: V3; fg?: number }
export interface Put { x: number; y?: number; z: number; s: number; r?: number; grow?: number; ghost?: number; sway?: number }
export class Kit {
  gl: WebGL2RenderingContext; pr: ReturnType<typeof shader>; m = new Map<string, Mesh>(); t = 0;
  constructor(gl: WebGL2RenderingContext) { this.gl = gl; this.pr = shader(gl, VS, FS, ['V', 'I', 'Rt', 'S', 'W', 'G', 'sh', 'fl', 'PC', 'K', 'A', 'B', 'E', 'F', 'nt', 'gh', 'fg']); }
  async load(url: string): Promise<void> {
    const r = await fetch(url); if (!r.ok || typeof DecompressionStream === 'undefined') throw Error('models'); const b = await new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), h = new DataView(b).getUint32(0, true), hd = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, h))) as Record<string, [number, number, number, V3[]]>, gl = this.gl;
    for (const [k, [o, nv, ni, parts]] of Object.entries(hd)) { const at = 4 + h + o, vao = gl.createVertexArray()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(b, at, nv * 16), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(b, at + nv * 16, ni * 2), gl.STATIC_DRAW);
      gl.vertexAttribPointer(0, 3, gl.SHORT, false, 16, 0); gl.vertexAttribPointer(1, 1, gl.UNSIGNED_BYTE, false, 16, 6); gl.vertexAttribPointer(2, 3, gl.BYTE, true, 16, 8); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 16, 12); for (const i of [0, 1, 2, 3]) gl.enableVertexAttribArray(i); gl.bindVertexArray(null); this.m.set(k, { vao, n: ni, parts }); }
  }
  /** قبل مجموعة رسم: الكاميرا واتجاه النظر */
  begin(V: Float32Array, E: V3, t: number): void { const { gl, pr } = this; gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u.V, false, V); gl.uniform3fv(pr.u.E, E); this.t = t; }
  light(l: Lit): void { const { gl, pr: { u } } = this; gl.uniform3fv(u.K, l.K); gl.uniform3fv(u.A, l.A); gl.uniform3fv(u.B, l.B); gl.uniform3fv(u.S, l.S); gl.uniform1f(u.nt, l.nt); gl.uniform3fv(u.F, l.F || [0, 0, 0]); gl.uniform1f(u.fg, l.fg || 0); }
  /** shadow: شفافية الظل، وصفر يرسم المجسم نفسه */
  draw(name: string, p: Put, shadow = 0): void { const m = this.m.get(name); if (!m) return; const { gl, pr: { u } } = this, r = p.r || 0; gl.uniform4f(u.I, p.x, p.y || 0, p.z, p.s); gl.uniform2f(u.Rt, Math.cos(r), Math.sin(r)); gl.uniform2f(u.W, this.t, p.sway ?? 1); gl.uniform1f(u.G, p.grow ?? 999); gl.uniform1f(u.sh, shadow); gl.uniform1f(u.gh, p.ghost || 0); gl.uniform1f(u.fl, 0); if (p.grow !== undefined) { const a = new Float32Array(192); m.parts.slice(0, 48).forEach((c, i) => a.set(c, i * 4)); gl.uniform4fv(u.PC, a); } gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); }
}
export const norm = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
