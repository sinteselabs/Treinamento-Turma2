# UI Kit — Site Institucional

Interactive recreation of sinteselabs.com (landing `index.html` + `comunidade.html`), composed entirely from this design system's components — `HeroShell`, `PillarCard`, `SectionHeader`, `TopicCard` + `AnimatedIcon`, `CompareToggle`, `AnimatedNumber`, `HoloCard`, `FlowDiagram` + `StepTabs`, `LeadForm`, `FormTabSwitcher`, `ConfirmationDialog`, `SiteHeader`/`SiteFooter`, `TechMarquee`, `ParticleField`.

Section source lives in `sections/` (one file per complex/animated block); simpler data-driven sections (Pilares, Privacidade, Impacto, Opções × Riscos, Olho na Lei, Venture Studio, Perfis, Treinamento) are inlined in `App.jsx` / `ComunidadeApp.jsx` directly from data arrays — the same content the production site ships, trimmed of Notion-only plumbing (no real Resend/Notion calls; form "submit" just validates client-side and opens the confirmation dialog).

Candidatura here is a 3-step version of the real 4-step wizard (Identificação → Perfil+currículo → Confirmações) — enough to show the pattern (progress dots, back/next, file upload, mandatory checkboxes) without the full field list.
