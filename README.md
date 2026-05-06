# Daikin Controller — Netlify Deploy Guide

## What you need (all free)
- GitHub account → github.com
- Netlify account → netlify.com
- Your Sensibo API key → home.sensibo.com → API Keys

---

## Step 1 — Put the files on GitHub

1. Go to **github.com** and sign in
2. Click the **+** button (top right) → **New repository**
3. Name it `daikin-controller`, leave everything else default, click **Create repository**
4. On the next page, click **uploading an existing file**
5. Drag and drop ALL the files from this folder into the upload area
   - Make sure to include the `netlify/` folder and `netlify.toml`
6. Click **Commit changes**

---

## Step 2 — Deploy on Netlify

1. Go to **netlify.com** and sign in (or sign up — it's free)
2. Click **Add new site** → **Import an existing project**
3. Click **GitHub** and authorise Netlify to access your GitHub
4. Select your `daikin-controller` repository
5. Build settings will be auto-detected. Confirm:
   - Build command: `npm run build`
   - Publish directory: `build`
6. Click **Deploy site**
7. Wait ~2 minutes for the build to complete
8. Netlify gives you a URL like `https://your-app.netlify.app`

---

## Step 3 — Use the app

1. Open your Netlify URL in any browser
2. Paste your Sensibo API key and click Connect
3. Your Daikin heat pump is now controllable from anywhere!

The URL works on your phone, laptop, tablet — anywhere with a browser.

---

## Updating the app

If you want to make changes later, just update the files on GitHub and Netlify will automatically redeploy within ~1 minute.

---

## Troubleshooting

- **"No devices found"** — Make sure your Sensibo is paired in the Sensibo app first
- **Build fails** — Check that all files were uploaded including `netlify.toml`
- **Can't connect** — Double-check your API key at home.sensibo.com → API Keys
