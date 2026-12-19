Core's secrets on staging (API keys, signing keys, the Gmail password) live in **AWS Secrets Manager**, as `octap-staging/<NAME>`. A running task keeps the value it started with, so a new value only takes effect once the services that read it restart. `infra/secret.sh` in the `octap-core` repository does both in one command: it saves the value, then restarts only the services whose task definition reads that secret, and waits until they're back.

```
infra/secret.sh set ENOKI_API_KEY
        │  value typed hidden, sent through a temp file only you can read, then deleted
        ▼
Secrets Manager: octap-staging/ENOKI_API_KEY  (new version)
        │  which services read it? (their current task definitions)
        ▼
ECS: force a new deployment of api (and worker, … if they read it too)
        │  new tasks start and read the new value
        ▼
"Live on: api"
```

The value never shows on screen, never goes on the command line and never lands in your shell history.

## What you need

| You need                                      | Where it comes from                                                                       |
| --------------------------------------------- | ----------------------------------------------------------------------------------------- |
| **AWS CLI v2**                                | <https://aws.amazon.com/cli/>                                                             |
| **Bash**                                      | Git Bash on Windows, or the terminal on macOS and Linux                                   |
| **An AWS login that may change staging**      | Ask whoever runs staging infra. Never use someone else's keys                             |
| **The `octap-core` repository**, on `dev`     | Run the commands from its root folder                                                     |
| **`openssl`**, only for `--random`            | Comes with Git Bash, macOS and most Linux systems                                         |

> Never paste a secret into a chat, a ticket, a PR, a file in a repository or a command line. If one leaks, set a new value with the script and tell the infra owner.

## 1. Sign in to AWS

```sh
aws login --profile octap-admin
```

The script uses the `octap-admin` profile in `ap-southeast-2`. For another profile, put `AWS_PROFILE=<your profile>` in front of each command, or run `export AWS_PROFILE=<your profile>` once.

## 2. Look before you change

```sh
infra/secret.sh list
```

This only reads. It shows every secret, whether it has a value (`set` or `EMPTY`) and which services read it:

```
ENOKI_API_KEY                            set    api
OTP_CODE_KEY                             set    api
SMTP_PASSWORD                            set    api worker
WALRUS_CONSOLE_API_KEY                   EMPTY
```

## 3. Set the value

Pick the line that fits:

```sh
infra/secret.sh set ENOKI_API_KEY          # from a provider: paste it (hidden)
infra/secret.sh set OTP_CODE_KEY --random  # a key you make: 32 random bytes
infra/secret.sh set NAME --file key.json   # the file's content, as it is
```

The script saves the value, then restarts the services that read it and waits:

```
ENOKI_API_KEY set.
Restarting api
Waiting for the new tasks (Ctrl+C is safe: the rollout continues)...
Live on: api
```

A Gmail App Password (`SMTP_PASSWORD`) is saved exactly as you type it, so leave out the spaces Google shows.

To restart again without changing anything: `infra/secret.sh restart NAME`.

## A secret no service reads yet

A task won't start if it names a secret with no value. So for a feature that is new on staging, give the secret its value **before** the services ask for it:

1. `infra/secret.sh set NAME --no-restart`.
2. Add `NAME` to `api_feature_secrets` (or `worker_feature_secrets`) in `infra/staging/terraform.tfvars`, and in the `TF_VAR_API_FEATURE_SECRETS` (or `TF_VAR_WORKER_FEATURE_SECRETS`) repository variable on GitHub, so the next apply from CI keeps it.
3. Run `terraform apply` in `infra/staging`, or ask the infra owner to. The tasks then start with the secret.

If you skip step 1, `set` still works, but tells you that no service reads the secret yet.

## Keys the script won't overwrite

Some keys encrypt data Core has already stored. A new value makes that data unreadable, so the script refuses to replace them while they have a value:

| Key                                         | What it protects                                     |
| ------------------------------------------- | ---------------------------------------------------- |
| `ORGANIZATION_IDENTITY_ENCRYPTION_KEY`      | Owners' CCCD numbers and eKYC files                  |
| `ORGANIZATION_IDENTITY_LOOKUP_KEY`          | Looking a CCCD number up; never changes once set     |
| `OUTBOUND_EMAIL_KEY`                        | Invitation emails still in the queue                 |
| `EVIDENCE_DRIVE_TOKEN_KEY`                  | Businesses' Google Drive connections                 |

Rotate these as `infra/README.md` says (the CCCD key has its own rotation steps). Add `--force` only if losing that data is fine, for example on a fresh environment.

`DATABASE_URL` is refused too: Terraform writes it. For a new database password, bump `db_password_version` and apply.

## Troubleshooting

| You see                                                   | Cause and fix                                                                                       |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `AWS login is not valid`                                  | Run `aws login --profile octap-admin` again (or with your own profile)                              |
| `octap-staging/NAME does not exist`                       | Terraform hasn't created that secret yet. The change that adds it must be applied first             |
| `No service reads NAME yet`                               | The value is saved. Add it to the feature secrets and apply ("A secret no service reads yet")       |
| `AccessDeniedException`                                   | Your AWS login can't change secrets or services. Ask the infra owner                                |
| Waiting takes a long time, or the wait fails              | A new task didn't turn healthy, often because the value is wrong. Check the service's logs in CloudWatch, under `/octap/staging/<service>`. Fix the value and run `set` again |
| Staging is stopped                                        | The value is saved and the restart does nothing. The services read it when staging starts again     |
