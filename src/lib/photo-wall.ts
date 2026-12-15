const GAP = 6; // gap-1.5 between and within the wall columns

export interface WallTile {
  key: string;
  idx: number;
  top: number;
  height: number;
}

type Column = { span: number; tiles: Omit<WallTile, 'key'>[] };

export function layoutPhotoWall(photos: readonly { w: number; h: number }[], count: number, width: number): Column[] {
  const tileWidth = Math.max(1, (width - (count - 1) * GAP) / count);
  const columns: Column[] = Array.from({ length: count }, () => ({ span: 0, tiles: [] }));
  const add = (column: Column, idx: number) => {
    const { w, h } = photos[idx];
    const height = tileWidth * (h / w);
    column.tiles.push({ idx, top: column.span, height });
    column.span += height + GAP;
  };
  for (const idx of photos.keys()) {
    add(columns.reduce((shortest, column) => column.span < shortest.span ? column : shortest), idx);
  }
  // A small album can repeat a source photograph across multiple columns.
  if (photos.length > 0) columns.forEach((column, i) => {
    if (!column.tiles.length) add(column, i % photos.length);
  });
  return columns;
}

export function tilesInView(column: Column, col: number, start: number, end: number): WallTile[] {
  if (!column.span) return [];
  const tiles: WallTile[] = [];
  for (let cycle = Math.max(0, Math.floor(start / column.span)); cycle * column.span < end; cycle++) {
    const offset = cycle * column.span;
    for (const tile of column.tiles) {
      const top = offset + tile.top;
      if (top >= end) break;
      if (top + tile.height > start) tiles.push({ ...tile, top, key: `${col}-${cycle}-${tile.idx}` });
    }
  }
  return tiles;
}

/** Locate a photograph in the nearest cycle, including tiles outside the render window. */
export function nearestPhotoTile(columns: Column[], idx: number, center: number): WallTile | undefined {
  let nearest: WallTile | undefined;
  let distance = Infinity;
  columns.forEach((column, col) => {
    const tile = column.tiles.find((item) => item.idx === idx);
    if (!tile) return;
    const cycle = Math.max(0, Math.round((center - tile.top - tile.height / 2) / column.span));
    const top = cycle * column.span + tile.top;
    const delta = Math.abs(top + tile.height / 2 - center);
    if (delta < distance) {
      nearest = { ...tile, top, key: `${col}-${cycle}-${idx}` };
      distance = delta;
    }
  });
  return nearest;
}
