"use client";

import { useEffect, useRef, useState } from "react";
import {
  FilesetResolver,
  HandLandmarker,
  NormalizedLandmark,
} from "@mediapipe/tasks-vision";

interface HandControllerProps {
  onTensionChange: (tension: number) => void;
  onRotationChange: (rotationDelta: number) => void;
  onZoomChange: (zoomLevel: number) => void;
  onTriggerClick: () => void;
  onIndexFingerOnly: () => void;
  isHandPresent: (present: boolean) => void;
  onGestureChange: (isPointing: boolean) => void;
}

export default function HandController({ 
    onTensionChange, 
    onRotationChange,
    onZoomChange,
    onTriggerClick,
    onIndexFingerOnly,
    isHandPresent,
    onGestureChange
}: HandControllerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number | null>(null);
  const [isReady, setIsReady] = useState(false);
  
  // State for smoothing and gesture tracking
  const lastTensionRef = useRef<number>(0.5);
  const lastHandXRef = useRef<number | null>(null);
  const lastZoomRef = useRef<number>(0.5);
  const framesWithoutHandRef = useRef<number>(0);
  const clickTriggeredRef = useRef<boolean>(false);
  
  // Gesture debouncing
  const gestureDebounceRef = useRef<number>(0);

  useEffect(() => {
    let handLandmarker: HandLandmarker | null = null;

    const setup = async () => {
      const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm"
      );

      handLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
          delegate: "GPU",
        },
        runningMode: "VIDEO",
        numHands: 2,
      });

      setIsReady(true);
      startWebcam(handLandmarker);
    };

    setup();

    return () => {
      if (handLandmarker) handLandmarker.close();
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startWebcam = (handLandmarker: HandLandmarker) => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    navigator.mediaDevices.getUserMedia({ video: true }).then((stream) => {
      video.srcObject = stream;
      video.addEventListener("loadeddata", () => {
        predictWebcam(handLandmarker);
      });
    });
  };

  // Helper to check if a finger is extended (Tip above PIP)
  // Strict check for Index Finger Pointing
  const isFingerExtendedStrict = (tip: NormalizedLandmark, pip: NormalizedLandmark) => {
     return tip.y < pip.y - 0.04; // Moderate threshold
  };
  
  // Helper to check if finger is curled (Tip below PIP)
  const isFingerCurledStrict = (tip: NormalizedLandmark, pip: NormalizedLandmark) => {
     return tip.y > pip.y; // Tip must be physically below the knuckle
  };

  const predictWebcam = (handLandmarker: HandLandmarker) => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    if (video.videoWidth > 0 && video.videoHeight > 0) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
    }

    const canvasCtx = canvas.getContext("2d");
    if (!canvasCtx) return;

    const startTimeMs = performance.now();
    if (video.currentTime > 0) {
      const result = handLandmarker.detectForVideo(video, startTimeMs);

      canvasCtx.save();
      canvasCtx.clearRect(0, 0, canvas.width, canvas.height);
      
      let currentTensionSum = 0;
      let currentHandCount = 0;
      let currentCentroidXSum = 0;
      let maxHandScale = 0;

      if (result.landmarks && result.landmarks.length > 0) {
        framesWithoutHandRef.current = 0;
        isHandPresent(true);

        for (const landmarks of result.landmarks) {
          // 1. Tension Logic
          const thumbTip = landmarks[4];
          const indexTip = landmarks[8];
          const distance = Math.sqrt(
            Math.pow(thumbTip.x - indexTip.x, 2) +
            Math.pow(thumbTip.y - indexTip.y, 2) +
            Math.pow(thumbTip.z - indexTip.z, 2)
          );
          const openness = Math.min(Math.max((distance - 0.02) / 0.20, 0), 1);
          currentTensionSum += openness;

          // 2. Centroid X
          const centroidX = landmarks[9].x; 
          currentCentroidXSum += centroidX;

          // 3. Zoom Logic (Palm Scale)
          const wrist = landmarks[0];
          const middleMCP = landmarks[9];
          const scale = Math.sqrt(
             Math.pow(wrist.x - middleMCP.x, 2) +
             Math.pow(wrist.y - middleMCP.y, 2)
          );
          if (scale > maxHandScale) maxHandScale = scale;

          currentHandCount++;
          
          // 4. Finger Gesture Detection (Per Hand)
          // Strict Check for Index Finger Pointing
          // Index must be Extended
          // Middle, Ring, Pinky must be Curled
          // Thumb is generally near Index base or side, but let's focus on the 4 fingers first.
          
          const indexExtended = isFingerExtendedStrict(landmarks[8], landmarks[6]);
          const middleCurled = isFingerCurledStrict(landmarks[12], landmarks[10]);
          const ringCurled = isFingerCurledStrict(landmarks[16], landmarks[14]);
          const pinkyCurled = isFingerCurledStrict(landmarks[20], landmarks[18]);
          
          const now = Date.now();
          
          // Check if Pointing (Index extended, others curled)
          const isPointing = indexExtended && middleCurled && ringCurled && pinkyCurled;
          
          // Notify parent of gesture state immediately
          onGestureChange(isPointing);

          if (now - gestureDebounceRef.current > 500) { 
              if (isPointing) {
                  onIndexFingerOnly();
                  gestureDebounceRef.current = now;
              }
          }
        }

        // --- Process Aggregates ---
        const rawTension = currentTensionSum / currentHandCount;
        const smoothedTension = lastTensionRef.current + (rawTension - lastTensionRef.current) * 0.15;
        lastTensionRef.current = smoothedTension;
        onTensionChange(smoothedTension);

        const avgCentroidX = currentCentroidXSum / currentHandCount;
        if (lastHandXRef.current !== null) {
            const deltaX = avgCentroidX - lastHandXRef.current;
            if (Math.abs(deltaX) > 0.002) {
                 onRotationChange(deltaX * 8);
            } else {
                 onRotationChange(0);
            }
        }
        lastHandXRef.current = avgCentroidX;

        const targetZoom = Math.min(Math.max((maxHandScale - 0.05) / 0.2, 0), 1); 
        const smoothedZoom = lastZoomRef.current + (targetZoom - lastZoomRef.current) * 0.08;
        lastZoomRef.current = smoothedZoom;
        onZoomChange(smoothedZoom);

        // Click Trigger (Proximity)
        if (smoothedZoom > 0.95) {
             if (!clickTriggeredRef.current) {
                 onTriggerClick();
                 clickTriggeredRef.current = true;
             }
        } else {
             clickTriggeredRef.current = false;
        }

      } else {
        framesWithoutHandRef.current++;
        if (framesWithoutHandRef.current > 5) {
            isHandPresent(false);
            lastHandXRef.current = null;
            onRotationChange(0);
             lastZoomRef.current += (0.5 - lastZoomRef.current) * 0.05;
            onZoomChange(lastZoomRef.current);
        }
      }
      
      canvasCtx.restore();
    }

    requestRef.current = requestAnimationFrame(() => predictWebcam(handLandmarker));
  };

  return (
    <div className="fixed bottom-4 left-4 z-50 opacity-50 hover:opacity-100 transition-opacity rounded-lg overflow-hidden border border-white/20 w-32 h-24 bg-black">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="absolute w-full h-full object-cover transform scale-x-[-1]" 
      />
      <canvas
        ref={canvasRef}
        className="absolute w-full h-full object-cover transform scale-x-[-1]"
      />
      {!isReady && (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-white bg-black/80">
          Loading AI...
        </div>
      )}
    </div>
  );
}
