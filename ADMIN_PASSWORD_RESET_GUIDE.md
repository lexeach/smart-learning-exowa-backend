# One-time Admin Password Reset

This script updates the password of an existing admin account using the
`ADMIN_EMAIL` and `ADMIN_PASSWORD` environment variables already configured
for the backend. It does not create users, delete data, or expose an HTTP route.

## Before running

1. In Render, open the backend service → Environment.
2. Confirm `ADMIN_EMAIL` is the existing admin email (in this case,
   `admin@exowa.com`).
3. Set `ADMIN_PASSWORD` to a new strong password (at least 10 characters).
4. Save the environment changes. Never share the password in screenshots.

## Run once

Open the backend service's **Shell** in Render and run:

```bash
npm run admin:reset-password
```

On success, the script prints a confirmation containing the email only.
The password is saved using the User model's bcrypt pre-save hook. The script
only changes the password if the matching account exists and has role `admin`.
If either check fails, it stops without changing any user.

## After running

1. Sign in on the Netlify site using `ADMIN_EMAIL` and the new `ADMIN_PASSWORD`.
2. After confirming login, remove `scripts/resetAdminPassword.js` and the
   `admin:reset-password` entry from `package.json`, then redeploy the backend.

Do not paste passwords into chat, GitHub, logs, or screenshots.
