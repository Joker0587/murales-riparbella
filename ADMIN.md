# Redazione V3.0

## Attivazione in anteprima

1. Usa un progetto Supabase dedicato. Esegui una volta supabase/guide.sql nell’editor SQL come proprietario. La Data API deve esporre public. Tutto ciò che finisce in guide_content è pubblico.
2. In Authentication abilita email, disattiva le registrazioni pubbliche e configura il recapito SMTP. Nel modello Magic Link inserisci il codice {{ .Token }} al posto del link. Verifica scadenza, limiti di invio e recapito su una casella controllata.
3. Crea un utente email confermato dopo averne verificato l’identità. Sostituisci UUID_UTENTE con il suo UUID in SQL.

```sql
insert into public.guide_editors(user_id) values ('UUID_UTENTE');
-- Per revocare il permesso di pubblicare
-- delete from public.guide_editors where user_id = 'UUID_UTENTE';
```

4. In Vercel Preview configura VITE_SUPABASE_URL (https://RIFERIMENTO.supabase.co) e VITE_SUPABASE_PUBLISHABLE_KEY (sb_publishable_…). Sono valori pubblici incorporati nel bundle. Mai usare chiavi segrete o service_role. Ricompila la preview dopo ogni modifica.
5. Apri /admin.html. Prova con un editor e con un account escluso. Pubblica una modifica, ricarica / in incognito, quindi ripristina l’originale e pubblica di nuovo. Simula due finestre sulla stessa revisione e verifica il rifiuto della seconda scrittura. Prova anche senza rete con le risorse della guida già in cache.
6. Dopo il collaudo ripeti la configurazione sul progetto di produzione separato e pubblica il ramo approvato. Non riutilizzare i dati di prova.

## Funzionamento

Il codice email è l’unico fattore. Il browser mantiene il token di accesso in memoria fino a ricarica, uscita o scadenza, senza rinnovo automatico. Esci tenta anche il logout remoto. Un JWT già emesso può restare valido fino alla scadenza. La revoca dalla tabella editor blocca le successive scritture. Le bozze non pubblicate si perdono alla ricarica o scadenza.

La pagina admin è separata dai widget della guida. I permessi di scrittura sono applicati da PostgreSQL. Il pannello aggiorna campi testuali esistenti, immagini tramite URL e traduzioni presenti. Non carica file, non crea o elimina schede e non rigenera gli MP3. Le chiavi delle schede sono gli ID originali o, dove assenti, i nomi originali. Se cambi questi nomi nel codice migra anche le chiavi salvate.

La guida legge le modifiche a ogni apertura. Senza configurazione, con servizio irraggiungibile o dopo 3 secondi usa i dati inclusi nel sito. Le modifiche online non sono disponibili offline. Ripristina originale prepara i dati del repository per la scheda selezionata. Per renderli visibili occorre premere Pubblica. Non c’è storico delle revisioni. Prima di un ripristino generale esporta guide_content. Per disattivare il collegamento rimuovi le due variabili e ricompila.

## Verifiche locali

Esegui node --test e yarn build con Node 24. Per provare l’accesso usa yarn dev con le due variabili di anteprima impostate nell’ambiente.
