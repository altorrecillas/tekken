CREATE TABLE IF NOT EXISTS jugadores ( id TEXT PRIMARY KEY, clave_hash TEXT NOT NULL, apodo TEXT NOT NULL, apodo_norm TEXT NOT NULL UNIQUE, elo INTEGER NOT NULL DEFAULT 1000, mejor_elo INTEGER NOT NULL DEFAULT 1000, partidas INTEGER NOT NULL DEFAULT 0, ganadas INTEGER NOT NULL DEFAULT 0, racha INTEGER NOT NULL DEFAULT 0, oculto INTEGER NOT NULL DEFAULT 0, creado TEXT NOT NULL );
CREATE INDEX IF NOT EXISTS jugadores_elo ON jugadores (oculto, partidas, elo);
CREATE TABLE IF NOT EXISTS liga_informes ( partida TEXT NOT NULL, jugador TEXT NOT NULL, rival TEXT NOT NULL, yo INTEGER NOT NULL, el INTEGER NOT NULL, objetivo INTEGER NOT NULL, fecha TEXT NOT NULL, PRIMARY KEY (partida, jugador) );
CREATE TABLE IF NOT EXISTS liga_partidas ( partida TEXT PRIMARY KEY, estado TEXT NOT NULL, a TEXT, b TEXT, a_tantos INTEGER, b_tantos INTEGER, objetivo INTEGER, ganador TEXT, a_delta INTEGER, b_delta INTEGER, a_res TEXT, b_res TEXT, mes TEXT NOT NULL, fecha TEXT NOT NULL );
CREATE INDEX IF NOT EXISTS liga_a ON liga_partidas (a, estado, fecha);
CREATE INDEX IF NOT EXISTS liga_b ON liga_partidas (b, estado, fecha);
CREATE INDEX IF NOT EXISTS liga_mes ON liga_partidas (estado, mes);
CREATE TABLE IF NOT EXISTS limites ( ip TEXT NOT NULL, minuto INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (ip, minuto) );
