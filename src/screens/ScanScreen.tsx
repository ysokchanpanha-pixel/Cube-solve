import { AlertCircle, Camera, CheckCircle2, RefreshCw, Sparkles, Upload } from 'lucide-react';
import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { createSolvedCube, getFaceGrid, setFaceGrid } from '../algorithms/cubeMoves';
import { validateCubeState } from '../algorithms/cubeValidator';
import { ColorPicker } from '../components/ColorPicker';
import { CubeFace } from '../components/CubeFace';
import { CustomButton } from '../components/CustomButton';
import { startCameraStream, stopCameraStream } from '../services/cameraService';
import { detectFaceFromMedia } from '../services/colorDetection';
import {
  ALL_COLORS,
  AppLanguage,
  COLOR_META,
  CubeColor,
  CubeState,
  FACE_DEFAULT_COLOR,
  FaceId,
} from '../utils/constants';
import { t } from '../utils/i18n';

interface ScanScreenProps {
  onSolveState: (state: CubeState) => void;
  onGoManual: (state: CubeState) => void;
  language: AppLanguage;
}

const SCAN_SEQUENCE: {
  face: FaceId;
  title: string;
  guidance: string;
}[] = [
  {
    face: 'F',
    title: 'Front Face (Green Center)',
    guidance: 'Hold the Green center facing the camera with White on top.',
  },
  {
    face: 'R',
    title: 'Right Face (Red Center)',
    guidance: 'Rotate the whole cube 90° left so the Red center faces the camera (White still on top).',
  },
  {
    face: 'B',
    title: 'Back Face (Blue Center)',
    guidance: 'Rotate 90° left again so the Blue center faces the camera (White still on top).',
  },
  {
    face: 'L',
    title: 'Left Face (Orange Center)',
    guidance: 'Rotate 90° left again so the Orange center faces the camera (White still on top).',
  },
  {
    face: 'U',
    title: 'Top Face (White Center)',
    guidance: 'Return to Green front, then tilt the top White center down toward the camera.',
  },
  {
    face: 'D',
    title: 'Bottom Face (Yellow Center)',
    guidance: 'Return to Green front, then tilt the bottom Yellow center up toward the camera.',
  },
];

