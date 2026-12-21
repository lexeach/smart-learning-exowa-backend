# One-time Admin Password Reset via Render Deployment

This source includes `utils/seedAdminPassword.js`. It runs during backend startup
only when `RESET_ADMIN_PASSWORD=true`. It updates only the existing account
identified by `ADMIN_EMAIL`, and only if that account has `role: "admin"`.

## Steps

1. Push this updated backend source to the GitHub branch connected to Render.
2. In Render → Backend Service → Environment, set:
   - `RESET_ADMIN_PASSWORD` = `true`
   - `ADMIN_EMAIL` = `admin@exowa.com`
   - `ADMIN_PASSWORD` = a new strong password (10+ characters)
3. Save changes and let Render deploy/restart the service.
4. Open Render Logs. Wait for:
   `ONE-TIME ADMIN PASSWORD RESET SUCCESS: admin@exowa.com`
5. Immediately set `RESET_ADMIN_PASSWORD` to `false` (or delete that variable)
   in Render Environment and save. This triggers another deploy/restart.
6. Sign in on the frontend with `admin@exowa.com` and the new password.

## Safety

- The seed does not create an account if the email is missing.
- It stops if the matching account is not an admin.
- It updates only the password field; other user and learning data remain unchanged.
- Password hashing is performed by the existing User model bcrypt pre-save hook.
- Never put the password in source code, GitHub, screenshots, or chat.

This is deliberately a temporary deployment mechanism. Once login is confirmed,
remove the `seedAdminPassword` import, its startup call, and
`utils/seedAdminPassword.js`, then redeploy the normal backend.
