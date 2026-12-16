# LoopSpace

LoopSpace is an original mini social media application developed for the CodeAlpha Full Stack Development internship.

## Features

- Account registration, sign-in and sign-out
- Home feed and following feed
- Text, photo or video posts
- Likes, comments and deletion of one's own posts
- Discover people, view profiles, and follow/unfollow members
- Editable profile, biography and profile picture
- SQLite storage for users, posts, comments, followers and likes

## Technology

HTML, CSS, JavaScript, Node.js, Express.js, SQLite (Node's built-in `node:sqlite`), bcryptjs, express-session, dotenv and Multer.

## Local setup

1. Install Node.js with the built-in SQLite module.
2. Open the project folder in VS Code.
3. Run `npm install` (or, for a new folder without package.json, run `npm init -y`, then `npm install express bcryptjs express-session dotenv multer`).
4. Run `node server.js`.
5. Visit `http://localhost:3001`.

The application creates its database and uploads folders automatically. Upgrading from the earlier text-only version adds new columns without replacing existing records.

## Uploads

Photos and profile pictures: JPEG, PNG or WebP, up to 8 MB. Videos: MP4 or WebM, up to 30 MB. One media attachment per post. Video playback depends on the browser supporting the file's codecs. Files are stored on the local server.

Do not commit your real database, uploaded media, node_modules or .env file. The included .gitignore excludes them.

This is a local educational demonstration, not a production-ready service. Production use would require durable session storage, rate limiting, HTTPS, stronger upload validation and storage controls.
