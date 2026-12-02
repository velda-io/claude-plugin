---
name: velda
description: Velda platform concepts, instance management, workspace organization
---

# Velda

General Velda platform concepts, instance management, and workspace organization strategies.

## When to use this skill

- User asks general questions about Velda
- User needs to manage instances (create, list, get details, delete)
- User wants to understand instance/session/pool architecture
- User asks about associating instances with projects/repos
- User needs snapshot or image management guidance

## Velda Architecture

### Three-Layer Model

**Instances** (Storage Layer)
- Persistent virtual environments containing your code, data, dependencies
- Like a VM disk that persists across reboots
- Each instance is isolated with its own filesystem
- Compute is NOT allocated until you run jobs

**Sessions** (Execution Layer)
- Temporary compute allocation attached to an instance
- Created when you run vrun/vbatch or connect via SSH
- Multiple sessions can run on the same instance simultaneously
- Session ends when job completes or connection closes

**Pools** (Resource Layer)
- Pre-configured autoscaling groups providing compute resources
- Examples: shell (CPU), gpu-h100-8 (8x H100 GPUs)
- Dynamically provision and release resources on demand

### How it works

1. Create instance (one-time): Contains your project
2. Run command with vrun/vbatch: Session created with pool resources
3. Command executes: Uses instance filesystem + pool compute
4. Command completes: Session ends, resources released
5. Changes persist: Instance disk retains all modifications

## Instance Management

### Creating Instances

**From Docker Image** (recommended for new projects)
```bash
# Using tool
velda_create_instance with:
  name: "my-ml-project"
  dockerImage: "pytorch/pytorch:2.0.0-cuda11.7-cudnn8-runtime"

# Or CLI
velda instance create -d pytorch/pytorch:2.0.0-cuda11.7-cudnn8-runtime my-ml-project
```

**From Existing Instance** (cloning)
```bash
# Using tool
velda_create_instance with:
  name: "my-new-instance"
  fromInstance: "template-instance"

# Or CLI
velda instance create -f template-instance my-new-instance
```

**From Image** (pre-built templates)
```bash
# Using tool
velda_create_instance with:
  name: "my-instance"
  image: "ubuntu-22.04-ml"

# Or CLI
velda instance create -i ubuntu-22.04-ml my-instance
```

### Save Instance to Workspace Config

After creating an instance, persist it as the default for your workspace:

```bash
# Using update-config skill
/update-config set velda.defaultInstance=<instance-name>
/update-config set velda.defaultRegion=<region>

# Example
/update-config set velda.defaultInstance=my-ml-project
/update-config set velda.defaultRegion=us-west-2
```

**Benefits:**
- `vrun` and `vbatch` commands automatically use this instance
- `velda scp` commands know the target instance
- Configuration persists across sessions
- Can override with `--instance` flag when needed

### Listing and Inspecting

```bash
# List all instances (using tool)
velda_list_instances

# Get instance details (using tool)
velda_get_instance with:
  instance: "my-instance"

# Or CLI
velda instance list
velda instance get my-instance
```

### Updating Instances

```bash
# Update configuration
velda instance update my-instance --config key=value

# Updates are applied to the instance metadata
# Filesystem changes happen through sessions (vrun/ssh)
```

### Deleting Instances

```bash
# Delete instance (WARNING: destroys all data)
velda instance delete my-instance

# Always backup important data first
velda scp -r my-instance:~/project ./backup/
```

## Instance Snapshots

Snapshots capture instance state at a point in time:

```bash
# Create snapshot of current instance
velda snapshot create my-snapshot --instance my-instance

# Create instance from snapshot
velda instance create --snapshot my-snapshot new-instance

# List snapshots
velda snapshot list --instance my-instance

# Delete snapshot
velda snapshot delete my-snapshot
```

**Use cases:**
- Backup before major changes
- Create checkpoints during long experiments
- Share reproducible environments with team
- Roll back to known-good state

## Workspace Association Patterns

### Pattern 1: One Instance Per Project

```bash
# Project: ml-classifier
# Instance: ml-classifier-dev
# Location: ~/ml-classifier/

# Associate instance name with project directory
echo "VELDA_INSTANCE=ml-classifier-dev" > .envrc
source .envrc

# Or add to project README/documentation
# Instance: ml-classifier-dev
```

**Benefits:**
- Clear 1:1 mapping
- Easy to remember
- Isolated dependencies per project

**When to use:**
- Different dependency requirements across projects
- Long-running experiments
- Team projects with shared instances

### Pattern 2: One Instance for Multiple Related Projects

```bash
# Instance: data-science-workspace
# Projects: ~/projects/model-a/, ~/projects/model-b/, ~/projects/analysis/

# Shared instance with organized directory structure
velda run --instance data-science-workspace
vrun mkdir -p ~/projects/{model-a,model-b,analysis}

# Sync specific project
velda scp -r ./model-a data-science-workspace:~/projects/
```

