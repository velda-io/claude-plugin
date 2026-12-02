---
name: velda-batch-jobs
description: Batch jobs, task dependencies, priorities, pipelines, and advanced job orchestration
---

# Velda Batch Jobs

Guide for managing batch jobs, task dependencies, priorities, and building job pipelines in Velda.

## When to use this skill

- User wants to run background jobs with vbatch
- User needs to build job pipelines or DAGs
- User asks about task dependencies (--after, --after-success, --after-fail)
- User wants to monitor or manage running tasks
- User needs task organization with labels and priorities

## Batch Job Basics

### vbatch vs vrun

**vrun**: Interactive execution
- Blocks your terminal
- Real-time output
- Requires active connection
- Best for: testing, debugging, interactive work

**vbatch**: Background execution
- Returns immediately with job ID
- Runs even if you disconnect
- Monitor with `velda task` commands
- Best for: long-running jobs, pipelines, scheduled work

### Basic vbatch Usage

```bash
# Submit and get job ID
JOB_ID=$(vbatch python train.py)

# Submit and follow logs immediately
vbatch -f python train.py

# Submit with specific pool
vbatch -P gpu-h100-8 python train.py

# Submit with name and labels
vbatch -n training-v1 -l experiment=baseline,model=gpt python train.py
```

## Task Management Commands

### Monitoring Tasks

```bash
# List all top-level tasks
velda task list

# Get specific task details
velda task get <task-id>

# Stream task logs
velda task log <task-id>

# Watch task until completion
velda task watch <task-id>

# Search tasks by labels
velda task search -l experiment=baseline

# Cancel a running task
velda task cancel <task-id>
```

### Task Status

Tasks have these states:
- `PENDING` - Queued, waiting to run
- `RUNNING` - Currently executing
- `SUCCEEDED` - Completed successfully (exit code 0)
- `FAILED` - Completed with error (non-zero exit code)
- `CANCELED` - User-canceled

## Task Dependencies

Build sophisticated pipelines with task dependencies:

### --after (runs after completion, success or failure)

```bash
# Run data-prep first
PREP=$(vbatch -n data-prep python prepare_data.py)

# Run training after prep completes (regardless of success/failure)
vbatch -n training --after $PREP python train.py
```

### --after-success (runs only if dependency succeeds)

```bash
# Run training
TRAIN=$(vbatch -n training python train.py)

# Only run evaluation if training succeeds
vbatch -n eval --after-success $TRAIN python evaluate.py

# Only deploy if evaluation succeeds  
EVAL=$(vbatch -n eval --after-success $TRAIN python evaluate.py)
vbatch -n deploy --after-success $EVAL python deploy.py
```

### --after-fail (runs only if dependency fails)

```bash
# Run main job
MAIN=$(vbatch -n main-job python job.py)

# Run cleanup/notification if main job fails
vbatch -n alert --after-fail $MAIN python send_alert.py
```

### Multiple Dependencies

```bash
# Multiple dependencies (comma-separated)
DATA1=$(vbatch python fetch_data_1.py)
DATA2=$(vbatch python fetch_data_2.py)

# Wait for both to succeed
vbatch --after-success $DATA1,$DATA2 python merge_and_train.py
```

## Task Priority

Control task scheduling with priority levels (lower number = higher priority):

```bash
# High priority (runs first)
vbatch --priority 1 python urgent_job.py

# Normal priority (default is typically 100)
vbatch python normal_job.py

# Low priority (runs when resources available)
vbatch --priority 1000 python background_job.py
```

## Task Labels and Organization

Use labels for filtering, searching, and organizing tasks:

```bash
# Add labels during submission
vbatch -l experiment=baseline,model=gpt2,version=v1 python train.py

# Search by labels
velda task search -l experiment=baseline
velda task search -l model=gpt2,version=v1

# Organize by categories
vbatch -l team=ml,project=nlp,env=prod python job.py
```

## Email Notifications

Batch jobs send email notifications on completion by default:

```bash
# Email enabled (default)
vbatch python long_job.py

# Disable email notification
vbatch --email=false python job.py
```

## Environment Variables

Pass environment variables to batch jobs:

```bash
# Set specific variables
vbatch -e MODEL=gpt2 -e EPOCHS=100 python train.py

# Use current environment value
vbatch -e PATH python job.py

# Multiple variables
vbatch -e CUDA_VISIBLE_DEVICES=0,1 -e BATCH_SIZE=32 python train.py
```

