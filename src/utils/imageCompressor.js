/**
 * Resizes and compresses JPG/JPEG/PNG/WEBP images on the client so photos from
 * laptop or mobile galleries upload quickly and stay compact in cloud/database storage.
 */
export function compressImageFileToDataUrl(file, maxDimension = 480, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const originalDataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width <= maxDimension && height <= maxDimension && file.size <= 120 * 1024) {
            resolve({ dataUrl: originalDataUrl, mimeType: file.type });
            return;
          }
          const scale = Math.min(1, maxDimension / Math.max(width, height));
          const targetW = Math.max(1, Math.round(width * scale));
          const targetH = Math.max(1, Math.round(height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, targetW, targetH);

          const targetMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          const compressed = canvas.toDataURL(targetMime, quality);
          resolve({ dataUrl: compressed, mimeType: targetMime });
        } catch (err) {
          resolve({ dataUrl: originalDataUrl, mimeType: file.type });
        }
      };
      img.src = originalDataUrl;
    };
    reader.readAsDataURL(file);
  });
}
