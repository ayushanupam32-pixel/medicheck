import { createElement } from "react";
import { markedWords } from "@/lib/story/timeline";

/**
 * A heading whose words arrive one after the other. The phrase between *stars* in the dictionary
 * gets the accent colour. Each word is a span with its number (--i) and its place from 0 to 1
 * (--n); story.css does the rest. Without JavaScript it is an ordinary heading.
 */
export function Words({
  as = "h2",
  text,
  id,
  className = "",
}: {
  as?: "h1" | "h2" | "h3" | "p";
  text: string;
  id?: string;
  className?: string;
}) {
  const words = markedWords(text);
  const count = words.filter((w) => w.word.trim()).length;
  let i = 0;
  return createElement(
    as,
    { id, className },
    words.map(({ word, mark }, key) => {
      if (!word.trim()) return " ";
      const n = i++;
      return (
        <span
          key={key}
          className={mark ? "w mark" : "w"}
          style={{ "--i": n, "--n": count > 1 ? n / (count - 1) : 0 } as React.CSSProperties}
        >
          {word}
        </span>
      );
    }),
  );
}

/** Body text in which the phrase between *stars* gets a highlighter sweep. */
export function Highlighted({ text, className }: { text: string; className?: string }) {
  const words = markedWords(text);
  const count = words.filter((w) => w.mark).length;
  let i = 0;
  // Marked word by word, so the band follows the phrase when it runs over two lines.
  return (
    <p className={className}>
      {words.map(({ word, mark }, key) =>
        mark ? (
          <span key={key} className="sweep" style={{ "--n": i++ / count } as React.CSSProperties}>
            {word}
          </span>
        ) : (
          word
        ),
      )}
    </p>
  );
}
