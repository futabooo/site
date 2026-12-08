-- 記事ごとのいいね(拍手)数
CREATE TABLE likes (
  slug TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0)
);
