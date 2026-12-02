---
name: velda-interactive-run
description: Run jobs interactively on Velda instances with vrun (short-running tasks)
---

# Velda Interactive Run

Execute short-running jobs on Velda instances using `vrun` with real-time output streaming to terminal.

## When to use this skill

- Running short-duration jobs that complete quickly (< 5 minutes)
- Quick tests, validation, debugging
- Workspace already prepared with code and dependencies

**For long-running jobs (> 5 min), caller should invoke batch skill instead.**

## Command Format

```bash
# Inside Velda instance
vrun <command>

# Outside Velda instance
vrun --instance <instance-name> <command>

# With working directory
vrun -C ~/project <command>

# With specific pool
vrun -P <pool> <command>

# Shell commands (wrap with sh -c)
vrun sh -c '<shell-command>'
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
-u <user>         # Run as root (e.g., -u root)
-it               # Interactive terminal mode
-e KEY=VALUE      # Environment variable
```

## Available Pools

```bash
velda pool list    # Check available pools

# Common pools:
# - shell: 1-4 CPUs (default, free/cheap)
# - cpu-large: Many CPUs
# - gpu-t4: T4 GPUs (cost-effective)
# - gpu-a100-8: A100 GPUs (high performance)
# - gpu-h100-8: H100 GPUs (highest performance)
```

## Troubleshooting

- **vrun hangs** - Cold start ~30s. If > 1 min, check: `velda pool list`
- **Command timeout** - Job > 5 min? Use batch skill instead
- **Missing packages** - Use instance-setup skill to fix dependencies
- **Wrong Python** - Activate conda: `vrun "conda activate myenv && python script.py"`
