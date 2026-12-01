export const pwaThemeColor = "#f8f6f7";

export const appIconFiles = [
  { path: "/app-icon-192.png", size: 192, purpose: "any" },
  { path: "/app-icon-512.png", size: 512, purpose: "any" },
  { path: "/app-maskable-192.png", size: 192, purpose: "maskable" },
  { path: "/app-maskable-512.png", size: 512, purpose: "maskable" },
] as const;

export const appleTouchIcons = [
  { path: "/apple-touch-icon-152.png", size: 152 },
  { path: "/apple-touch-icon-167.png", size: 167 },
  { path: "/apple-touch-icon.png", size: 180 },
] as const;

// Portrait display dimensions in CSS pixels, followed by device pixel ratio.
const appleDisplays = [
  [320, 568, 2],
  [375, 667, 2],
  [414, 736, 3],
  [360, 780, 3],
  [375, 812, 3],
  [390, 844, 3],
  [393, 852, 3],
  [402, 874, 3],
  [414, 896, 2],
  [414, 896, 3],
  [420, 912, 3],
  [428, 926, 3],
  [430, 932, 3],
  [440, 956, 3],
  [744, 1133, 2],
  [756, 1158, 2],
  [768, 1024, 2],
  [810, 1080, 2],
  [820, 1180, 2],
  [834, 1112, 2],
  [834, 1194, 2],
  [834, 1210, 2],
  [1024, 1366, 2],
  [1032, 1376, 2],
] as const;

export const appleStartupImages = appleDisplays.flatMap(
  ([width, height, scale]) =>
    (["portrait", "landscape"] as const).map((orientation) => {
      const pixelWidth = (orientation === "portrait" ? width : height) * scale;
      const pixelHeight = (orientation === "portrait" ? height : width) * scale;
      return {
        width: pixelWidth,
        height: pixelHeight,
        url: `/splash/${pixelWidth}x${pixelHeight}.png`,
        media: `(device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${scale}) and (orientation: ${orientation})`,
      };
    }),
);
