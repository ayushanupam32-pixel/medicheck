// A small drawing of a medicine strip that turns over: front for the first photo, back for the
// second, and close to the printed stamp for the third. Plain SVG and one CSS 3D turn, so it
// costs nothing to download; with reduced motion it changes without turning. The step's heading
// says the same in words, so screen readers skip the drawing.

export type StripSide = "front" | "back" | "stamp";

const TURN: Record<StripSide, string> = {
  front: "rotateY(0deg)",
  back: "rotateY(180deg)",
  stamp: "rotateY(180deg) scale(1.55) translate(-14%, -22%)",
};

export function StripArt({ side }: { side: StripSide }) {
  return (
    <div aria-hidden="true" className="aspect-[8/5] w-52 [perspective:900px]">
      <div className="strip-3d relative size-full" style={{ transform: TURN[side] }}>
        <svg viewBox="0 0 160 100" className="absolute inset-0 size-full">
          <rect x="1" y="1" width="158" height="98" rx="8" className="fill-card stroke-brand/50" />
          <rect x="12" y="10" width="64" height="9" rx="4.5" className="fill-brand" />
          {[0, 1, 2, 3].flatMap((col) =>
            [0, 1].map((row) => (
              <g key={`${col}-${row}`} transform={`translate(${28 + col * 35} ${42 + row * 34})`}>
                <circle r="13" className="fill-accent stroke-brand/40" />
                <circle r="8" className="fill-card stroke-brand/30" />
              </g>
            )),
          )}
        </svg>
        <svg
          viewBox="0 0 160 100"
          className="absolute inset-0 size-full [transform:rotateY(180deg)]"
        >
          <rect x="1" y="1" width="158" height="98" rx="8" className="fill-card stroke-brand/50" />
          {[16, 26, 36, 46].map((y, i) => (
            <rect
              key={y}
              x="12"
              y={y}
              width={[120, 136, 96, 112][i]}
              height="4"
              rx="2"
              className="fill-input/50"
            />
          ))}
          {/* The stamp: batch, dates and MRP. */}
          <rect
            x="84"
            y="60"
            width="64"
            height="30"
            rx="4"
            className="fill-accent stroke-brand"
            strokeDasharray="4 3"
          />
          {[67, 74, 81].map((y, i) => (
            <rect
              key={y}
              x="91"
              y={y}
              width={[42, 34, 48][i]}
              height="3.5"
              rx="1.75"
              className="fill-brand"
            />
          ))}
        </svg>
      </div>
    </div>
  );
}
