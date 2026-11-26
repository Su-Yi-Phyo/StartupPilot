import { ArrowUpRight, Boxes, Coins, Gem, Handshake, HeartHandshake, ListChecks, Megaphone, Users, Wallet } from 'lucide-react';
import { canvasSections, readableCanvasText, type Canvas, type CanvasKey } from '@/lib/canvas';
export const canvasOrder: CanvasKey[] = ['keyPartnerships', 'keyActivities', 'keyResources', 'valuePropositions', 'customerRelationships', 'channels', 'customerSegments', 'costStructure', 'revenueStreams'];
export const canvasIcons = { keyPartnerships: Handshake, keyActivities: ListChecks, keyResources: Boxes, valuePropositions: Gem, customerRelationships: HeartHandshake, channels: Megaphone, customerSegments: Users, costStructure: Wallet, revenueStreams: Coins };
export function canvasPreviews(text: string) {
 const lines = readableCanvasText(text).split(/\r?\n/).map(line => line.trim().replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, '')).filter(Boolean);
 const joined: string[] = [];
 for (let index = 0; index < lines.length; index++) {
  let line = lines[index];
  // A label ending in a colon belongs to the following content, never a standalone preview.
  if (/:$/.test(line) && index + 1 < lines.length) line += ' ' + lines[++index];
  joined.push(line);
 }
 const items = joined.slice(0, 3).map(line => {
  if (line.length <= 145) return line;
  const head = line.slice(0, 145), boundary = head.lastIndexOf(' ');
  return (boundary > 70 ? head.slice(0, boundary) : head) + '…';
 });
 return { items, more: joined.length > 3 || joined.some(line => line.length > 145) };
}
export function BusinessCanvasView({ canvas, disabled, onSelect }: { canvas: Canvas; disabled: boolean; onSelect: (key: CanvasKey) => void }) {
 return <div className="business-canvas-visual" aria-label="Business model canvas">{canvasOrder.map((key, index) => {
  const [, label] = canvasSections.find(section => section[0] === key)!;
  const Icon = canvasIcons[key];
  const preview = canvasPreviews(canvas.sections[key]);
  return <section key={key} className={`canvas-section canvas-visual-block canvas-section--${key}`} aria-label={label}>
   <header><span className="canvas-section-symbol"><Icon size={18} aria-hidden="true" /><span className="sr-only">Section {index + 1}</span></span><h2>{label}</h2></header>
   {preview.items.length ? <ul className="canvas-preview-list">{preview.items.map((line, i) => <li key={i}><span>{line}</span></li>)}</ul> : <p className="canvas-prompt">No saved notes yet.</p>}
   <button type="button" className="canvas-view-details canvas-whole-card-action" aria-label={`View ${label} in Detailed View`} disabled={disabled} onClick={() => onSelect(key)}>{preview.items.length ? 'Read full notes' : 'Open section'}{preview.more && <span className="sr-only"> · More content available</span>}<ArrowUpRight size={14} aria-hidden="true" /></button>
  </section>;
 })}</div>;
}
