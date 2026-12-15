# 🔥🌎 Firebase Hosting GitHub Action

- Creates a new preview channel (and its associated preview URL) for every PR on your GitHub repository.
- Adds a comment to the PR with the preview URL so that you and each reviewer can view and test the PR's changes in a "preview" version of your app.
- Updates the preview URL with changes from each commit by automatically deploying to the associated preview channel. The URL doesn't change with each new commit.
- (Optional) Deploys the current state of your GitHub repo to your live channel when the PR is merged.

## Setup

A full setup guide can be found [in the Firebase Hosting docs](https://firebase.google.com/docs/hosting/github-integration).

The [Firebase CLI](https://firebase.google.com/docs/cli) can get you set up quickly with a default configuration.

- If you've NOT set up Hosting, run this version of the command from the root of your local directory:

```bash
firebase init hosting
```

- If you've ALREADY set up Hosting, then you just need to set up the GitHub Action part of Hosting.
  Run this version of the command from the root of your local directory:

```bash
firebase init hosting:github
```

## Usage

### Deploy to a new preview channel for every PR

Add a workflow (`.github/workflows/deploy-preview.yml`):

```yaml
name: Deploy to Preview Channel

on:
  pull_request:
    # Optionally configure to run only for specific files. For example:
    # paths:
    # - "website/**"

jobs:
  build_and_preview:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      # Add any build steps here. For example:
      # - run: npm ci && npm run build
      - uses: FirebaseExtended/action-hosting-deploy@v0
        with:
          repoToken: "${{ secrets.GITHUB_TOKEN }}"
          firebaseServiceAccount: "${{ secrets.FIREBASE_SERVICE_ACCOUNT }}"
          expires: 30d
          projectId: your-Firebase-project-ID
          # Optionally add Force flag
          # force: true
```

### Deploy to your live channel on merge

Add a workflow (`.github/workflows/deploy-prod.yml`):

```yaml
name: Deploy to Live Channel

on:
  push:
    branches:
      - main
    # Optionally configure to run only for specific files. For example:
    # paths:
    # - "website/**"

jobs:
  deploy_live_website:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      # Add any build steps here. For example:
      # - run: npm ci && npm run build
      - uses: FirebaseExtended/action-hosting-deploy@v0
        with:
          firebaseServiceAccount: "${{ secrets.FIREBASE_SERVICE_ACCOUNT }}"
          projectId: your-Firebase-project-ID
          channelId: live
          # Optionally add Force flag
          # force: true
```

### Authenticate with Workload Identity Federation (recommended)

You can authenticate without a long-lived service account JSON key by running [`google-github-actions/auth@v3`](https://github.com/google-github-actions/auth) before this action and omitting `firebaseServiceAccount`.

Use **Workload Identity Federation through a Service Account** (recommended): follow the [upstream setup guide](https://github.com/google-github-actions/auth#indirect-wif) to bind your Workload Identity Pool to a service account that has the [required IAM roles](./docs/service-account.md). Direct Workload Identity Federation (omitting `service_account` and granting IAM roles to a `principalSet` directly) is **not** recommended here: federated tokens are capped at 10 minutes, and not all Google Cloud or Firebase APIs support `principalSet` identities.

#### Preview channel on PR (WIF)

```yaml
name: Deploy to Preview Channel

on:
  pull_request:

jobs:
  build_and_preview:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      id-token: write
      checks: write # Required when passing repoToken on pull requests
      pull-requests: write # Required for preview URL PR comments (omit if disableComment is true)
    steps:
      - uses: actions/checkout@v7 # Must run before google-github-actions/auth
      # - run: npm ci && npm run build
      - uses: google-github-actions/auth@v3
        with:
          workload_identity_provider: "projects/123456789/locations/global/workloadIdentityPools/my-pool/providers/my-provider"
          service_account: "my-service-account@your-firebase-project-id.iam.gserviceaccount.com"
      - uses: FirebaseExtended/action-hosting-deploy@v0
        with:
          repoToken: "${{ secrets.GITHUB_TOKEN }}"
          projectId: your-firebase-project-id
```

#### Live channel on merge (WIF)

```yaml
name: Deploy to Live Channel

on:
  push:
    branches:
      - main

jobs:
  deploy_live_website:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      id-token: write
    steps:
      - uses: actions/checkout@v7 # Must run before google-github-actions/auth
      # - run: npm ci && npm run build
      - uses: google-github-actions/auth@v3
        with:
          workload_identity_provider: "projects/123456789/locations/global/workloadIdentityPools/my-pool/providers/my-provider"
          service_account: "my-service-account@your-firebase-project-id.iam.gserviceaccount.com"
      - uses: FirebaseExtended/action-hosting-deploy@v0
        with:
          projectId: your-firebase-project-id
          channelId: live
```

#### Important WIF requirements

- **Run `actions/checkout` before `google-github-actions/auth`:** `auth` writes its credentials file into `$GITHUB_WORKSPACE`; a later checkout deletes it.
- **Keep default credential file export enabled:** Leave `create_credentials_file: true` and `export_environment_variables: true` (the defaults; `cleanup_credentials: true` removes the file when the job finishes). Using `token_format: access_token` _instead of_ a credentials file (with `create_credentials_file: false` or `export_environment_variables: false`) does not work because the Firebase CLI reads `GOOGLE_APPLICATION_CREDENTIALS`, not the step output.
- **Set `permissions:` explicitly on PR workflows:** Defining any `permissions:` block (such as `id-token: write`) resets all unlisted scopes to `none`. When `repoToken` (or `GITHUB_TOKEN`) is supplied on a `pull_request`, this action creates a check run before deploying (outside its error handler), so omitting `checks: write` crashes the step immediately with HTTP `403` (`Resource not accessible by integration`)—even when `disableComment: true`. Include `pull-requests: write` to post or update preview URL comments, or omit `repoToken` to require only `contents: read` and `id-token: write`. (GitHub does not grant `id-token: write` on `pull_request` events from public forks.)
- **Prevent uploading `gha-creds-*.json`:** `google-github-actions/auth` writes `gha-creds-*.json` into `$GITHUB_WORKSPACE`, containing the live GitHub OIDC request bearer token (or the private key JSON if using `credentials_json`). Add `gha-creds-*.json` to `.gitignore` and—especially if `hosting.public` is `"."` (or the repo root)—add `"**/gha-creds-*.json"` to `hosting.ignore` in `firebase.json`:

  ```json
  {
    "hosting": {
      "public": ".",
      "ignore": [
        "firebase.json",
        "**/.*",
        "**/node_modules/**",
        "**/gha-creds-*.json"
      ]
    }
  }
  ```

- **Store identifiers cleanly:** You may store `workload_identity_provider` and `service_account` in repository variables (`${{ vars.* }}`) or secrets (`${{ secrets.* }}`).

## Options

### `firebaseServiceAccount` _{string}_

This is a service account JSON key. The easiest way to set it up is to run `firebase init hosting:github`. However, it can also be [created manually](./docs/service-account.md).

It's important to store this token as an
[encrypted secret](https://help.github.com/en/actions/configuring-and-managing-workflows/creating-and-storing-encrypted-secrets)
to prevent unintended access to your Firebase project. Set it in the "Secrets" area
of your repository settings and add it as `FIREBASE_SERVICE_ACCOUNT`:
`https://github.com/USERNAME/REPOSITORY/settings/secrets`.

If omitted, the action uses `GOOGLE_APPLICATION_CREDENTIALS` from the environment (see [Authenticate with Workload Identity Federation](#authenticate-with-workload-identity-federation-recommended)) and fails fast if no credentials are configured.

### `repoToken` _{string}_

Adding `repoToken: "${{secrets.GITHUB_TOKEN}}"` lets the action comment on PRs
with the preview URL for the associated preview channel. You don't need to set
this secret yourself - GitHub sets it automatically.

If you omit this option, you'll need to find the preview URL in the action's
build log.

### `expires` _{string}_

The length of time the preview channel should remain active after the last deploy.
If left blank, the action uses the default expiry of 7 days.
The expiry date will reset to this value on every new deployment.

### `projectId` _{string}_

The Firebase project that contains the Hosting site to which you
want to deploy. If left blank, you need to check in a `.firebaserc`
file so that the Firebase CLI knows which Firebase project to use.

### `channelId` _{string}_

The ID of the channel to deploy to. If you leave this blank,
a preview channel and its ID will be auto-generated per branch or PR.
If you set it to **`live`**, the action deploys to the live channel of your default Hosting site.

_You usually want to leave this blank_ so that each PR gets its own preview channel.
An exception might be that you always want to deploy a certain branch to a
long-lived preview channel (for example, you may want to deploy every commit
from your `next` branch to a `preprod` preview channel).

### `target` _{string}_

The target name of the Hosting site to deploy to. If you leave this blank,
the default target or all targets defined in the `.firebaserc` will be deployed to.

You usually want to leave this blank unless you have set up multiple sites in the Firebase Hosting UI
and are trying to target just one of those sites with this action.

Refer to the Hosting docs about [multiple sites](https://firebase.google.com/docs/hosting/multisites)
for more information about deploy targets.

### `entryPoint` _{string}_

The directory containing your [`firebase.json`](https://firebase.google.com/docs/cli#the_firebasejson_file)
file relative to the root of your repository. Defaults to `.` (the root of your repo).

### `firebaseToolsVersion` _{string}_

The version of `firebase-tools` to use. If not specified, defaults to `latest`.

### `disableComment` _{boolean}_

Disable commenting in a PR with the preview URL.

### `force` _{boolean}_

Uses the Firebase CLI's `--force` flag to automatically accept all interactive prompts.

## Outputs

Values emitted by this action that can be consumed by other actions later in your workflow

### `urls`

The url(s) deployed to

### `expire_time`

The time the deployed preview urls expire, example: 2024-04-10T14:37:53.817800922Z

### `expire_time_formatted`

The time the deployed preview urls expire in the UTC format, example: Tue, 09 Apr 2024 18:24:42 GMT

### `details_url`

A single URL that was deployed to

## Status

![Status: Experimental](https://img.shields.io/badge/Status-Experimental-blue)

This repository is maintained by Googlers but is not a supported Firebase product. Issues here are answered by maintainers and other community members on GitHub on a best-effort basis.
