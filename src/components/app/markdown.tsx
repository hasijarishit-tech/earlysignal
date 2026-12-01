/** Renders the small markdown subset used by research summaries, without raw HTML. */
function inline(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part,
  );
}

export function Markdown({ text }: { text: string }) {
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {text.split("\n").map((line, i) => {
        if (!line.trim()) return null;
        const heading = line.match(/^#{1,4}\s+(.*)/);
        if (heading) return <h4 key={i} className="pt-2 font-semibold">{inline(heading[1])}</h4>;
        const bullet = line.match(/^\s*[-*]\s+(.*)/);
        if (bullet) return <p key={i} className="pl-4 -indent-3">• {inline(bullet[1])}</p>;
        return <p key={i}>{inline(line)}</p>;
      })}
    </div>
  );
}