export function ScanScreen({ onSolveState, onGoManual, language }: ScanScreenProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [scannedState, setScannedState] = useState<CubeState>(() => createSolvedCube());
  const [capturedFaces, setCapturedFaces] = useState<Record<FaceId, boolean>>({
    U: false,
    R: false,
    F: false,
    D: false,
    L: false,
    B: false,
  });
  const [selectedColor, setSelectedColor] = useState<CubeColor>('G');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [livePreviewColors, setLivePreviewColors] = useState<CubeColor[]>(Array(9).fill('G'));

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const workCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentTarget = SCAN_SEQUENCE[stepIdx];

  const getWorkCanvas = () => {
    if (!workCanvasRef.current) {
      workCanvasRef.current = document.createElement('canvas');
    }
    return workCanvasRef.current;
  };

  const stopCamera = () => {
    stopCameraStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const handleStartCamera = async (mode: 'environment' | 'user' = facingMode) => {
    setCameraError(null);
    stopCamera();
    try {
      const { stream } = await startCameraStream(mode);
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError(t(language, 'cameraPermissionError'));
      setCameraActive(false);
    }
  };

  useEffect(() => {
    return () => {
      stopCameraStream(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  // Live 3x3 reticle sampling while camera stream is running
  useEffect(() => {
    if (!cameraActive) return;
    const interval = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;
      const cells = detectFaceFromMedia(video, getWorkCanvas());
      setLivePreviewColors(cells.map((c) => c.color));
    }, 180);
    return () => window.clearInterval(interval);
  }, [cameraActive]);

  const applyDetectedToCurrentFace = (colors: CubeColor[]) => {
    const face = currentTarget.face;
    // Preserve standard center sticker for the guided face so orientation stays locked
    const nextGrid = [...colors];
    nextGrid[4] = FACE_DEFAULT_COLOR[face];
    setScannedState((prev) => setFaceGrid(prev, face, nextGrid));
    setCapturedFaces((prev) => ({ ...prev, [face]: true }));
    if (stepIdx < SCAN_SEQUENCE.length - 1) {
      setStepIdx((i) => i + 1);
    }
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;
    const cells = detectFaceFromMedia(video, getWorkCanvas());
    applyDetectedToCurrentFace(cells.map((c) => c.color));
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const cells = detectFaceFromMedia(img, getWorkCanvas());
      const detected = cells.map((c) => c.color);
      setLivePreviewColors(detected);
      applyDetectedToCurrentFace(detected);
      URL.revokeObjectURL(url);
    };
    img.src = url;
    e.target.value = '';
  };

  const handleStickerCorrect = (face: FaceId, index: number) => {
    if (index === 4) return;
    const grid = getFaceGrid(scannedState, face);
    grid[index] = selectedColor;
    setScannedState((prev) => setFaceGrid(prev, face, grid));
    setCapturedFaces((prev) => ({ ...prev, [face]: true }));
  };

  const validation = useMemo(() => validateCubeState(scannedState), [scannedState]);
  const capturedCount = Object.values(capturedFaces).filter(Boolean).length;

  const counts = useMemo(() => {
    const map: Record<CubeColor, number> = { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 };
    scannedState.forEach((c) => {
      map[c]++;
    });
    return map;
  }, [scannedState]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
      {/* Camera Viewport & Reticle */}
      <section className="lg:col-span-6 min-w-0 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131722] p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              {t(language, 'scanInstructionsTitle')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
              {t(language, 'scanInstructionsBody')}
            </p>
          </div>
          <span className="text-xs font-mono-tabular font-semibold text-indigo-600 dark:text-indigo-400 whitespace-nowrap shrink-0">
            {capturedCount}/6 faces
          </span>
        </div>

        {/* Active Face Guidance */}
        <div className="rounded-xl bg-slate-100 dark:bg-[#1A2030] p-3.5 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              Step {stepIdx + 1}: {currentTarget.title}
            </span>
            <span
              className="w-4 h-4 rounded border border-black/20 shrink-0"
              style={{ backgroundColor: COLOR_META[FACE_DEFAULT_COLOR[currentTarget.face]].hex }}
            />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">{currentTarget.guidance}</p>
        </div>

        {/* Camera / Video Box */}
        <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-white/10 flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
          />

          {!cameraActive && (
            <div className="p-6 text-center space-y-3 max-w-sm">
              <Camera className="w-10 h-10 mx-auto text-slate-400" />
              <p className="text-xs sm:text-sm text-slate-300">
                {cameraError || 'Enable your camera to scan each cube face directly, or upload a photo of a face.'}
              </p>
              <div className="flex flex-wrap justify-center gap-2.5">
                <CustomButton
                  variant="primary"
                  size="sm"
                  icon={<Camera className="w-4 h-4" />}
                  onClick={() => handleStartCamera(facingMode)}
                >
                  {t(language, 'startCamera')}
                </CustomButton>
                <CustomButton
                  variant="secondary"
                  size="sm"
                  icon={<Upload className="w-4 h-4" />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Upload Face Photo
                </CustomButton>
              </div>
            </div>
          )}

          {/* 3x3 Live Scanning Reticle */}
          {cameraActive && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-[54%] aspect-square grid grid-cols-3 gap-1.5 p-2 rounded-2xl border-2 border-white/80 bg-black/15">
                {livePreviewColors.map((col, idx) => (
                  <div
                    key={idx}
                    className="rounded-md border border-white/70 flex items-end justify-end p-1"
                    style={{ backgroundColor: `${COLOR_META[col].hex}55` }}
                  >
                    <span className="text-[10px] font-mono font-bold text-white drop-shadow">
                      {idx === 4 ? currentTarget.face : col}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleImageUpload}
          />
        </div>

        {/* Camera Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap gap-2">
            {cameraActive && (
              <>
                <CustomButton
                  variant="primary"
                  icon={<Camera className="w-4 h-4" />}
                  onClick={handleCaptureFrame}
                >
                  {t(language, 'captureFace')}
                </CustomButton>
                <CustomButton
                  variant="secondary"
                  icon={<RefreshCw className="w-4 h-4" />}
                  onClick={() => {
                    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
                    setFacingMode(nextMode);
                    handleStartCamera(nextMode);
                  }}
                >
                  Switch Camera
                </CustomButton>
              </>
            )}
            <CustomButton
              variant="secondary"
              icon={<Upload className="w-4 h-4" />}
              onClick={() => fileInputRef.current?.click()}
            >
              Scan Photo
            </CustomButton>
          </div>
          {cameraActive && (
            <CustomButton variant="ghost" size="sm" onClick={stopCamera}>
              Stop Camera
            </CustomButton>
          )}
        </div>
      </section>

      {/* Scanned Faces Review & Manual Correction */}
      <section className="lg:col-span-6 min-w-0 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131722] p-4 sm:p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Scanned Faces & Color Correction
          </h2>
          <button
            type="button"
            onClick={() => onGoManual(scannedState)}
            className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
          >
            Open Full Net Editor
          </button>
        </div>

        <ColorPicker
          selectedColor={selectedColor}
          onSelectColor={setSelectedColor}
          counts={counts}
          language={language}
        />

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 justify-items-center">
          {SCAN_SEQUENCE.map((item, idx) => (
            <div key={item.face} className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStepIdx(idx)}
                className={`text-xs font-medium cursor-pointer ${
                  idx === stepIdx
                    ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.face} · {capturedFaces[item.face] ? 'Captured' : 'Pending'}
              </button>
              <CubeFace
                face={item.face}
                colors={getFaceGrid(scannedState, item.face)}
                isActive={idx === stepIdx}
                onStickerTap={(cellIdx) => handleStickerCorrect(item.face, cellIdx)}
              />
            </div>
          ))}
        </div>

        {/* Validation Status */}
        <div
          className={`rounded-xl p-3.5 border text-xs space-y-1 ${
            validation.valid
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2 font-semibold">
            {validation.valid ? (
              <>
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Valid 3x3 cube configuration ready to solve.</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Cube configuration incomplete or invalid:</span>
              </>
            )}
          </div>
          {!validation.valid && (
            <ul className="list-disc pl-5 space-y-0.5">
              {validation.errors.slice(0, 3).map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <CustomButton
            variant="primary"
            size="lg"
            className="flex-1"
            disabled={!validation.valid}
            icon={<Sparkles className="w-4 h-4" />}
            onClick={() => onSolveState(scannedState)}
          >
            {t(language, 'solveScannedCube')}
          </CustomButton>
          <CustomButton
            variant="ghost"
            onClick={() => {
              setScannedState(createSolvedCube());
              setCapturedFaces({ U: false, R: false, F: false, D: false, L: false, B: false });
              setStepIdx(0);
            }}
          >
            Reset
          </CustomButton>
        </div>

        <div className="flex flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400">
          {ALL_COLORS.map((c) => (
            <span key={c}>
              {COLOR_META[c].name}: {counts[c]}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
