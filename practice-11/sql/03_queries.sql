-- Q1. Все задачи с категорией.
SELECT t.*, c.name AS category_name
FROM public.tasks t JOIN public.categories c ON c.id = t.category_id
ORDER BY t.id;

-- Q2. Активные задачи высокого приоритета в проекте.
SELECT * FROM public.tasks
WHERE NOT completed AND priority = 'high' AND category_id = 2
ORDER BY id;

-- Q3. Поиск подстроки.
SELECT * FROM public.tasks WHERE title ILIKE '%ПРОВЕР%' ORDER BY id;

-- Q4. Число задач по категориям.
SELECT c.id, c.name AS category_name, count(t.id) AS total
FROM public.categories c LEFT JOIN public.tasks t ON t.category_id = c.id
GROUP BY c.id, c.name ORDER BY c.id;

-- Q5. Разбивка по статусу.
SELECT c.id, c.name AS category_name,
       count(t.id) FILTER (WHERE t.completed) AS completed,
       count(t.id) FILTER (WHERE NOT t.completed) AS pending
FROM public.categories c LEFT JOIN public.tasks t ON t.category_id = c.id
GROUP BY c.id, c.name ORDER BY c.id;

-- Q6. Категории с четырьмя задачами и более.
SELECT c.id, c.name AS category_name, count(t.id) AS total
FROM public.categories c JOIN public.tasks t ON t.category_id = c.id
GROUP BY c.id, c.name HAVING count(t.id) >= 4 ORDER BY c.id;

-- Q7. Представление полей как в API.
SELECT id, title, completed, priority, category_id AS "categoryId"
FROM public.tasks WHERE id = 4 ORDER BY id;

-- КР4. Все активные задачи высокого приоритета по дате создания.
SELECT id, title, priority, completed, created_at
FROM public.tasks
WHERE completed = false AND priority = 'high'
ORDER BY created_at, id;
