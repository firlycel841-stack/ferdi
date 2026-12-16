# ferdi

Repo ini berisi skill Claude Code tingkat proyek. Skill di `.claude/skills/` otomatis terbaca saat Claude Code dijalankan di repo ini.

| Sumber | Skill |
|---|---|
| andrej-karpathy-skills | `karpathy-guidelines` (+ panduannya juga ada di `CLAUDE.md`) |
| caveman | `caveman`, `cavecrew`, `megacave`, `ultracave`, `caveman-commit`, `caveman-compress`, `caveman-discover`, `caveman-evidence-review`, `caveman-explore`, `caveman-help`, `caveman-learn`, `caveman-manage`, `caveman-optimize`, `caveman-review`, `caveman-setup`, `caveman-stats`, `investigate-first`, `lean-build`, `migration`, `safe-refactor`, `surgical-patch`, `verify-and-stop` |
| ponytail | `ponytail`, `ponytail-audit`, `ponytail-debt`, `ponytail-gain`, `ponytail-help`, `ponytail-review`, `ponytail-task-to-pr` |
| archify | `archify`, `archify-pr` |
| claude-code | marketplace `claude-code-plugins` terdaftar di `.claude/settings.json`; pasang plugin lewat `/plugin` |
| ECC | marketplace `ecc` (github `affaan-m/ECC`) terdaftar di `.claude/settings.json`; pasang dengan `/plugin install ecc@ecc` bila perlu |
| awesome-claude-code | daftar referensi di `docs/awesome-claude-code/` |

## Hook

Hook caveman dan ponytail terpasang lewat `.claude/settings.json` (butuh `node`; tanpa node, hook dilewati diam-diam):

- `.claude/caveman/` — mode caveman aktif tiap sesi dan subagent, pelacak `/caveman ...`, statistik di akhir sesi.
- `.claude/ponytail/` — mode ponytail aktif tiap sesi dan subagent, pelacak `/ponytail ...`.
- `.claude/agents/` — subagent `cavecrew-*` yang dipakai skill `cavecrew`.

Matikan per sesi dengan `stop caveman` / `stop ponytail` (atau `normal mode`). Band/task board ponytail tidak dipasang.
