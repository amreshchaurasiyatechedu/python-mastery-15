import { Suspense, lazy, useEffect, useRef, useState } from "react";

type SceneVariant = "hero" | "progress" | "celebration";

const SceneCanvas = lazy(() => import("./SceneCanvas"));

function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export default function SceneSlot({
  variant,
  progress = 0,
  label,
}: {
  variant: SceneVariant;
  progress?: number;
  label: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [supported, setSupported] = useState(false);
  const [inView, setInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const smallScreen = window.matchMedia("(max-width: 680px)");
    const updateSupport = () => {
      const hardware = navigator.hardwareConcurrency || 0;
      const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 0;
      setSupported(!motionPreference.matches && !smallScreen.matches && !(hardware > 0 && hardware <= 2)
        && !(memory > 0 && memory <= 2) && isWebGLAvailable());
    };
    const updateVisibility = () => setPageVisible(document.visibilityState === "visible");
    updateSupport();
    updateVisibility();
    motionPreference.addEventListener("change", updateSupport);
    smallScreen.addEventListener("change", updateSupport);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      motionPreference.removeEventListener("change", updateSupport);
      smallScreen.removeEventListener("change", updateSupport);
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, []);

  useEffect(() => {
    const element = rootRef.current;
    if (!element || !supported || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setInView(Boolean(entry?.isIntersecting)), {
      rootMargin: "80px",
      threshold: 0.01,
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [supported]);

  const active = supported && inView && pageVisible;
  return (
    <div ref={rootRef} className={`scene-slot scene-slot-${variant}`} role="img" aria-label={label}>
      <div className={`scene-static-fallback scene-static-${variant}`} aria-hidden="true">
        <span className="scene-fallback-tile scene-fallback-tile-one" />
        <span className="scene-fallback-tile scene-fallback-tile-two" />
        <span className="scene-fallback-tile scene-fallback-tile-three" />
      </div>
      {supported && inView && (
        <Suspense fallback={null}>
          <SceneCanvas variant={variant} progress={progress} active={active} />
        </Suspense>
      )}
    </div>
  );
}
