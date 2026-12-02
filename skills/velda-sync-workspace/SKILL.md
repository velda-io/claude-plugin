---
name: velda-sync-workspace
description: Sync code and files to Velda instances using velda scp when outside Velda environment
---

# Velda Sync Workspace

Transfer code and workspace files to Velda instances using `velda scp`. Use only when developing locally (outside Velda instance). Inside Velda, files are already local - this skill exits immediately.

## When to use this skill

- Developing locally and need to sync code to a remote Velda instance
- Need to transfer files or directories to a remote instance before running
- Outside Velda environment (local development)

**Prerequisites:**
- Instance name must be provided by upstream skill
- Confirmed to be outside Velda environment

## Automatic Exit for In-Velda Environments

```bash
# This skill exits immediately if inside Velda
if [ -f /run/velda/velda.yaml ]; then
  echo "✓ Inside Velda - no scp needed, files are local"
  exit 0
fi

# Only proceed if outside Velda
echo "Outside Velda - sync workspace files"
```

## File Transfer Patterns

### ALWAYS use velda scp, never raw scp

```bash
# ✓ CORRECT - Use velda scp
velda scp script.py <instance-name>:~/project/
velda scp -r ./src <instance-name>:~/project/

# ✗ WRONG - Don't use raw scp/ssh
# scp /home/user/script.py instance:~/
# ssh instance-name "python script.py"
```

### Single file transfer

```bash
# Copy to home directory
velda scp script.py <instance-name>:.

# Copy to project directory
velda scp script.py <instance-name>:~/project/

# Copy with new name
velda scp local.py <instance-name>:~/project/remote.py
```

### Directory transfer

```bash
# Copy entire directory recursively
velda scp -r ./src <instance-name>:~/project/

# Copy with verbose output
velda scp -rv ./project <instance-name>:~/

# Copy with compression (for large files)
velda scp -C large_dataset.tar <instance-name>:~/data/
```

### Wildcard patterns

```bash
# Copy all Python files
velda scp '*.py' <instance-name>:~/project/

# Copy specific pattern
velda scp 'train_*.py' <instance-name>:~/project/

# Copy from subdirectory
velda scp './src/*.py' <instance-name>:~/project/src/
```

### Preserve file attributes

```bash
# Preserve permissions
velda scp -p script.sh <instance-name>:~/

# Preserve permissions recursively
velda scp -pr ./project <instance-name>:~/
```

## Syncing Workspace to Instance

### Sync all code files

```bash
INSTANCE=<provided-by-upstream>

# Sync code directories
velda scp -r ./src $INSTANCE:~/project/src/
velda scp -r ./config $INSTANCE:~/project/config/

# Sync requirements
velda scp requirements.txt $INSTANCE:~/project/
velda scp setup.py $INSTANCE:~/project/

# Don't sync:
# - __pycache__/
# - .cache/
# - data/ (keep large datasets on instance)
# - models/ (keep pre-trained models on instance)
```

### Sync changed files

```bash
INSTANCE=<provided-by-upstream>

# Sync files changed since last commit
for file in $(git diff --name-only); do
  [ -f "$file" ] && velda scp "$file" "$INSTANCE:~/project/$file"
done

# Or via velda scp directly for all changed files
velda scp $(git diff --name-only | tr '\n' ' ') $INSTANCE:~/project/
```

### Sync specific directories

```bash
INSTANCE=<provided-by-upstream>

# Sync only code changes
velda scp -r ./src $INSTANCE:~/project/src/

# Sync config updates
velda scp -r ./config $INSTANCE:~/project/config/
```

## Multi-project Setup

### Manage multiple projects on same instance

```bash
INSTANCE=<provided-by-upstream>

# Create project directories
mkdir -p ~/project-a ~/project-b

# Sync project A
velda scp -r ./project-a $INSTANCE:~/project-a/

# Sync project B
velda scp -r ./project-b $INSTANCE:~/project-b/
```

### Keep data on instance, sync code

**For large datasets or models:**

```bash
INSTANCE=<provided-by-upstream>

# 1. Upload data once (keep on instance)
velda scp large_dataset.tar $INSTANCE:~/data/

# 2. Sync code frequently (small changes)
velda scp -r ./src $INSTANCE:~/project/src/

# 3. Configuration files
velda scp -r ./config $INSTANCE:~/project/config/
```

## Directory Structure Best Practices

### Recommended layout on instance

```
~/ (home directory)
├── project/
│   ├── src/
│   │   ├── train.py
│   │   ├── model.py
│   │   └── utils.py
│   ├── config/
│   │   └── config.yaml
│   ├── requirements.txt
│   └── README.md
├── data/
│   └── datasets/
│       └── large_dataset.tar
└── models/
    └── pretrained/
        └── model.pth
```

## Troubleshooting

- **scp fails with permission denied** - Check instance is running: `velda instance list`
- **Large file transfer is slow** - Use `-C` for compression: `velda scp -C large_file.tar <instance>`
- **Wildcard patterns don't work** - Quote the pattern: `velda scp '*.py' <instance>:~/`
- **Directory not found on instance** - Verify target path exists
- **scp command not found** - Ensure Velda CLI is installed: `velda --version`

## Best Practices

1. **Use velda scp, not raw scp** - Automatic routing through Velda CLI
2. **Sync code, not data** - Keep large datasets on instance, only sync code changes
3. **Quote wildcard patterns** - Prevent shell expansion: `'*.py'` not `*.py`
4. **Use `-r` for directories** - Always use recursive flag for folders
5. **Preserve permissions** - Use `-p` for executables: `velda scp -p script.sh`
6. **Organize in subdirectories** - Keep projects organized under ~/project/
7. **Instance provided by upstream** - Expect instance name as input from previous skill
8. **Keep workspace config updated** - Save `remote-velda-workspace` to settings.json
