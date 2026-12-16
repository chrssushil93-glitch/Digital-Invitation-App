/**
 * Where the guest's eye sits relative to the card as they tilt their phone, for the living scene
 * (components/useLiveScene.ts): x and y from -1 to 1, 0 in the middle, y growing downwards like the
 * screen. Tipping the phone's right edge away puts the eye to the left; tipping its top edge towards
 * the guest puts the eye below. A full swing is TILT_RANGE degrees either way from the resting pose.
 */
export const TILT_RANGE = 18;

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

/**
 * beta and gamma: the phone's tilt front to back and side to side (DeviceOrientationEvent), against its
 * resting pose; angle: how far the screen is turned (screen.orientation.angle), taken as the nearest of
 * 0, 90, 180 and 270, so the eye moves the way the picture on the screen is turned.
 */
export function tiltOffset(beta: number, gamma: number, angle: number, rest: { beta: number; gamma: number }): [x: number, y: number] {
  const dx = clamp(-(gamma - rest.gamma) / TILT_RANGE);
  const dy = clamp((beta - rest.beta) / TILT_RANGE);
  const quarter = ((Math.round(angle / 90) % 4) + 4) % 4;
  // the screen turned a quarter at a time: the phone's own axes turned back the same way
  const [x, y] = quarter === 1 ? [dy, -dx] : quarter === 2 ? [-dx, -dy] : quarter === 3 ? [-dy, dx] : [dx, dy];
  return [x + 0, y + 0];
}
