const hulls = {
 shield: {halfWidth: 27, top: -55, bottom: -7, outline: 'M-23,-45 -12,-54 14,-53 25,-42 25,-18 15,-8 -16,-8 -25,-20Z'},
 scout: {halfWidth: 20, top: -55, bottom: -6, outline: 'M-12,-54 6,-53 17,-40 15,-23 10,-20 13,-8 -13,-8 -15,-22 -20,-37Z'},
 line: {halfWidth: 23, top: -53, bottom: -7, outline: 'M-18,-48 -7,-54 12,-53 22,-42 24,-23 16,-20 14,-8 -15,-8 -17,-22 -23,-28Z'},
 cannon: {halfWidth: 28, top: -53, bottom: -8, outline: 'M-24,-50 26,-54 28,-43 13,-36 24,-26 19,-11 8,-8 -17,-8 -27,-24 -22,-36Z'}
};

export const DEFAULT_DEPTH_SCALE = {far: .95, near: 1.08};

export function unitDepthDisplay(units, projection, width, height, {far, near} = DEFAULT_DEPTH_SCALE) {
 const result = new Map();
 if (!projection.iso) return result;

 const corners = [[0, 0], [width, 0], [0, height], [width, height]];
 const depths = corners.map(([x, y]) => projection.vector(x, y).y);
 const min = Math.min(...depths), span = Math.max(...depths) - min;
 const bounds = units.map(unit => {
  const point = projection.point(unit);
  const depth = projection.vector(unit.x + .5, unit.y + .5).y;
  const offset = (depth - min) / span - .5;
  const scale = 1 + 2 * offset * (offset < 0 ? 1 - far : near - 1);
  const hull = hulls[unit.type];
  const info = {scale, obscured: false, outline: hull.outline};
  result.set(unit.id, info);
  return {
   info,
   left: point.x - hull.halfWidth * scale,
   right: point.x + hull.halfWidth * scale,
   top: point.y + hull.top * scale,
   bottom: point.y + hull.bottom * scale
  };
 });

 // Units are already in paint order. Compare body areas in projected space,
 // including terrain height, while leaving their logical tile coordinates alone.
 for (const [i, back] of bounds.entries()) {
  const area = (back.right - back.left) * (back.bottom - back.top);
  for (let j = i + 1; j < bounds.length; j++) {
   const front = bounds[j];
   const overlapX = Math.min(back.right, front.right) - Math.max(back.left, front.left);
   const overlapY = Math.min(back.bottom, front.bottom) - Math.max(back.top, front.top);
   if (overlapX <= 0 || overlapY <= 0 || overlapX * overlapY < area * .24) continue;
   back.info.obscured = true;
  }
 }
 return result;
}
