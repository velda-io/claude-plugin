---
name: velda-gpu-check
description: Quick GPU availability check using nvidia-smi on available pools
---

# Velda GPU Check

Verify user has access to GPUs by running nvidia-smi on the cheapest available GPU pool.

## When to use this skill

- User wants to verify GPU access
- User asks "do I have GPUs available?" or "can I use GPUs?"
- User wants to check if GPU pools are accessible before jobs
- Quick access verification before expensive training runs

## What this skill does

1. Check for existing `gpu-check` instance (or create one in nebius-eu region)
2. Query available pools and select GPU pool:
   - **Default**: Select cheapest available GPU pool
   - **Override**: User can specify pool name (e.g., "check a100-8")
3. Run `nvidia-smi` on selected pool
4. Report whether GPU access works (yes/no) with basic GPU info

## Workflow

### 1. Check for existing gpu-check instance

```bash
# Using tool
velda_list_instances

# Look for instance named "gpu-check"
# If not found, create it
```

### 2. Create gpu-check instance if needed

```bash
# Using tool
velda_create_instance with:
  name: "gpu-check"
  dockerImage: "nvidia/cuda:12.0.0-base-ubuntu22.04"
  region: "nebius-eu"  # Default region

# This is a lightweight CUDA base image
# Just needs nvidia-smi, no heavy ML frameworks
```

### 3. List available GPU pools

```bash
# Using tool - check nebius-eu region by default
velda_list_pools

# Parse output to find GPU pools
# Look for pools with "gpu" in the name
# Extract pool names and GPU types
```

### 4. Select GPU pool

**Default behavior (no pool specified):**

Priority order (cheapest to most expensive):
1. T4-based pools (e.g., `t4-1`, `gpu-t4`)
2. L4-based pools (e.g., `l4-1`, `gpu-l4`)
3. A10-based pools (e.g., `a10-1`, `gpu-a10`)
4. A100-based pools (e.g., `a100-1`, `gpu-a100-8`)
5. H100-based pools (e.g., `h100-1`, `gpu-h100-8`)

**Selection logic:**
- Parse pool names for GPU model indicators (t4, l4, a10, a100, h100)
- Choose first available pool from priority list
- Fall back to any GPU pool if priority pools unavailable

**User override:**

If user specifies a pool or GPU model:
- "Check GPU access on a100-8" → Use pool matching "a100-8"
- "Check h100 pool" → Find pool with "h100" in name
- "Use pool t4-1" → Use exact pool name "t4-1"

**Pool matching:**
- Exact match: Use specified pool name exactly
- Partial match: Find pool containing specified string (e.g., "h100" matches "h100-8")
- Model match: Find pool for GPU model (e.g., "a100" finds "a100-8" or "gpu-a100")

### 5. Run nvidia-smi

```bash
# Using CLI (since we need vrun)
velda run --instance gpu-check -P <selected-pool> sh -c "nvidia-smi"

# This will:
# - Allocate GPU from pool
# - Run nvidia-smi in the instance
# - Show GPU info and CUDA version
# - Release GPU when done
```

### 5. Parse and report results

Extract key information:
- GPU model (e.g., Tesla T4, A100)
- Driver version
- CUDA version
- GPU memory (total/free/used)
- Number of GPUs

## Expected nvidia-smi Output

```
+-----------------------------------------------------------------------------+
| NVIDIA-SMI 525.60.13    Driver Version: 525.60.13    CUDA Version: 12.0   |
|-------------------------------+----------------------+----------------------+
| GPU  Name        Persistence-M| Bus-Id        Disp.A | Volatile Uncorr. ECC |
| Fan  Temp  Perf  Pwr:Usage/Cap|         Memory-Usage | GPU-Util  Compute M. |
|===============================+======================+======================|
|   0  Tesla T4            Off  | 00000000:00:04.0 Off |                    0 |
| N/A   37C    P0    26W /  70W |      0MiB / 15360MiB |      0%      Default |
+-------------------------------+----------------------+----------------------+
```

