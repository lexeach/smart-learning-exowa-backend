# Child Login Credentials UI Update

## Parent workflow
1. Sign in using the Parent account.
2. Open **Children** from the sidebar.
3. For a child without credentials, click **Create Login** in that child's row.
4. Enter a unique Child Login ID (4-40 characters: letters, numbers, dot, underscore, hyphen).
5. Enter an initial password (minimum 6 characters).
6. Keep **Allow this child to log in** checked and save.
7. Share the Login ID and initial password with the child securely.

## Existing account
- Click **Manage Login**.
- The existing Login ID and Active/Disabled state are displayed.
- The existing password is never displayed.
- Leave New Password blank to keep the current password.
- Enter a new password to reset it.
- Uncheck **Allow this child to log in** to disable access; check it to re-enable access.

## Security
- The backend returns Login ID and account status only; it never returns password/hash.
- Password hashing continues through the existing User model bcrypt save hook.
- Parent can manage only Child Profiles owned by that Parent.
- Login ID must be unique.

## Deployment
Deploy the backend and frontend together. No database reset is required. Existing Child Profiles remain in place; Parent creates credentials for each profile using the new button.
