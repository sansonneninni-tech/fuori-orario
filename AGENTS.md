# Fuori Orario
Primo capitolo soltanto. Progetto autonomo, sviluppo con npm ci e npm run dev sulla porta 5173. Lancia npm test mentre il server è attivo. Il test locale inserisce comandi solo nella sessione Playwright per percorrere la casa e controllare i tre finali. Con URL impostato al sito pubblicato verifica avvio e comandi senza inserire codice. Verifica anche gli screenshot in work.
- Dopo modifiche alla geometria statica o all’ordine dei gruppi eseguire node bake.mjs. Le ombre dipendono dall’ordine dei vertici, anche quando il numero totale rimane identico.
- Conservare il nome ombre.bin. Il server Vite invia i file .gz con decompressione automatica e la doppia decompressione impedisce l’avvio.
- Usare npm run build per i percorsi relativi di GitHub Pages. Pubblicare solo dist sul ramo gh-pages, sorgenti su main.
- La visibilità viene calcolata per tratto di corridoio. Controllare le svolte e le collisioni anche vicino agli angoli.
- Evitare credenziali, .env e file di lavoro nel repository. Controllare git log --oneline -5 e git status all’arrivo. Se ci sono modifiche preesistenti fermarsi e chiedere a Ninni.
