import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, CheckCircle2, HardDrive, WifiOff } from 'lucide-react';
import CollapsibleSection from './CollapsibleSection';

export function useOnline() {
  const [online,setOnline] = useState(() => navigator.onLine !== false);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false);
    window.addEventListener('online',update); window.addEventListener('offline',update);
    return () => {window.removeEventListener('online',update);window.removeEventListener('offline',update);};
  },[]);
  return online;
}
const size = (bytes, en) => new Intl.NumberFormat(en ? 'en-GB' : 'it-IT',{maximumFractionDigits:1}).format((bytes || 0)/1000000) + ' MB';

export default function OfflinePack({language,online,dynamicMedia=false}) {
  const en = language === 'en';
  let sw;
  try { sw = navigator.serviceWorker; } catch { /* blocked by browser */ }
  const [mode,setMode] = useState(language);
  const [controller,setController] = useState(() => sw?.controller || null);
  const [status,setStatus] = useState(null);
  const [progress,setProgress] = useState(null);
  const [message,setMessage] = useState('');
  const [running,setRunning] = useState(false);
  const live = useRef(true);
  const channels = useRef(new Set());
  const statusRequest = useRef(0);

  const request = useCallback((action,choice,onMessage,onTimeout) => {
    if (!controller) return false;
    const channel = new MessageChannel();
    channels.current.add(close);
    let timer;
    function close() {clearTimeout(timer);channel.port1.close();channels.current.delete(close);}
    function arm() {
      clearTimeout(timer);
      timer=setTimeout(() => {close();if(live.current) onTimeout?.();}, action === 'download' ? 120000 : 10000);
    }
    channel.port1.onmessage = event => {
      if (!live.current) {close();return;}
      if (event.data?.type !== 'progress') close(); else arm();
      onMessage(event.data);
    };
    arm();
    try {controller.postMessage({action,mode:choice},[channel.port2]);return true;}
    catch {close();return false;}
  },[controller]);

  const refresh = useCallback(() => {
    const token=++statusRequest.current;
    request('status',mode,data => {
      if(token===statusRequest.current && data.type==='status') setStatus(data);
    },() => {if(token===statusRequest.current) setStatus(null);});
  },[request,mode]);
  useEffect(() => {
    live.current=true;
    const update = () => {setController(sw?.controller || null);};
    sw?.addEventListener('controllerchange',update);
    return () => {live.current=false;sw?.removeEventListener('controllerchange',update);for(const close of channels.current) close();channels.current.clear();};
  },[sw]);
  useEffect(() => {setStatus(null);setProgress(null);setRunning(false);setMessage('');refresh();},[refresh]);
  useEffect(() => {
    const update=() => {if(document.visibilityState==='visible') refresh();};
    document.addEventListener('visibilitychange',update);
    return () => document.removeEventListener('visibilitychange',update);
  },[refresh]);

  const start = () => {
    setMessage('');setRunning(true);setProgress(null);
    const sent=request('download',mode,data => {
      if(data.type==='progress') {setProgress(data);return;}
      setRunning(false);setProgress(null);
      if(data.type==='finished') setStatus(data);
      setMessage(data.code || (data.complete ? 'READY' : 'DOWNLOAD'));
      if(data.type==='error') refresh();
    },() => {setRunning(false);setMessage('TIMEOUT');refresh();});
    if(!sent) {setRunning(false);setMessage('DOWNLOAD');}
  };
  const cancel = () => {
    request('cancel',mode,() => {if(!running) refresh();});
  };
  const remove = () => {
    if (!window.confirm(en ? 'Remove downloaded photos and audio? Your visit progress and favourites stay saved.' : 'Rimuovere foto e audio scaricati? I progressi e i preferiti resteranno salvati.')) return;
    request('remove',mode,data => {if(data.type==='status'){setStatus(data);setMessage('REMOVED');}else setMessage(data.code || 'DOWNLOAD');});
  };
  const texts = {
    READY: en?'Download complete. You can visit without internet.':'Download completato. Puoi visitare senza internet.',
    DOWNLOAD: en?'Download interrupted. Reconnect and retry; saved files are kept.':'Download interrotto. Riconnettiti e riprova: i file già salvati restano.',
    CANCELLED: en?'Download stopped. You can resume later.':'Download sospeso. Puoi riprenderlo più tardi.',
    QUOTA: en?'Not enough space. Choose fewer audio guides or free up space.':'Spazio insufficiente. Scegli meno audioguide o libera spazio.',
    MISSING: en?'Some media are missing from this release. The package is incomplete.':'Alcuni contenuti mancano in questa versione. Il pacchetto è incompleto.',
    BUSY: en?'A download is already running. Check status.':'Un download è già in corso. Controlla lo stato.',
    TIMEOUT: en?'The download may have been interrupted. Check status before retrying.':'Il download potrebbe essersi interrotto. Controlla lo stato prima di riprovare.',
    REMOVED: en?'Downloaded media removed.':'Contenuti scaricati rimossi.'
  };
  const busy = running || Boolean(status?.busy);
  const shown=progress || status;
  const percent=shown?.totalBytes ? Math.min(100,Math.round(shown.doneBytes/shown.totalBytes*100)) : 0;
  return <CollapsibleSection id="offline" className="offline-section" title={en?'Visit offline':'Visita offline'}>
    <div className="offline-panel">
      <div className="offline-lead"><HardDrive size={24} aria-hidden="true"/><div><strong>{en?'Prepare your guide before leaving':'Prepara la guida prima di partire'}</strong><p>{en?'Download the photos and the audio guides you want. Texts, the map of points and visit progress work offline.':'Scarica le foto e le audioguide che desideri. Testi, mappa dei punti e progressi funzionano offline.'}</p></div></div>
      {!sw ? <p role="status">{en?'This browser does not support offline storage.':'Questo browser non supporta il salvataggio offline.'}</p> : !controller ? <p role="status">{en?'Preparing offline support. If this persists, reload once while online.':'Preparazione del supporto offline. Se il messaggio rimane, ricarica una volta con internet.'}</p> : <>
        <label className="offline-choice">{en?'Download contents':'Contenuti da scaricare'}
          <select value={mode} disabled={busy} onChange={event=>setMode(event.target.value)}><option value="photos">{en?'Photos only':'Solo foto'}</option><option value="it">{en?'Photos + Italian audio':'Foto + audioguide italiane'}</option><option value="en">{en?'Photos + English audio':'Foto + audioguide inglesi'}</option><option value="all">{en?'Photos + both audio languages':'Foto + audioguide in entrambe le lingue'}</option></select>
        </label>
        {!shown && <p role="status">{en?'Checking available files. Reload once online if the check does not finish.':'Controllo dei file disponibili. Se il controllo non termina, ricarica una volta con internet.'}</p>}
        {shown && <div className="offline-meter">
          <div><strong>{status?.complete && !running ? <><CheckCircle2 size={16}/> {dynamicMedia?(en?'Original media saved':'Media originali salvati'):(en?'Ready offline':'Pronta offline')}</> : <>{shown.done}/{shown.total} {en?'files':'file'}</>}</strong><span>{size(shown.doneBytes,en)} / {size(shown.totalBytes,en)}</span></div>
          <div className="offline-track" role="progressbar" aria-label={en?'Downloaded media':'Contenuti scaricati'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{width:percent+'%'}}/></div>
          {!!status?.missing && <small className="offline-warning">{status.missing} {en?'files unavailable in this build.':'file non disponibili in questa build.'}</small>}
        </div>}
        <div className="offline-actions">
          <button type="button" className="primary offline-download" disabled={!online || busy || !status || status.complete} onClick={start}><Download size={18}/>{busy ? (en?'Downloading…':'Download in corso…') : status?.complete ? (en?'Contents saved':'Contenuti salvati') : (en?'Download for offline use':'Scarica per uso offline')}</button>
          {busy && <button className="secondary" onClick={cancel}>{en?'Stop download':'Sospendi download'}</button>}
          <button className="secondary" onClick={refresh}>{en?'Check status':'Controlla stato'}</button>
          {status?.storedBytes>0 && !busy && <button className="secondary" onClick={remove}>{en?'Remove downloads':'Rimuovi download'}</button>}
        </div>
        {message && <p className="offline-message" role="status">{texts[message] || texts.DOWNLOAD}</p>}
        {status?.storedBytes>0 && <small>{en?'Total saved media:':'Totale contenuti salvati:'} {size(status.storedBytes,en)}.</small>}
      </>}
      {dynamicMedia&&<p className="offline-warning">{en?'Newly uploaded media require a connection; the offline pack includes original media only.':'I nuovi media caricati richiedono una connessione; il pacchetto offline contiene solo i media originali.'}</p>}
      {!online && <p className="offline-warning"><WifiOff size={16}/> {en?'No connection. Downloads require internet.':'Connessione assente. Per scaricare serve internet.'}</p>}
      <p className="offline-note">{en?'Keep the app open during download. Use Wi-Fi if possible. Browser storage may be cleared or require a new download after an update. Street maps, external navigation and websites need a connection unless separately available offline.':'Tieni aperta l’app durante il download, preferibilmente in Wi-Fi. Il browser può liberare lo spazio o richiedere un nuovo download dopo un aggiornamento. Cartografia stradale, navigatori e siti esterni richiedono rete, salvo disponibilità offline separata.'}</p>
    </div>
  </CollapsibleSection>;
}
