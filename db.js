const { DatabaseSync } = require("node:sqlite");
const path = require("path");
const fs = require("fs");

const databaseFolder = path.join(__dirname, "database");
fs.mkdirSync(databaseFolder, { recursive: true });
const db = new DatabaseSync(path.join(databaseFolder, "loopspace.db"));
db.exec("PRAGMA foreign_keys = ON");

db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        username TEXT COLLATE NOCASE UNIQUE NOT NULL,
        email TEXT COLLATE NOCASE UNIQUE NOT NULL,
        password TEXT NOT NULL,
        bio TEXT DEFAULT '',
        avatar TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS posts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        content TEXT NOT NULL,
        media_url TEXT DEFAULT '',
        media_type TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        post_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        content TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS likes (
        user_id INTEGER NOT NULL,
        post_id INTEGER NOT NULL,
        PRIMARY KEY (user_id, post_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS followers (
        follower_id INTEGER NOT NULL,
        following_id INTEGER NOT NULL,
        PRIMARY KEY (follower_id, following_id),
        CHECK (follower_id != following_id),
        FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE
    );
`);

// Add new media columns to an existing database without deleting any rows.
db.exec("BEGIN");
try {
    const usersColumns = db.prepare("PRAGMA table_info(users)").all();
    if (!usersColumns.some(column => column.name === "avatar")) {
        db.exec("ALTER TABLE users ADD COLUMN avatar TEXT DEFAULT ''");
    }

    const postsColumns = db.prepare("PRAGMA table_info(posts)").all();
    if (!postsColumns.some(column => column.name === "media_url")) {
        db.exec("ALTER TABLE posts ADD COLUMN media_url TEXT DEFAULT ''");
    }
    if (!postsColumns.some(column => column.name === "media_type")) {
        db.exec("ALTER TABLE posts ADD COLUMN media_type TEXT DEFAULT ''");
    }
    db.exec("COMMIT");
} catch (error) {
    db.exec("ROLLBACK");
    throw error;
}

console.log("LoopSpace database connected successfully!");
console.log("All 5 database tables and media columns are ready!");

module.exports = db;
