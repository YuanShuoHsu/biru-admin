// https://r3f.docs.pmnd.rs/api/canvas#errors-and-fallbacks
// https://drei.docs.pmnd.rs/loaders/gltf-use-gltf

import { type ReactNode, Suspense, useMemo, useState } from "react";

import ErrorBoundary from "@/components/ErrorBoundary";

import { useMediaQuery } from "@mui/material";
import { styled } from "@mui/material/styles";
import { OrbitControls, PerspectiveCamera, useGLTF } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";

import { frameModel, lightScene, MODEL_FOV } from "@/utils/media/modelScene";

const ViewerBox = styled("div")({
  position: "relative",
  width: "100%",
  height: "100%",
});

const LoadingBox = styled("div")({ position: "absolute", inset: 0 });

const Model = ({
  autoRotate,
  onReady,
  url,
}: {
  autoRotate: boolean;
  onReady: () => void;
  url: string;
}) => {
  // Draco 的解碼器要從外部下載，模型只用 Meshopt 壓縮
  const { scene } = useGLTF(url, false, true);
  const { center, distance, position } = useMemo(
    () => frameModel(scene),
    [scene],
  );

  return (
    <>
      <PerspectiveCamera
        far={distance * 10}
        fov={MODEL_FOV}
        makeDefault
        near={distance / 100}
        position={position}
      />
      <OrbitControls
        autoRotate={autoRotate}
        enablePan={false}
        maxDistance={distance * 2}
        minDistance={distance / 3}
        target={center}
      />
      <primitive object={scene} ref={onReady} />
    </>
  );
};

interface ModelViewerProps {
  autoRotate?: boolean;
  children?: ReactNode;
  fallback: ReactNode;
  label: string;
  loading: ReactNode;
  url: string;
}

const ModelViewer = ({
  autoRotate,
  children,
  fallback,
  label,
  loading,
  url,
}: ModelViewerProps) => {
  const [contextLost, setContextLost] = useState(false);
  const [ready, setReady] = useState(false);

  // https://mui.com/material-ui/react-use-media-query/#client-side-only-rendering
  const prefersReducedMotion = useMediaQuery(
    "(prefers-reduced-motion: reduce)",
    { noSsr: true },
  );
  const rotating = autoRotate ?? !prefersReducedMotion;

  if (contextLost) return fallback;

  return (
    <ErrorBoundary fallback={fallback}>
      <ViewerBox>
        <Canvas
          aria-label={label}
          fallback={fallback}
          frameloop={rotating ? "always" : "demand"}
          onCreated={({ gl, scene }) => {
            lightScene(gl, scene);
            gl.domElement.addEventListener("webglcontextlost", () =>
              setContextLost(true),
            );
          }}
          role="img"
        >
          <Suspense fallback={null}>
            <Model
              autoRotate={rotating}
              onReady={() => setReady(true)}
              url={url}
            />
          </Suspense>
        </Canvas>
        {!ready && <LoadingBox>{loading}</LoadingBox>}
        {children}
      </ViewerBox>
    </ErrorBoundary>
  );
};

export default ModelViewer;
