import { MAX_LOCAL_SCAN_ITEMS, MAX_LOCAL_SELECTION_BYTES } from '../constants';

const MAX_VIDEO_SIZE = 250 * 1024 * 1024;

export async function videoToJpegFrames(file: File): Promise<File[]> {
  if (file.size > MAX_VIDEO_SIZE) {
    throw new Error(`${file.name} is larger than the 250 MB video limit.`);
  }
  const video = document.createElement('video');
  const objectUrl = URL.createObjectURL(file);
  video.preload = 'metadata';
  video.muted = true;
  video.playsInline = true;
  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error(`${file.name} could not be opened in time.`)), 20_000);
      video.onloadedmetadata = () => { window.clearTimeout(timeout); resolve(); };
      video.onerror = () => {
        window.clearTimeout(timeout);
        reject(new Error(`${file.name} could not be decoded. Try an MP4 or WebM video supported by this browser.`));
      };
      video.src = objectUrl;
      video.load();
    });
    if (!Number.isFinite(video.duration) || video.duration <= 0 || video.duration > 600) {
      throw new Error(`${file.name} must be a readable video no longer than 10 minutes.`);
    }
    if (!video.videoWidth || !video.videoHeight) throw new Error(`${file.name} does not contain readable video frames.`);
    const frameCount = Math.max(1, Math.ceil(video.duration));
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1920 / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('This browser could not prepare an image from the video.');
    const frames: File[] = [];
    let totalFrameBytes = 0;
    for (let index = 0; index < frameCount; index += 1) {
      if (frames.length >= MAX_LOCAL_SCAN_ITEMS) {
        throw new Error(`${file.name} produces more than ${MAX_LOCAL_SCAN_ITEMS} frames.`);
      }
      const timestamp = Math.max(0, Math.min(video.duration - 0.001, index + 0.5));
      await new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error(`A frame from ${file.name} could not be read.`)), 15_000);
        video.onseeked = () => { window.clearTimeout(timeout); resolve(); };
        video.onerror = () => {
          window.clearTimeout(timeout);
          reject(new Error(`${file.name} stopped decoding before all frames were prepared.`));
        };
        video.currentTime = timestamp;
      });
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
      if (!blob) throw new Error(`Could not convert a frame from ${file.name} to JPG.`);
      if (blob.size > 20 * 1024 * 1024) throw new Error(`A converted frame from ${file.name} exceeds the 20 MB image limit.`);
      if (totalFrameBytes + blob.size > MAX_LOCAL_SELECTION_BYTES) {
        throw new Error(`${file.name} produces more than the 250 MB image-data limit.`);
      }
      totalFrameBytes += blob.size;
      const basename = file.name.replace(/\.[^.]+$/, '');
      frames.push(new File([blob], `${basename}-frame-${index + 1}.jpg`, { type: 'image/jpeg' }));
    }
    canvas.width = 0;
    canvas.height = 0;
    return frames;
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}
