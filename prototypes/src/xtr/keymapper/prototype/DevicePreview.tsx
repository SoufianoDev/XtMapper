import { useEffect, useMemo, useState, type RefObject } from "react";
import type { AndroidDevice } from "../../../../devices/index.mjs";

export type DeviceOrientation = "portrait" | "landscape";

interface DevicePreviewProps {
  device: AndroidDevice;
  viewport: { width: number; height: number };
  orientation: DeviceOrientation;
  stageSize: { width: number; height: number };
  iframeRef: RefObject<HTMLIFrameElement | null>;
  onFrameLoad: () => void;
}

interface ImageMetrics {
  src: string;
  width: number;
  height: number;
}

function getFrameMetrics(device: AndroidDevice, viewport: { width: number; height: number }, orientation: DeviceOrientation, image: ImageMetrics | null) {
  if (image && device.mockup?.screenRect) {
    const rect = device.mockup.screenRect;
    const frameViewport = orientation === "landscape"
      ? { width: viewport.height, height: viewport.width }
      : viewport;
    const assetScale = Math.min(frameViewport.width / rect.width, frameViewport.height / rect.height);
    const frameWidth = image.width * assetScale;
    const frameHeight = image.height * assetScale;
    return {
      kind: "mockup" as const,
      frameWidth,
      frameHeight,
      outerWidth: orientation === "landscape" ? frameHeight : frameWidth,
      outerHeight: orientation === "landscape" ? frameWidth : frameHeight,
      screenWidth: rect.width * assetScale,
      screenHeight: rect.height * assetScale,
      assetScale
    };
  }

  const padding = device.frame?.padding ?? (device.type === "tablet" ? 12 : 9);
  return {
    kind: "css" as const,
    frameWidth: viewport.width + padding * 2,
    frameHeight: viewport.height + padding * 2,
    outerWidth: viewport.width + padding * 2,
    outerHeight: viewport.height + padding * 2,
    screenWidth: viewport.width,
    screenHeight: viewport.height,
    assetScale: 1,
    padding
  };
}

export function DevicePreview({ device, viewport, orientation, stageSize, iframeRef, onFrameLoad }: DevicePreviewProps) {
  const [image, setImage] = useState<ImageMetrics | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    if (!device.mockup?.asset) {
      setImage(null);
      setImageFailed(false);
      return;
    }
    let active = true;
    const loader = new Image();
    loader.decoding = "async";
    loader.onload = () => {
      if (active && loader.naturalWidth > 0 && loader.naturalHeight > 0) {
        setImage({ src: loader.src, width: loader.naturalWidth, height: loader.naturalHeight });
        setImageFailed(false);
      }
    };
    loader.onerror = () => {
      if (active) {
        setImage(null);
        setImageFailed(true);
      }
    };
    setImage(null);
    setImageFailed(false);
    loader.src = device.mockup.asset;
    if (typeof loader.decode === "function") {
      void loader.decode().then(() => {
        if (active && loader.naturalWidth > 0 && loader.naturalHeight > 0) {
          setImage({ src: loader.src, width: loader.naturalWidth, height: loader.naturalHeight });
          setImageFailed(false);
        }
      }).catch(() => {
        if (active) setImageFailed(true);
      });
    }
    return () => {
      active = false;
      loader.onload = null;
      loader.onerror = null;
    };
  }, [device.id, device.mockup?.asset]);

  const metrics = useMemo(
    () => getFrameMetrics(device, viewport, orientation, image),
    [device, viewport, orientation, image]
  );
  const scale = Math.min(
    1,
    Math.max(1, stageSize.width - 54) / metrics.outerWidth,
    Math.max(1, stageSize.height - 82) / metrics.outerHeight
  );
  const scaledShellStyle = {
    width: metrics.outerWidth,
    height: metrics.outerHeight,
    transform: "scale(" + scale + ")"
  };
  const iframe = (
    <iframe
      ref={iframeRef}
      src="./activities/MainActivity.html"
      title={device.name + " · XtMapper Main Activity"}
      width={viewport.width}
      height={viewport.height}
      loading="eager"
      onLoad={onFrameLoad}
    />
  );

  if (metrics.kind === "mockup" && image && device.mockup) {
    const rect = device.mockup.screenRect;
    const contentScale = Math.min(
      metrics.screenWidth / (orientation === "landscape" ? viewport.height : viewport.width),
      metrics.screenHeight / (orientation === "landscape" ? viewport.width : viewport.height)
    );
    const placement = {
      left: (metrics.screenWidth - viewport.width) / 2,
      top: (metrics.screenHeight - viewport.height) / 2,
      transform: orientation === "landscape"
        ? "rotate(-90deg) scale(" + contentScale + ")"
        : "scale(" + contentScale + ")"
    };

    return (
      <div className={"wb-device-shell wb-device-shell--mockup wb-device-shell--" + device.type} style={scaledShellStyle} data-testid="device-frame">
        <div
          className="wb-mockup-canvas"
          style={{
            width: metrics.frameWidth,
            height: metrics.frameHeight,
            transform: orientation === "landscape"
              ? "translate(-50%, -50%) rotate(90deg)"
              : "translate(-50%, -50%)"
          }}
        >
          <div
            className="wb-mockup-screen"
            style={{
              left: rect.x * metrics.assetScale,
              top: rect.y * metrics.assetScale,
              width: metrics.screenWidth,
              height: metrics.screenHeight,
              borderRadius: metrics.screenWidth * device.mockup.screenRadiusRatio
            }}
          >
            <div
              className="wb-mockup-viewport"
              style={{
                left: placement.left,
                top: placement.top,
                width: viewport.width,
                height: viewport.height,
                transform: placement.transform
              }}
            >
              {iframe}
            </div>
          </div>
          <img className="wb-mockup-frame-image" src={image.src} alt="" draggable={false} decoding="async" />
        </div>
      </div>
    );
  }

  const padding = metrics.padding ?? 9;
  return (
    <div
      className={"wb-device-shell wb-device-shell--css wb-device-shell--" + device.type + (orientation === "landscape" ? " wb-device-shell--landscape" : "")}
      style={scaledShellStyle}
      data-testid="device-frame"
      data-frame-fallback={imageFailed ? "asset-unavailable" : undefined}
    >
      <div
        className="wb-css-screen"
        style={{
          left: padding,
          top: padding,
          width: viewport.width,
          height: viewport.height,
          borderRadius: device.type === "tablet" ? 15 : 33
        }}
      >
        {iframe}
      </div>
      <div className="wb-device-camera" aria-hidden="true" />
    </div>
  );
}
