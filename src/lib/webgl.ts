let able: boolean | undefined;
/** Whether this browser can draw 3D. Asked once, and the test context is given back straight away. */
export function canDraw3D() {
  if (able !== undefined) return able;
  try { const gl = document.createElement('canvas').getContext('webgl2'); able = Boolean(gl); gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { able = false; }
  return able;
}
