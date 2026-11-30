// Чистые функции: без React, DOM, сети, случайных значений и изменения аргументов.
// Точные контракты и допустимые входы приведены в методичке.
const PRIORITIES = ['low', 'medium', 'high'];
const MAX_TITLE_LENGTH = 100;

// Значение select — строка. '2x' и '' не должны превращаться в число (parseInt здесь не подходит).
function toCategoryId(raw) {
  if (typeof raw === 'number') return raw;
  if (typeof raw !== 'string' || raw.trim() === '') return NaN;
  return Number(raw);
}

export function validateTaskDraft(draft, categories) {
  const errors = {};
  const source = draft ?? {};

  let title = '';
  if (typeof source.title !== 'string') {
    errors.title = 'Название должно быть строкой.';
  } else {
    title = source.title.trim();
    if (title.length === 0) errors.title = 'Введите название задачи.';
    else if (title.length > MAX_TITLE_LENGTH) errors.title = `Название должно быть не длиннее ${MAX_TITLE_LENGTH} символов.`;
  }

  if (!PRIORITIES.includes(source.priority)) {
    errors.priority = 'Выберите приоритет: низкий, средний или высокий.';
  }

  const categoryId = toCategoryId(source.categoryId);
  if (!Number.isSafeInteger(categoryId) || categoryId <= 0) {
    errors.categoryId = 'Выберите категорию.';
  } else if (!categories.some(category => category.id === categoryId)) {
    errors.categoryId = 'Такой категории нет в справочнике.';
  }

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    value: valid ? { title, priority: source.priority, categoryId } : null,
    errors,
  };
}

// Все непустые фильтры объединяются через И; порядок задач сохраняется.
export function selectTasks(tasks, filters) {
  const q = (filters.q ?? '').trim().toLowerCase();
  return tasks.filter(task => {
    if (q !== '' && !task.title.toLowerCase().includes(q)) return false;
    // Boolean('false') === true, поэтому сравниваем со строками явно.
    if (filters.completed === 'true' && task.completed !== true) return false;
    if (filters.completed === 'false' && task.completed !== false) return false;
    if (filters.priority && task.priority !== filters.priority) return false;
    if (filters.categoryId && task.categoryId !== Number(filters.categoryId)) return false;
    return true;
  });
}

export function getTaskStats(tasks) {
  const completed = tasks.filter(task => task.completed).length;
  return { total: tasks.length, completed, active: tasks.length - completed };
}

export function addTask(tasks, value, id) {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new TypeError('id должен быть положительным целым числом');
  }
  if (tasks.some(task => task.id === id)) {
    throw new Error(`Задача с id ${id} уже существует`);
  }
  const task = { id, title: value.title, priority: value.priority, categoryId: value.categoryId, completed: false };
  return [...tasks, task];
}

export function updateTask(tasks, id, value) {
  if (!tasks.some(task => task.id === id)) return tasks;
  return tasks.map(task => (task.id === id
    ? { ...task, title: value.title, priority: value.priority, categoryId: value.categoryId }
    : task));
}

export function toggleTask(tasks, id) {
  if (!tasks.some(task => task.id === id)) return tasks;
  return tasks.map(task => (task.id === id ? { ...task, completed: !task.completed } : task));
}

export function removeTask(tasks, id) {
  if (!tasks.some(task => task.id === id)) return tasks;
  return tasks.filter(task => task.id !== id);
}

// Следующий учебный id: максимум полного массива + 1 (для пустого — 1).
export function nextTaskId(tasks) {
  return tasks.reduce((max, task) => Math.max(max, task.id), 0) + 1;
}
