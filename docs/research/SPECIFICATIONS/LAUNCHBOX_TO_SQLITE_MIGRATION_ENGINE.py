#!/usr/bin/env python3
"""
LAUNCHBOX-TO-SQLITE FAST MIGRATION ENGINE
Streams all LaunchBox XML platform files into a high-performance, indexed SQLite database.
"""

import os
import sys
import glob
import time
import sqlite3
import xml.etree.ElementTree as ET

LAUNCHBOX_DATA_DIR = os.path.expanduser("~/.launchbox-prefix/drive_c/LaunchBox/Data")
OUTPUT_DB_PATH = os.path.join(os.path.dirname(__file__), "games_library.db")

SCHEMA_SQL = """
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;

CREATE TABLE IF NOT EXISTS platforms (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    category TEXT,
    developer TEXT,
    release_year INTEGER,
    default_core_path TEXT,
    fallback_emulator_cmd TEXT
);

CREATE TABLE IF NOT EXISTS games (
    id TEXT PRIMARY KEY,
    platform_name TEXT NOT NULL,
    title TEXT NOT NULL,
    sort_title TEXT,
    rom_path TEXT NOT NULL,
    release_date TEXT,
    release_year INTEGER,
    developer TEXT,
    publisher TEXT,
    genre TEXT,
    series TEXT,
    play_mode TEXT,
    overview TEXT,
    rating REAL,
    favorite INTEGER DEFAULT 0,
    completed INTEGER DEFAULT 0,
    play_count INTEGER DEFAULT 0,
    play_time INTEGER DEFAULT 0,
    last_played_date TEXT,
    date_added TEXT,
    FOREIGN KEY(platform_name) REFERENCES platforms(name)
);

CREATE INDEX IF NOT EXISTS idx_games_platform ON games(platform_name);
CREATE INDEX IF NOT EXISTS idx_games_title ON games(title);
CREATE INDEX IF NOT EXISTS idx_games_favorite ON games(favorite);
"""

def migrate_launchbox_to_sqlite(data_dir=LAUNCHBOX_DATA_DIR, db_path=OUTPUT_DB_PATH):
    print(f"🚀 Initializing Fast Migration Engine...")
    print(f"📂 Source Data: {data_dir}")
    print(f"🗄️ Target DB:   {db_path}")

    start_time = time.time()
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.executescript(SCHEMA_SQL)

    platforms_dir = os.path.join(data_dir, "Platforms")
    xml_files = glob.glob(os.path.join(platforms_dir, "*.xml"))
    
    if not xml_files:
        print(f"⚠️ No platform XML files found in {platforms_dir}")
        return

    total_games = 0
    total_platforms = 0

    cursor.execute("BEGIN TRANSACTION;")

    for xml_file in xml_files:
        platform_name = os.path.splitext(os.path.basename(xml_file))[0]
        total_platforms += 1
        
        # Insert platform entry
        cursor.execute(
            "INSERT OR IGNORE INTO platforms (id, name) VALUES (?, ?);",
            (platform_name, platform_name)
        )

        try:
            tree = ET.parse(xml_file)
            root = tree.getroot()
            game_batch = []

            for game_elem in root.findall("Game"):
                def get_text(tag, default=""):
                    el = game_elem.find(tag)
                    return el.text if el is not None and el.text else default

                game_id = get_text("ID")
                title = get_text("Title")
                sort_title = get_text("SortTitle", title)
                raw_app_path = get_text("ApplicationPath")
                app_path = raw_app_path.replace("\\", "/")
                if app_path.upper().startswith("Z:/"):
                    app_path = "/" + app_path[3:]
                elif app_path.upper().startswith("C:/"):
                    app_path = os.path.expanduser("~/.launchbox-prefix/drive_c/") + app_path[3:]
                release_date = get_text("ReleaseDate")
                raw_year = get_text("ReleaseYear", "")
                if raw_year.isdigit():
                    release_year = int(raw_year)
                elif len(release_date) >= 4 and release_date[:4].isdigit():
                    release_year = int(release_date[:4])
                else:
                    release_year = 0
                developer = get_text("Developer")
                publisher = get_text("Publisher")
                genre = get_text("Genre")
                series = get_text("Series")
                play_mode = get_text("PlayMode")
                overview = get_text("Notes")
                raw_rating = get_text("CommunityOrCustomStarRating") or get_text("StarRating") or "0.0"
                try:
                    rating = float(raw_rating)
                except ValueError:
                    rating = 0.0
                favorite = 1 if get_text("Favorite", "false").lower() == "true" else 0
                completed = 1 if get_text("Completed", "false").lower() == "true" else 0
                play_count = int(get_text("PlayCount", 0)) if get_text("PlayCount", "0").isdigit() else 0
                play_time = int(get_text("PlayTime", 0)) if get_text("PlayTime", "0").isdigit() else 0
                last_played = get_text("LastPlayedDate")
                date_added = get_text("DateAdded")

                if game_id and title and app_path:
                    game_batch.append((
                        game_id, platform_name, title, sort_title, app_path,
                        release_date, release_year, developer, publisher,
                        genre, series, play_mode, overview, rating,
                        favorite, completed, play_count, play_time,
                        last_played, date_added
                    ))

            if game_batch:
                cursor.executemany("""
                    INSERT OR REPLACE INTO games (
                        id, platform_name, title, sort_title, rom_path,
                        release_date, release_year, developer, publisher,
                        genre, series, play_mode, overview, rating,
                        favorite, completed, play_count, play_time,
                        last_played_date, date_added
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                """, game_batch)
                total_games += len(game_batch)

        except Exception as e:
            print(f"❌ Error parsing {xml_file}: {e}")

    conn.commit()
    conn.close()

    elapsed = time.time() - start_time
    print(f"\n✅ Migration Complete in {elapsed:.3f} seconds!")
    print(f"📊 Summary: {total_games:,} games across {total_platforms} platforms indexed.")

if __name__ == "__main__":
    migrate_launchbox_to_sqlite()
