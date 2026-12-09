export function groupNearbyPins(points: readonly { x: number; y: number }[], radius = 42): number[][] {
  const groups: number[][] = [];
  const visited = new Set<number>();
  for (let start = 0; start < points.length; start++) {
    if (visited.has(start)) continue;
    const group = [start]; visited.add(start);
    for (let cursor = 0; cursor < group.length; cursor++) {
      const point = points[group[cursor]];
      for (let next = 0; next < points.length; next++) {
        if (!visited.has(next) && Math.hypot(point.x - points[next].x, point.y - points[next].y) < radius) {
          visited.add(next); group.push(next);
        }
      }
    }
    groups.push(group);
  }
  return groups;
}
