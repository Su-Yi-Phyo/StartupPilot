import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { BusinessCanvasView, canvasPreviews } from './BusinessCanvasView';
import { canvasSections, type Canvas } from '@/lib/canvas';
afterEach(cleanup);
const canvas: Canvas = { projectId: 'project', version: 1, updatedAt: null, sections: Object.fromEntries(canvasSections.map(([key]) => [key, ''])) as Canvas['sections'] };
it('shows compact existing lines, opens the requested section, and never changes saved text', () => {
 const full = '• First saved point\n- Second saved point\n3. Third saved point\nFourth saved point';
 const value = { ...canvas, sections: { ...canvas.sections, valuePropositions: full } }, onSelect = vi.fn();
 render(<BusinessCanvasView canvas={value} disabled={false} onSelect={onSelect} />);
 expect(screen.getByText('First saved point')).toBeInTheDocument();
 expect(screen.getAllByRole('listitem')).toHaveLength(3);
 expect(screen.queryByText('Fourth saved point')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button', { name: 'View Value Propositions in Detailed View' }));
 expect(onSelect).toHaveBeenCalledWith('valuePropositions'); expect(value.sections.valuePropositions).toBe(full);
});
it('makes all nine sections keyboard-accessible and disables editing while AI work is busy', () => {
 render(<BusinessCanvasView canvas={canvas} disabled onSelect={vi.fn()} />);
 expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(9);
 expect(screen.getAllByRole('button')).toHaveLength(9);
 for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled();
});

it('keeps colon descriptions together and never turns audience labels into summaries', () => {
 const text='For students: Affordable meals with scheduled campus collection and clear allergen information. ' + 'Additional saved details. '.repeat(8);
 const result=canvasPreviews(text);
 expect(result.items[0]).toContain('For students: Affordable meals');expect(result.items[0]).not.toBe('For students');expect(result.items[0].length).toBeLessThanOrEqual(146);expect(result.more).toBe(true);
 expect(canvasPreviews('Proposed post-pilot model:\nTest a transaction commission.').items).toEqual(['Proposed post-pilot model: Test a transaction commission.']);
 expect(canvasPreviews('Counter transactions: Vendors record completed collections; no payment processing.').items[0]).toContain('no payment processing');
});
