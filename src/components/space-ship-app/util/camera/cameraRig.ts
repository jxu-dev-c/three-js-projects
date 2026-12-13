import * as THREE from "three";

// Damped camera that idles on the planet overview and flies in to frame a
// selected site. Framing works in screen space: UI insets describe the free
// region (between header, panel, sheet...), a lens shift centres the subject
// in that region, and the focus distance makes the model fit inside it.

export interface FocusTarget {
  object: THREE.Object3D;
  radius: number;
  halfSize: THREE.Vector3;
  surface: boolean;
}

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

const IDENTITY = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

interface Travel {
  from: THREE.Vector3;
  fromTarget: THREE.Vector3;
  t: number;
  // wall-clock start, so slow frames (shader compiles) cannot stretch a flight
  startedAt: number;
  duration: number;
}
const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
// Oblique views of the +Z elevation. Look further down on flat assemblies.
function initialPitch(object: THREE.Object3D) {
  switch (object.name) {
    case "STN-02":
    case "LNA-01":
    case "LNA-02": return 0.66;
    case "STN-01": return 0.55;
    default: return 0.38;
  }
}

const OVERVIEW_FILL = 0.42;

export class CameraRig {
  camera: THREE.PerspectiveCamera;
  basePosition: THREE.Vector3;
  baseTarget: THREE.Vector3;
  mouse = { x: 0, y: 0 };
  // planet radius to keep in frame on the overview (narrow screens back off)
  planetRadius = 0;
  overviewZoom = 1;
  insets: { overview: Insets; focus: Insets } = { overview: NO_INSETS, focus: NO_INSETS };

  private focus: FocusTarget | null = null;
  private travel: Travel | null = null;
  private baseFov: number;
  private control = new THREE.Vector3();
  private pullBack = new THREE.Vector3();
  private flightLook = new THREE.Vector3();
  private position = new THREE.Vector3();
  private target = new THREE.Vector3();
  private goalPosition = new THREE.Vector3();
  private goalTarget = new THREE.Vector3();
  private shift = new THREE.Vector2();
  private goalShift = new THREE.Vector2();
  private site = new THREE.Vector3();
  private frame = new THREE.Quaternion();
  private view = new THREE.Quaternion();
  private angles = new THREE.Euler(0, 0, 0, "YXZ");
  private corner = new THREE.Vector3();
  private direction = new THREE.Vector3();
  private destination = new THREE.Vector3();
  private arc = new THREE.Quaternion();
  private goalUp = new THREE.Vector3();
  private yaw = 0;
  private pitch = 0;
  private magnification = 1;
  private pan = new THREE.Vector2();
  private settling = false;
  private parallax = new THREE.Vector3();
  private baseDirection = new THREE.Vector3();
  private clock = new THREE.Clock();
  private reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  private handheldTime = 0;

  constructor(
    camera: THREE.PerspectiveCamera,
    basePosition: THREE.Vector3,
    baseTarget: THREE.Vector3
  ) {
    this.camera = camera;
    this.baseFov = camera.fov;
    this.basePosition = basePosition.clone();
    this.baseTarget = baseTarget.clone();
    this.position.copy(basePosition);
    this.target.copy(baseTarget);
    camera.position.copy(basePosition);
    camera.lookAt(baseTarget);
  }

  // fly to another planet's overview along an arc
  travelTo(target: THREE.Vector3, position: THREE.Vector3, duration: number) {
    this.travel = {
      from: this.position.clone(),
      fromTarget: this.target.clone(),
      t: 0,
      startedAt: performance.now(),
      duration,
    };
    this.baseTarget.copy(target);
    this.basePosition.copy(position);
  }

  // 0 → 1 across a flight, 1 when parked
  get progress() {
    return this.travel ? this.travel.t : 1;
  }

  get lookTarget() {
    return this.target;
  }

  // The site stays fixed while the camera's look target eases toward it.
  get orbitalTarget() {
    return this.focus && !this.focus.surface && !this.travel ? this.focus.object : null;
  }

  get focusPosition() {
    return this.focus ? this.site : null;
  }

  setFocus(focus: FocusTarget | null) {
    if (this.focus === focus) return;
    this.focus = focus;
    this.settling = true;
    this.resetView();
  }

  get focusRadius() {
    return this.focus?.radius ?? 1;
  }

  get inspecting() {
    return this.focus !== null;
  }

  resetView() {
    this.magnification = 1;
    this.pan.set(0, 0);
    this.yaw = 0.54;
    this.pitch = this.focus ? initialPitch(this.focus.object) : 0;
  }