## Working Directory

Control where the job runs:

```bash
# Run in specific directory
vbatch -C /path/to/project python script.py

# Run in current directory (default if in Velda session)
vbatch python script.py
```

## Common Pipeline Patterns

### Linear Pipeline (each step depends on previous)

```bash
#!/bin/bash
set -e

# Step 1: Data preparation
PREP=$(vbatch -n step1-prep -l pipeline=training python prepare.py)

# Step 2: Training (after prep succeeds)
TRAIN=$(vbatch -n step2-train -l pipeline=training \
  --after-success $PREP python train.py)

# Step 3: Evaluation (after training succeeds)
EVAL=$(vbatch -n step3-eval -l pipeline=training \
  --after-success $TRAIN python evaluate.py)

# Step 4: Deploy (after eval succeeds)
vbatch -n step4-deploy -l pipeline=training \
  --after-success $EVAL python deploy.py

echo "Pipeline submitted. Monitor with: velda task search -l pipeline=training"
```

### Fan-out / Fan-in Pattern

```bash
# Single preparation step
PREP=$(vbatch -n prepare python prepare.py)

# Multiple parallel training jobs (all wait for prep)
TRAIN1=$(vbatch -n train-model1 --after-success $PREP python train.py --model=model1)
TRAIN2=$(vbatch -n train-model2 --after-success $PREP python train.py --model=model2)
TRAIN3=$(vbatch -n train-model3 --after-success $PREP python train.py --model=model3)

# Single evaluation (waits for all training to complete)
vbatch -n evaluate --after-success $TRAIN1,$TRAIN2,$TRAIN3 python evaluate_all.py
```

### Conditional Execution (success/failure branches)

```bash
# Main job
MAIN=$(vbatch -n main-job python risky_job.py)

# Success path
vbatch -n success-handler --after-success $MAIN python on_success.py

# Failure path (cleanup, alerts, etc)
vbatch -n failure-handler --after-fail $MAIN python on_failure.py

# Always runs (logging, metrics, etc)
vbatch -n always-handler --after $MAIN python always_run.py
```

### Retry Pattern

```bash
# Try main job
ATTEMPT=$(vbatch -n attempt-1 python flaky_job.py)

# Retry if failed
vbatch -n attempt-2 --after-fail $ATTEMPT python flaky_job.py
```

## Monitoring Pipelines

```bash
# Watch all tasks in a pipeline
velda task search -l pipeline=training

# Watch specific task and dependencies
velda task get <task-id>

# Stream logs from multiple tasks (in separate terminals)
velda task log <task-id-1>
velda task log <task-id-2>
```

## Best Practices

1. **Name your tasks** - Use `-n` for easier identification
2. **Use labels** - Organize by pipeline, experiment, project
3. **Set priorities** - Critical jobs get higher priority (lower number)
4. **Email wisely** - Disable for frequent small jobs
5. **Fail fast** - Use --after-success for dependencies to avoid wasted compute
6. **Monitor early** - Check first task before submitting entire pipeline
7. **Clean up** - Cancel unneeded tasks: `velda task cancel <id>`

## Task Metadata

Each task stores:
- Task ID (unique identifier)
- Name (from `-n` flag)
- Labels (from `-l` flags)
- Status (PENDING, RUNNING, SUCCEEDED, FAILED, CANCELED)
- Exit code
- Start/end times
- Dependencies (tasks it waits for)
- Parent/child relationships (for sharded jobs)

## Troubleshooting

- **Task stuck in PENDING** - Check pool availability or priority queue
- **Can't find task** - Use `velda task search -l` with labels
- **Pipeline didn't trigger** - Verify dependency task IDs and use correct --after flag
- **Email not received** - Check account email settings
- **Task failed silently** - Check logs: `velda task log <id>`

## Output Guidelines

When helping users with batch jobs:
1. Explain vbatch vs vrun trade-offs
2. Show how to get task IDs and monitor jobs
3. Demonstrate relevant dependency flags (--after-success most common)
4. Suggest labels for organization
5. Provide complete pipeline script if building DAG
6. Show monitoring commands for the submitted jobs

Focus on the user's specific use case - simple job vs complex pipeline.