## Implementation Steps

1. **List instances** - Use `velda_list_instances` tool
2. **Check for gpu-check** - Look in results for instance named "gpu-check"
3. **Create if missing** - Use `velda_create_instance` with minimal CUDA image and `region: "nebius-eu"`
4. **List pools** - Use `velda_list_pools` tool (defaults to nebius-eu region)
5. **Select pool**:
   - **If user specified pool/model**: Find matching pool in list
   - **If no preference**: Select cheapest GPU pool based on name pattern
   - **If specified pool not found**: Report unavailable and suggest alternatives
6. **Run nvidia-smi** - Use Bash tool: `velda run --instance gpu-check -P <selected-pool> sh -c "nvidia-smi"`
7. **Parse output** - Check if nvidia-smi succeeded and extract GPU model
8. **Report** - Simple access verification (✓/✗) with pool name and GPU model

## Pool Selection Logic

**Step 1: Get available pools**
```bash
# Using tool
velda_list_pools  # Defaults to current region (nebius-eu)
```

**Step 2: Identify GPU pools**
```python
# Parse pool list for GPU indicators
gpu_pools = []
for pool in pools:
    name_lower = pool['name'].lower()
    if any(gpu in name_lower for gpu in ['gpu', 't4', 'l4', 'a10', 'a100', 'h100']):
        gpu_pools.append(pool)
```

**Step 3: Select pool based on user preference or default**

```python
def select_pool(gpu_pools, user_preference=None):
    if user_preference:
        # User specified a pool or GPU model
        pref_lower = user_preference.lower()
        
        # Try exact match first
        for pool in gpu_pools:
            if pool['name'].lower() == pref_lower:
                return pool['name']
        
        # Try partial match (e.g., "h100" matches "h100-8")
        for pool in gpu_pools:
            if pref_lower in pool['name'].lower():
                return pool['name']
        
        # No match found
        return None
    
    # Default: select cheapest
    def get_pool_priority(pool_name):
        name = pool_name.lower()
        if 't4' in name:
            return 1  # Cheapest
        elif 'l4' in name:
            return 2
        elif 'a10' in name:
            return 3
        elif 'a100' in name:
            return 4
        elif 'h100' in name:
            return 5  # Most expensive
        else:
            return 6  # Unknown GPU type, lowest priority
    
    gpu_pools.sort(key=lambda p: get_pool_priority(p['name']))
    return gpu_pools[0]['name']  # Cheapest available
```

**Step 4: Use selected pool**
```bash
velda run --instance gpu-check -P <selected_pool> sh -c "nvidia-smi"
```

## Error Handling

**Instance creation fails:**
- Report error, suggest checking authentication
- Verify user has permission to create instances

**No GPU pools available:**
- Report "No GPU pools found"
- Suggest checking with cluster admin
- List available pools for reference

**nvidia-smi fails:**
- Could mean: pool has no GPUs, driver issue, CUDA mismatch
- Report error details
- Suggest trying different pool

**Timeout:**
- Pool might be scaling up (cold start)
- Retry once after 30s
- Report if still fails

## Output Format

### Success Case

```
✓ GPU Access Verified

Pool tested: t4-1
GPU detected: Tesla T4
CUDA version: 12.0

You have GPU access and can run GPU workloads.
```

### Error Case

```
✗ GPU Access Failed

Pool tested: t4-1
Error: nvidia-smi returned no devices

You may not have GPU access, or the pool is unavailable.
Try: velda pool list to see available options
```

## Usage Examples

### Quick access check (default pool)

```
User: "Do I have GPU access?"

Assistant runs:
1. velda_list_instances (find or create gpu-check in nebius-eu)
2. velda_list_pools (get available pools)
3. Parse pools and select cheapest GPU pool (e.g., t4-1)
4. velda run --instance gpu-check -P t4-1 sh -c "nvidia-smi"
5. Reports: "✓ GPU Access Verified" or "✗ GPU Access Failed"
```