  orbit(dx: number, dy: number) {
    this.yaw -= dx * 0.007;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.007, this.focus?.surface ? 0.08 : -1.48, 1.48);
  }

  zoomBy(factor: number) {
    const previous = this.magnification;
    this.magnification = THREE.MathUtils.clamp(previous * factor, 0.55, 5);
    this.pan.multiplyScalar(this.magnification / previous);
    if (this.magnification <= 1) this.pan.set(0, 0);
  }

  panBy(dx: number, dy: number) {
    this.pan.x -= dx;
    this.pan.y -= dy;
    const limit = Math.max(this.magnification - 1, 0) * 0.5;
    this.pan.x = THREE.MathUtils.clamp(this.pan.x, -innerWidth * limit, innerWidth * limit);
    this.pan.y = THREE.MathUtils.clamp(this.pan.y, -innerHeight * limit, innerHeight * limit);
  }

  // Project the eight corners of the complete assembly, including the docked
  // craft. Optical zoom keeps the camera outside the hull even at 5x.
  private focusPose({ object, radius, halfSize, surface }: FocusTarget) {
    const insets = this.insets.focus;
    const width = Math.max(80, innerWidth - insets.left - insets.right);
    const height = Math.max(80, innerHeight - insets.top - insets.bottom);
    object.getWorldPosition(this.site);
    object.getWorldQuaternion(this.frame);
    const distance = radius * 3.6;
    this.view.setFromEuler(this.angles.set(-initialPitch(object), 0.54, 0, "YXZ")).invert();
    let extent = 0;
    for (let i = 0; i < 8; i++) {
      const v = this.corner.set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1)
        .multiply(halfSize).applyQuaternion(this.view);
      extent = Math.max(extent, Math.max(Math.abs(v.x) / width, Math.abs(v.y) / height) / (distance - v.z));
    }
    this.view.setFromEuler(this.angles.set(-this.pitch, this.yaw, 0, "YXZ")).premultiply(this.frame);
    this.goalUp.copy(UP).applyQuaternion(this.view);
    // On the inward side of a low orbit, shorten the camera boom to
    // stay above the planet. Compensate optically for the closer viewpoint.
    this.direction.set(0, 0, 1).applyQuaternion(this.view);
    const radial = this.destination.subVectors(this.site, this.baseTarget);
    const along = -radial.dot(this.direction);
    const discriminant = along * along - radial.lengthSq() + (this.planetRadius + 1) ** 2;
    const range = !surface && along > 0 && discriminant >= 0
      ? THREE.MathUtils.clamp(along - Math.sqrt(discriminant), radius * 1.2, distance) : distance;
    this.goalPosition.copy(this.site).addScaledVector(this.direction, range);
    this.goalTarget.copy(this.site);
    this.regionShift(insets, this.goalShift).add(this.pan);
    // Keep some terrain around a landing site. A spinning octagon
    // leaves the corners of its bounding box empty.
    const fill = surface ? 0.83 : object.name === "STN-02" ? 1.22 : 0.92;
    return fill * (range / distance) * this.magnification * Math.tan(THREE.MathUtils.degToRad(this.baseFov / 2)) / (innerHeight * extent);
  }

  setInsets(insets: { overview: Insets; focus: Insets }) {
    this.insets = insets;
  }

  // pixel offset from the viewport centre to the free region's centre
  private regionShift(insets: Insets, out: THREE.Vector2) {
    return out.set((insets.right - insets.left) / 2, (insets.bottom - insets.top) / 2);
  }

  // distance at which a sphere of `radius` spans `fill` of the free region
  private fitDistance(radius: number, insets: Insets, fill: number) {
    const width = window.innerWidth - insets.left - insets.right;
    const height = window.innerHeight - insets.top - insets.bottom;
    const targetPx = Math.max(Math.min(width, height), 120) * fill;
    const pxPerUnitAtOne =
      window.innerHeight / 2 / Math.tan(THREE.MathUtils.degToRad(this.baseFov / 2));
    return Math.max((radius * pxPerUnitAtOne) / targetPx, radius * 1.6, 4);
  }

  // Perturb only the rendered pose. Orbit, pan and subsequent flights always
  // start from the unshaken position and aim point.
  private handheld(dt: number) {
    if (!this.focus || this.travel || this.reduced?.matches) {
      this.handheldTime = 0;
      return;
    }
    this.handheldTime += dt;
    const t = this.handheldTime;
    const gain = THREE.MathUtils.smoothstep(t, 0.3, 1.15);
    const camera = this.camera;
    // Limit the displacement to a fraction of the short side, even at 5x.
    const scale = gain / Math.max(camera.projectionMatrix.elements[0], camera.projectionMatrix.elements[5]);
    const breath = Math.sin(1.72 * t + 0.6 * Math.sin(0.87 * t));
    const sway = Math.sin(1.19 * t + 0.7 * Math.sin(2.1 * t));
    const offset = scale * this.focus.radius * 0.012;
    camera.translateX(offset * sway);
    camera.translateY(offset * breath);

    // Slow grip corrections and a much smaller, irregular wrist tremor.
    const tremor = 0.0012 + 0.0006 * Math.sin(3.1 * t);
    const pitch = 0.011 * breath + 0.003 * Math.sin(6.7 * t) + tremor * Math.sin(41 * t + sway);
    const yaw = 0.012 * sway + 0.004 * Math.sin(4.3 * t) + tremor * Math.sin(53 * t + breath);
    const roll = 0.004 * Math.sin(1.57 * t + sway) + 0.0013 * Math.sin(5.4 * t);
    camera.quaternion.multiply(this.view.setFromEuler(this.angles.set(scale * pitch, scale * yaw, gain * roll)));
  }

  update() {
    const dt = Math.min(this.clock.getDelta(), 0.1);

    let zoom = this.overviewZoom;
    this.goalUp.copy(UP);
    if (this.focus) {
      zoom = this.focusPose(this.focus);
    } else {
      // keep the authored overview, backing off only when the planet would not fit
      this.baseDirection.copy(this.basePosition).sub(this.baseTarget);
      const distance = Math.max(
        this.baseDirection.length(),
        this.planetRadius
          ? this.fitDistance(this.planetRadius * 1.15, this.insets.overview, OVERVIEW_FILL)
          : 0
      );
      this.goalPosition
        .copy(this.baseTarget)
        .addScaledVector(this.baseDirection.normalize(), distance);
      this.goalTarget
        .copy(this.baseTarget)
        .add(this.parallax.set(this.mouse.x * -2.5, this.mouse.y * -2, 0));
      this.regionShift(this.insets.overview, this.goalShift);
    }

    const k = 1 - Math.exp(-dt * (this.settling ? 4.8 : this.focus ? 18 : 3.5));
    this.camera.zoom = THREE.MathUtils.lerp(this.camera.zoom, zoom, k);
    this.camera.up.lerp(this.goalUp, k).normalize();
    this.shift.lerp(this.goalShift, k);

    if (this.travel) {
      const travel = this.travel;
      travel.t = Math.min((performance.now() - travel.startedAt) / 1000 / travel.duration, 1);
      const e = easeInOutCubic(travel.t);
      const span = travel.from.distanceTo(this.goalPosition);

      // arc: rise above the line and pull back from both planets mid-flight
      this.pullBack
        .copy(travel.from)
        .sub(travel.fromTarget)
        .normalize()
        .add(this.flightLook.copy(this.goalPosition).sub(this.goalTarget).normalize());
      this.control
        .copy(travel.from)
        .add(this.goalPosition)
        .multiplyScalar(0.5)
        .addScaledVector(UP, span * 0.12)
        .addScaledVector(this.pullBack, span * 0.12);
      const a = (1 - e) * (1 - e);
      const b = 2 * (1 - e) * e;
      const c = e * e;
      this.position
        .copy(travel.from)
        .multiplyScalar(a)
        .addScaledVector(this.control, b)
        .addScaledVector(this.goalPosition, c);

      // swing toward the destination early so the flight reads as heading somewhere
      this.target.lerpVectors(travel.fromTarget, this.goalTarget, easeInOutCubic(Math.min(travel.t / 0.55, 1)));
      this.camera.fov = this.baseFov + 9 * Math.sin(Math.PI * e);
      if (travel.t >= 1) {
        this.travel = null;
        this.camera.fov = this.baseFov;
      }
    } else {
      if (this.settling) {
        // Follow the curvature of the planet when switching to a far-side site.
        const from = this.direction.subVectors(this.position, this.baseTarget);
        const to = this.destination.subVectors(this.goalPosition, this.baseTarget);
        const r = THREE.MathUtils.lerp(from.length(), to.length(), k);
        this.arc.setFromUnitVectors(from.normalize(), to.normalize()).slerp(IDENTITY, 1 - k);
        this.position.copy(from).applyQuaternion(this.arc).multiplyScalar(r).add(this.baseTarget);
        if (this.position.distanceTo(this.goalPosition) < (this.focus?.radius ?? 10) * 0.08) this.settling = false;
      } else {
        this.position.lerp(this.goalPosition, k);
      }
      this.target.lerp(this.goalTarget, k);
    }

    this.camera.position.copy(this.position);
    this.camera.lookAt(this.target);
    // lens shift: the look target lands at the free region's centre
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.setViewOffset(w, h, this.shift.x, this.shift.y, w, h);
    this.handheld(dt);
  }
}
