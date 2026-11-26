import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { CanvasDetailedNotes } from './CanvasDetailedNotes';
afterEach(cleanup);
it('formats existing line items without changing their meaning or losing content', () => {
 render(<CanvasDetailedNotes text={'- First saved point\n• Second saved point\n3. Third saved point'} />);
 expect(screen.getAllByRole('listitem').map(item => item.textContent)).toEqual(['First saved point', 'Second saved point', 'Third saved point']);
});
it('expands complete long notes while preserving all original entries', () => {
 const text = 'A'.repeat(510) + '\nFinal complete finding';
 render(<CanvasDetailedNotes text={text} />);
 const summary = screen.getByText('Read full notes');
 const disclosure = summary.closest('details')!;
 expect(disclosure.open).toBe(false);
 fireEvent.click(summary); expect(disclosure.open).toBe(true);
 expect(screen.getByRole('list')).toHaveTextContent('A'.repeat(510));
 expect(screen.getByRole('list')).toHaveTextContent('Final complete finding');
});
it('retains a single saved paragraph as a paragraph', () => {
 render(<CanvasDetailedNotes text="A single complete paragraph." />);
 expect(screen.getByText('A single complete paragraph.').tagName).toBe('P');
 expect(screen.queryByRole('list')).not.toBeInTheDocument();
});
