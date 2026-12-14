# Security

## Reporting a problem

**Please do not open a public issue for a security problem.**

Open the repository's **Security** tab and choose **Report a vulnerability**. Only the maintainer can see the report. Say what is affected, how to reproduce it and what could happen.

There is no release yet. After the first one, fixes go into the latest release only.

## What matters most here

- **Private work staying private.** The garden shows public activity only. Anything that makes the name, title or link of a private repository reach the published data is a security problem.
- **Tokens.** The collector uses a GitHub token inside a workflow. It must never appear in the data, the page or the logs.
- **Text from other people.** Titles and names come from GitHub and can contain anything. They are always shown as plain text, never as HTML.
- **The workflows and dependencies** that build and publish the garden.
