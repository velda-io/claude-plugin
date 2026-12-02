# Velda Claude Plugin Skills

This directory contains skills for working with Velda cloud compute platform.

## Available Skills

### velda
General Velda concepts, instance management, and workspace organization.

**When to use:**
- Instance lifecycle (create, list, get, delete, snapshot)
- Understanding Velda architecture (instances/sessions/pools)
- Workspace association patterns (linking instances to projects/repos)
- Instance naming conventions
- Multi-region and cloud support

**Key topics:**
- Three-layer model (instances, sessions, pools)
- Creating instances from Docker images, templates, or clones
- Snapshot management for backups and reproducibility
- Workspace association patterns (1:1, shared, repo-based, team conventions)
- Instance naming best practices

**Example triggers:**
- "How do I create a Velda instance?"
- "Show me my instances"
- "How should I organize instances for my projects?"
- "What's the difference between instance and session?"

---

### velda-run
Running commands on Velda with vrun/vbatch, environment setup, and file transfer.

**When to use:**
- Running commands on cloud compute (vrun for interactive, vbatch for background)
- Setting up environments (install packages, transfer files with scp)
- Transitioning from local to cloud execution
- Pool selection for different workloads

**Key topics:**
- vrun vs vbatch trade-offs
- File transfer with `velda scp`
- Installing dependencies on default pool
- Pool selection (shell, cpu-large, gpu-*)
- Monitoring batch jobs with velda task commands
- Working directory and environment configuration

**Example triggers:**
- "How do I run my code on a GPU?"
- "Transfer files to my Velda instance"
- "Install packages in Velda"
- "Run a training job in the background"

---

### velda-batch-jobs
Advanced batch job management, task dependencies, and pipeline orchestration.

**When to use:**
- Building job pipelines and DAGs
- Task dependencies (--after, --after-success, --after-fail)
- Task organization with labels and priorities
- Complex workflow orchestration

**Key topics:**
- Task dependency patterns (linear, fan-out/fan-in, conditional)
- Priority management for resource allocation
- Label-based task organization and search
- Email notifications
- Pipeline monitoring and troubleshooting

**Example triggers:**
- "Build a data pipeline with multiple steps"
- "Run evaluation only if training succeeds"
- "How do I organize my experiments?"
- "Create a task dependency graph"

---

### velda-gpu-check
Quick GPU availability verification using nvidia-smi on the cheapest available GPU pool.

**When to use:**
- User wants to verify GPU access
- Pre-training GPU availability check
- Testing GPU drivers and CUDA
- Quick smoke test before expensive jobs
- Troubleshooting GPU issues

**Key topics:**
- Dynamic pool selection (cheapest available)
- Creating/reusing gpu-check utility instance
- Running nvidia-smi diagnostics
- Parsing GPU info (model, CUDA version, memory)
- Region-specific checks (defaults to nebius-eu)

**Example triggers:**
- "Do I have GPU access?"
- "Check if GPUs are available"
- "Test GPU before training"
- "Verify CUDA is working"

---

## Skill Relationships

```
velda (foundation)
├── Instance concepts
├── Workspace patterns
└── Architecture basics
    
velda-run (practical execution)
├── Uses instances from 'velda'
├── Basic vrun/vbatch
├── Environment setup
└── File transfer

velda-batch-jobs (advanced)
├── Builds on 'velda-run'
├── Complex orchestration
└── Dependency management

velda-gpu-check (utility)
├── Uses 'velda' (instance management)
├── Uses 'velda-run' (vrun command)
└── Quick diagnostic tool
```

## Quick Reference

### Create instance and run code

```bash
# Create instance
velda instance create -d pytorch/pytorch:2.0.0 my-project

# Transfer code
velda scp -r ./src my-project:~/

# Install dependencies
vrun --instance my-project pip install -r requirements.txt

# Run on GPU
vrun --instance my-project -P gpu-h100-8 python train.py
```

### Build a pipeline

```bash
# Step 1
PREP=$(vbatch -n prepare python prep.py)

# Step 2 (after step 1 succeeds)
TRAIN=$(vbatch -n train --after-success $PREP python train.py)

# Step 3 (after step 2 succeeds)
vbatch -n evaluate --after-success $TRAIN python eval.py
```

## Tool Integration

These skills work with the Velda plugin MCP tools:

- `velda_create_instance` - Create new instances
- `velda_list_instances` - List all instances
- `velda_get_instance` - Get instance details
- `velda_list_pools` - Show available resource pools
- `velda_health_check` - Verify environment and authentication

## Skill Selection Guide

**New to Velda?** Start with `velda` skill to understand concepts, then `velda-run` for practical execution.

**Running code?** Use `velda-run` skill for vrun/vbatch basics and setup.

**Building pipelines?** Use `velda-batch-jobs` skill for dependencies and orchestration.

**Instance management?** Use `velda` skill for creation, snapshots, and workspace patterns.

## Usage Examples

### Example 1: First-time setup

User: "I want to run my ML training on Velda"

Skills used:
1. `velda` - Create instance from PyTorch image
2. `velda-run` - Transfer files, install packages, run training

### Example 2: Building data pipeline

User: "Process data, then train, then evaluate"

Skills used:
1. `velda-batch-jobs` - Create task pipeline with dependencies
2. `velda-run` - Explain vbatch and monitoring

### Example 3: Team onboarding

User: "How should we organize instances for our team?"

Skills used:
1. `velda` - Workspace association patterns, naming conventions
2. `velda` - Snapshots and cloning for team templates

### Example 4: GPU troubleshooting

User: "My training job can't find GPUs"

Skills used:
1. `velda-gpu-check` - Verify GPU access with nvidia-smi
2. `velda-run` - Explain pool selection and vrun flags

## Best Practices

1. **Progressive disclosure** - Start with velda-run basics, introduce velda-batch-jobs only for complex workflows
2. **Practical focus** - Show working commands, not just concepts
3. **Tool integration** - Use MCP tools when available instead of CLI examples
4. **Workspace patterns** - Recommend appropriate instance organization for user's context
5. **Default pool for setup** - Install packages on shell pool, not GPU pools

## Contributing

When adding new skills:
- Follow the existing format (When to use, Key topics, Examples)
- Include practical examples and commands
- Cross-reference related skills
- Update this README with the new skill
