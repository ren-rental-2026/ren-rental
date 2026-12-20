/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useId } from "react";

export default function CarLoadingArtwork() {
  const instanceId = useId();
  return (
    <>
      {/* Aerodynamic Hypercar Speedform Laser Silhouette (Pure Vector Laser Path) */}
      <div className="relative w-full max-w-[460px] h-[140px] sm:h-[160px] flex items-center justify-center laser-glow">
        {/* Primary Laser Silhouette Vector Graphic */}
        <svg
          className="w-full h-full overflow-visible"
          fill="none"
          viewBox="0 0 540 180"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* 24K Gold Linear Specular Gradients */}
            <linearGradient
              id={`laserGoldBeam-${instanceId}`}
              x1="0%"
              x2="100%"
              y1="0%"
              y2="0%"
            >
              <stop
                offset="0%"
                stopColor="var(--admin-primary-fixed, #ffe088)"
                stopOpacity="0.95"
              ></stop>
              <stop
                offset="35%"
                stopColor="var(--admin-primary, #f2ca50)"
                stopOpacity="1"
              ></stop>
              <stop
                offset="70%"
                stopColor="var(--admin-primary-container, #d4af37)"
                stopOpacity="0.95"
              ></stop>
              <stop
                offset="100%"
                stopColor="var(--admin-primary-fixed, #ffe088)"
                stopOpacity="0.8"
              ></stop>
            </linearGradient>
            <linearGradient
              id={`subtleGuideLine-${instanceId}`}
              x1="0%"
              x2="100%"
              y1="0%"
              y2="0%"
            >
              <stop
                offset="0%"
                stopColor="var(--admin-surface-container-high, #2a2a2a)"
                stopOpacity="0"
              ></stop>
              <stop
                offset="25%"
                stopColor="var(--admin-outline-variant, #4d4635)"
                stopOpacity="0.6"
              ></stop>
              <stop
                offset="75%"
                stopColor="var(--admin-outline-variant, #4d4635)"
                stopOpacity="0.6"
              ></stop>
              <stop
                offset="100%"
                stopColor="var(--admin-surface-container-high, #2a2a2a)"
                stopOpacity="0"
              ></stop>
            </linearGradient>
            {/* Laser Filter for Crisp Hyper-Glow */}
            <filter
              height="140%"
              id={`neonBeamGlow-${instanceId}`}
              width="140%"
              x="-20%"
              y="-20%"
            >
              <feGaussianBlur
                result="blur1"
                stdDeviation="3.2"
              ></feGaussianBlur>
              <feGaussianBlur result="blur2" stdDeviation="8"></feGaussianBlur>
              <feMerge>
                <feMergeNode in="blur2"></feMergeNode>
                <feMergeNode in="blur1"></feMergeNode>
                <feMergeNode in="SourceGraphic"></feMergeNode>
              </feMerge>
            </filter>
          </defs>
          {/* Ambient Ghost Silhouette Line (Permanent Dim Baseline) */}
          <path
            d="M 40 134 
                   C 65 133, 85 132, 105 130
                   C 125 128, 142 120, 160 106
                   C 188 85, 230 52, 280 48
                   C 335 44, 380 62, 420 98
                   C 445 120, 465 127, 495 130
                   L 508 132"
            fill="none"
            stroke={`url(#subtleGuideLine-${instanceId})`}
            strokeLinecap="round"
            strokeWidth="1.2"
          ></path>
          {/* High-Intensity 24K Gold Laser Drawing Silhouette Path */}
          <path
            className="car-silhouette-laser"
            d="M 40 134 
                   C 65 133, 85 132, 105 130
                   C 125 128, 142 120, 160 106
                   C 188 85, 230 52, 280 48
                   C 335 44, 380 62, 420 98
                   C 445 120, 465 127, 495 130
                   L 508 132"
            fill="none"
            filter={`url(#neonBeamGlow-${instanceId})`}
            stroke={`url(#laserGoldBeam-${instanceId})`}
            strokeLinecap="round"
            strokeWidth="2.6"
          ></path>
          {/* Kinetic Aero Horizon & Diffuser Accent Flakes */}
          {/* Front Splitter Winglet */}
          <path
            d="M 28 135 L 56 135"
            opacity="0.85"
            stroke="var(--admin-primary, #f2ca50)"
            strokeLinecap="round"
            strokeWidth="1.8"
          ></path>
          {/* Rear Active Aero Wing Accent */}
          <path
            d="M 488 126 C 502 124, 514 118, 522 112"
            opacity="0.75"
            stroke="var(--admin-primary, #f2ca50)"
            strokeLinecap="round"
            strokeWidth="1.8"
          ></path>
          {/* Mid-Engine Cabin Air Duct Svelte Line */}
          <path
            d="M 252 86 C 290 82, 330 92, 354 114"
            opacity="0.45"
            stroke="var(--admin-primary-container, #d4af37)"
            strokeDasharray="3 3"
            strokeWidth="1.2"
          ></path>
          {/* Center Horizon Ground Baseline */}
          <line
            stroke={`url(#subtleGuideLine-${instanceId})`}
            strokeWidth="1"
            x1="20"
            x2="520"
            y1="138"
            y2="138"
          ></line>
          {/* Optical Light Flare Nodes on Aerodynamic Focal Points */}
          <circle
            className="animate-ping"
            cx="160"
            cy="106"
            fill="var(--admin-primary, #fff8e7)"
            r="1.5"
            style={{ animationDuration: "2.8s" }}
          ></circle>
          <circle
            cx="280"
            cy="48"
            fill="var(--admin-on-surface, #ffffff)"
            r="2"
          ></circle>
          <circle
            cx="280"
            cy="48"
            fill="var(--admin-primary, #f2ca50)"
            opacity="0.35"
            r="5"
          ></circle>
          <circle
            cx="495"
            cy="130"
            fill="var(--admin-primary, #fff8e7)"
            r="1.5"
          ></circle>
        </svg>
        {/* Dynamic Laser Sweep Flare */}
        <div className="absolute inset-x-8 bottom-4 h-px overflow-hidden pointer-events-none">
          <div className="scanner-beam w-28 h-full bg-gradient-to-r from-transparent via-primary-fixed to-transparent"></div>
        </div>
      </div>
    </>
  );
}
