export function reverseRows(pixels: Uint8Array, width: number, height: number) {
  const stride = width * 4;
  if (pixels.length !== stride * height) throw new Error('Invalid RGBA pixel data.');
  const result = new Uint8ClampedArray(pixels.length);
  for (let y = 0; y < height; y += 1) {
    const bottomRow = (height - 1 - y) * stride;
    result.set(pixels.subarray(bottomRow, bottomRow + stride), y * stride);
  }
  return result;
}

export function makePixelContext(width: number, height: number) {
  const canvas = typeof document === 'undefined' ? new OffscreenCanvas(width, height) : document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { alpha: false, colorSpace: 'srgb' });
  if (!context || !('putImageData' in context)) throw new Error('Unable to allocate the PNG encoding canvas.');
  return context;
}

export function placePixels(
  context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  pixels: Uint8Array,
  width: number,
  height: number,
  x = 0,
  y = 0,
) {
  context.putImageData(new ImageData(reverseRows(pixels, width, height), width, height), x, y);
}

export function pixelsToCanvas(pixels: Uint8Array, width: number, height: number) {
  const context = makePixelContext(width, height);
  placePixels(context, pixels, width, height);
  return context.canvas as HTMLCanvasElement;
}

export function encodePng(canvas: HTMLCanvasElement | OffscreenCanvas): Promise<Blob> {
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type: 'image/png' });
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error(`The browser could not encode a ${canvas.width} × ${canvas.height} image.`));
    }, 'image/png');
  });
}
