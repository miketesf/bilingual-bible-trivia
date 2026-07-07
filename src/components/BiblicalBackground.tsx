// Soft, transparent biblical symbols floating in the page background.
// Purely decorative: pointer-events-none, aria-hidden, fixed layer behind content.
export function BiblicalBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
    >
      <Symbol className="top-[8%] left-[6%] size-24 sm:size-32 text-primary/25 animate-float-slow">
        <CrossIcon />
      </Symbol>
      <Symbol className="top-[14%] right-[8%] size-28 sm:size-36 text-secondary/25 animate-float-slower">
        <DoveIcon />
      </Symbol>
      <Symbol className="top-[45%] left-[3%] size-24 sm:size-28 text-accent/25 animate-float">
        <ScrollIcon />
      </Symbol>
      <Symbol className="top-[52%] right-[5%] size-28 sm:size-32 text-primary/25 animate-float-slower">
        <ChaliceIcon />
      </Symbol>
      <Symbol className="bottom-[10%] left-[10%] size-24 sm:size-28 text-secondary/25 animate-float-slow">
        <OliveBranchIcon />
      </Symbol>
      <Symbol className="bottom-[8%] right-[12%] size-28 sm:size-32 text-accent/25 animate-float">
        <StarIcon />
      </Symbol>
      <Symbol className="top-[30%] left-[45%] size-40 sm:size-52 text-primary/[0.12] animate-float-slower">
        <BibleIcon />
      </Symbol>
    </div>
  );
}

function Symbol({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <div className={`absolute ${className}`}>
      <div className="hover:scale-110 hover:opacity-60 transition-all duration-500 w-full h-full pointer-events-auto">
        {children}
      </div>
    </div>
  );
}

/* --- Icons: SVGs use currentColor for theming --- */
function CrossIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="w-full h-full">
      <path d="M32 6v52M14 22h36" />
    </svg>
  );
}
function DoveIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="currentColor" className="w-full h-full">
      <path d="M12 40c8-14 22-20 40-18-4 4-6 8-6 14 0 6 4 10 8 12-8 4-18 4-26 0-6-2-12-4-16-8zm34-24a3 3 0 100 6 3 3 0 000-6z" />
    </svg>
  );
}
function ScrollIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.5" className="w-full h-full">
      <rect x="10" y="14" width="44" height="36" rx="6" />
      <path d="M18 24h28M18 32h28M18 40h20" strokeLinecap="round" />
    </svg>
  );
}
function ChaliceIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.5" className="w-full h-full">
      <path d="M18 10h28l-4 20a10 10 0 01-20 0L18 10z" />
      <path d="M32 32v18M20 54h24" strokeLinecap="round" />
    </svg>
  );
}
function OliveBranchIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.5" className="w-full h-full">
      <path d="M10 54c20-4 34-18 44-42" strokeLinecap="round" />
      <ellipse cx="24" cy="34" rx="6" ry="3" transform="rotate(-30 24 34)" fill="currentColor" opacity=".4" />
      <ellipse cx="34" cy="24" rx="6" ry="3" transform="rotate(-30 34 24)" fill="currentColor" opacity=".4" />
      <ellipse cx="44" cy="16" rx="6" ry="3" transform="rotate(-30 44 16)" fill="currentColor" opacity=".4" />
    </svg>
  );
}
function StarIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="currentColor" className="w-full h-full">
      <path d="M32 4l7 20h21l-17 12 6 22-17-13-17 13 6-22L4 24h21z" />
    </svg>
  );
}
function BibleIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" className="w-full h-full">
      <rect x="10" y="8" width="44" height="48" rx="4" />
      <path d="M32 14v36M24 26h16M28 32h8" strokeLinecap="round" />
    </svg>
  );
}
