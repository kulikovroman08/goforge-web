CREATE TABLE users (id integer PRIMARY KEY, name text NOT NULL, active boolean NOT NULL);
CREATE TABLE orders (id integer PRIMARY KEY, user_id integer NOT NULL REFERENCES users(id), amount integer NOT NULL CHECK(amount>0), created_at date NOT NULL, paid_at date);
INSERT INTO users VALUES (1,'Anna',true),(2,'Boris',true),(3,'Cyril',false),(4,'Dina',true);
INSERT INTO orders VALUES
(101,1,100,'2026-01-01','2026-01-01'),
(102,1,250,'2026-01-02','2026-01-02'),
(103,1,80,'2026-01-02',NULL),
(104,2,150,'2026-01-03','2026-01-03'),
(105,3,50,'2026-01-04',NULL);
CREATE ROLE learner LOGIN;
GRANT CONNECT ON DATABASE goforge TO learner;
GRANT USAGE ON SCHEMA public TO learner;
GRANT SELECT ON users, orders TO learner;
ALTER ROLE learner SET default_transaction_read_only = on;
ALTER ROLE learner SET statement_timeout = '5s';
