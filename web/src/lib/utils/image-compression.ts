/**
 * Client-side image compression utility for mobile & field uploads in R-MARS.
 * Automatically resizes large camera photos (e.g. 5-12 MB) down to ~200-350 KB
 * to prevent upload timeouts on cellular networks and conserve server storage.
 */

export async function compressImage(
  file: File,
  maxWidth = 1600,
  maxHeight = 1600,
  quality = 0.82
): Promise<File> {
  // If not an image or in a non-browser environment (e.g. test runner), return original
  if (!file || !file.type || !file.type.startsWith("image/")) {
    return file;
  }
  if (typeof window === "undefined" || typeof document === "undefined") {
    return file;
  }
  // Skip compression for small images (< 300 KB)
  if (file.size <= 300 * 1024) {
    return file;
  }

  try {
    return await new Promise<File>((resolve, reject) => {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);

      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        try {
          let { width, height } = img;

          // Calculate aspect ratio
          if (width > maxWidth || height > maxHeight) {
            if (width / maxWidth > height / maxHeight) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            } else {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext("2d");
          if (!ctx) {
            // If 2d context unavailable (e.g. test environment), fallback to original file
            return resolve(file);
          }

          ctx.drawImage(img, 0, 0, width, height);

          canvas.toBlob(
            (blob) => {
              if (!blob) {
                return resolve(file);
              }
              const outputName = file.name.replace(/\.[^/.]+$/, ".jpg");
              const compressedFile = new File([blob], outputName, {
                type: "image/jpeg",
                lastModified: Date.now(),
              });
              resolve(compressedFile);
            },
            "image/jpeg",
            quality
          );
        } catch {
          resolve(file);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      };

      img.src = objectUrl;
    });
  } catch {
    return file;
  }
}
