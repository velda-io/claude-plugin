---
name: velda-instance-setup
description: Initialize Velda instance and set up environment with package installation
---

# Velda Instance Setup

Initialize Velda instances, configure environment variables, and install required packages.

## When to use this skill

- User needs to initialize a Velda instance for the first time
- User needs to install dependencies or packages on an instance
- User needs to set up environment variables on an instance
- User wants to verify instance connectivity and health
- User needs to configure the workspace for a project

## Instance Initialization

### Get or create instance

```bash
# List available instances
velda instance list

# Get instance from workspace config
INSTANCE=$(grep -A5 '"velda"' ~/.claude/settings.json | grep defaultInstance | cut -d'"' -f4)
echo "Using instance: $INSTANCE"

# Or ask user to specify
# "Which instance should I use? (run: velda instance list to see options)"
```

### Set up environment variables

**For Velda instances, persist to config:**

```bash
# Option 1: Per-instance in workspace config
# Add to .claude/settings.json:
{
  "velda": {
    "defaultInstance": "my-instance",
    "instanceEnv": {
      "my-instance": {
        "CUDA_VISIBLE_DEVICES": "0,1",
        "MODEL_PATH": "/home/user/models"
      }
    }
  }
}

# Option 2: Set via vrun
vrun --instance <instance-name> -e VAR=value <command>
```

## Package Installation

### Check if packages are already installed

```bash
vrun --instance <instance-name> python -c "import torch" 2>/dev/null && echo "✓ installed" || echo "✗ not found"
```

### Install dependencies

```bash
# From requirements.txt
vrun --instance <instance-name> pip install -r requirements.txt

# Specific packages (shell pool default)
vrun --instance <instance-name> pip install -q torch transformers numpy

# Large packages (CPU pool)
vrun --instance <instance-name> -P cpu-large pip install -q torch
```

### System packages

```bash
# Update package manager
vrun --instance <instance-name> -u root apt update

# Install
vrun --instance <instance-name> -u root apt install -y build-essential
```

### Conda environments

```bash
vrun --instance <instance-name> conda create -n myenv python=3.10
vrun --instance <instance-name> "conda activate myenv && pip install torch"
```

## SCP Directory Configuration

**Configure persistent workspace directory:**

```bash
# Save to .claude/settings.json
{
  "env": {
    "remote-velda-workspace": "/home/user"
  }
}
```

**Usage in scp commands:**

```bash
velda scp script.py <instance-name>:$remote-velda-workspace/project/
velda scp -r ./src <instance-name>:$remote-velda-workspace/project/
```

## Instance Health Check

```bash
# Verify connectivity
vrun --instance <instance-name> echo "✓ Instance responsive"

# Check disk space
vrun --instance <instance-name> df -h

# Check available GPUs (if applicable)
vrun --instance <instance-name> nvidia-smi

# Check Python installation
vrun --instance <instance-name> python --version

# List installed packages
vrun --instance <instance-name> pip list
```

## Common Setup Patterns

### Full setup (first time)

```bash
INSTANCE=<instance-name>

# 1. Verify instance is responsive
vrun --instance $INSTANCE echo "✓ Connected"

# 2. Check what's already installed
vrun --instance $INSTANCE pip list | grep torch

# 3. Install missing dependencies
vrun --instance $INSTANCE pip install -q requirements.txt

# 4. Verify installation
vrun --instance $INSTANCE python -c "import torch; print(torch.__version__)"
```

### Add single package

```bash
vrun --instance <instance-name> pip install -q <package-name>
```

### Update all packages

```bash
vrun --instance <instance-name> pip install -q --upgrade pip setuptools wheel
```

## Troubleshooting

- **Connection fails** - Check instance is running: `velda instance list`
- **Installation times out** - Use CPU pool: `vrun --instance <name> -P cpu-large pip install`
- **Permission denied** - Add `-u root` for system packages: `vrun -u root apt install`
- **Wrong Python** - Check version: `vrun --instance <name> python --version`
- **Package import fails** - Activate conda env: `vrun "conda activate myenv && python script.py"`

## Best Practices

1. **Check before installing** - Don't reinstall packages already there
2. **Use shell pool for small tasks** - Default is fast and cheap
3. **Use CPU pool for large packages** - Faster network, still cheap
4. **Persist workspace to config** - Set `remote-velda-workspace` for consistent scp paths
5. **Verify after setup** - Always test installation with import or version check
6. **Save instance name** - Use `.claude/settings.json` → `velda.defaultInstance`
7. **Document requirements** - Keep `requirements.txt` updated
