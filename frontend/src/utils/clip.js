import { env, AutoTokenizer, CLIPTextModelWithProjection, AutoProcessor, CLIPVisionModelWithProjection, RawImage } from '@huggingface/transformers';

// Allow browser caching so once downloaded, CLIP works offline
env.allowLocalModels = false;
env.useBrowserCache = true;

const MODEL_ID = 'Xenova/clip-vit-base-patch32';

let tokenizerPromise = null;
let textModelPromise = null;
let processorPromise = null;
let visionModelPromise = null;

function getTextPipeline() {
  if (!tokenizerPromise) tokenizerPromise = AutoTokenizer.from_pretrained(MODEL_ID);
  if (!textModelPromise) textModelPromise = CLIPTextModelWithProjection.from_pretrained(MODEL_ID);
  return Promise.all([tokenizerPromise, textModelPromise]);
}

function getVisionPipeline() {
  if (!processorPromise) processorPromise = AutoProcessor.from_pretrained(MODEL_ID);
  if (!visionModelPromise) visionModelPromise = CLIPVisionModelWithProjection.from_pretrained(MODEL_ID);
  return Promise.all([processorPromise, visionModelPromise]);
}

/**
 * Quietly warm up and cache CLIP models in the background so submissions are instant.
 */
export function preloadClipModels() {
  getTextPipeline().catch(() => {});
  getVisionPipeline().catch(() => {});
}

function normalize(vec) {
  let norm = 0;
  for (let i = 0; i < vec.length; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  return Array.from(vec, (v) => v / norm);
}

/**
 * Compress an uploaded image File into a max 1280px HD JPEG data URL (90% quality).
 */
export function compressImage(file, maxSize = 1280) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > height && width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Generate a 512-dim CLIP embedding from image (preferred) and/or text description.
 * Combining image + text embeddings lets text-only Lost reports match photo Found reports!
 */
export async function generateItemEmbedding({ imageDataUrl, text }) {
  const vectors = [];

  if (imageDataUrl) {
    const [processor, visionModel] = await getVisionPipeline();
    const image = await RawImage.fromURL(imageDataUrl);
    const inputs = await processor(image);
    const { image_embeds } = await visionModel(inputs);
    vectors.push(normalize(image_embeds.data));
  }

  if (text && text.trim()) {
    const [tokenizer, textModel] = await getTextPipeline();
    const inputs = tokenizer([text.trim()], { padding: true, truncation: true });
    const { text_embeds } = await textModel(inputs);
    vectors.push(normalize(text_embeds.data));
  }

  if (vectors.length === 0) return null;
  if (vectors.length === 1) return vectors[0];

  // Weighted average (image 70%, text 30%) then L2 normalize
  const combined = vectors[0].map((v, idx) => v * 0.7 + vectors[1][idx] * 0.3);
  return normalize(combined);
}
