require('./env-loader').loadEnv();

const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { getDataDir } = require('./runtime-paths');
const { isMd5Hash, normalizePasswordForStorage } = require('./utils/password');

const dataDir = getDataDir();

const dbPath = process.env.SQLITE_PATH || path.join(dataDir, 'app.db');
const db = new DatabaseSync(dbPath);

console.log(`SQLite database ready: ${dbPath}`);

db.exec('PRAGMA foreign_keys = ON');

function normalizeArgs(params, callback) {
  if (typeof params === 'function') {
    return { params: [], callback: params };
  }

  return {
    params: Array.isArray(params) ? params : [],
    callback,
  };
}

function isSelect(sql) {
  return /^\s*select/i.test(sql) || /^\s*pragma/i.test(sql);
}

function queryInternal(sql, params = []) {
  const statement = db.prepare(sql);

  if (isSelect(sql)) {
    return statement.all(...params);
  }

  const result = statement.run(...params);
  return {
    insertId: Number(result.lastInsertRowid || 0),
    affectedRows: Number(result.changes || 0),
    changes: Number(result.changes || 0),
  };
}

async function queryAsync(sql, params = []) {
  return queryInternal(sql, params);
}

async function ensureColumn(tableName, columnName, alterSql) {
  const columns = await queryAsync(`PRAGMA table_info(${tableName})`);
  const exists = columns.some((column) => column.name === columnName);

  if (!exists) {
    await queryAsync(alterSql);
  }
}

async function migrateUserPasswordsToMd5() {
  const users = await queryAsync('SELECT id, password FROM users');

  for (const user of users) {
    if (!isMd5Hash(user.password)) {
      await queryAsync(
        'UPDATE users SET password = ? WHERE id = ?',
        [normalizePasswordForStorage(user.password), user.id]
      );
    }
  }
}

