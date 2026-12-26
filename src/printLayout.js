export function layout(width, height, rotate = 0) {
  if (rotate === 0 || rotate === "0") return { width, height, rotate: 0 };
  if (rotate === 90 || rotate === "90") return { width: height, height: width, rotate: 90 };
  throw Error("<labl> rotate must be 0 or 90 (clockwise).");
}

// Transform pixel edges, keeping the physical paper and head coordinates fixed.
export function placement(width, left, rotate) {
  return Number(rotate) === 90 ? [0, 1, -1, 0, left + width, 0] : [1, 0, 0, 1, left, 0];
}

// Undo the feed rotation on the full sheet, including non-printable margins.
export function uprightPreview(sheet, rotate, url) {
  const box = layout(sheet.width, sheet.height, rotate);
  if (!box.rotate) return { ...box, url };
  const canvas = document.createElement("canvas");
  canvas.width = box.width;
  canvas.height = box.height;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.setTransform(0, -1, 1, 0, 0, sheet.width);
  ctx.drawImage(sheet, 0, 0);
  return { ...box, url: canvas.toDataURL() };
}
