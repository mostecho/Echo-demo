import { getLanguage, translate } from '../lib/i18n';

const time = (seconds: number) =>
  Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');

function fill(control: HTMLInputElement, value: number) {
  control.valueAsNumber = value;
  control.style.setProperty('--fill', 100 * value + '%');
}

// The native player remains usable until enhancement succeeds, and on media errors.
export function initInlineAudio(card: HTMLElement) {
  const audio = card.querySelector('audio');
  const controls = card.querySelector<HTMLElement>('.aw-audio-controls');
  if (!audio || !controls || audio.error) return;
  const toggle = controls.querySelector<HTMLButtonElement>('.aw-toggle')!;
  const seek = controls.querySelector<HTMLInputElement>('.aw-seek')!;
  const elapsed = controls.querySelector<HTMLElement>('.aw-elapsed')!;
  const duration = controls.querySelector<HTMLElement>('.aw-duration')!;
  const mute = controls.querySelector<HTMLButtonElement>('.aw-mute')!;
  const volume = controls.querySelector<HTMLInputElement>('.aw-volume')!;

  const progress = () => {
    const known = Number.isFinite(audio.duration) && audio.duration > 0;
    seek.disabled = !known;
    fill(seek, known ? audio.currentTime / audio.duration : 0);
    elapsed.textContent = time(audio.currentTime);
    duration.textContent = known ? time(audio.duration) : '–:––';
    seek.setAttribute('aria-valuetext', elapsed.textContent + ' / ' + duration.textContent);
  };
  const state = () => {
    const label = audio.paused ? '播放音频' : '暂停音频';
    toggle.dataset.i18nLabel = label;
    toggle.setAttribute('aria-label', translate(getLanguage(), label));
    toggle.classList.toggle('playing', !audio.paused);
  };
  const sound = () => {
    mute.setAttribute('aria-pressed', String(audio.muted || !audio.volume));
    fill(volume, audio.muted ? 0 : audio.volume);
  };
  const fallback = () => {
    controls.hidden = true;
    audio.controls = true;
  };

  toggle.addEventListener('click', () => {
    if (!audio.paused) return audio.pause();
    audio.play().catch(error => { if (error.name !== 'AbortError') fallback(); });
  });
  audio.addEventListener('play', () => {
    document.querySelectorAll<HTMLMediaElement>('.aw-media :is(audio, video), [data-music-audio]').forEach(other => {
      if (other !== audio && !other.paused) other.pause();
    });
    state();
  });
  audio.addEventListener('pause', state);
  audio.addEventListener('error', fallback);
  for (const event of ['loadedmetadata', 'durationchange', 'timeupdate', 'ended']) audio.addEventListener(event, progress);
  audio.addEventListener('volumechange', sound);
  seek.addEventListener('input', () => {
    if (Number.isFinite(audio.duration)) audio.currentTime = seek.valueAsNumber * audio.duration;
    progress();
  });
  mute.addEventListener('click', () => {
    audio.muted = !audio.muted && audio.volume > 0;
    if (!audio.volume) audio.volume = 1;
  });
  volume.addEventListener('input', () => {
    audio.volume = volume.valueAsNumber;
    audio.muted = false;
    sound();
  });
  progress();
  state();
  sound();
  audio.controls = false;
  controls.hidden = false;
}
