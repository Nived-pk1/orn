/** The picture as PNG at 2 x (step 8.6 A2): the SVG drawn as an image on a canvas. A failure is a value, never a blank file. */
export const PNG_SCALE = 2;

export async function svgToPng(svg: string, width: number, height: number): Promise<Blob | undefined> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const wide = Math.ceil(width) * PNG_SCALE;
    const high = Math.ceil(height) * PNG_SCALE;
    canvas.width = wide;
    canvas.height = high;
    const context = canvas.getContext('2d');
    if (context === null || canvas.width !== wide || canvas.height !== high) return undefined;
    context.drawImage(image, 0, 0, wide, high);
    // A canvas over the engine's limit (WebKit, iOS) draws nothing and says nothing. The paper covers the whole picture, so a far
    // corner that is still empty means it was not painted (step 8.7).
    if (context.getImageData(wide - 1, high - 1, 1, 1).data[3] === 0) return undefined;
    return await new Promise((resolve) => canvas.toBlob((blob) => resolve(blob ?? undefined), 'image/png'));
  } catch {
    return undefined;
  } finally {
    URL.revokeObjectURL(url);
  }
}
