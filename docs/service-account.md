# Setting up the service account

This action requires a service account to authenticate with Firebase Hosting. The easiest way to set up the service account with a key is to run `firebase init hosting:github`. If that doesn't work for you, or if your organization enforces `iam.disableServiceAccountKeyCreation`, configure it manually below.

> **Recommended (keyless):** Prefer [Workload Identity Federation](../README.md#authenticate-with-workload-identity-federation-recommended) over creating a downloadable JSON key. Complete Step 1 below, skip Step 2, and follow the WIF workflow examples in the README.

## Manually configure the service account

### 1. Create a service account that the action will use to deploy to Hosting

1. Visit the [GCP Service Accounts page](https://console.cloud.google.com/iam-admin/serviceaccounts) and make sure the correct project (same name as your Firebase project) is selected in the top blue bar.
1. Click the "+ CREATE SERVICE ACCOUNT" button.
1. Give the service account a name, ID, and description (for example, `github-action-<my-repository-name>`).
1. At the "Grant this service account access to project" step, choose the following [roles](https://firebase.google.com/docs/projects/iam/roles-predefined-product) that the service account needs to deploy on your behalf:

   - **Firebase Authentication Admin** (Required to add preview URLs to Auth authorized domains)
     - `roles/firebaseauth.admin`
   - **Service Usage Consumer** (Required to add preview URLs to Auth authorized domains and to verify that the Hosting API is enabled before deploys, needed by `firebase-tools` 15.34.1+)
     - `roles/serviceusage.serviceUsageConsumer`
   - **Firebase Hosting Admin** (Required to deploy to Hosting and preview channels)
     - `roles/firebasehosting.admin`
   - **Cloud Run Viewer** (Required for projects that [use Hosting rewrites to Cloud Run or Cloud Functions](https://firebase.google.com/docs/hosting/serverless-overview))
     - `roles/run.viewer`
   - **API Keys Viewer** (Required for CLI deploys)
     - `roles/serviceusage.apiKeysViewer`
   - **Cloud Functions Developer** (Optional; required when previewing backends such as Web Frameworks and `pinTags`)
     - `roles/cloudfunctions.developer`

   The Firebase CLI maintains the canonical role list in [`src/init/features/hosting/github.ts`](https://github.com/firebase/firebase-tools/blob/main/src/init/features/hosting/github.ts) (role IDs defined in [`src/gcp/resourceManager.ts`](https://github.com/firebase/firebase-tools/blob/main/src/gcp/resourceManager.ts)).

1. Finish the service account creation flow.

### 2. Get that service account's key and add it to your repository as a secret

Skip this step if you use [Workload Identity Federation](../README.md#authenticate-with-workload-identity-federation-recommended) instead of a JSON key.

1. [Create and download](https://cloud.google.com/iam/docs/creating-managing-service-account-keys#creating_service_account_keys) the new service account's JSON key.
1. Add that JSON key [as a secret in your GitHub repository](https://docs.github.com/en/free-pro-team@latest/actions/reference/encrypted-secrets#creating-encrypted-secrets-for-a-repository). We recommend a name like `FIREBASE_SERVICE_ACCOUNT_<PROJECT_ID>` (example: `FIREBASE_SERVICE_ACCOUNT_MY_COOL_APP`).

### 3. Add a workflow yaml file to your repository

1. Add a workflow file using either the [Workload Identity Federation](../README.md#authenticate-with-workload-identity-federation-recommended) or [service account key](../README.md#deploy-to-a-new-preview-channel-for-every-pr) example in the README.
