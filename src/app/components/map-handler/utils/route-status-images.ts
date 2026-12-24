// route-status-images.ts
import type { Map as MapboxMap } from 'mapbox-gl';

// match how your type icons are registered with addImage
const ICON_PX = 64;    // image width/height
const ICON_RATIO = 1;  // pixelRatio

const STATUS_COLORS: Record<string, string> = {
  paid: 'rgba(34, 197, 94, 0.95)',
  pending: 'rgba(245, 158, 11, 0.95)',
  unbooked: 'rgba(239, 68, 68, 0.95)'
};
const STATUS_BORDER = 'rgba(30, 30, 32, 0.68)';

export function registerStatusImages(map: MapboxMap) {
  console.log('registerStatusImages');
  map.on('styleimagemissing', ({ id }) => {
    if (!id.startsWith('dots:') || map.hasImage(id)) return;
    console.log('styleimagemissing', id);
    const statuses = id.slice(5).split(',');

    const canvas = new OffscreenCanvas(ICON_PX, ICON_PX);
    const ctx = canvas.getContext('2d')!;
    // canvas px * 0.5 (icon-size) / ICON_RATIO = screen px
    const r = 7 * ICON_RATIO;        // 7px diameter
    const border = 2 * ICON_RATIO;   // 1px
    const step = 2 * r + 2 * ICON_RATIO;
    const y = ICON_PX / 2;

    statuses.forEach((s, i) => {
      const x = ICON_PX / 2 + (i - (statuses.length - 1) / 2) * step;

      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fillStyle = STATUS_COLORS[s];
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, y, r - border / 2, 0, 2 * Math.PI); // keep border inside
      ctx.lineWidth = border;
      ctx.strokeStyle = STATUS_BORDER;
      ctx.stroke();
    });

    map.addImage(id, ctx.getImageData(0, 0, ICON_PX, ICON_PX), { pixelRatio: ICON_RATIO });
  });
}