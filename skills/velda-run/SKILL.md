---
name: velda-run
description: Orchestrate Velda cloud compute workflows - runs command on GPU/CPU pools
---

# Velda Run - Orchestrator

Main entry point for running jobs on Velda cloud compute. Automatically detects environment and invokes appropriate sub-skills based on context.

## When to use this skill

- User wants to run commands on Velda cloud compute
- User wants to run a job on GPU or CPU pools
- Transition from local development to cloud execution
- User asks how to run code on cloud resources

## Steps

1. **Detect environment** - Check if inside or outside Velda
2. **Infer job type** - Analyze user request to determine duration and characteristics, and if it should run interactively.
3. If outside Velda instance, setup the instance if needed, using skill `velda:velda-instsance-setup` and `velda-sync-workspace` skill
4. Run the job. Use skill `velda:velda-interactive-run` skill if run interactive, or `velda:velda-batch-jobs` skill for long-running jobs.
5. Apply necessar fixes and repeat from step 3 if needed.

## Workflow Decision Tree

```
Is /run/velda/velda.yaml present?
│
├─ YES (Inside Velda)
│  └─ Is job short (< 5 min)?
│     ├─ YES → Invoke `velda-interactive-run` skill (vrun)
│     └─ NO → Invoke `velda-batch-jobs` skill (vbatch -f)
│
└─ NO (Outside Velda)
   ├─ Sync workspace? → Invoke `velda-sync-workspace` skill
   ├─ Fix dependencies? → Invoke `velda-instance-setup` skill
   └─ Is job short (< 5 min)?
      ├─ YES → Invoke `velda-interactive-run` skill (vrun --instance)
      └─ NO → Invoke `velda-batch-jobs` skill (vbatch -f --instance)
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

If a run fails due to missing package, use `velda:velda-interactive-run` to install and retry:

1. **Identify missing dependency** - From error message
2. **Invoke `velda:velda-interactive-run`** - Install the package
   ```bash
   vrun --instance <name> pip install <missing-package>
   ```
3. Rerun the job

