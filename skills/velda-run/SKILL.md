---
name: velda-run
description: Orchestrate Velda cloud compute workflows - runs jobs on GPU/CPU pools with automatic sub-skill invocation
---

# Velda Run - Orchestrator

Main entry point for running jobs on Velda cloud compute. Automatically detects environment and invokes appropriate sub-skills based on context.

## When to use this skill

- User wants to run commands on Velda cloud compute
- User wants to run a job on GPU or CPU pools
- Transition from local development to cloud execution
- User asks how to run code on cloud resources

## How It Works

1. **Detect environment** - Check if inside or outside Velda
2. **Infer job type** - Analyze user request to determine duration and characteristics
3. **Invoke sub-skills**:
   - `velda-sync-workspace` - Sync code (outside Velda only)
   - `velda-instance-setup` - Fix missing dependencies
   - `velda-interactive-run` - Run with vrun (short jobs < 5 min)
   - `velda-batch-jobs` - Run with vbatch (long jobs > 5 min)

## Workflow Decision Tree

```
Is /run/velda/velda.yaml present?
│
├─ YES (Inside Velda)
│  └─ Is job short (< 5 min)?
│     ├─ YES → Invoke velda-interactive-run (vrun)
│     └─ NO → Invoke velda-batch-jobs (vbatch -f)
│
└─ NO (Outside Velda)
   ├─ Sync workspace? → Invoke velda-sync-workspace
   ├─ Fix dependencies? → Invoke velda-instance-setup
   └─ Is job short (< 5 min)?
      ├─ YES → Invoke velda-interactive-run (vrun --instance)
      └─ NO → Invoke velda-batch-jobs (vbatch -f --instance)
```

## Sub-Skills

### velda-instance-setup
Initial instance preparation only - run once before any jobs.
```bash
vrun --instance <name> pip install -r requirements.txt
vrun --instance <name> -u root apt install -y build-essential
```

### velda-sync-workspace
Sync code to instance when outside Velda.
```bash
velda scp -r ./src <instance-name>:~/project/
velda scp requirements.txt <instance-name>:~/project/
```

### velda-interactive-run
Run short jobs (< 5 min) with vrun. Also handles package installation when dependency errors occur.
```bash
vrun python test.py
vrun --instance <name> python validate.py
vrun --instance <name> pip install <missing-package>  # Install on dependency error
```

### velda-batch-jobs
Run long jobs (> 5 min) with vbatch -f.
```bash
vbatch -f -P gpu-h100-8 python train.py
vbatch -f --instance <name> -P gpu-t4 python train.py
```

## Detecting Job Duration

Infer from context:

| Indicator | Duration | Use |
|-----------|----------|-----|
| "test", "try", "run", "check" | Short | velda-interactive-run |
| "train", "training", "long", "overnight" | Long | velda-batch-jobs |
| `train.py`, `pipeline.py` | Long | velda-batch-jobs |
| `test.py`, `validate.py` | Short | velda-interactive-run |
| `--epochs 1`, small dataset | Short | velda-interactive-run |
| `--epochs 100`, large dataset | Long | velda-batch-jobs |
| Output: 1-10 lines | Short | velda-interactive-run |
| Output: logs/progress | Long | velda-batch-jobs |

## Handling Dependency Errors

If a run fails due to missing package, use **velda-interactive-run** to install and retry:

1. **Identify missing dependency** - From error message
2. **Invoke velda-interactive-run** - Install the package
   ```bash
   vrun --instance <name> pip install <missing-package>
   ```
3. **Invoke velda-interactive-run** - Retry the job
   ```bash
   vrun --instance <name> python script.py
   ```

**Example workflow:**
```
Run fails: "ModuleNotFoundError: No module named 'torch'"
  ↓
Use velda-interactive-run: vrun --instance <name> pip install torch
  ↓
Use velda-interactive-run: vrun --instance <name> python train.py --epochs 1
```

## Typical Workflow

### 0. Detect environment

```bash
# Check if inside Velda instance
if [ -f /run/velda/velda.yaml ]; then
  echo "Running inside Velda instance"
  INSIDE_VELDA=true
else
  echo "Running outside Velda (local dev)"
  INSIDE_VELDA=false
fi
```

### 1. Connect to your instance (skip if inside Velda)

