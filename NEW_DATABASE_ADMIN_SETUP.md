# New MongoDB + First Admin Setup

1. Copy `.env.example` to `.env` in this backend folder.
2. Set `MONGO_URI` to the NEW database. Include a database name in the URI, e.g. `exowa_school_new`. MongoDB creates the database and collections when the first documents/indexes are written; there is no separate database file on MongoDB Atlas.
3. Change `JWT_SECRET` to a long random secret.
4. Change `ADMIN_PASSWORD` to a strong password of at least 10 characters. Keep `.env` private and never commit it.
5. Run `npm install`, then `npm start`.
6. On startup the backend connects to MongoDB, creates the default admin if the configured email does not already exist, and then starts listening. Restarting is safe and does not create duplicate admin accounts.

Default admin email (unless changed in `.env`): `admin@exowa.local`.
Admin password: the exact value of `ADMIN_PASSWORD` in `.env`.
Login API: `POST /api/users/login` with `{ "email": "...", "password": "..." }`.

The User model hashes the password before saving. The seeder does not store plaintext passwords. Existing database records are not deleted or reset.
