// Project photos live at /media/projects/<slug>/<n>-<768|1600>.webp.
// `src` is passed without the width suffix, e.g. "/media/projects/zomato-ahmedabad/0".
export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }) {
  if (/\.(png|jpe?g|webp|svg|gif)$/i.test(src)) return src; // already a concrete file
  return `${src}-${width <= 768 ? 768 : 1600}.webp`;
}