```bash
# Only needed if outside Velda
if [ "$INSIDE_VELDA" = false ]; then
  # Interactive shell (use instance from workspace config)
  velda run -it --instance <instance-name>
  
  # Or specify in subsequent commands
  export VELDA_INSTANCE=<instance-name>
fi
```

**Note:** `<instance-name>` comes from workspace config (`.claude/settings.json` → `velda.defaultInstance`) or user specifies it.

### 2. Transfer files with scp (skip if inside Velda)

**Only needed when outside Velda - ALWAYS use `velda scp`, not raw `scp`:**

Assume remote directory is home. Create per-project subdirectories as needed:

```bash
# Skip if inside Velda
if [ "$INSIDE_VELDA" = false ]; then
  # Create project directory on instance first (optional)
  vrun --instance <instance-name> mkdir -p project-name
  
  # ✓ CORRECT: Use velda scp for automatic routing
  velda scp script.py <instance-name>:.
  velda scp -r ./src <instance-name>:project-name/
  velda scp -r ./ <instance-name>:project-name/
  
  # ✗ WRONG: Don't use raw scp or ssh directly
  # scp /home/user/script.py instance-name:/tmp/  # ← Avoid this
  # ssh instance-name "python script.py"           # ← Avoid this
fi
```

**Default pattern:** Copy to home directory (`.`) or create `project-name/` subdirectory for organization.

### 3. Install dependencies (check if needed)

**If inside Velda:**
- Check if packages already installed
- Only install if missing

**If outside Velda:**
- Install in target instance

```bash
if [ "$INSIDE_VELDA" = true ]; then
  # Inside Velda: check and install if needed
  python -c "import torch" 2>/dev/null || pip install torch
  python -c "import transformers" 2>/dev/null || pip install transformers
else
  # Outside Velda: install in target instance
  vrun --instance <instance-name> pip install -r requirements.txt
fi
```

### 4. Run your code

**Decision process:**
1. Infer job duration from context (user words, script type, job characteristics)
2. If long-running (training, >5 min) → use vbatch
3. If short/test → use vrun
4. Ask user for GPU pool if not specified

**Inside Velda:** Use `vrun` or `vbatch` based on job duration

```bash
# Short jobs: use vrun
vrun python test.py                      # Quick test
vrun -P <pool-name> python validate.py  # Validation

# Long jobs: use vbatch
vbatch -f -P <pool-name> python train.py              # Training (follow logs)
vbatch -P <pool-name> -n my-training python train.py  # Training (detached)
```

**Outside Velda:** Specify instance with `--instance`

```bash
# Short jobs: use vrun
vrun --instance <instance-name> python test.py

# Long jobs: use vbatch
vbatch -f --instance <instance-name> -P <pool-name> python train.py
vbatch --instance <instance-name> -P <pool-name> python pipeline.py
```

**Key point:** Don't set timeout in Bash tool - let vrun/vbatch run naturally.

## Common Setup Patterns

### Inside Velda Instance (Simplified Workflow)

```bash
# 1. Detect environment
if [ -f /run/velda/velda.yaml ]; then
  echo "✓ Running inside Velda instance"
  
  # 2. Install missing packages only
  python -c "import torch" || pip install torch
  
  # 3. Choose vrun or vbatch based on job type
  # No scp, no --instance flag needed
  
  # Quick test
  vrun python test.py
  
  # Training (long job) - use vbatch
  vbatch -f -P <pool-name> python train.py
fi
```

### Outside Velda (Full Workflow)

```bash
# 1. Use instance from workspace config or ask user
INSTANCE=<instance-name>  # From .claude/settings.json or user input

# 2. Transfer changed files
velda scp script.py $INSTANCE:~/project/
velda scp -r ./src $INSTANCE:~/project/

# 3. Install dependencies if needed
vrun --instance $INSTANCE pip install -r requirements.txt

# 4. Choose vrun or vbatch based on job type
# Quick test
vrun --instance $INSTANCE python ~/project/test.py

# Training (long job)
vbatch -f --instance $INSTANCE -P <pool-name> python ~/project/train.py
```

### Iterative Development

**Inside Velda:**
```bash
# No sync needed - edit and run directly
vim train.py

# Quick test
vrun python train.py --epochs 1

# Full training (long job)
vbatch -f -P <pool-name> python train.py --epochs 100
```

