export function CanvasDetailedNotes({ text, expandLong = true }: { text: string; expandLong?: boolean }) {
 const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
 const content = lines.length > 1 ? <ul className="canvas-detailed-list">{lines.map((line, i) => <li key={i}>{line.replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, '')}</li>)}</ul> : <p className="canvas-detailed-paragraph">{text}</p>;
 return expandLong && text.length > 500 ? <><p className="canvas-detailed-preview">{lines[0]?.replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, '')}</p><details className="canvas-detailed-expand"><summary>Read full notes</summary>{content}</details></> : content;
}
