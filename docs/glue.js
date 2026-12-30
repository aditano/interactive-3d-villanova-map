/**
 * Thin browser host for the Blood WASM campus engine.
 * Blood owns camera, picking, routing, mesh generation, and app state.
 * This file only loads WASM, uploads buffers to WebGL, and forwards input/UI.
 *
 * Note: Blood `u64` crosses wasm as JS BigInt. Keep App handles as BigInt.
 */
export async function loadBlood(wasmUrl) {
  const imports = {};
  const res = await fetch(wasmUrl);
  const buf = await res.arrayBuffer();
  const { instance } = await WebAssembly.instantiate(buf, imports);
  const exp = instance.exports;
  if (typeof exp.__wasm_call_ctors === "function") exp.__wasm_call_ctors();
  return exp;
}

function asU32(n) {
  if (typeof n === "bigint") return Number(n & 0xffffffffn);
  return n >>> 0;
}

export function allocF32(exp, count) {
  const bytes = count * 4;
  const ptr = asU32(exp.blood_alloc(bytes, 16));
  if (!ptr) throw new Error("blood_alloc failed");
  return { ptr, bytes, count };
}

export function allocU32(exp, count) {
  const bytes = count * 4;
  const ptr = asU32(exp.blood_alloc(bytes, 16));
  if (!ptr) throw new Error("blood_alloc failed");
  return { ptr, bytes, count };
}

export function allocU8(exp, count) {
  const ptr = asU32(exp.blood_alloc(count, 1));
  if (!ptr) throw new Error("blood_alloc failed");
  return { ptr, bytes: count };
}

export function free(exp, block) {
  if (block?.ptr) exp.blood_free(block.ptr, block.bytes);
}

export function writeBytes(exp, text) {
  const enc = new TextEncoder();
  const bytes = enc.encode(text);
  const block = allocU8(exp, Math.max(1, bytes.length));
  new Uint8Array(exp.memory.buffer, block.ptr, bytes.length).set(bytes);
  block.len = bytes.length;
  return block;
}

export function readUtf8(exp, ptr, len) {
  if (!len) return "";
  return new TextDecoder().decode(new Uint8Array(exp.memory.buffer, ptr, len));
}

/** @returns {bigint} App handle, or 0n on failure */
export function callLoad(exp, jsonText) {
  const block = writeBytes(exp, jsonText);
  try {
    const h = exp.vm_load(block.ptr, block.len);
    return typeof h === "bigint" ? h : BigInt(h >>> 0);
  } finally {
    free(exp, block);
  }
}

export function callSetSearch(exp, handle, q) {
  const block = writeBytes(exp, q);
  try {
    return !!exp.vm_set_search(handle, block.ptr, block.len);
  } finally {
    free(exp, block);
  }
}

export function callSetCategory(exp, handle, cat) {
  const block = writeBytes(exp, cat);
  try {
    return !!exp.vm_set_category(handle, block.ptr, block.len);
  } finally {
    free(exp, block);
  }
}

export function readJson(exp, handle, fn, cap = 256 * 1024) {
  const block = allocU8(exp, cap);
  try {
    const n = asU32(fn(handle, block.ptr, block.bytes));
    if (!n) return null;
    return JSON.parse(readUtf8(exp, block.ptr, n));
  } finally {
    free(exp, block);
  }
}

export function readViewProj(exp, handle) {
  const block = allocF32(exp, 16);
  try {
    if (!exp.vm_view_proj(handle, block.ptr, block.count)) return null;
    return Array.from(new Float32Array(exp.memory.buffer, block.ptr, 16));
  } finally {
    free(exp, block);
  }
}

export function readCameraEye(exp, handle) {
  if (typeof exp.vm_camera_eye !== "function") return null;
  const block = allocF32(exp, 3);
  try {
    if (!exp.vm_camera_eye(handle, block.ptr, block.count)) return null;
    const a = new Float32Array(exp.memory.buffer, block.ptr, 3);
    return [a[0], a[1], a[2]];
  } finally {
    free(exp, block);
  }
}

export function copyMesh(exp, handle) {
  const vc = asU32(exp.vm_mesh_vertex_count(handle));
  const ic = asU32(exp.vm_mesh_index_count(handle));
  const vBlock = allocF32(exp, vc * 10);
  const iBlock = allocU32(exp, ic);
  try {
    const nv = asU32(exp.vm_copy_vertices(handle, vBlock.ptr, vBlock.count));
    const ni = asU32(exp.vm_copy_indices(handle, iBlock.ptr, iBlock.count));
    const vertices = new Float32Array(exp.memory.buffer.slice(vBlock.ptr, vBlock.ptr + nv * 10 * 4));
    const indices = new Uint32Array(exp.memory.buffer.slice(iBlock.ptr, iBlock.ptr + ni * 4));
    return { vertices, indices };
  } finally {
    free(exp, vBlock);
    free(exp, iBlock);
  }
}

export function copyRouteMesh(exp, handle) {
  const vc = asU32(exp.vm_route_vertex_count(handle));
  const ic = asU32(exp.vm_route_index_count(handle));
  if (!vc || !ic) return { vertices: new Float32Array(), indices: new Uint32Array() };
  const vBlock = allocF32(exp, vc * 10);
  const iBlock = allocU32(exp, ic);
  try {
    const nv = asU32(exp.vm_copy_route_vertices(handle, vBlock.ptr, vBlock.count));
    const ni = asU32(exp.vm_copy_route_indices(handle, iBlock.ptr, iBlock.count));
    const vertices = new Float32Array(exp.memory.buffer.slice(vBlock.ptr, vBlock.ptr + nv * 10 * 4));
    const indices = new Uint32Array(exp.memory.buffer.slice(iBlock.ptr, iBlock.ptr + ni * 4));
    return { vertices, indices };
  } finally {
    free(exp, vBlock);
    free(exp, iBlock);
  }
}

export function readRouteInfo(exp, handle) {
  const block = allocF32(exp, 4);
  try {
    if (!exp.vm_route_info(handle, block.ptr, block.count)) return null;
    const a = new Float32Array(exp.memory.buffer, block.ptr, 4);
    return { active: a[0] > 0.5, distanceM: a[1], minutes: a[2], stepCount: a[3] };
  } finally {
    free(exp, block);
  }
}

export function asI32(n) {
  if (typeof n === "bigint") return Number(n);
  return n | 0;
}

/**
 * Solar position from Blood for a UTC civil time at the loaded campus origin.
 * @returns {{ azimuth: number, elevation: number, dir: number[] } | null}
 */
export function readSunPosition(exp, handle, year, month, day, hour, minute = 0, second = 0) {
  if (typeof exp.vm_sun_position !== "function") return null;
  const block = allocF32(exp, 5);
  try {
    const ok = exp.vm_sun_position(
      handle,
      year | 0,
      month | 0,
      day | 0,
      Number(hour) || 0,
      Number(minute) || 0,
      Number(second) || 0,
      block.ptr,
      block.count,
    );
    if (!ok) return null;
    const a = new Float32Array(exp.memory.buffer, block.ptr, 5);
    return {
      azimuth: a[0],
      elevation: a[1],
      dir: [a[2], a[3], a[4]],
    };
  } finally {
    free(exp, block);
  }
}
