# V3.0.2 — Content Manager (solo preview)

Branch: feature/v3.0-content-manager, basato su feature/v2.10-offline.
La configurazione del progetto Supabase dedicato viene incorporata soltanto nel build Vercel Preview di questo branch; sono usati URL e chiave pubblicabile, mai una chiave privilegiata. Il progetto è già in uso per la vecchia bozza feature/v3-redazione: la preview V3.0 condivide il suo archivio di test, non la produzione. Non modificare la configurazione di produzione per il collaudo.

## Primo amministratore

Il progetto preview dispone già di guide_content e guide_editors, con RLS attiva. Non rieseguire guide.sql sul progetto esistente. Per un nuovo ambiente vuoto il file è il riferimento di schema.
1. In Supabase Authentication crea l'utente con l'email autorizzata; disattiva le registrazioni pubbliche. L'utente deve poter impostare personalmente la password. In alternativa usa il link email standard di Supabase: Site URL e Redirect URLs devono indicare esattamente l’URL /admin.html della preview (senza wildcard, non localhost). Richiedi il link e aprilo nello stesso browser entro 15 minuti. Il browser conserva temporaneamente l’indirizzo richiesto e la scadenza, non i token; il callback elimina le credenziali dall’URL e verifica l’utente confermato e la sua abilitazione tramite RLS. Nessun SMTP personalizzato necessario per questo test; la consegna gratuita Supabase può essere limitata.
2. Verifica l'identità dell'utente, poi autorizza soltanto il suo UUID in guide_editors. Nessun utente anonimo o semplice autenticato può pubblicare.
3. Visita /admin.html; entra, modifica una scheda, pubblica, apri la guida in un'altra finestra; ripristina la scheda.
4. Verifica con account non autorizzato, logout e due sessioni simultanee (la seconda pubblicazione sulla revisione obsoleta deve fallire).
5. Non fare merge in main finché i test non sono conclusi.

## Impostare o recuperare la password (V3.0.2)

Aprire direttamente l’URL della preview in Safari o nel proprio browser abituale, non nel browser integrato di ChatGPT. Selezionare **Imposta o recupera password**, inserire l’email autorizzata e richiedere un solo link. Aprire il messaggio più recente di recupero ("Reset your password") nello stesso browser entro 15 minuti. Il link è monouso. Solo dopo la verifica dell’identità e dell’abilitazione editor compare il modulo per la nuova password. Scegliere una password univoca e conservarla nel gestore password; non condividerla in chat. Al salvataggio, la sessione temporanea viene chiusa e si torna all’accesso con password. Nessun token o password viene salvato in localStorage. Il provider può rifiutare richieste troppo frequenti (429); attendere lo sblocco senza ripetere l’invio. Non occorre cambiare piano, template o schema database.

## Altre caratteristiche

Modifica schede esistenti, crea schede nelle quattro categorie, traduzioni IT/EN, coordinate, tag, crediti e link. Gli ID originali non cambiano; le nuove schede hanno ID univoci. Le modifiche sono registrate nel documento pubblico guide_content, con controllo revisione; chiunque può leggere, solo gli editor autorizzati possono scrivere. Non inserire dati personali privati. Il token amministrativo rimane in memoria e non è salvato in cache o localStorage; scade al termine della sessione. Le bozze non pubblicate restano in memoria. L'HTML e i chunk specifici della redazione non vengono precacheati dalla PWA.

L'ultimo catalogo pubblico valido è conservato sul dispositivo, senza token, per l'uso offline. I media selezionabili sono esclusivamente quelli già inclusi nell'elenco della V2.10, in modo da mantenere il pacchetto offline coerente. Nuovi upload in Supabase Storage, sincronizzazione del pacchetto offline per media dinamici, archivio revisioni e rimozione schede sono rinviati al prossimo step. Le foto mancanti hanno un segnaposto; non vengono inventate foto o audioguide. Un nuovo rilascio del service worker richiede di scaricare nuovamente il pacchetto.
