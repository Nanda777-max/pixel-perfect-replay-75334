import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import MusicPlayer from '@/components/mindscape/MusicPlayer';
import { music } from '@/content/music';
import { musicPlayer } from '@/lib/music-player';

// jsdom has no PointerEvent of its own, and without one the position and buttons go missing.
class TestPointerEvent extends MouseEvent {}
if (!window.PointerEvent) Object.defineProperty(window, 'PointerEvent', { value: TestPointerEvent });

describe('the record player carousel', () => {
  const capture = vi.fn();
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  beforeEach(() => { capture.mockClear(); HTMLElement.prototype.setPointerCapture = capture; musicPlayer.select(0); });
  const carousel = () => document.querySelector('.carousel')!;

  it('leaves a plain press alone, so the arrows and covers inside it can be clicked', () => {
    render(<MusicPlayer open onClose={() => {}} />);
    fireEvent.pointerDown(carousel(), { clientX: 200, buttons: 1, pointerId: 1 });
    fireEvent.pointerMove(carousel(), { clientX: 202, buttons: 1, pointerId: 1 });
    fireEvent.pointerUp(carousel(), { clientX: 202, pointerId: 1 });
    expect(capture).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole('button', { name: 'Next track' })[0]!);
    expect(document.querySelector('.track-info strong')?.textContent).toBe(music[1]!.title);
  });
  it('changes the song when dragged, and stops the browser dragging the picture instead', () => {
    render(<MusicPlayer open onClose={() => {}} />);
    fireEvent.pointerDown(carousel(), { clientX: 200, buttons: 1, pointerId: 1 });
    fireEvent.pointerMove(carousel(), { clientX: 90, buttons: 1, pointerId: 1 });
    expect(capture).toHaveBeenCalledTimes(1);
    fireEvent.pointerUp(carousel(), { clientX: 90, pointerId: 1 });
    expect(document.querySelector('.track-info strong')?.textContent).toBe(music[1]!.title);
    expect(fireEvent.dragStart(document.querySelector('.album-card')!)).toBe(false);
  });
});