### Specific pool check (user override)

```
User: "Check GPU access on h100 pool"

Assistant runs:
1. velda_list_pools (get available pools)
2. Find pool matching "h100" (e.g., h100-8)
3. velda run --instance gpu-check -P h100-8 sh -c "nvidia-smi"
4. Reports: "✓ GPU Access Verified on h100-8" or "✗ No access to h100-8"
```

### Pre-training verification

```
User: "Can I run training on a100?"

Assistant runs:
1. GPU access check on a100 pool (user specified model)
2. If successful: "Yes, you have access to a100 pools."
3. If failed: "No access to a100 pools. Available: [list other GPU pools]"
```

### Troubleshooting specific pool

```
User: "My job on gpu-h100-8 failed"

Assistant may run:
1. GPU access check specifically on gpu-h100-8
2. Reports whether that specific pool is accessible
3. If access OK, suggests checking job command
4. If access fails, suggests alternative pools
```

## Best Practices

1. **Reuse gpu-check instance** - Don't create new instance each time
2. **Default to cheapest pool** - Unless user specifies otherwise
3. **Honor user preferences** - If user mentions specific GPU model or pool, check that one
4. **Quick execution** - nvidia-smi runs in <5 seconds
5. **Clear reporting** - Focus on access verification (yes/no), not full diagnostics
6. **Suggest alternatives** - If requested pool unavailable, show what is available

## Instance Persistence

The `gpu-check` instance persists and can be reused:
- Lightweight (just CUDA base image)
- Fast to create initially (~1-2 min)
- Instant on subsequent checks
- No maintenance needed
- Can be shared across projects

## Alternative: Use existing instance

If user already has an instance with CUDA:

```bash
# Use their existing instance instead
velda run --instance <user-instance> -P gpu-t4 sh -c "nvidia-smi"

# This saves creating a separate gpu-check instance
```

## Cost Considerations

**gpu-check instance:**
- Region: nebius-eu (default)
- Storage: Minimal (<1 GB)
- Compute: Only during nvidia-smi execution (~5 seconds)
- Total cost: Nearly free (storage is cheap, compute is seconds)

**GPU pool usage:**
- Automatically selects cheapest available pool
- Typically T4 or L4 (most cost-effective)
- Usage: <10 seconds per check
- Cost: Negligible (billed by second)

## Integration with Other Skills

**velda-run skill:**
- Builds on vrun command knowledge
- Demonstrates pool selection
- Shows quick diagnostic pattern

**velda skill:**
- Uses instance management concepts
- Example of lightweight utility instance
- Shows instance reuse pattern

## Troubleshooting Commands

```bash
# List available pools
velda pool list

# Manual check on specific pool
velda run --instance gpu-check -P <pool-name> sh -c "nvidia-smi"

# Check all GPU pools manually
# (First get pool names from velda pool list)
for pool in t4-1 l4-1 a10-1 a100-8; do
  echo "Checking $pool..."
  velda run --instance gpu-check -P $pool sh -c "nvidia-smi" 2>&1 | head -5
done

# Verify CUDA installation
velda run --instance gpu-check -P <pool-name> sh -c "nvcc --version"

# Check driver
velda run --instance gpu-check -P <pool-name> sh -c "cat /proc/driver/nvidia/version"
```

## Output Guidelines

When running GPU check:
1. **Primary goal**: Answer "do I have GPU access?" (yes/no)
2. **Keep it simple**: Don't show full nvidia-smi output
3. **Report clearly**: "✓ GPU Access Verified" or "✗ GPU Access Failed"
4. **Show pool tested**: User should know which pool was checked
5. **Brief GPU info**: Model name and CUDA version sufficient
6. **Next steps**: If failed, point to velda pool list or admin

This is an access check, not a full diagnostic. Keep it fast and binary (works/doesn't work).
