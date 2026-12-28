# AWS Deployment Guide

Complete step-by-step guide for deploying **Sarkari Yojana Sahayak (v2.0)** to **AWS**.

Because the Express server in [src/app.js](../src/app.js) serves both the static frontend (`public/`) and the JSON API (`/api/*`) from a single Node.js process, you only need **one compute service** plus **MongoDB**. You do **not** need separate frontend hosting (such as AWS Amplify or S3 website hosting).

---

## Architecture Overview

```mermaid
flowchart LR
  User["Users (HTTPS)"] --> AppRunner["AWS App Runner (Node.js 22, Port 3000)"]
  AppRunner -->|"TLS + SRV"| Atlas[("MongoDB Atlas (Data + Sessions)")]
  Secrets["SSM Parameter Store / Secrets Manager"] -.->|"Injected at runtime"| AppRunner
  AppRunner -.->|"stdout / stderr"| CW["Amazon CloudWatch Logs"]
  AppRunner -.->|"Optional HTTPS"| Gemini["Google Gemini API"]
  User -.->|"Optional OAuth Popup"| Firebase["Firebase Auth"]
```

### Services Used

| Layer | Service | Why It Fits This Codebase |
|---|---|---|
| **Compute (Primary)** | **AWS App Runner** (`nodejs22`) | Managed HTTPS, zero OS patching, GitHub auto-deploy, native `/api/health` checks, and satisfies `package.json` (`node >=20.19.0`). |
| **Database & Sessions** | **MongoDB Atlas** (`M0` Free for demo, `M10+` for production) | Compatible with Mongoose 9 and `connect-mongo` 6; far lower cost and simpler setup than Amazon DocumentDB. |
| **Secrets** | **AWS SSM Parameter Store** (`SecureString`) or **Secrets Manager** | Keeps `MONGODB_URI`, `SESSION_SECRET`, and `AI_API_KEY` out of GitHub. |
| **Monitoring** | **Amazon CloudWatch Logs** | Built into App Runner; captures structured logs without exposing request bodies or keys. |
| **Optional Services** | **Route 53**, **S3 + CloudFront**, **ElastiCache (Redis)** | Custom domain (Route 53), custom image hosting (S3), and multi-instance rate/quota sharing (Redis). |

> [!NOTE]
> **About media storage:** Admin image settings in [src/routes/admin.js](../src/routes/admin.js) store image **URLs** in MongoDB rather than writing uploaded files to disk, and built-in images live in `public/img/categories/`. **S3 + CloudFront is optional** unless you want to upload and host your own custom banner images.

---

## Pre-Deployment Checklist

Before starting AWS setup, confirm the following on your local machine:

1. **Code is pushed to a GitHub repository** (do **not** commit `.env`; check `.gitignore` includes `.env`).
2. **Unit tests pass locally:**
   ```bash
   npm test
   ```
3. **Generate a strong `SESSION_SECRET` (minimum 32 characters):**
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   [src/config.js](../src/config.js) intentionally throws an error on startup if `NODE_ENV=production` and `MONGODB_URI` is missing or `SESSION_SECRET` is shorter than 32 characters.

---

## Step 1: Set Up MongoDB Atlas

1. Sign in to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) and create a cluster (select **`ap-south-1` Mumbai** if your users are in India; `M0` Free Tier works for showcase/testing).
2. Under **Database Access**, create a database user with a strong auto-generated password and **Read and write to any database** (or scoped to `sarkari_yojana`).
3. Under **Network Access**:
   - Standard App Runner deployments do not use a fixed outbound IP by default, so add `0.0.0.0/0` protected by a strong DB password and TLS.
   - *(Optional for strict enterprise isolation)* Configure an App Runner **VPC Connector** routed through a **NAT Gateway** with an Elastic IP, and allowlist only that Elastic IP in Atlas.
4. Click **Connect → Drivers** and copy your SRV URI:
   ```text
   mongodb+srv://<username>:<password>@<cluster>.mongodb.net/sarkari_yojana?retryWrites=true&w=majority
   ```
   *(Make sure to include the database name `/sarkari_yojana` in the path and URL-encode any special characters in the password.)*

---

## Step 2: Store Secrets in AWS (Recommended)

In the **same AWS region** where you will create App Runner (e.g., `ap-south-1`):

