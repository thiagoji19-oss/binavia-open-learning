# Security policy

The Protocol Preview uses local documents and synthetic data. Keep learner records, backups, credentials and real vulnerability details out of public issues and pull requests.

## Report privately

On the published repository, use **Security → Advisories → Report a vulnerability** once GitHub private vulnerability reporting is active. Include the affected version, impact and a minimal synthetic reproduction. If the private form is unavailable, use a private contact confirmed by the maintainer.

## Activate and verify at repository opening

1. After the maintainer authorizes the destination and opening, designate a triager and confirm a private fallback contact. GitHub documents private vulnerability reporting for public repositories.
2. As an administrator, open **Settings → Security and quality → Advanced Security**, and enable **Private vulnerability reporting**.
3. From a non-admin account, verify that **Security → Advisories → Report a vulnerability** opens a private form. Confirm that the designated triager has security notifications enabled. Use a synthetic report only if an end-to-end submission is authorized.
4. Record the repository URL, verifier, date and notification check. Keep the private fallback available until verification succeeds. [GitHub configuration instructions](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository).
