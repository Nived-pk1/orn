/** The picture as PNG at 2 x (step 8.6 A2): the SVG drawn as an image on a canvas. A failure is a value, never a blank file. */
export const PNG_SCALE = 2;

export async function svgToPng(svg: string, width: number, height: number): Promise<Blob | undefined> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(width) * PNG_SCALE;
    canvas.height = Math.ceil(height) * PNG_SCALE;
    const context = canvas.getContext('2d');
    if (context === null) return undefined;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) => canvas.toBlob((blob) => resolve(blob ?? undefined), 'image/png'));
  } catch {
    return undefined;
  } finally {
    URL.revokeObjectURL(url);
  }
}
