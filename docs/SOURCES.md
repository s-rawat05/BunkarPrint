# Sources for problem-statement facts

Only these sources are used for facts about the industry in the README, docs and UI. Short quotes
were checked against the original pages on 27 Dec 2026. Each claim is the speaker's own estimate;
none of these is an official statistic.

| # | Claim as we use it | Exact wording in the source | Source |
|---|---|---|---|
| 1 | A Varanasi master weaver quoted by The Wire estimates handloom is now about a quarter of the industry. | "barely 25% of the industry has handloom weavers now" (a master weaver from Peeli Kothi, who adds that till the 1990s it was the opposite) | Sabah Gurmat, *Varanasi's Muslim Silk-Weavers Battle Mechanisation, Communalism and Politics*, The Wire, 21 Nov 2023 — https://thewire.in/politics/rights/varanasi-muslim-silk-weavers-mechanisation-communalism |
| 2 | A weaver quoted by The Wire: a power loom makes 3–4 saris a day; one sari takes ~10 days by hand. | "Where we need 10 days to make one sari by hand, they can make 3-4 saris in just one day using the machine" | same article |
| 3 | The same weaver: most buyers cannot tell the two apart. | "Most people cannot tell the products apart" | same article |
| 4 | Varanasi weavers say a genuine handloom Banarasi silk sari costs 4–5× the fakes. | "A genuine Banarasi silk Sari woven on a handloom, they point out, would cost four to five times more." | Himanhshu Upadhyay, *Attack on traditional skill: Varanasi weavers stare at a dead end*, National Herald, 18 Oct 2021 — https://www.nationalheraldindia.com/amp/story/india/attack-on-traditional-skill-varanasi-weavers-stare-at-a-dead-end |
| 5 | Powerloom owners mass-produce cheap imitations with computerised designs. | "Most powerloom owners have been producing cheap imitation products in large numbers … with computerised designs" | *Restore glory of the Banarasi Sari*, TERI (reprinted from Hindu Business Line), 21 Dec 2012 — https://www.teriin.org/opinion/restore-glory-banarasi-sari |

## Prior art (cited honestly in METHOD.md and JURY_QA.md)

- Toreini, E., Shahandashti, S. F., Hao, F. (2017). *Texture to the Rescue: Practical Paper Fingerprinting based on Texture Patterns*. ACM TOPS. Captures light passing through paper with "a commodity camera". — https://eprints.whiterose.ac.uk/id/eprint/116192/
- New York University, *Systems, methods and computer-accessible mediums for authentication and verification of physical objects*, US 11,210,495 B2, granted 28 Dec 2021 — measures "microscopic textures"; lists the "luxury clothing industry" among applications. — https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/11210495
- Berenguel Centeno, A. et al. (2019). *Identity Document and banknote security forensics: a survey*. arXiv:1910.08993.
  In its section on substrate (paper) fingerprinting: "Smartphone cameras have not a substantial success in obtaining
  consistent appearance images due to the uncontrolled nature of the ambient light." — https://arxiv.org/pdf/1910.08993
- Kim, M. S. et al. (2022). *Revisiting silk: a lens-free optical physical unclonable function*. Nature Communications. Randomly distributed silk fibres diffract light into unique spot patterns (no objective lens or coherent source needed). — https://www.nature.com/articles/s41467-021-27278-5

Our contribution is **not** inventing texture fingerprinting. It is a phone-only workflow for GI
handloom, copied-tag (clone) detection, Clone Radar and an experimental weave-regularity score.
