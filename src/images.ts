export const APP_IMAGES = {
  background: require('../assets/background.jpg'),
};
// Seats use direct native vector drawing; only the classroom photo needs an
// image load. Legacy PNG files remain in assets/ for design comparison.
export const PRELOAD_IMAGES = [APP_IMAGES.background];
