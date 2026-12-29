/**
 * Minimal WebGL2 renderer for Blood-generated meshes.
 * Shading and geometry come from Blood; this only draws.
 */
const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 a_pos;
layout(location=1) in vec3 a_nrm;
layout(location=2) in vec3 a_col;
layout(location=3) in float a_pick;
uniform mat4 u_vp;
out vec3 v_col;
out vec3 v_nrm;
out float v_pick;
void main(){
  v_col = a_col;
  v_nrm = a_nrm;
  v_pick = a_pick;
  gl_Position = u_vp * vec4(a_pos, 1.0);
}`;

const FS = `#version 300 es
precision mediump float;
in vec3 v_col;
in vec3 v_nrm;
in float v_pick;
uniform mediump float u_selected;
uniform mediump vec3 u_sun;
out vec4 outColor;
void main(){
  vec3 n = normalize(v_nrm);
  float ndl = clamp(dot(n, normalize(u_sun)), 0.0, 1.0);
  float ambient = 0.52;
  float lit = ambient + 0.48 * ndl;
  vec3 col = v_col * lit;
  if (u_selected > 0.5 && abs(v_pick - u_selected) < 0.1) {
    col = mix(col, vec3(0.92, 0.62, 0.22), 0.5);
  }
  // Soft contact grounding under walls (side faces darker near ground).
  float side = 1.0 - abs(n.y);
  col *= mix(1.0, 0.9, side * 0.35);
  outColor = vec4(col, 1.0);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || "shader compile failed");
  }
  return s;
}

export function createRenderer(canvas) {
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    alpha: false,
    // Needed for canvas capture / readPixels from tests and screenshots.
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  if (!gl) throw new Error("WebGL2 required");

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || "link failed");
  }

  const uVp = gl.getUniformLocation(prog, "u_vp");
  const uSel = gl.getUniformLocation(prog, "u_selected");
  const uSun = gl.getUniformLocation(prog, "u_sun");

  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  const ibo = gl.createBuffer();
  let indexCount = 0;

  const routeVao = gl.createVertexArray();
  const routeVbo = gl.createBuffer();
  const routeIbo = gl.createBuffer();
  let routeIndexCount = 0;

  function uploadMesh(vao, vbo, ibo, vertices, indices) {
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    const stride = 40;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 36);
    gl.bindVertexArray(null);
  }

  return {
    gl,
    resize(cssW, cssH, dpr) {
      const w = Math.max(1, Math.floor(cssW * dpr));
      const h = Math.max(1, Math.floor(cssH * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
    },
    setMesh(vertices, indices) {
      uploadMesh(vao, vbo, ibo, vertices, indices);
      indexCount = indices.length;
    },
    setRoute(vertices, indices) {
      uploadMesh(routeVao, routeVbo, routeIbo, vertices, indices);
      routeIndexCount = indices.length;
    },
    draw(vp, selectedPick) {
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.clearColor(0.72, 0.8, 0.7, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(prog);
      gl.uniformMatrix4fv(uVp, false, vp);
      gl.uniform1f(uSel, selectedPick || 0);
      // Consistent afternoon sun from SW
      gl.uniform3f(uSun, 0.45, 0.82, 0.35);

      if (indexCount) {
        gl.bindVertexArray(vao);
        gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_INT, 0);
      }
      if (routeIndexCount) {
        gl.disable(gl.DEPTH_TEST);
        gl.bindVertexArray(routeVao);
        gl.uniform1f(uSel, 0);
        gl.drawElements(gl.TRIANGLES, routeIndexCount, gl.UNSIGNED_INT, 0);
        gl.enable(gl.DEPTH_TEST);
      }
      gl.bindVertexArray(null);
    },
  };
}
