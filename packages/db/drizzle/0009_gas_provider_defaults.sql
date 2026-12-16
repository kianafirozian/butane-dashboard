-- An AUTOINCREMENT sequence survives deletion of the last provider.
WITH defaults(name) AS (VALUES ('یزدی'), ('نیما'), ('اسفندیار'))
INSERT INTO GasProvider (name, active, createdAt)
SELECT name, 1, unixepoch() * 1000 FROM defaults
WHERE NOT EXISTS (SELECT 1 FROM sqlite_sequence WHERE name = 'GasProvider' AND seq > 0);
