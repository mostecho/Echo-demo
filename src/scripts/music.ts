import { getLanguage, languageChange, translate } from '../lib/i18n';
import { metingTrack, musicURL, type MusicTrack } from '../lib/music';
import { onPage } from '../lib/page';

const seen = new WeakSet<HTMLElement>();
const defaultAPI = 'https://api.injahow.cn/meting/?server=netease&type=song&id=:id';
let controller: AbortController | undefined;
document.addEventListener('astro:before-swap', () => controller?.abort());
const clock = (time: number) => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`;

onPage(() => {
  const cards = [...document.querySelectorAll<HTMLElement>('[data-music-player]')].filter((card) => !seen.has(card));
  if (!cards.length) return;
  controller?.abort();
  controller = new AbortController();
  const { signal } = controller;
  const players = cards.map((card) => card.querySelector<HTMLAudioElement>('audio')!);

  async function mount(card: HTMLElement) {
    if (seen.has(card) || signal.aborted) return;
    seen.add(card);
    const audio = card.querySelector<HTMLAudioElement>('audio')!;
    const button = card.querySelector<HTMLButtonElement>('[data-music-toggle]')!;
    const seek = card.querySelector<HTMLInputElement>('[data-music-seek]')!;
    const status = card.querySelector<HTMLElement>('[data-music-status]')!;
    const time = card.querySelector<HTMLElement>('[data-music-clock]')!;
    const mute = card.querySelector<HTMLButtonElement>('[data-music-mute]')!;
    const repeat = card.querySelector<HTMLButtonElement>('[data-music-loop]')!;
    const volume = card.querySelector<HTMLInputElement>('[data-music-volume]')!;
    audio.volume = 0.5;
    let message = '音乐加载中…';
    let loading = false;
    const sync = () => {
      status.textContent = translate(getLanguage(), message);
      button.setAttribute('aria-label', translate(getLanguage(), audio.paused ? '播放音乐' : '暂停音乐'));
      button.dataset.i18nLabel = audio.paused ? '播放音乐' : '暂停音乐';
    };
    const update = () => {
      const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
      seek.disabled = duration <= 0;
      seek.value = String(duration ? audio.currentTime / duration * 1000 : 0);
      time.textContent = `${clock(audio.currentTime)} / ${clock(duration)}`;
    };
    const load = async () => {
      if (loading || signal.aborted) return false;
      loading = true;
      button.disabled = true;
      message = '音乐加载中…';
      sync();
      try {
        let track: MusicTrack | undefined;
        if (card.dataset.track) track = JSON.parse(card.dataset.track) as MusicTrack;
        else {
          const endpoints = [...new Set([card.dataset.metingApi || defaultAPI, defaultAPI])];
          for (const template of endpoints) {
            try {
              const endpoint = template.replaceAll(':server', 'netease').replaceAll(':type', 'song')
                .replaceAll(':id', encodeURIComponent(card.dataset.songId!)).replaceAll(':r', String(Date.now()));
              if (!musicURL(endpoint)) continue;
              const response = await fetch(endpoint, { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]), credentials: 'omit' });
              if (response.ok) track = metingTrack(await response.json());
              if (track) break;
            } catch { if (signal.aborted) return false; }
          }
        }
        if (signal.aborted || !card.isConnected) return false;
        if (!track || !musicURL(track.url, location.href)) throw new Error('Song unavailable');
        audio.src = track.url;
        card.querySelector<HTMLElement>('[data-music-title]')!.textContent = track.name || translate(getLanguage(), '听这首歌');
        card.querySelector<HTMLElement>('[data-music-artist]')!.textContent = track.artist ?? '';
        const cover = card.querySelector<HTMLImageElement>('[data-music-cover]')!;
        if (track.cover && musicURL(track.cover, location.href)) { cover.src = track.cover; cover.hidden = false; }
        message = '';
        card.classList.add('is-ready');
        return true;
      } catch {
        message = '音乐暂不可用，点击前往原站';
        return false;
      } finally {
        loading = false;
        button.disabled = false;
        sync();
      }
    };
    const failure = () => {
      message = '音乐暂不可用，点击前往原站';
      card.classList.remove('is-ready', 'is-playing');
      sync();
    };
    button.addEventListener('click', async () => {
      if (!card.classList.contains('is-ready') && !await load()) return;
      if (signal.aborted) return;
      if (!audio.paused) { audio.pause(); return; }
      for (const player of players) if (player !== audio) player.pause();
      try { await audio.play(); }
      catch { if (!signal.aborted) failure(); }
    }, { signal });
    seek.addEventListener('input', () => {
      if (Number.isFinite(audio.duration)) audio.currentTime = Number(seek.value) / 1000 * audio.duration;
      update();
    }, { signal });
    mute.addEventListener('click', () => { audio.muted = !audio.muted; mute.setAttribute('aria-pressed', String(audio.muted)); }, { signal });
    repeat.addEventListener('click', () => { audio.loop = !audio.loop; repeat.setAttribute('aria-pressed', String(audio.loop)); }, { signal });
    volume.addEventListener('input', () => { audio.volume = Number(volume.value); audio.muted = false; mute.setAttribute('aria-pressed', 'false'); }, { signal });
    audio.addEventListener('play', () => { card.classList.add('is-playing'); message = ''; sync(); }, { signal });
    audio.addEventListener('pause', () => { card.classList.remove('is-playing'); sync(); }, { signal });
    audio.addEventListener('error', failure, { signal });
    for (const event of ['loadedmetadata', 'durationchange', 'timeupdate', 'ended']) audio.addEventListener(event, update, { signal });
    card.querySelector('[data-music-cover]')!.addEventListener('error', (event) => { (event.target as HTMLImageElement).hidden = true; }, { signal });
    document.addEventListener(languageChange, sync, { signal });
    signal.addEventListener('abort', () => { audio.pause(); audio.removeAttribute('src'); audio.load(); }, { once: true });
    await load();
  }
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      void mount(entry.target as HTMLElement);
    }
  }, { rootMargin: '200px' });
  for (const card of cards) observer.observe(card);
  signal.addEventListener('abort', () => observer.disconnect(), { once: true });
});
