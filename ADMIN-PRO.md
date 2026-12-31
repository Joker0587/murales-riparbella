# V3.1 Content Manager Pro — solo anteprima

Branch: `feature/v3.1-content-manager-pro`. La V2.10 pubblica e il branch V3.0.2 non vengono toccati.
La configurazione del progetto Supabase **murales-riparbella-preview** è disponibile soltanto nella build Preview del branch V3.1.
Il nuovo SQL `supabase/guide-pro.sql` crea tre tabelle isolate, una copia iniziale dei contenuti V3.0.2 (revisione 0), e il bucket privato `guide31-media`. L'applicazione usa l'account editor esistente, non una chiave privilegiata. Il recupero password rimane nel pannello V3.0.2 per non modificare l'allowlist dei redirect né inviare nuove email.

## Flusso
1. Accedi con email/password già impostate.
2. Seleziona una categoria, cerca e modifica la scheda, oppure creane una nuova.
3. Controlla l'anteprima IT/EN. Carica una nuova foto (JPG/PNG/WebP) o file audio MP3 fino a 4 MB ciascuno; l'upload crea un nome univoco, non sovrascrive i file. Il file è privato fino alla pubblicazione.
4. Salva bozza. La scheda deve avere tutti i campi obbligatori validi. Le bozze salvate persistono sul server; le modifiche locali non salvate si perdono chiudendo la pagina.
5. Pubblica in anteprima. La pubblicazione atomica controlla contemporaneamente revisione e versione della bozza, registra lo storico e promuove esclusivamente il catalogo V3.1. Ricarica la preview pubblica.
6. Storico: recupera una delle ultime 30 revisioni nell'editor come nuova bozza; verifica prima di pubblicare. Lo storico è append-only, gli aggiornamenti concorrenti sono bloccati.

## Limiti e verifiche
- I nuovi media sono online-only: il pacchetto offline V2.10 continua a includere i media statici. La guida segnala la limitazione; sincronizzazione offline dei media dinamici rinviata.
- Il proxy media passa per RLS Supabase: anonimo legge solo file referenziati nella revisione corrente, editor legge i file privati. Nessun aggiornamento o cancellazione via client. Nomi immutabili; file orfani di upload annullati restano nel bucket, eventuale pulizia manuale futura. Non modificare la Visualizzazione Pubblica del bucket. Non superare la quota gratuita.
- La lista delle revisioni mostra le ultime 30, il DB conserva le revisioni precedenti; nessuna cancellazione automatica.
- Il collaudo con account reale (upload, anteprima, pubblicazione, ripristino) va svolto sulla preview con l'utente. Non inserire dati personali privati nella guida. Non pubblicare in produzione, non fare merge.
