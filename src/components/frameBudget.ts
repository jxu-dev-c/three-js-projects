// Keep the full-resolution output and DOM. Limit only the expensive linear HDR
// buffer, including on large external displays. At 1440x900 this starts at 1.6x.
const HDR_PIXELS = 2304 * 1440;
const TARGET_MS = 1000 / 90;

export class FrameBudget {
  private level = 0;
  private last = 0;
  private frames = 0;
  private late = 0;
  private fast = 0;
  private stable = 0;
  private highRefresh = false;

  density(width: number, height: number, dpr: number) {
    return Math.min(dpr, 2, Math.sqrt(HDR_PIXELS / (width * height))) * (1 - 0.125 * this.level);
  }

  // Use refresh timestamps, not JS submission time. No allocation, timer
  // queries or GPU readback in the render loop. Ignore background-tab gaps.
  sample(timestamp: number) {
    const ms = timestamp - this.last;
    this.last = timestamp;
    if (ms <= 0 || ms > 90) return false;
    if (ms < TARGET_MS - 0.4) this.fast++;
    if (ms >= TARGET_MS) this.late++;
    if (++this.frames < 48) return false;

    // A stable 60 Hz display cannot present 90 frames. Don't reduce quality
    // just because it is synchronised to the monitor.
    if (this.fast >= 6) this.highRefresh = true;
    const pressure = this.highRefresh && this.late >= 4;
    this.stable = this.fast >= 47 ? this.stable + 1 : 0;
    this.frames = this.fast = this.late = 0;
    if (pressure && this.level < 3) this.level++;
    else if (this.stable >= 16 && this.level > 0) this.level--;
    else return false;
    this.stable = 0;
    return true;
  }
}
