import * as T from '../vendor/three/three.module.min.js';

// At map scale there is no need to redraw the same distant roof outlines
// every frame. The long, low light compresses the north-south extent in
// the light camera, leaving more pixels for the short walls and bridges.
export function shadowWindow(distance) {
  if (distance >= 225) return { side: 606, top: 172, far: 2170, reach: 1010 };
  const side = distance < 8 ? 10 : distance < 34 ? 32 : distance < 80 ? 56 : distance < 147 ? 110 : 173;
  return {
    side,
    top: side < 60 ? side : side * 0.59,
    far: side < 90 ? 340 : 690,
    reach: side < 90 ? 145 : 325,
  };
}

export function sunlight(sun, direction, low, intro) {
  const centre = new T.Vector3(500, 1, 365);
  const shadow = sun.shadow,
    camera = shadow.camera;
  let previous = -1;
  return (focus, distance) => {
    const { side, top, far, reach } = shadowWindow(distance);
    const overview = side === 606;
    sun.castShadow = !low || (!intro && overview);
    shadow.autoUpdate = !overview;
    sun.target.position.copy(overview ? centre : focus);
    sun.position.copy(sun.target.position).addScaledVector(direction, reach);
    if (previous === side) return;
    previous = side;
    Object.assign(camera, { left: -side, right: side, bottom: -top, top, near: 1, far });
    shadow.bias = overview ? -0.000105 : side < 15 ? -0.000012 : -0.00012;
    shadow.normalBias = overview ? 0.134 : Math.max(0.002, side * 0.00044);
    shadow.intensity = overview ? 0.84 : 1;
    camera.updateProjectionMatrix();
    shadow.needsUpdate = sun.castShadow;
  };
}
