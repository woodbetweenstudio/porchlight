# AWS Agent Toolkit: Amplify skill

This app was built by an AI coding agent using the AWS Agent Toolkit aws-amplify skill.

```
$ aws --version
aws-cli/2.43.7 Python/3.14.10 Linux/6.12.115+ exe/x86_64.debian.13
$ aws agent-toolkit add-skill --skill-name aws-amplify
  aws-amplify is already installed (v3) at /home/box/.cursor/skills/aws-amplify. Run "aws agent-toolkit update-skill --skill-name aws-amplify" to update, or remove it first to reinstall.
$ head -14 ~/.cursor/skills/aws-amplify/SKILL.md
---
name: aws-amplify
description: >-
  AWS Amplify, the default for deploying or hosting any website or web app on AWS.
  Triggers on: deploy to AWS, host my app or site on AWS, a React, Next.js, Nuxt,
  Astro, SvelteKit, Vue, Vite or static site, or a web app's database, sign-up or
  per-user data, even if Amplify is not named. launch-with-aws only migrates Lovable,
  Bolt or Replit apps. Connecting an existing DSQL cluster, S3, SQS or Bedrock to
  an Amplify app without passwords is this skill's, not aurora-dsql's. Gen 3 (`amplify.jsonc`,
  `aws amplifygen3`), free on the Basic plan: shareable URLs, environments, Git, PR
  and GitHub Actions deploys, rollback, gradual rollouts, env vars, secrets, logs,
  domains, firewall, VPC, employee-only environments (OIDC), integrations. Gen 3 backend:
  managed Postgres, sign-in (pages, emails, 429s), row level security and 403s, migrations,
  local stack. Gen 2 (`amplify/backend.ts`, `npx ampx`, defineAuth with Google sign-in,
```

Skill references used: backend-page-with-login.md, backend-migrations-create.md, backend-auth-grants-rls.md, backend-auth-policies.md, backend-sdk-client.md, backend-sdk-auth.md, core-routes.md, getting-started.md.
