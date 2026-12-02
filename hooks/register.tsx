import type { Register } from 'claude-code';

export const register: Register = (on, options) => {
  // Get workspace Velda configuration from plugin options or defaults
  const veldaDefaultRegion = options?.velda?.defaultRegion || 'nebius-eu';
  const veldaDefaultInstance = options?.velda?.defaultInstance || null;
  // Register MCP tools and commands for Velda operations
  on('session.start', async ($, e, next) => {
    // Register the velda-create-instance tool
    await $.tool.register({
      name: 'velda_create_instance',
      description: 'Create a new Velda instance with specified image or from existing instance. Uses workspace default region from .claude/settings.json if not specified.',
      inputSchema: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description: 'Name of the instance to create'
          },
          image: {
            type: 'string',
            description: 'Name of the image to create from (optional)'
          },
          dockerImage: {
            type: 'string',
            description: 'Docker image to initialize from, e.g., ubuntu:24.04 (optional)'
          },
          fromInstance: {
            type: 'string',
            description: 'Clone from existing instance (optional)'
          },
          region: {
            type: 'string',
            description: 'Region to create in (optional, defaults to workspace config or nebius-eu)'
          }
        },
        required: ['name'],
        additionalProperties: false
      },
      isDeferred: false
    });

    // Register the velda-list-pools tool
    await $.tool.register({
      name: 'velda_list_pools',
      description: 'List all available GPU and compute pools in Velda. Uses workspace default region from .claude/settings.json if not specified.',
      inputSchema: {
        type: 'object',
        properties: {
          region: {
            type: 'string',
            description: 'Filter pools by region (optional, defaults to workspace config or nebius-eu)'
          }
        },
        additionalProperties: false
      },
      isDeferred: false
    });

    // Register the velda-get-instance tool
    await $.tool.register({
      name: 'velda_get_instance',
      description: 'Get details about a specific Velda instance',
      inputSchema: {
        type: 'object',
        properties: {
          instance: {
            type: 'string',
            description: 'Instance name or ID'
          }
        },
        required: ['instance'],
        additionalProperties: false
      },
      isDeferred: false
    });

    // Register the velda-list-instances tool
    await $.tool.register({
      name: 'velda_list_instances',
      description: 'List all instances in the current Velda account',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false
      },
      isDeferred: false
    });

    // Register the velda-health-check tool
    await $.tool.register({
      name: 'velda_health_check',
      description: 'Run environment health check: verify Velda CLI, auth status, and available resources',
      inputSchema: {
        type: 'object',
        properties: {
          verbose: {
            type: 'boolean',
            description: 'Show detailed health check information'
          }
        },
        additionalProperties: false
      },
      isDeferred: false
    });

    return next(e);
  });

  // Handle the velda-create-instance tool execution
  on('tool.run', { tool: 'mcp__velda__velda_create_instance' }, async ($, e, next) => {
    const { name, image, dockerImage, fromInstance, region } = e;

    let cmd = `velda instance create "${name}"`;

    if (image) {
      cmd += ` -i "${image}"`;
    } else if (dockerImage) {
      cmd += ` -d "${dockerImage}"`;
    } else if (fromInstance) {
      cmd += ` -f "${fromInstance}"`;
    }

    // Use provided region, or workspace default
    const targetRegion = region || veldaDefaultRegion;
    cmd += ` --region "${targetRegion}"`;

    const result = await $.process.run(['bash', '-c', cmd], { timeoutMs: 300000 });

    return {
      result: JSON.stringify({
        exitCode: result.exitCode,
        stdout: result.stdout,
        stderr: result.stderr
      }),
      content: [{
        type: 'text',
        text: result.exitCode === 0
          ? `Instance '${name}' created successfully.\n\n${result.stdout}`
          : `Failed to create instance '${name}'.\n\nError: ${result.stderr}`
      }]
    };
  }).catch(($, e, next) =>
    next.called ? next(e) : { deny: `${$.plugin.name}: tool execution failed` }
  );

  // Handle the velda-list-pools tool execution
  on('tool.run', { tool: 'mcp__velda__velda_list_pools' }, async ($, e, next) => {
    const { region } = e;

    // Use provided region, or workspace default
    const targetRegion = region || veldaDefaultRegion;
    let cmd = `velda pool list --region "${targetRegion}"`;

    const result = await $.process.run(['bash', '-c', cmd], { timeoutMs: 30000 });

    return {
      result: JSON.stringify({
        exitCode: result.exitCode,
        stdout: result.stdout,
        stderr: result.stderr
      }),
      content: [{
        type: 'text',
        text: result.exitCode === 0
          ? `Available pools:\n\n${result.stdout}`
          : `Failed to list pools.\n\nError: ${result.stderr}`
      }]
    };
  }).catch(($, e, next) =>
    next.called ? next(e) : { deny: `${$.plugin.name}: tool execution failed` }
  );

  // Handle the velda-get-instance tool execution
  on('tool.run', { tool: 'mcp__velda__velda_get_instance' }, async ($, e, next) => {
    const { instance } = e;

    const result = await $.process.run(['bash', '-c', `velda instance get "${instance}"`], { timeoutMs: 30000 });

    return {
      result: JSON.stringify({
        exitCode: result.exitCode,
        stdout: result.stdout,
        stderr: result.stderr
      }),
      content: [{
        type: 'text',
        text: result.exitCode === 0
          ? `Instance details:\n\n${result.stdout}`
          : `Failed to get instance '${instance}'.\n\nError: ${result.stderr}`
      }]
    };
  }).catch(($, e, next) =>
    next.called ? next(e) : { deny: `${$.plugin.name}: tool execution failed` }
  );

  // Handle the velda-list-instances tool execution
  on('tool.run', { tool: 'mcp__velda__velda_list_instances' }, async ($, e, next) => {
    const result = await $.process.run(['bash', '-c', 'velda instance list'], { timeoutMs: 30000 });

    return {
      result: JSON.stringify({
        exitCode: result.exitCode,
        stdout: result.stdout,
        stderr: result.stderr
      }),
      content: [{
        type: 'text',
        text: result.exitCode === 0
          ? `Instances:\n\n${result.stdout}`
          : `Failed to list instances.\n\nError: ${result.stderr}`
      }]
    };
  }).catch(($, e, next) =>
    next.called ? next(e) : { deny: `${$.plugin.name}: tool execution failed` }
  );

  // Handle the velda-health-check tool execution
  on('tool.run', { tool: 'mcp__velda__velda_health_check' }, async ($, e, next) => {
    const { verbose } = e;

    const checks = [];

    // Check 1: Velda CLI installed
    const veldaVersion = await $.process.run(['bash', '-c', 'velda version 2>&1'], { timeoutMs: 10000 });

    checks.push({
      name: 'Velda CLI',
      status: veldaVersion.exitCode === 0 ? 'OK' : 'FAILED',
      details: veldaVersion.stdout || veldaVersion.stderr
    });

    // Check 2: Auth status (check if we can list pools)
    const authCheck = await $.process.run(['bash', '-c', 'velda pool list 2>&1'], { timeoutMs: 15000 });

    checks.push({
      name: 'Authentication',
      status: authCheck.exitCode === 0 ? 'OK' : 'FAILED',
      details: authCheck.exitCode === 0 ? 'Authenticated' : authCheck.stderr
    });

    // Check 3: Available instances
    const instanceCheck = await $.process.run(['bash', '-c', 'velda instance list 2>&1'], { timeoutMs: 15000 });

    checks.push({
      name: 'Instance Access',
      status: instanceCheck.exitCode === 0 ? 'OK' : 'FAILED',
      details: instanceCheck.stdout || instanceCheck.stderr
    });

    // Format the health check report
    let report = '# Velda Environment Health Check\n\n';

    for (const check of checks) {
      const icon = check.status === 'OK' ? '✓' : '✗';
      report += `${icon} **${check.name}**: ${check.status}\n`;

      if (verbose || check.status === 'FAILED') {
        report += `\`\`\`\n${check.details}\n\`\`\`\n`;
      }
      report += '\n';
    }

    const allPassed = checks.every(c => c.status === 'OK');
    report += allPassed
      ? '**Overall Status**: All checks passed ✓'
      : '**Overall Status**: Some checks failed ✗';

    return {
      result: JSON.stringify({
        checks,
        allPassed
      }),
      content: [{
        type: 'text',
        text: report
      }]
    };
  }).catch(($, e, next) =>
    next.called ? next(e) : { deny: `${$.plugin.name}: tool execution failed` }
  );
};
