# Contributing

## Local development

Use Node.js 24 and run commands from the repository root:

```sh
npm ci
npm run dev
```

The [basic example](./examples/basic) is a private npm workspace. Its dev
server picks up edits to both the example and the library source without a
separate library build.

To try the example against this checkout's compiled library instead:

```sh
npm run build:example
npm run preview
```

Preview serves the existing build locally; it is not a deployment step.

## Tests

| Command | What it checks |
| --- | --- |
| `npm run test:unit` | Builds the library and runs the Node tests for numerical helpers and plot rendering. No browser required. |
| `npm run test:package` | Builds the library, checks the npm tarball contents, and runs a real consumer in Chromium. |
| `npm test` | Type-checks the library and example, then runs both test suites. Use this before a release. |

Before running the package tests or the full suite for the first time, install
Chromium with `npx playwright install chromium`.

Package verification copies the example's HTML and source into a temporary
directory outside the repository. It installs the tarball there, type-checks
and builds the consumer without workspace aliases, and tests scrolling,
pinning, navigation, mobile layout, reduced motion, and equations and fonts.
The temporary consumer is removed afterward; the tested tarball remains in
`.artifacts/` for the release workflow.

After publication, `npm run test:package -- --published` runs the same consumer
checks against the exact manifest version installed from the configured registry.

## Releases

CI checks pull requests and `main`. Publishing is a separate, manually invoked
[workflow](./.github/workflows/publish.yml), restricted to a version tag matching
the package manifest. It rebuilds and tests the tarball before publishing.
Release jobs do not use dependency caches.

Registry metadata may lag behind a successful publish. Verification retries
briefly; if it still fails, investigate without republishing the version.
Run the workflow on `main` with `verify_only` enabled to repeat validation and
check the manifest version on npm without publishing.

### One-time bootstrap

1. As npm user `amitport`, enable 2FA and create a short-lived granular token
   with permission to create/publish packages under `@amitport`, and 2FA bypass
   for this one automated publication.
2. Save it as repository Actions secret `NPM_BOOTSTRAP_TOKEN`. Never put it in
   source, issues, command arguments, or chat.
3. Create and push the matching version tag. Run **Publish to npm** on that tag
   with `bootstrap` enabled.
4. Verify the package, then revoke the token and remove the GitHub secret.
5. In npm package settings, configure a GitHub Actions trusted publisher:
   user **amitport**, repository **react-scrollytelling**, workflow
   **publish.yml**, no environment. Allow direct `npm publish`.

### Subsequent releases

Update the package version and lockfile, commit, and tag. The example links to
the checkout, so its dependency does not need a version bump:

```sh
npm version patch
git push origin main --follow-tags
gh workflow run publish.yml --ref v0.1.1
```

Use the actual new version in place of `v0.1.1`. Leave `bootstrap` disabled.
Trusted publishing uses GitHub OIDC, so no persistent npm token is needed.
Verify registry metadata and installation before marking a release complete.
Review [npm trusted-publisher documentation](https://docs.npmjs.com/trusted-publishers/)
for current account and CLI requirements.
