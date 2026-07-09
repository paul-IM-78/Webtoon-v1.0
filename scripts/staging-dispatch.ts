import { execFileSync } from 'node:child_process';

function env(name: string) {
  return (process.env[name] ?? '').trim();
}

function required(name: string) {
  const value = env(name);
  if (!value) {
    throw new Error(`Missing ${name}`);
  }
  return value;
}

function gitRemoteUrl() {
  try {
    return execFileSync('git', ['config', '--get', 'remote.origin.url'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

function repositorySlug() {
  const fromEnv = env('GITHUB_REPOSITORY');
  if (fromEnv) return fromEnv;

  const remote = gitRemoteUrl();
  const httpsMatch = remote.match(/github\.com[:/](?<owner>[^/]+)\/(?<repo>[^/.]+)(?:\.git)?$/);
  if (httpsMatch?.groups) {
    return `${httpsMatch.groups.owner}/${httpsMatch.groups.repo}`;
  }

  throw new Error('Missing GITHUB_REPOSITORY and unable to parse GitHub origin remote');
}

function booleanInput(value: string) {
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
}

async function main() {
  const token = required('GITHUB_TOKEN');
  const repository = repositorySlug();
  const ref = env('STAGING_REF') || 'main';
  const frontendUrl = required('STAGING_FRONTEND_URL');
  const apiBaseUrl = required('STAGING_API_BASE_URL');
  const createFixtures = booleanInput(env('STAGING_CREATE_FIXTURES'));
  const workflowFile = env('STAGING_WORKFLOW_FILE') || 'e2e.yml';

  const response = await fetch(
    `https://api.github.com/repos/${repository}/actions/workflows/${workflowFile}/dispatches`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'ktoon-staging-dispatch',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({
        ref,
        inputs: {
          frontend_url: frontendUrl,
          api_base_url: apiBaseUrl,
          create_fixtures: String(createFixtures),
        },
      }),
    },
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `GitHub workflow dispatch failed: status=${response.status} body=${body.slice(0, 500)}`,
    );
  }

  console.log(`Dispatched ${workflowFile} for ${repository}@${ref}`);
  console.log(`frontend_url=${frontendUrl}`);
  console.log(`api_base_url=${apiBaseUrl}`);
  console.log(`create_fixtures=${createFixtures}`);
  console.log(`Actions: https://github.com/${repository}/actions/workflows/${workflowFile}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
