import { Star3D, Ring, Dots, Sparkle, Squiggle } from "@/components/decor";

/**
 * Site-wide decorative backdrop: colour washes, a dot grid, a faint contour
 * pattern and a few cliparts. One fixed layer rather than an image, so it
 * covers every page, resizes cleanly, and follows the theme.
 *
 * Cliparts are hidden below `sm` — at phone width they sit on top of the copy
 * and make it hard to read.
 */
export function SiteBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* Colour washes */}
      <div className="absolute inset-0 bg-[radial-gradient(58%_42%_at_50%_-5%,var(--bg-tint-1),transparent_72%),radial-gradient(42%_34%_at_102%_12%,var(--bg-tint-2),transparent_70%),radial-gradient(46%_38%_at_-6%_56%,var(--bg-tint-3),transparent_72%),radial-gradient(40%_34%_at_88%_88%,var(--bg-tint-1),transparent_72%)]" />

      {/* Contour lines — the reference templates' faint topographical texture */}
      <svg className="absolute inset-0 h-full w-full text-[var(--bg-line)] opacity-55" fill="none">
        <defs>
          <pattern id="bg-contour" width="260" height="260" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)">
            <path
              d="M-40 60c60-40 120 40 180 0s140-30 200 10M-40 140c60-40 120 40 180 0s140-30 200 10M-40 220c60-40 120 40 180 0s140-30 200 10"
              stroke="currentColor"
              strokeWidth="1.2"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#bg-contour)" />
      </svg>

      {/* Clipart — desktop only */}
      <Dots className="absolute -left-8 top-28 hidden h-44 w-44 text-[var(--bg-dot)] sm:block" />
      <Dots className="absolute right-6 top-[38%] hidden h-32 w-32 text-[var(--bg-dot)] opacity-80 md:block" />
      <Dots className="absolute bottom-10 left-[42%] hidden h-24 w-24 text-[var(--bg-dot)] opacity-60 lg:block" />
      <Ring className="absolute -right-20 top-[4%] hidden h-80 w-80 text-[var(--bg-ring)] sm:block" />
      <Ring className="absolute -left-28 top-[62%] hidden h-96 w-96 rotate-180 text-[var(--bg-ring)] opacity-70 md:block" />
      <Squiggle className="absolute left-[6%] top-[92%] hidden h-10 w-40 text-[var(--bg-ring)] opacity-80 sm:block" />
      <Squiggle className="absolute right-[8%] top-[26%] hidden h-8 w-32 -scale-x-100 text-lime-brand opacity-70 lg:block" />
      <Star3D className="absolute left-[3%] top-[46%] hidden h-16 w-16 rotate-[-12deg] sm:block" />
      <Star3D className="absolute right-[7%] top-[74%] hidden h-12 w-12 rotate-12 sm:block" />
      <Star3D className="absolute left-[16%] top-[5%] hidden h-9 w-9 rotate-6 lg:block" />
      <Sparkle className="absolute right-[20%] top-[32%] hidden h-8 w-8 text-indigo-500 md:block" />
      <Sparkle className="absolute left-[7%] top-[30%] hidden h-6 w-6 text-indigo-500 lg:block" />
      <Sparkle className="absolute right-[30%] top-[92%] hidden h-7 w-7 text-indigo-500 lg:block" />
    </div>
  );
}
