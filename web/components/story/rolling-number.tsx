/**
 * A number whose digits roll into place like an odometer when its <Once> comes on screen. Pure
 * markup: each digit is a column of 0 to 9 that story.css moves to the right one. Screen readers
 * get the plain number.
 */
export function RollingNumber({ text, className = "" }: { text: string; className?: string }) {
  return (
    <span className={`rolling ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="rolling-digits">
        {[...text].map((char, i) =>
          /\d/.test(char) ? (
            <span key={i} className="digit">
              <span
                className="digit-column"
                style={{ "--d": Number(char), "--i": i } as React.CSSProperties}
              >
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </span>
            </span>
          ) : (
            <span key={i}>{char}</span>
          ),
        )}
      </span>
    </span>
  );
}