**Outside Velda:**
```bash
# Edit locally, sync, run
INSTANCE=<instance-name>  # From config

# Edit code locally
vim script.py

# Transfer changed files
velda scp script.py $INSTANCE:~/project/

# Quick test
vrun --instance $INSTANCE python ~/project/script.py --test

# Full run (long job)
vbatch -f --instance $INSTANCE -P <pool-name> python ~/project/script.py
```

## Key vrun Flags

- `-P <pool>` - Resource pool (default: shell)
- `-C <dir>` - Working directory
- `-q` - Quiet mode
- `--instance <name>` - Target instance (not needed if inside Velda)
- `-u <user>` - Run as specific user
- `-it` - Interactive terminal

**Important:** Don't set timeout when using vrun in Bash tool. Let it run naturally - it will auto-background for long jobs.

## Key vbatch Flags

- `-P <pool>` - Resource pool
- `-f` - Follow logs immediately
- `-n <name>` - Name the task
- `-l key=value` - Add labels
- `-e KEY=VALUE` - Environment variables
- `-q` - Quiet mode
- `--priority <n>` - Task priority (lower = higher priority)

**When to use vbatch:**
- **vbatch -f**: Training jobs, long-running tasks with progress output (most common)
- **vbatch**: Detached pipelines/DAGs where you don't need to see output immediately

## Pool Selection

```bash
# Check available pools
velda pool list

# Default pool (shell) - setup and light tasks
vrun pip install pandas

# CPU-intensive pool
vrun -P cpu-large make -j 16

# GPU pools - training and inference
vrun -P gpu-t4 python train.py          # T4 (cost-effective)
vrun -P gpu-a100-8 python train.py      # A100 (high performance)
vrun -P gpu-h100-8 python train.py      # H100 (highest performance)
```

## Monitoring Batch Jobs

```bash
# Submit job and get ID
JOB_ID=$(vbatch -P gpu-h100-8 python train.py)
echo "Job ID: $JOB_ID"

# Stream logs
velda task log $JOB_ID

# Watch status
velda task watch $JOB_ID

# Get details
velda task get $JOB_ID

# List all tasks
velda task list

# Cancel if needed
velda task cancel $JOB_ID
```

## File Transfer Tips

```bash
# Use wildcards
velda scp '*.py' <instance-name>:~/project/

# Preserve permissions
velda scp -p script.sh <instance-name>:~/

# Compression for large files
velda scp -C large_dataset.tar <instance-name>:~/data/

# Recursive with verbose
velda scp -rv ./project <instance-name>:~/
```

## Common Patterns

### Quick test before GPU job

```bash
# Test on CPU first (free/cheap)
vrun python train.py --epochs 1 --debug

# If works, run full training on GPU (long job → vbatch)
vbatch -f -P <pool-name> python train.py --epochs 100
```

### Install and run in one go

```bash
# Install dependencies then test (short job → vrun)
vrun "pip install -q transformers && python test.py"

# Install then train (long job → vbatch)
vrun pip install -q transformers  # Install first
vbatch -f -P <pool-name> python train.py  # Then train
```

### Multiple experiments (long jobs → vbatch)

```bash
# Submit multiple training configurations
for lr in 0.001 0.0001 0.00001; do
  vbatch -n "train-lr-$lr" -l experiment=lr-sweep \
    -P <pool-name> python train.py --lr $lr
done

# Monitor all
velda task search -l experiment=lr-sweep
```

### Scheduled/periodic jobs

```bash
# Submit batch job
vbatch -n daily-sync python sync_data.py

# Or use cron inside instance
vrun "echo '0 2 * * * vbatch python backup.py' | crontab -"
```

## Environment Persistence

Everything installed in your instance persists:
- Python packages (`pip install`)
- System packages (`apt install`)
- Conda environments
- Configuration files (`~/.bashrc`, etc)
- Installed tools

No need to rebuild containers or manage registries - just install once.

## Working Directory

```bash
# Default: current directory (if in Velda session) or home
vrun python script.py

# Specify working directory
vrun -C /path/to/project python script.py

# Or use absolute paths
vrun python /home/user/project/train.py

# Change directory in command
vrun "cd ~/project && python train.py"
```

## Troubleshooting

