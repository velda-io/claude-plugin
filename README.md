# Velda Claude Plugin

A Claude Code plugin that provides MCP tools for managing Velda cloud compute instances and GPU resources.

## Features

This plugin exposes the following capabilities:

### MCP Tools

1. **velda_create_instance** - Create new Velda instances
   - Support for image-based, Docker-based, or cloned instances
   - Optional region specification

2. **velda_list_pools** - List available GPU and compute pools
   - View all available resource pools
   - Optional region filtering

3. **velda_get_instance** - Get detailed instance information
   - Retrieve status and configuration of specific instances

4. **velda_list_instances** - List all instances in your account
   - Overview of all your Velda instances

5. **velda_health_check** - Environment health diagnostics
   - Verify CLI installation
   - Check authentication status
   - Validate instance access
   - Optional verbose output

### Slash Commands

- `/velda-health` - Quick access to environment health check

## Installation

This plugin is designed to be loaded with `--plugin-dir`:

```bash
claude --plugin-dir /home/chuanq/velda-deploy/claude-plugin
```

Or copy to your Claude plugins directory:

```bash
cp -r /home/chuanq/velda-deploy/claude-plugin ~/.claude/plugins/velda
```

## Prerequisites

- Velda CLI installed and in PATH
- Authenticated Velda account (`velda auth login`)
- Valid Velda profile configured

## Usage Examples

### Create an instance

```
Use velda_create_instance to create a new instance called "my-workspace" from ubuntu:24.04
```

### Check GPU pools

```
Use velda_list_pools to see what GPU options are available
```

### Run health check

```
/velda-health
```

or

```
Use velda_health_check with verbose=true to run a full diagnostic
```

## Development

Validate the plugin:

```bash
claude plugin validate /home/chuanq/velda-deploy/claude-plugin
```

Type check:

```bash
tsc -p /home/chuanq/velda-deploy/claude-plugin
```

## License

MIT
