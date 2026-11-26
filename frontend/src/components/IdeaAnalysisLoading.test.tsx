import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IdeaAnalysisLoading } from './IdeaAnalysisLoading';
afterEach(() => { cleanup(); vi.useRealTimers(); });
describe('Idea analysis waiting experience', () => {
  it('rotates useful tips and offers reassurance without simulated completion claims', () => {
    vi.useFakeTimers(); const view = render(<IdeaAnalysisLoading />);
    expect(screen.getByRole('status')).toHaveTextContent('Preparing a clear assessment');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(8000));
    expect(screen.getByText(/Customer conversations/)).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(17000));
    expect(screen.getByRole('status')).toHaveTextContent('Still working on your assessment');
    expect(screen.queryByText(/45 seconds/)).not.toBeInTheDocument();
    view.unmount(); expect(vi.getTimerCount()).toBe(0);
  });
});
