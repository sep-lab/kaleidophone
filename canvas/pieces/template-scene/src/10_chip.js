// The few WebGL2 calls a scene needs, once: a program, a float target, "draw this over the whole picture".
// Everything a scene piece draws goes through its own canvas; there is no 2D stage in between.
let gl = null;

function chipOpen(canvas) {
  // preserveDrawingBuffer: the renderer reads the picture back after it was drawn
  gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error('this browser has no WebGL2');
  gl.getExtension('EXT_color_buffer_float');   // targets that hold more light than white
}

function chipProgram(fragment) {
  const shader = (type, text) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, `#version 300 es\nprecision highp float;\nprecision highp int;\n${text}`);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'a shader did not compile');
    return s;
  };
  const p = gl.createProgram();
  // one triangle that covers the picture, made of nothing: gl_VertexID
  gl.attachShader(p, shader(gl.VERTEX_SHADER, 'void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }'));
  gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'a program did not link');
  return { p, at: {} };
}

function chipTarget(w, h) {
  const tex = gl.createTexture(), fb = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  return { tex, fb, w, h };
}

// Draw `program` over all of `target` (null: the canvas). A uniform is a number, an array of 2 to 4 numbers,
// a Float32Array (an array of vec4) or a target (its picture).
function chipDraw(program, target, uniforms) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
  gl.viewport(0, 0, target ? target.w : gl.canvas.width, target ? target.h : gl.canvas.height);
  gl.useProgram(program.p);
  let unit = 0;
  for (const [name, v] of Object.entries(uniforms)) {
    const at = program.at[name] ??= gl.getUniformLocation(program.p, name);
    if (v.tex) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex); gl.uniform1i(at, unit++); }
    else if (v instanceof Float32Array) gl.uniform4fv(at, v);
    else if (Array.isArray(v)) gl[`uniform${v.length}f`](at, ...v);
    else gl.uniform1f(at, v);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
