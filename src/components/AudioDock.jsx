import React, { useState, useRef, forwardRef, useImperativeHandle } from 'react';
import { Play, Pause, X, RotateCcw, Headphones } from 'lucide-react';
import { formatTime } from '../utils/experience';
import { guideEvent } from '../utils/usage';
import GuideImage from './GuideImage';

const AudioDock = forwardRef(function AudioDock({ language, hidden, onActiveChange, onOpen }, ref) {
  const en = language === 'en';
  const audio = useRef(null);
  const trackRef = useRef(null);
  const [track, setTrack] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [error, setError] = useState(false);
  const attempt = useRef(0);
  function play() {
    const revision = ++attempt.current;
    if (audio.current.ended) audio.current.currentTime = 0;
    setError(false);
    audio.current.play().catch(err => {
      if (attempt.current === revision && err?.name !== 'AbortError') setError(true);
    });
  }
  useImperativeHandle(ref, () => ({
    start(mural, lang) {
      const source = lang === 'en' ? mural.audioEn : mural.audioIt;
      if (!source || !audio.current) return;
      if (trackRef.current?.source !== source) {
        const next = { id: mural.id, title: mural.title, image: mural.image, language: lang, source };
        trackRef.current = next;
        setTrack(next);
        setTime(0); setDuration(0); setPlaying(false);
        audio.current.src = source;
        audio.current.playbackRate = speed;
        onActiveChange(true);
      }
      play();
    }
  }));
  function stop() {
    ++attempt.current;
    audio.current.pause();
    audio.current.removeAttribute('src');
    audio.current.load();
    trackRef.current = null;
    setTrack(null); setPlaying(false); setError(false); setTime(0); setDuration(0);
    onActiveChange(false);
  }
  function updateDuration() {
    const value = audio.current.duration;
    setDuration(Number.isFinite(value) ? value : 0);
  }
  return <>
    <audio ref={audio} preload="none" onTimeUpdate={() => setTime(audio.current.currentTime || 0)} onLoadedMetadata={updateDuration} onDurationChange={updateDuration}
      onPlaying={() => { if (trackRef.current) { setPlaying(true); setError(false); } }}
      onPlay={() => { if (trackRef.current) guideEvent('audio_play', { mural: trackRef.current.id, language: trackRef.current.language }); }}
      onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onError={() => { if (trackRef.current) {setPlaying(false);setError(true);} }}/>
    {track && !hidden && <aside className={"experience-audio-dock" + (playing ? " is-playing" : "")} aria-label={en ? 'Audio guide player' : 'Player audioguida'}>
      <div className="experience-audio-top">
        <button type="button" className="audio-round" onClick={() => {if (playing) {++attempt.current;audio.current.pause();} else if (error) { audio.current.load(); play(); } else play();}} aria-label={playing ? (en ? 'Pause' : 'Pausa') : error ? (en ? 'Retry' : 'Riprova') : duration > 0 && time >= duration ? (en ? 'Replay' : 'Riascolta') : (en ? 'Play' : 'Riproduci')}>{playing ? <Pause size={21}/> : error || (duration > 0 && time >= duration) ? <RotateCcw size={21}/> : <Play size={21}/>}</button>
        <button className="experience-audio-title" onClick={() => onOpen(track.id)}><GuideImage src={track.image} alt="" variant="thumb"/><span><small><Headphones size={12}/><span className="audio-motion" aria-hidden="true"><i/><i/><i/></span> {en ? 'Audio guide' : 'Audioguida'} · {track.language.toUpperCase()}</small><strong>{track.title}</strong></span></button>
        <select aria-label={en ? 'Playback speed' : 'Velocità di riproduzione'} value={speed} onChange={event => {const rate = Number(event.target.value); setSpeed(rate);audio.current.playbackRate = rate;}}>{[0.75,1,1.25,1.5,2].map(rate => <option key={rate} value={rate}>{rate}×</option>)}</select>
        <button className="audio-close" onClick={stop} aria-label={en ? 'Stop audio and close player' : 'Ferma audio e chiudi player'}><X size={20}/></button>
      </div>
      <div className="experience-audio-progress"><span>{formatTime(time)}</span><input aria-label={en ? 'Playback position' : 'Posizione di riproduzione'} type="range" min="0" max={duration || 1} step="0.1" value={Math.min(time,duration || 1)} disabled={!duration} onChange={event => {audio.current.currentTime = Number(event.target.value);setTime(Number(event.target.value));}}/><span>{formatTime(duration)}</span></div>
      {error && <p className="audio-error" role="status">{en ? 'Audio unavailable. Check your connection and retry.' : 'Audio non disponibile. Controlla la connessione e riprova.'}</p>}
    </aside>}
  </>;
});
export default AudioDock;