1. Open **AWS Systems Manager → Parameter Store** (standard parameters are free) or **AWS Secrets Manager**.
2. Create `SecureString` parameters for your sensitive values:
   - `/sarkari-yojana/prod/MONGODB_URI` → your MongoDB Atlas SRV string
   - `/sarkari-yojana/prod/SESSION_SECRET` → the 64-char hex string generated earlier
   - `/sarkari-yojana/prod/AI_API_KEY` *(optional)* → your Gemini API key
3. Create (or update) an **IAM Instance Role** for App Runner (`AppRunnerInstanceRole`) with permission to read those parameters/secrets (`ssm:GetParameters` / `secretsmanager:GetSecretValue` and `kms:Decrypt` if using a custom KMS key).

---

## Step 3: Deploy on AWS App Runner

Open **AWS App Runner** in `ap-south-1` → **Create service**.

### Source & Deployment
1. **Repository type:** Source code repository → connect your **GitHub** account, select your repository, and choose branch `main`.
2. **Deployment trigger:** Automatic (redeploys on every push to `main`) or Manual.

### Build & Service Configuration

You can configure App Runner in two ways:

#### Option A: Configure in AWS Console (Easiest for first deploy)
Select **Configure all settings here** and enter:

| Setting | Value |
|---|---|
| **Runtime** | `Node.js 22` (`nodejs22`) |
| **Build command** | `npm ci --omit=dev` |
| **Start command** | `npm start` |
| **Port** | `3000` |
| **Virtual CPU / Memory** | `0.5 vCPU` / `1 GB` (or `1 vCPU` / `2 GB`) |

Under **Environment variables**, add:

| Name | Source / Value | Required |
|---|---|---|
| `NODE_ENV` | Plaintext: `production` | **Yes** |
| `MONGODB_URI` | Reference SSM/Secrets Manager (or paste safely) | **Yes** |
| `SESSION_SECRET` | Reference SSM/Secrets Manager (32+ chars) | **Yes** |
| `AI_PROVIDER` | Plaintext: `gemini` (leave omitted for template mode) | No |
| `AI_API_KEY` | Reference SSM/Secrets Manager (if `AI_PROVIDER=gemini`) | No |
| `AI_MODEL` | Plaintext: e.g. `gemini-2.5-flash` (if `AI_PROVIDER=gemini`) | No |
| `FIREBASE_API_KEY` | Plaintext Firebase Web API key | No |
| `FIREBASE_AUTH_DOMAIN` | Plaintext: `<project-id>.firebaseapp.com` | No |
| `FIREBASE_PROJECT_ID` | Plaintext Firebase project ID | No |

> [!CAUTION]
> **Do NOT add `PORT` under Environment Variables in App Runner.** `PORT` is a reserved variable name in App Runner—defining `PORT` manually under environment variables causes a validation error. Setting **Port = `3000`** (or `network.port: 3000` in `apprunner.yaml`) injects `PORT=3000` automatically.

#### Option B: Use Repository Config File (`apprunner.yaml`)
This repo includes [apprunner.yaml](../apprunner.yaml) at the root (`runtime: nodejs22`, `npm ci --omit=dev`, `npm start`, `network.port: 3000`, `NODE_ENV: "production"`).
- Select **Use a configuration file** in App Runner.
- Add your `secrets:` ARNs in `apprunner.yaml` under `run.secrets` (or manage them in the App Runner Console **Configuration** tab) and ensure the App Runner **Instance Role** has IAM read access to them.

### Health Check & Scaling
1. **Health check protocol:** `HTTP`
2. **Health check path:** `/api/health`
   *(Returns HTTP `200` with `{"status":"ok","db":"connected",...}` when MongoDB is connected, or `503` if disconnected.)*
