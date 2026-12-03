---
name: velda-interactive-run
description: Run jobs interactively on Velda instances with vrun (short-running tasks)
---

# Velda Interactive Run

Execute short-running jobs on Velda instances using `vrun` with real-time output streaming to terminal.

Must use full `velda run` if running outside velda env, and explicitly specify instance name.

## When to use this skill

- Running short-duration jobs that complete quickly (< 5 minutes)
- Quick tests, validation, debugging
- Workspace already prepared with code and dependencies

For long-running jobs (> 5 min), use `velda:velda-batch-jobs` skill is preferred.

## Command Format

```bash
# Inside Velda instance
vrun <command>

# Outside Velda instance
velda run --instance <instance-name> <command>

# With specific pool
vrun -P <pool> <command>

```

**Examples:**
```bash
vrun python test.py --epochs 1
vrun --instance my-instance python validate.py
vrun -C ~/project python train.py --debug
vrun -P gpu-t4 python quick_ml.py
vrun sh -c 'cd ~/project && python train.py --epochs 1'
vrun sh -c 'python --version && pip list | head -10'
```

## Flags

```bash
-P <pool>         # Resource pool (default: shell)
-C <dir>          # Working directory
-q                # Quiet mode
--instance <name> # Target instance (not needed if inside Velda)
-it               # Interactive terminal mode
-e KEY=VALUE      # Environment variable
```

## Available Pools

```bash
velda pool list    # Check available pools
```

## Troubleshooting

- **vrun hangs** - Cold start ~30s. If > 1 min, check: `velda pool list`
- **Command timeout** - Job > 5 min? Use batch skill instead
- **Wrong Python** - Activate conda: `vrun "conda activate myenv && python script.py"`
