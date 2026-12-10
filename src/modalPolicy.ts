// iPhone's Modal defaults to portrait-only. That can conflict with a
// landscape-locked presenting controller and cause a native UIKit exception.
// Allow every app orientation here; the app's orientation policy still decides
// which orientations are permitted on a closed phone / opened foldable.
export const MODAL_SUPPORTED_ORIENTATIONS = [
  'portrait', 'portrait-upside-down', 'landscape-left', 'landscape-right',
] as const;