3. **Auto scaling:** Set **Max size = `1`** instance initially (see [Scaling & Redis Note](#scaling--redis-note)).
4. **Security → Instance role:** Attach the IAM role created in Step 2 (if referencing Secrets Manager / SSM).
5. Click **Create & deploy**.

---

## Step 4: One-Time Post-Deploy Database Setup

Once your App Runner service status is **Running**, populate the 25 schemes and create your admin account against the production Atlas database from your local machine:

**Windows PowerShell:**
```powershell
$env:MONGODB_URI="<your-atlas-srv-uri>"
npm run seed
npm run create-admin -- you@example.com "Your Name"
Remove-Item Env:MONGODB_URI
```

**macOS / Linux (Bash):**
```bash
MONGODB_URI="<your-atlas-srv-uri>" npm run seed
MONGODB_URI="<your-atlas-srv-uri>" npm run create-admin -- you@example.com "Your Name"
```

---

## Step 5: Optional Post-Deploy Integrations

1. **Firebase Auth (if enabled):**
   - Go to **Firebase Console → Authentication → Settings → Authorized domains**.
   - Add your live App Runner domain (e.g., `xyz.ap-south-1.awsapprunner.com`) and any custom domain.
2. **Custom Domain (Optional):**
   - In App Runner → **Custom domains** → **Link domain**, enter your domain (e.g., `yojanasahayak.example.com`), and add the CNAME verification & routing records in **Amazon Route 53** (or your DNS provider). AWS provisions the TLS certificate automatically.
3. **Operator Metadata (Optional):**
   - Update `website` in [public/js/config.js](../public/js/config.js) with your live URL and push to redeploy.

---

## Step 6: Verification Checklist

Run these checks after deployment:

1. **Health Endpoint:**
   ```bash
   curl -i https://<your-apprunner-domain>/api/health
   ```
   Confirm HTTP `200` and JSON body `"status":"ok","db":"connected"`.
2. **Security Headers:**
   Confirm `content-security-policy` is present and `x-powered-by` is absent in the response headers.
3. **Functional Smoke Test in Browser:**
   - Open `https://<your-apprunner-domain>` and confirm schemes load on `/schemes.html`.
   - Register/log in and confirm session persistence across page reloads (verifies `sys.sid` secure cookie + MongoDB session store + `trust proxy`).
   - Run an eligibility check and test the chatbot.
   - Sign in at `/login.html` with your CLI-created admin account and open `/admin.html`.
4. **Monitoring:**
   - Verify logs appear in **App Runner → Logs** / **CloudWatch Logs**.
   - Create a CloudWatch alarm on App Runner `5xxStatusResponses` or health check failures.

---

## Alternative: Amazon EC2 (AWS Free Tier Friendly)

If you prefer fixed Free-Tier compute (`t2.micro` / `t3.micro` Ubuntu 24.04) instead of App Runner:

1. **Install Node.js 22 & PM2** on the EC2 instance:
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
   sudo apt-get install -y nodejs nginx certbot python3-certbot-nginx
   sudo npm install -g pm2
   ```
2. **Clone repo, install & configure `.env`** (`NODE_ENV=production`, `PORT=3000`, `MONGODB_URI`, `SESSION_SECRET`).
3. **Start with PM2:**
   ```bash
   npm ci --omit=dev
   npm run seed
   npm run create-admin -- you@example.com "Your Name"
   pm2 start src/server.js --name sarkari-yojana
   pm2 save && pm2 startup
   ```
4. **Configure Nginx reverse proxy + HTTPS (Mandatory):**
   [src/db.js](../src/db.js) sets `cookie.secure = true` when `NODE_ENV=production`, and [src/app.js](../src/app.js) sets `trust proxy = 1`. **HTTPS is required** or browser login cookies will not be saved.
   ```nginx
   server {
       server_name your-domain.com;
       location / {
           proxy_pass http://127.0.0.1:3000;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }
   }
   ```
   Then run `sudo certbot --nginx -d your-domain.com` and verify ports `80` and `443` are open in the EC2 Security Group (keep port `3000` closed publicly).

---

## Scaling & Troubleshooting

### Scaling & Redis Note
`express-rate-limit` ([src/middleware.js](../src/middleware.js)) and `DailyQuota` ([src/services/ai.js](../src/services/ai.js)) use **in-memory stores**. This works cleanly on **1 instance**. Before raising max instances above `1`, back both with **Amazon ElastiCache (Redis)**.

### Common Issues

| Symptom | Likely Cause & Fix |
|---|---|
| App fails immediately on boot | Check CloudWatch logs: `NODE_ENV=production` requires `MONGODB_URI` and a `SESSION_SECRET` of **32+ characters**. |
| `PORT` validation error in App Runner | Remove `PORT` from environment variables; set it only via App Runner **Port = `3000`** (`network.port` in `apprunner.yaml`). |
| `/api/health` returns `503` | App Runner cannot reach MongoDB Atlas. Check Atlas **Network Access** (`0.0.0.0/0` or VPC NAT IP) and verify DB credentials/URL encoding. |
| Login succeeds, but next page shows logged out | Accessing the app over plain `http://` in `NODE_ENV=production`, or missing `X-Forwarded-Proto https` on Nginx/ALB. Always serve via HTTPS. |
| Google Sign-In popup fails | Add your AWS domain under **Firebase Console → Authentication → Settings → Authorized domains**. |
