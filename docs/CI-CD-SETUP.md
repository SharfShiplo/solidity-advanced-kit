# CI/CD Setup Guide

## Overview

This repository includes a GitHub Actions workflow for automated testing, linting, and coverage reporting. The workflow is **disabled by default** but can be easily enabled.

## Current Status

✅ **CI/CD workflow is available but disabled**

The workflow file is located at `.github/workflows/test-and-lint.yml` and is currently commented out to prevent automatic execution.

## Why Disabled?

- **Fork-friendly**: Prevents forks from automatically running CI/CD (which may fail without proper setup)
- **Flexibility**: Allows you to enable CI/CD when ready
- **Cost control**: Prevents unnecessary GitHub Actions minutes usage

## How to Enable CI/CD

### Step 1: Uncomment the Workflow

1. Open `.github/workflows/test-and-lint.yml`
2. Remove the `#` comment characters from all lines
3. The file should start with `name: Test and Lint` (not `# name: Test and Lint`)

### Step 2: Commit and Push

```bash
git add .github/workflows/test-and-lint.yml
git commit -m "Enable CI/CD workflow"
git push
```

### Step 3: Verify

1. Go to your GitHub repository
2. Click on the "Actions" tab
3. You should see the workflow running on the next push or pull request

## What the Workflow Does

The CI/CD pipeline performs the following checks:

### 1. **Compilation**
- Compiles all Solidity contracts
- Verifies no compilation errors
- Command: `npm run compile`

### 2. **Linting**
- Runs Solhint on all contracts
- Checks code style and best practices
- Command: `npm run lint`

### 3. **Testing**
- Runs the complete test suite
- Verifies all tests pass
- Command: `npm test`

### 4. **Coverage**
- Generates test coverage report
- Enforces 90% coverage threshold
- Command: `npm run test:coverage`

### 5. **Coverage Upload** (Optional)
- Uploads coverage to Codecov (if configured)
- Provides coverage badges and reports

## Workflow Triggers

The workflow runs automatically on:

- **Push** to `main` or `develop` branches
- **Pull Requests** targeting `main` or `develop` branches

## Customization

### Change Coverage Threshold

Edit the `THRESHOLD` variable in the workflow:

```yaml
THRESHOLD=90  # Change to your desired percentage
```

### Add More Checks

You can add additional steps to the workflow:

```yaml
- name: Run custom check
  run: npm run custom-command
```

### Modify Triggers

Change when the workflow runs:

```yaml
on:
  push:
    branches: [ main, develop, feature/* ]  # Add more branches
  pull_request:
    branches: [ main ]
  schedule:
    - cron: '0 0 * * 0'  # Run weekly on Sunday
```

## Required Setup

### GitHub Actions

No additional setup required! GitHub Actions is enabled by default for all repositories.

### Optional: Codecov Integration

To enable coverage uploads:

1. Sign up at [codecov.io](https://codecov.io)
2. Add your repository
3. Get your Codecov token
4. Add it as a GitHub secret: `CODECOV_TOKEN`

The workflow will automatically use it if available.

## Troubleshooting

### Workflow Not Running

- Check that the workflow file is not commented out
- Verify the file is in `.github/workflows/` directory
- Ensure you're pushing to a branch that triggers the workflow

### Tests Failing

- Run tests locally first: `npm test`
- Check test output in GitHub Actions logs
- Ensure all dependencies are installed

### Coverage Below Threshold

- Increase test coverage
- Or lower the threshold in the workflow file
- Check coverage report: `npm run test:coverage`

## Manual Testing

Even with CI/CD disabled, you can run all checks locally:

```bash
# Compile contracts
npm run compile

# Run linter
npm run lint

# Run tests
npm test

# Generate coverage
npm run test:coverage
```

## Best Practices

1. **Enable CI/CD for main branches**: Always enable for production branches
2. **Keep it disabled for forks**: Prevents unnecessary runs
3. **Monitor coverage**: Keep coverage above 90%
4. **Fix linting issues**: Maintain code quality
5. **Review workflow logs**: Check for any warnings or errors

## Additional Resources

- [GitHub Actions Documentation](https://docs.github.com/en/actions)
- [Hardhat Testing Guide](https://hardhat.org/hardhat-runner/docs/guides/test-contracts)
- [Solhint Rules](https://protofire.github.io/solhint/docs/rules.html)

---

**Note**: This workflow is designed to be lightweight and fast. For more complex CI/CD needs, consider adding additional workflows for deployment, security scanning, or other checks.

