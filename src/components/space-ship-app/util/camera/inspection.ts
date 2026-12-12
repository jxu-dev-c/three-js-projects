import * as THREE from "three";
import { CameraRig } from "./cameraRig";

export function bindInspection(
  canvas: HTMLCanvasElement,
  rig: CameraRig,
  planet: THREE.Object3D,
  select: (x: number, y: number) => void
) {
  const pointers = new Map<number, THREE.Vector2>();
  const start = new THREE.Vector2();
  let moved = false;
  const down = (event: PointerEvent) => {
    canvas.setPointerCapture(event.pointerId);
    const point = new THREE.Vector2(event.clientX, event.clientY);
    pointers.set(event.pointerId, point);
    moved = pointers.size > 1 || event.button !== 0;
    start.copy(point);
  };
  const move = (event: PointerEvent) => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    const x = event.clientX, y = event.clientY;
    const dx = x - previous.x, dy = y - previous.y;
    if (Math.hypot(x - start.x, y - start.y) > 4) moved = true;
    if (pointers.size === 2 && rig.inspecting) {
      const other = Array.from(pointers.values()).find(p => p !== previous)!;
      rig.zoomBy(Math.hypot(x - other.x, y - other.y) / Math.max(1, previous.distanceTo(other)));
      rig.panBy(dx / 2, dy / 2);
    } else if (moved && pointers.size === 1) {
      if (!rig.inspecting) planet.rotation.y += dx * 0.006;
      else if (event.buttons === 2 || event.shiftKey) rig.panBy(dx, dy);
      else rig.orbit(dx, dy);
    }
    previous.set(x, y);
  };
  const up = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId) || moved || event.type !== "pointerup") return;
    select(event.clientX, event.clientY);
  };
  const wheel = (event: WheelEvent) => {
    if (!rig.inspecting) return;
    event.preventDefault();
    const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    rig.zoomBy(Math.exp(-pixels * (event.ctrlKey ? 0.01 : 0.002)));
  };
  const menu = (event: MouseEvent) => { if (rig.inspecting) event.preventDefault(); };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("contextmenu", menu);
  canvas.addEventListener("wheel", wheel, { passive: false });
  return () => {
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerup", up);
    canvas.removeEventListener("pointercancel", up);
    canvas.removeEventListener("contextmenu", menu);
    canvas.removeEventListener("wheel", wheel);
  };
}