- **vrun hangs** - Pool might be scaling (cold start ~30s, warm ~1s)
- **Package not found** - Install in instance first: `vrun pip install <pkg>`
- **Permission denied** - Use `-u root` for system changes: `vrun -u root apt install`
- **scp fails** - Check instance name: `velda instance list`
- **Wrong Python version** - Activate conda env: `vrun "conda activate myenv && python script.py"`

## Best Practices

1. **Detect environment first** - Check `/run/velda/velda.yaml` to determine workflow
2. **Infer job duration and output** - From user's words, script type, expected output volume
3. **Choose command wisely**:
   - **vrun** for: tests, validation, quick scripts (<5 min, short output)
   - **vbatch -f** for: training, long jobs with progress logs (>5 min, long output)
   - **vbatch** (no -f) for: detached pipelines, background tasks
4. **Inside Velda: skip sync** - No need for scp, files are already there
5. **Outside Velda: use workspace config** - Get instance name from `.claude/settings.json`
6. **Ask for GPU pool** - List pools and ask user which to use (or select cheapest)
7. **Install on default pool** - Use `vrun pip install` without `-P` flag (uses shell pool)
8. **Check before install** - Don't reinstall packages that are already there
9. **Don't set timeout in Bash** - Let vrun/vbatch run naturally until completion
10. **Training jobs always use vbatch -f** - Follow logs from start for real-time progress
11. **Sync code, not data** - Keep large datasets in instance, only sync code changes

## Decision Tree

```
Is /run/velda/velda.yaml present?
│
├─ YES (Inside Velda)
│  ├─ Skip: instance creation, scp, environment setup
│  ├─ Check: packages installed (install if missing)
│  ├─ Ask: GPU pool if not specified
│  └─ Run: vrun <command> (no --instance flag)
│
└─ NO (Outside Velda)
   ├─ Get: instance from workspace config or ask user
   ├─ Sync: scp changed files to instance
   ├─ Install: packages if requirements.txt changed
   ├─ Ask: GPU pool if not specified
   └─ Run: vrun --instance <instance-name> <command>
```

## Placeholders and Configuration

**Always use these patterns:**

- `<instance-name>` - From workspace config (`.claude/settings.json` → `velda.defaultInstance`) or ask user
- `<pool-name>` - Ask user which GPU pool, or list pools with `velda_list_pools` and select

**When to ask user:**

1. **GPU pool not specified:**
   - List available pools with `velda_list_pools`
   - Ask: "Which GPU pool? (e.g., h100-8, l40s-1-16d)"
   - Or auto-select cheapest if user wants default

2. **Instance not in config (outside Velda only):**
   - Check workspace config first
   - If missing, list instances with `velda_list_instances`
   - Ask: "Which instance to use?"

## Output Guidelines

When helping users run commands:

1. **Detect environment** - Check `/run/velda/velda.yaml` first
2. **Infer job characteristics** - From context:
   - User words: "train", "training", "long" → vbatch -f
   - Script name: `train.py`, `pipeline.py` → vbatch -f
   - Job params: `--epochs 100`, large dataset → vbatch -f
   - Expected output: training logs, progress bars → vbatch -f
   - User words: "test", "try", "check" → vrun
   - Expected output: short validation → vrun
3. **Inside Velda workflow:**
   - Skip scp steps entirely
   - Only install missing packages
   - Use `vrun` or `vbatch -f` based on job type
   - No `--instance` flag needed
   - Ask for GPU pool if needed
4. **Outside Velda workflow:**
   - Get instance from workspace config or ask user
   - Use scp for file transfer
   - Install packages if needed
   - Specify `--instance` explicitly
   - Use `vrun` or `vbatch -f` based on job type
5. **Both workflows:**
   - **Short jobs (<5 min, quick output)**: Use `vrun`
   - **Long jobs with output (training, progress logs)**: Use `vbatch -f`
   - **Background tasks (no output needed)**: Use `vbatch` (no -f)
   - Don't set timeout parameter in Bash tool
   - Let jobs run naturally

**Critical:** 
- When calling Bash tool, **do not include timeout parameter**
- Infer job type from user's request
- **Training jobs always use `vbatch -f`** to see real-time progress
- The `-f` flag is essential for long-running jobs with output

Focus on practical, working examples over theory.
