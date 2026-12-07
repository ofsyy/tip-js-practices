-- Вариант 7. Поиск API с названием категории.
SELECT t.id, t.title, c.name AS category_name
FROM public.tasks t JOIN public.categories c ON c.id = t.category_id
WHERE t.title ILIKE '%API%' ORDER BY t.id;
