// Optional screen capture for browsers that allow it. Android native screen
// reading uses the platform accessibility service and is documented separately.

export interface ScreenCapture {
  dataUrl: string;
  width: number;
  height: number;
}

export async function captureScreen(): Promise<ScreenCapture> {
  if (!navigator.mediaDevices || !('getDisplayMedia' in navigator.mediaDevices)) {
    throw new Error('This browser does not allow screen sharing.');
  }
  const stream = await (navigator.mediaDevices as any).getDisplayMedia({ video: true, audio: false });
  try {
    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    await video.play();
    await new Promise((resolve) => {
      if (video.readyState >= 2) resolve(null);
      else video.onloadeddata = () => resolve(null);
    });
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No canvas context.');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return { dataUrl: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
  } finally {
    stream.getTracks().forEach((t: MediaStreamTrack) => t.stop());
  }
}

export function screenSupported(): boolean {
  return !!navigator.mediaDevices && 'getDisplayMedia' in navigator.mediaDevices;
}