async function initializeDatabase() {
  await queryAsync(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      email TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await queryAsync(`
    CREATE TABLE IF NOT EXISTS works (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      image_url TEXT,
      video_url TEXT,
      media_type TEXT NOT NULL DEFAULT 'image',
      tags TEXT DEFAULT '[]',
      prompt TEXT NOT NULL,
      author INTEGER NOT NULL,
      is_public INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      likes INTEGER NOT NULL DEFAULT 0,
      views INTEGER NOT NULL DEFAULT 0,
      downloads INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY(author) REFERENCES users(id)
    )
  `);

  await queryAsync(`
    CREATE TABLE IF NOT EXISTS ai_chat_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      conversation_id TEXT,
      question TEXT,
      answer TEXT,
      content TEXT,
      role TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);

  await queryAsync(`
    CREATE TABLE IF NOT EXISTS keywords_stats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      keyword TEXT NOT NULL UNIQUE,
      usage_count INTEGER NOT NULL DEFAULT 0
    )
  `);

  await queryAsync(`
    CREATE TABLE IF NOT EXISTS work_views (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      work_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(work_id) REFERENCES works(id),
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);

  await queryAsync(`
    CREATE TABLE IF NOT EXISTS short_drama_projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      source_type TEXT NOT NULL DEFAULT 'original',
      synopsis TEXT,
      style TEXT,
      target_episode_count INTEGER NOT NULL DEFAULT 3,
      episode_duration INTEGER NOT NULL DEFAULT 60,
      video_ratio TEXT NOT NULL DEFAULT '9:16',
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    )
  `);

  await queryAsync(`
    CREATE TABLE IF NOT EXISTS short_drama_chapters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      chapter_order INTEGER NOT NULL DEFAULT 1,
      title TEXT,
      content TEXT NOT NULL,
      event_summary TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(project_id) REFERENCES short_drama_projects(id) ON DELETE CASCADE
    )
  `);

  await queryAsync(`
    CREATE TABLE IF NOT EXISTS short_drama_outputs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      stage TEXT NOT NULL,
      content TEXT NOT NULL,
      meta_json TEXT DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(project_id, stage),
      FOREIGN KEY(project_id) REFERENCES short_drama_projects(id) ON DELETE CASCADE
    )
  `);

  await queryAsync(`
    CREATE TABLE IF NOT EXISTS short_drama_assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      description TEXT,
      prompt TEXT,
      image_url TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(project_id) REFERENCES short_drama_projects(id) ON DELETE CASCADE
    )
  `);

  await queryAsync(`
    CREATE TABLE IF NOT EXISTS short_drama_storyboards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      episode_no INTEGER NOT NULL DEFAULT 1,
      shot_no INTEGER NOT NULL DEFAULT 1,
      scene TEXT,
      action TEXT,
      dialogue TEXT,
      camera TEXT,
      image_prompt TEXT,
      video_prompt TEXT,
      image_url TEXT,
      video_url TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(project_id) REFERENCES short_drama_projects(id) ON DELETE CASCADE
    )
  `);

  await ensureColumn('users', 'email', 'ALTER TABLE users ADD COLUMN email TEXT');
  await ensureColumn('users', 'created_at', 'ALTER TABLE users ADD COLUMN created_at TEXT');
  await ensureColumn('works', 'description', 'ALTER TABLE works ADD COLUMN description TEXT');
  await ensureColumn('works', 'image_url', 'ALTER TABLE works ADD COLUMN image_url TEXT');
  await ensureColumn('works', 'video_url', 'ALTER TABLE works ADD COLUMN video_url TEXT');
  await ensureColumn('works', 'media_type', "ALTER TABLE works ADD COLUMN media_type TEXT DEFAULT 'image'");
  await ensureColumn('works', 'updated_at', 'ALTER TABLE works ADD COLUMN updated_at TEXT');
  await ensureColumn('works', 'likes', 'ALTER TABLE works ADD COLUMN likes INTEGER NOT NULL DEFAULT 0');
  await ensureColumn('works', 'views', 'ALTER TABLE works ADD COLUMN views INTEGER NOT NULL DEFAULT 0');
  await ensureColumn('works', 'downloads', 'ALTER TABLE works ADD COLUMN downloads INTEGER NOT NULL DEFAULT 0');
  await ensureColumn('ai_chat_history', 'conversation_id', 'ALTER TABLE ai_chat_history ADD COLUMN conversation_id TEXT');
  await ensureColumn('short_drama_projects', 'video_ratio', "ALTER TABLE short_drama_projects ADD COLUMN video_ratio TEXT NOT NULL DEFAULT '9:16'");
  await ensureColumn('short_drama_storyboards', 'image_url', 'ALTER TABLE short_drama_storyboards ADD COLUMN image_url TEXT');
  await ensureColumn('short_drama_storyboards', 'video_url', 'ALTER TABLE short_drama_storyboards ADD COLUMN video_url TEXT');

  await queryAsync(`
    UPDATE users
    SET created_at = COALESCE(NULLIF(created_at, ''), CURRENT_TIMESTAMP)
  `);

  await queryAsync(`
    UPDATE works
    SET media_type = CASE
      WHEN video_url IS NOT NULL AND TRIM(video_url) <> '' THEN 'video'
      ELSE COALESCE(NULLIF(media_type, ''), 'image')
    END
  `);

  await queryAsync(`
    UPDATE works
    SET updated_at = COALESCE(NULLIF(updated_at, ''), created_at, CURRENT_TIMESTAMP)
  `);

  const existingUsers = await queryAsync('SELECT COUNT(*) AS count FROM users');
  if ((existingUsers[0]?.count || 0) === 0) {
    await queryAsync(
      `
        INSERT INTO users (username, password, role, email, created_at)
        VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
      `,
      ['admin', normalizePasswordForStorage('admin'), 'admin', 'admin@example.com']
    );

    await queryAsync(
      `
        INSERT INTO users (username, password, role, email, created_at)
        VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
      `,
      ['user', normalizePasswordForStorage('password'), 'user', 'user@example.com']
    );
  }

  await migrateUserPasswordsToMd5();
}

initializeDatabase().catch((error) => {
  console.error('SQLite database initialization failed:', error);
});

function query(sql, params, callback) {
  const normalized = normalizeArgs(params, callback);

  try {
    const result = queryInternal(sql, normalized.params);
    if (normalized.callback) {
      normalized.callback(null, result);
    }
    return result;
  } catch (error) {
    if (normalized.callback) {
      normalized.callback(error);
      return undefined;
    }
    throw error;
  }
}

module.exports = {
  query,
  db,
  path: dbPath,
  close(callback) {
    try {
      db.close();
      if (callback) callback(null);
    } catch (error) {
      if (callback) callback(error);
    }
  },
  serialize(handler) {
    return handler();
  },
  run(sql, params, callback) {
    return query(sql, params, callback);
  },
  all(sql, params, callback) {
    const normalized = normalizeArgs(params, callback);
    try {
      const statement = db.prepare(sql);
      const rows = statement.all(...normalized.params);
      if (normalized.callback) normalized.callback(null, rows);
      return rows;
    } catch (error) {
      if (normalized.callback) normalized.callback(error);
      return undefined;
    }
  },
  get(sql, params, callback) {
    const normalized = normalizeArgs(params, callback);

    try {
      const statement = db.prepare(sql);
      const row = statement.get(...normalized.params);
      if (normalized.callback) normalized.callback(null, row);
      return row;
    } catch (error) {
      if (normalized.callback) normalized.callback(error);
      return undefined;
    }
  },
};
