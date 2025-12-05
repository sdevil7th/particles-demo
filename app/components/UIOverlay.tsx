"use client";

import { useState } from "react";
import {
  Planet,
  Flower,
  Spiral,
  Palette,
  X,
  IconProps,
} from "@phosphor-icons/react";
import { ShapeType } from "./ParticleSystem";
import { slokas } from "../data/slokas";
import clsx from "clsx";

interface UIOverlayProps {
  currentShape: ShapeType;
  onShapeChange: (shape: ShapeType) => void;
  currentColor: string;
  onColorChange: (color: string) => void;
  activeSlokaId: number | null;
  onCloseModal: () => void;
}

export default function UIOverlay({
  currentShape,
  onShapeChange,
  currentColor,
  onColorChange,
  activeSlokaId,
  onCloseModal,
}: UIOverlayProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const shapes: {
    type: ShapeType;
    icon: React.ComponentType<IconProps>;
    label: string;
  }[] = [
    { type: "sphere", icon: Planet, label: "Saturn" },
    { type: "flower", icon: Flower, label: "Flower" },
    { type: "spiral", icon: Spiral, label: "Galaxy" },
  ];

  const colors = [
    "#FFFFE0", // Light Yellow (Star-like default)
    "#FF3366", // Red/Pink
    "#33CCFF", // Blue
    "#CC33FF", // Purple
    "#33FF99", // Green
    "#FFD700", // Gold
  ];

  const activeSloka = activeSlokaId
    ? slokas.find((s) => s.id === activeSlokaId)
    : null;

  return (
    <>
      {/* Control Dock */}
      <div
        className={clsx(
          "fixed top-4 right-4 z-40 flex flex-col items-end gap-4 transition-all duration-300"
        )}
        onMouseEnter={() => setIsMenuOpen(true)}
        onMouseLeave={() => setIsMenuOpen(false)}
      >
        {/* Toggle / Main Icon */}
        <div className="glass p-3 rounded-full cursor-pointer hover:bg-white/10 transition-colors">
          <ActiveShapeIcon
            shape={currentShape}
            className="w-6 h-6 text-white"
          />
        </div>

        {/* Menu Items (Expanded) */}
        <div
          className={clsx(
            "flex flex-col gap-4 overflow-hidden transition-all duration-300",
            isMenuOpen ? "opacity-100 max-h-[500px]" : "opacity-0 max-h-0"
          )}
        >
          {/* Shape Selector */}
          <div className="glass p-4 rounded-2xl flex flex-col gap-3">
            <span className="text-xs text-white/50 uppercase tracking-wider font-semibold">
              Shapes
            </span>
            <div className="flex flex-col gap-2">
              {shapes.map((s) => (
                <button
                  key={s.type}
                  onClick={() => onShapeChange(s.type)}
                  className={clsx(
                    "flex items-center gap-3 p-2 rounded-lg transition-all",
                    currentShape === s.type
                      ? "bg-white/20 text-white"
                      : "text-white/60 hover:text-white hover:bg-white/10"
                  )}
                >
                  <s.icon
                    weight={currentShape === s.type ? "fill" : "regular"}
                    className="w-5 h-5"
                  />
                  <span className="text-sm">{s.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Color Selector */}
          <div className="glass p-4 rounded-2xl flex flex-col gap-3">
            <span className="text-xs text-white/50 uppercase tracking-wider font-semibold flex items-center gap-2">
              <Palette className="w-4 h-4" /> Colors
            </span>
            <div className="grid grid-cols-3 gap-2">
              {colors.map((c) => (
                <button
                  key={c}
                  onClick={() => onColorChange(c)}
                  className={clsx(
                    "w-6 h-6 rounded-full border transition-transform hover:scale-110 cursor-pointer",
                    currentColor === c
                      ? "border-white scale-110"
                      : "border-transparent"
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Sloka Modal */}
      {activeSloka && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={onCloseModal}
        >
          <div
            className="glass p-8 rounded-2xl max-w-lg w-full relative animate-in zoom-in-95 duration-200 border-t border-white/20 shadow-[0_0_50px_rgba(255,255,255,0.1)]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={onCloseModal}
              className="absolute top-4 right-4 text-white/50 hover:text-white transition-colors cursor-pointer"
            >
              <X size={24} />
            </button>

            <div className="flex flex-col gap-4 text-center">
              <div className="mx-auto mb-2">
                <ActiveShapeIcon
                  shape={currentShape}
                  className="w-8 h-8 text-amber-400"
                />
              </div>
              <h2 className="text-xl font-serif text-amber-200 tracking-wide">
                Chapter {activeSloka.chapter}, Verse {activeSloka.verse}
              </h2>
              <p className="text-lg md:text-xl font-light leading-relaxed text-white/90 italic">
                &ldquo;{activeSloka.text}&rdquo;
              </p>
              <div className="w-16 h-1 bg-white/10 mx-auto mt-4 rounded-full" />
            </div>
          </div>
        </div>
      )}

      {/* Instructions / Branding */}
      <div className="fixed top-4 left-4 z-30 pointer-events-none">
        <h1 className="text-2xl font-bold tracking-tighter bg-gradient-to-r from-white to-white/50 bg-clip-text text-transparent">
          Particles of Gita
        </h1>
        <p className="text-xs text-white/40 mt-1 max-w-[200px]">
          Interact with gestures: <br />
          • Pinch/Open to Scatter/Shape <br />
          • Swipe to Rotate <br />• Move Closer to Zoom <br />• Use Index finger
          to see the Sloka
        </p>
      </div>
    </>
  );
}

// Helper to render current icon
function ActiveShapeIcon({
  shape,
  className,
}: {
  shape: ShapeType;
  className?: string;
}) {
  const Icon = {
    sphere: Planet,
    flower: Flower,
    spiral: Spiral,
  }[shape];
  return <Icon className={className} weight="fill" />;
}
