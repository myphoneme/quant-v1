"""SQLite storage for the Phase 0 knowledge base."""
import sqlite3
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS regulations (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    circular_ref TEXT,
    issued_on TEXT,
    source_url TEXT NOT NULL,
    retrieved_on TEXT NOT NULL,
    confidence TEXT NOT NULL CHECK (confidence IN ('verified','secondary','unverified')),
    rule_status TEXT NOT NULL CHECK (rule_status IN ('in_force','draft','superseded')),
    summary TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','checked','returned','published'))
);
CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY,
    uin TEXT UNIQUE,
    insurer TEXT NOT NULL,
    plan_name TEXT NOT NULL,
    line TEXT NOT NULL CHECK (line IN ('term','health','motor','pa','ci','other')),
    entry_age TEXT,
    sum_insured_range TEXT,
    key_features TEXT,
    exclusions TEXT,
    claim_settlement_ratio TEXT,
    source_url TEXT NOT NULL,
    retrieved_on TEXT NOT NULL,
    confidence TEXT NOT NULL CHECK (confidence IN ('verified','secondary','unverified')),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','checked','returned','published'))
);
CREATE TABLE IF NOT EXISTS tools (
    id INTEGER PRIMARY KEY,
    line TEXT NOT NULL CHECK (line IN ('term','health','motor','pa','ci','other')),
    name TEXT NOT NULL,
    description TEXT,
    method TEXT,
    source_url TEXT,
    retrieved_on TEXT,
    confidence TEXT NOT NULL DEFAULT 'unverified' CHECK (confidence IN ('verified','secondary','unverified')),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','checked','returned','published'))
);
CREATE TABLE IF NOT EXISTS comparisons (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    line TEXT NOT NULL,
    inputs TEXT NOT NULL,
    as_of TEXT NOT NULL,
    source_urls TEXT NOT NULL,
    body TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','checked','returned','published'))
);
CREATE TABLE IF NOT EXISTS change_log (
    id INTEGER PRIMARY KEY,
    entity TEXT NOT NULL,
    entity_id INTEGER NOT NULL,
    from_status TEXT,
    to_status TEXT NOT NULL,
    actor TEXT NOT NULL,
    note TEXT,
    at TEXT NOT NULL DEFAULT (datetime('now'))
);
"""

TABLES = ("regulations", "products", "tools", "comparisons")


def connect(path):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.executescript(SCHEMA)
    return conn
