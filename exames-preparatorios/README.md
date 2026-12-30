# Rumo Exames (/exames-preparatorios/)

Static, no build. Pages: `index.html` (landing), `praticar/` (practice app), `calendario/` (exam calendar), `planos/` (plans and pre-sale).

- **Questions:** `data/oab.js`. These are original questions; each one cites its legal basis and links to the official text. Never paste official OAB/FGV question text: link the official PDFs only (`exam.past`).
- **Exam dates:** `data/exams.js`. Update `checked` when you review them.
- **Prices:** `data/plans.js`, plus the "Exam Pass" box in `planos/index.html`.
- **Leads:** every form posts to `/api/lead` with `tipo: "Rumo Exames"`. The `pagina` field says which form sent it: `Rumo Exames: landing`, `praticar`, `seguir` or `pre-venda · <plano>`. UTM parameters go in `ref`.
- **Language:** English first, Portuguese as an extra. Use the PT/EN toggle, or link with `?lang=pt` for Brazilian campaigns.
- **Practice progress:** stays in the visitor's browser (localStorage `rx.oab.v1`). Nothing is stored on a server.
