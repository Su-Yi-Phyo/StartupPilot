import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApplicationLayout } from './ApplicationLayout';
const user = { id: 'user', name: 'Alex', email: 'alex@example.com', createdAt: '2026-11-25' };
afterEach(cleanup);
describe('Responsive application navigation', () => {
  it('opens the menu and closes it after choosing a destination', () => {
    render(<ApplicationLayout user={user} onLogout={vi.fn()}><h1>Workspace content</h1></ApplicationLayout>);
    const toggle = screen.getByRole('button', { name: 'Open navigation' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle); expect(screen.getByRole('button', { name: 'Close navigation' })).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(screen.getByRole('link', { name: 'Dashboard' })); expect(screen.getByRole('button', { name: 'Open navigation' })).toHaveAttribute('aria-expanded', 'false');
  });
  it('closes on Escape and restores menu-button focus', () => {
    render(<ApplicationLayout user={user} onLogout={vi.fn()}>Content</ApplicationLayout>);
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
    fireEvent.keyDown(screen.getByRole('link', { name: 'Profile' }), { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Open navigation' })).toHaveFocus();
  });
  it('lets keyboard users skip navigation without changing the app route', () => {
    window.location.hash = '#/projects';
    render(<ApplicationLayout user={user} onLogout={vi.fn()}>Content</ApplicationLayout>);
    fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }));
    expect(screen.getByRole('main')).toHaveFocus(); expect(window.location.hash).toBe('#/projects');
  });
});

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
it('confirms logout, supports cancelling and Escape, and logs out only after confirmation', () => {
  const logout = vi.fn(); render(<ApplicationLayout user={user} onLogout={logout}>Content</ApplicationLayout>);
  fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
  expect(logout).not.toHaveBeenCalled(); expect(screen.getByRole('dialog', { name: 'Log out of StartupPilot?' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Stay signed in' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument(); expect(logout).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
  fireEvent(screen.getByRole('dialog'), new Event('cancel', { bubbles: true, cancelable: true }));
  expect(logout).not.toHaveBeenCalled(); expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
  fireEvent.click(screen.getByRole('button', { name: 'Yes, log out' })); expect(logout).toHaveBeenCalledOnce();
});
