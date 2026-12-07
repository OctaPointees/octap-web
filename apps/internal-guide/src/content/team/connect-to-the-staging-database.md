The staging Postgres (AWS RDS) has **no public address**, and nothing is open to the internet. You still can open it in DBeaver or pgAdmin from your own laptop, through an **SSM tunnel**: AWS Systems Manager forwards a port on your machine (`localhost:15432`) to the database, through a small host inside AWS (`octap-staging-db-tunnel`).

```
DBeaver ──► localhost:15432 ──► session-manager-plugin (your laptop)
                                    │  HTTPS (443, outbound only)
                                    ▼
                         AWS Systems Manager (SSM)
                                    │
                                    ▼
                SSM agent on the tunnel host (EC2, inside the VPC)
                                    │  TCP 5432 (private network)
                                    ▼
                       RDS Postgres (no public address)
```

There's no SSH key and no open port. Your laptop only makes an outbound HTTPS call. AWS checks your **AWS login** before it opens the tunnel, then Postgres checks your **database login**. It works from any network that allows outbound HTTPS, on Windows, macOS or Linux.

## What you need

| You need                                                       | Where it comes from                                                                                                    |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| **AWS CLI v2**                                                 | <https://aws.amazon.com/cli/>                                                                                          |
| **Session Manager plugin**                                     | <https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager-working-with-install-plugin.html>        |
| **DBeaver or pgAdmin**                                         | Any recent version                                                                                                     |
| **Your own AWS login** (access key) that may open the tunnel   | Ask whoever runs staging infra. Never use someone else's keys                                                          |
| **Your own database login** (user and password)                | Ask whoever runs staging infra, privately                                                                              |
| **The database address** (the RDS endpoint)                    | `infra/CONNECTION_GUIDE.md` in the `octap-core` repository, or ask whoever runs staging infra                          |

> Never paste a password, an access key or a connection string into a chat, a ticket, a PR or a file in a repository. If one leaks, tell the infra owner so it can be changed.

## 1. Set up your AWS login (once)

```sh
aws configure --profile octap-db
# AWS Access Key ID:     <your key>
# AWS Secret Access Key: <your secret>
# Default region name:   ap-southeast-2
# Default output format: json
```

Check it: `aws sts get-caller-identity --profile octap-db` prints your user.

## 2. Open the tunnel

Find the tunnel host by its name, then forward the port. Replace `<database address>` with the RDS endpoint. **Leave this window open** while you use the database.

**Git Bash, macOS or Linux:**

```sh
ID=$(aws ec2 describe-instances --profile octap-db --region ap-southeast-2 \
  --filters Name=tag:Name,Values=octap-staging-db-tunnel Name=instance-state-name,Values=running \
  --query 'Reservations[0].Instances[0].InstanceId' --output text)

aws ssm start-session --profile octap-db --region ap-southeast-2 --target "$ID" \
  --document-name AWS-StartPortForwardingSessionToRemoteHost \
  --parameters host=<database address>,portNumber=5432,localPortNumber=15432
```

**PowerShell:**

```powershell
$ID = aws ec2 describe-instances --profile octap-db --region ap-southeast-2 --filters Name=tag:Name,Values=octap-staging-db-tunnel Name=instance-state-name,Values=running --query 'Reservations[0].Instances[0].InstanceId' --output text
aws ssm start-session --profile octap-db --region ap-southeast-2 --target $ID --document-name AWS-StartPortForwardingSessionToRemoteHost --parameters host=<database address>,portNumber=5432,localPortNumber=15432
```

It's ready when it prints:

```
Port 15432 opened for sessionId ...
Waiting for connections...
```

## 3. Connect DBeaver

**Database → New Database Connection → PostgreSQL**, then on the **Main** tab:

| Field               | Value                              |
| ------------------- | ---------------------------------- |
| Connect by          | Host                               |
| Host                | `localhost` (not the RDS address)  |
| Port                | `15432`                            |
| Database            | `octap` (not `postgres`)           |
| Authentication      | Username/password                  |
| Username / Password | your own database login            |

Then open **SSH, SSL, …** → **SSL**, tick **Use SSL** and set SSL mode to `require`.

Click **Test Connection** (the first time, DBeaver may offer to download the PostgreSQL driver). The connection shows as `localhost:15432` in the navigator, with a green tick once it's open. Core's tables are in the `public` schema.

**pgAdmin:** Register → Server. On the Connection tab: host `localhost`, port `15432`, maintenance database `octap`, your username and password. On the Parameters tab: SSL mode `require`.

## 4. Close the tunnel

Press **Ctrl+C** in the tunnel's window when you're done. DBeaver then can't reach the database until you open the tunnel again (step 2). You don't have to redo step 1 or step 3.

## Be careful

This is the shared staging database: the API, the workers and every teammate use it. Read freely, but don't change data by hand. A fix to data goes through a migration or an operator script, so it's reviewed and repeatable.

## Troubleshooting

| You see                                        | Cause and fix                                                                                         |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `TargetNotConnected`, or `$ID` is `None`       | The tunnel host is off (it's only on when needed). Ask the infra owner to turn it on                  |
| `SessionManagerPlugin is not found`            | Install the Session Manager plugin, then open a new terminal                                          |
| `AccessDeniedException` on `StartSession`      | Your AWS login isn't allowed to open the tunnel. Ask the infra owner                                  |
| `InvalidClientTokenId` / `ExpiredToken`        | Your AWS keys are wrong or expired. Run `aws configure --profile octap-db` again                      |
| `Port 15432 already in use`                    | Another tunnel is open. Close it, or use another `localPortNumber` and the same port in DBeaver       |
| DBeaver: `Connection refused`                  | The tunnel isn't running. Check that its window says `Waiting for connections...`                     |
| DBeaver: `password authentication failed`      | Wrong user, password or database. The database is `octap`                                             |
| DBeaver: `no pg_hba.conf entry ... no encryption` | SSL is off. Tick Use SSL, with mode `require`                                                      |

Giving a teammate access (the IAM policy, their own database login) is in `infra/CONNECTION_GUIDE.md` in the `octap-core` repository.
