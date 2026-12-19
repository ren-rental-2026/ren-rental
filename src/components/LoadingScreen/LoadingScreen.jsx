/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import CarLoadingArtwork from "./CarLoadingArtwork.jsx";
import "./LoadingScreen.scss";

export default function LoadingScreen({ active = true }) {
  return (
    <div
      className="route-loading-screen"
      role="status"
      aria-label="Loading screen"
      hidden={!active}
    >
      {/* Ambient Micro Carbon Grid Texture */}
      <div className="pointer-events-none fixed inset-0 z-0 bg-carbon-grid opacity-60"></div>
      {/* Deep Obsidian Vignette & Radial Contrast Shield */}
      <div className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(circle_at_center,color-mix(in_srgb,_var(--admin-surface,_#080808)_20%,_transparent)_0%,color-mix(in_srgb,_var(--admin-surface,_#080808)_85%,_transparent)_65%,var(--admin-surface,_#080808)_100%)]"></div>
      {/* Hypercar Ignition Pulse Backdrop Glow Core */}
      <div className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center">
        {/* Golden Core Plasma */}
        <div className="w-[580px] h-[340px] rounded-[100%] bg-[radial-gradient(ellipse_at_center,_color-mix(in_srgb,_var(--admin-primary-container,_#d4af37)_18%,_transparent)_0%,_color-mix(in_srgb,_var(--admin-primary,_#c59b27)_7%,_transparent)_45%,_transparent_75%)] blur-[80px] ambient-nebula"></div>
        {/* Linear Ground Reflection Line Under Chassis */}
        <div className="absolute w-[460px] h-[36px] bg-[radial-gradient(ellipse_at_center,_color-mix(in_srgb,_var(--admin-primary,_#f2ca50)_22%,_transparent)_0%,_transparent_72%)] blur-[20px] translate-y-16 ground-glow"></div>
      </div>
      {/* Cinematic Instrument HUD Corner Indices (Bugatti / Pagani cockpit telemetry inspired) */}
      {/* Main Speedform Silhouette & Loading Ignition Core */}
      <main className="relative z-20 flex flex-col items-center justify-center w-full max-w-xl px-6">
        <div className="flex flex-col w-full items-center justify-center">
          <CarLoadingArtwork />
          {/* Typography Wordmark & Brand Identity */}
          <div className="flex flex-col items-center justify-center mt-3 text-center">
            <h1 className="font-sora text-2xl sm:text-3xl font-semibold tracking-[0.42em] bg-gradient-to-b from-[var(--admin-primary,_#fff9e6)] via-[var(--admin-primary,_#f2ca50)] to-[var(--admin-primary,_#99791d)] bg-clip-text text-transparent select-none drop-shadow-[0_2px_12px_color-mix(in_srgb,_var(--admin-primary-container,_#d4af37)_25%,_transparent)]">
              Ren Rental
            </h1>
            <p className="font-sans text-[10px] tracking-[0.38em] uppercase text-champagne-300/60 mt-1">
              Loading
            </p>
          </div>
          {/* Digital Telemetry Tachometer RPM Segmented Gauge Strip */}
          {/* Precision Optical Calibration Marker (Subtle Automotive Crosshairs) */}
        </div>
      </main>
      {/* Live Telemetry Status Cycling Script */}
    </div>
  );
}
