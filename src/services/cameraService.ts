export interface CameraStartResult {
  stream: MediaStream;
  deviceLabel: string;
}

export async function startCameraStream(
  facingMode: 'environment' | 'user' = 'environment'
): Promise<CameraStartResult> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera API is not supported in this browser.');
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: { ideal: facingMode },
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
    audio: false,
  });

  const track = stream.getVideoTracks()[0];
  return {
    stream,
    deviceLabel: track?.label || 'Camera',
  };
}

export function stopCameraStream(stream: MediaStream | null): void {
  if (!stream) return;
  stream.getTracks().forEach((track) => track.stop());
}