**Benefits:**
- Share common dependencies
- Faster context switching
- Single environment to maintain

**When to use:**
- Similar tech stack across projects
- Frequent switching between projects
- Exploratory/experimental work

### Pattern 3: Repo-Associated Instance (Git Integration)

```bash
# Store instance metadata in repo
mkdir -p .velda
cat > .velda/instance << EOF
name: my-project-dev
image: ubuntu-22.04-ml
pools:
  - shell
  - gpu-h100-8
EOF

# Or in .claude/settings.json
{
  "velda": {
    "instance": "my-project-dev",
    "default_pool": "gpu-h100-8"
  }
}

# Scripts can read this
INSTANCE=$(cat .velda/instance | grep name | cut -d: -f2 | tr -d ' ')
vrun --instance $INSTANCE python train.py
```

**Benefits:**
- Instance config versioned with code
- Reproducible setup for team
- Clear documentation

**When to use:**
- Team collaborations
- Open source projects
- CI/CD integration

### Pattern 4: Personal vs Shared Instances

```bash
# Personal development instance
my-username-dev

# Shared team instance for staging
team-ml-staging

# Production instance (read-only for most users)
team-ml-prod

# Convention: {owner}-{project}-{environment}
alice-nlp-dev
alice-nlp-staging
team-nlp-prod
```

## Instance Naming Conventions

**Recommended patterns:**

```
{project}-{purpose}
  ml-classifier-dev
  data-pipeline-prod

{user}-{project}
  alice-research
  bob-experiments

{team}-{project}-{env}
  ml-team-training-dev
  ml-team-training-prod

{function}-{date}
  training-2024-11
  analysis-q4-2024
```

**Anti-patterns (avoid):**
- Generic names: `instance1`, `test`, `temp`
- Unclear purpose: `myinstance`, `stuff`
- No context: `gpu`, `server`

## Instance Export and Import

Export instance as container image:

```bash
# Export current instance to container image
velda instance export my-instance --image my-custom-image:v1

# This creates a container image that can be:
# - Pushed to registry
# - Used to create new instances
# - Shared with team
```

## Sessions and Connection

### SSH Connection

```bash
# Interactive shell
velda run -it --instance my-instance

# Specific user
velda run -it -u user --instance my-instance

# Root access for system changes
velda run -it -u root --instance my-instance
```

### Session Management

```bash
# List active sessions
velda list-session --instance my-instance

# Kill specific session
velda kill-session <session-id>

# Sessions also shown in task list
velda task list
```

### Port Forwarding

```bash
# Forward port from instance to local
velda port-forward my-instance:8888 localhost:8888

# Access Jupyter notebook running on instance
# Then visit: http://localhost:8888
```

## Instance Configuration

Instances can be configured with metadata:

```bash
# Set tags on instance
velda instance update my-instance --tags project=ml,env=dev

# Update settings
velda instance update my-instance --config key=value

# Configuration persists with instance
```

## Multi-Region and Cloud Support

Velda supports multi-cloud deployments:

```bash
# Create instance in specific region
velda instance create -d ubuntu:22.04 --region us-west my-instance

# List pools by region
velda pool list --region eu-central

# Run job in specific region (determined by pool)
vrun -P gpu-h100-8-us-west python train.py
```

## Instance Lifecycle Best Practices

1. **Clear naming** - Use descriptive names with context
2. **Regular snapshots** - Before major changes or milestones
3. **Document association** - Link instances to repos/projects
4. **Clean up unused** - Delete instances no longer needed
5. **Share templates** - Use cloning for consistent team setups
6. **Version environments** - Snapshot before dependency changes

## Instance Resource Tracking

Instances themselves don't consume compute resources, but:

```bash
# Check active sessions (consuming resources)
velda list-session --instance my-instance

# Check running tasks
velda task list

# Monitor resource usage during sessions
vrun --instance my-instance htop    # CPU/memory
vrun --instance my-instance nvtop   # GPU
```

## Troubleshooting

- **Instance not found** - Check name: `velda instance list`
- **Can't connect** - Verify instance is in correct region
- **Filesystem full** - Check disk usage: `vrun df -h`
- **Dependencies missing** - Install in instance: `vrun pip install`
- **Permission errors** - Use correct user: `velda run -u root`

## Output Guidelines

When helping with instance management:
1. Check existing instances first (velda_list_instances)
2. Suggest appropriate creation method (Docker image for new, clone for similar)
3. Recommend workspace association pattern based on use case
4. Explain instance vs session distinction if confusion present
5. Show relevant pool options for their workload

Keep explanations practical and focused on the user's immediate need.
