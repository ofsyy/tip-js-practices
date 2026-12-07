-- Учебная проверка отката. Запускать отдельно, без psql -1.
\echo Статус задачи до транзакции
SELECT id, completed FROM public.tasks WHERE id = 4;
BEGIN;
UPDATE public.tasks SET completed = NOT completed WHERE id = 4 RETURNING id, completed;
UPDATE public.tasks SET priority = 'invalid' WHERE id = 4;
ROLLBACK;
\echo Статус задачи после отката
SELECT id, completed FROM public.tasks WHERE id = 4;
