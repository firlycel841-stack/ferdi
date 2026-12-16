# ferdi

Repo ini berisi skill Claude Code tingkat proyek. Skill di `.claude/skills/` otomatis terbaca saat Claude Code dijalankan di repo ini.

| Sumber | Skill |
|---|---|
| andrej-karpathy-skills | `karpathy-guidelines` (+ panduannya juga ada di `CLAUDE.md`) |
| caveman | `caveman`, `cavecrew`, `megacave`, `ultracave`, `caveman-commit`, `caveman-compress`, `caveman-discover`, `caveman-evidence-review`, `caveman-explore`, `caveman-help`, `caveman-learn`, `caveman-manage`, `caveman-optimize`, `caveman-review`, `caveman-setup`, `caveman-stats`, `investigate-first`, `lean-build`, `migration`, `safe-refactor`, `surgical-patch`, `verify-and-stop` |
| ponytail | `ponytail`, `ponytail-audit`, `ponytail-debt`, `ponytail-gain`, `ponytail-help`, `ponytail-review`, `ponytail-task-to-pr` |
| archify | `archify`, `archify-pr` |
| claude-code | marketplace `claude-code-plugins` terdaftar di `.claude/settings.json`; pasang plugin lewat `/plugin` |

Hook bawaan caveman dan ponytail (mode selalu aktif, statistik, task board) tidak dipasang; skill-nya dipanggil manual, misalnya `/caveman` atau `/ponytail`.
