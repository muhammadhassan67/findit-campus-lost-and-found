import Tesseract from 'tesseract.js';

/**
 * Extract printed text (e.g. Student Name, Roll No, Brand) from an image using Tesseract.js in browser.
 */
export async function extractTextFromImage(imageDataUrl, onProgress) {
  const result = await Tesseract.recognize(imageDataUrl, 'eng', {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onProgress?.(Math.round(m.progress * 100));
      }
    },
  });
  return result.data.text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 1)
    .join(' | ');
}
