-- Only on a newly migrated disposable MySQL 8 instance.
CREATE TEMPORARY TABLE seq (n INT PRIMARY KEY);
SET SESSION cte_max_recursion_depth=50001;
INSERT INTO seq WITH RECURSIVE series AS
(SELECT 0 n UNION ALL SELECT n+1 FROM series WHERE n<49999) SELECT n FROM series;
SET @t=UNIX_TIMESTAMP()*1000-60000;
INSERT INTO users (id, username, password_hash, created_at)
SELECT n+1, CONCAT('bench',n+1), 'dummy', @t FROM seq WHERE n<55;
INSERT INTO sessions (user_id,duration,timestamp,client_id,title)
SELECT u.id,20,@t-s.n*1800000,CONCAT('fixture',s.n),'test' FROM users u JOIN seq s
ON s.n < CASE WHEN u.id<=51 THEN 10000 WHEN u.id=52 THEN 50000 WHEN u.id=53 THEN 100 ELSE 0 END
ORDER BY u.id,s.n;
INSERT INTO tasks (user_id,title,planned_minutes,status,created_at,completed_at)
SELECT u.id,'test',30,IF(s.n%2,'todo','done'),@t,IF(s.n%2,NULL,@t) FROM users u JOIN seq s
ON s.n < CASE WHEN u.id<=52 THEN 500 WHEN u.id=53 THEN 100 ELSE 0 END;
ANALYZE TABLE sessions,tasks;
SELECT COUNT(*) FROM sessions;
