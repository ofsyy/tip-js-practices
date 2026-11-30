import { ApiError } from './errors.js';

const ALLOWED = ['completed', 'priority', 'categoryId', 'q'];
const PRIORITIES = ['low', 'medium', 'high'];
const MAX_Q_LENGTH = 100;

// raw: строка; результат: безопасное положительное целое либо null.
// Проверяется вся строка: parseInt('4abc') дал бы 4, а здесь — null.
export function parsePositiveId(raw) {
  if (typeof raw !== 'string' || !/^[1-9]\d*$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : null;
}

function invalidQuery(message) {
  return new ApiError(400, 'INVALID_QUERY', message);
}

// URLSearchParams -> { completed: boolean|null, priority: string|null,
// categoryId: number|null, q: string }. Ошибка: ApiError(400, 'INVALID_QUERY', ...).
export function parseFilters(searchParams) {
  // 1. Имена: только разрешённые (с учётом регистра).
  for (const name of searchParams.keys()) {
    if (!ALLOWED.includes(name)) throw invalidQuery(`Неизвестный параметр: ${name}.`);
  }
  // 2. Повторения: getAll видит дубликаты, которые потерялись бы при переводе в объект.
  for (const name of ALLOWED) {
    if (searchParams.getAll(name).length > 1) throw invalidQuery(`Параметр ${name} указан несколько раз.`);
  }

  // 3. Значения. Отсутствие параметра (null) и пустое значение ('') различаются.
  const filters = { completed: null, priority: null, categoryId: null, q: '' };

  const completed = searchParams.get('completed');
  if (completed !== null) {
    // Boolean('false') === true, поэтому только явное сравнение строк.
    if (completed !== 'true' && completed !== 'false') {
      throw invalidQuery('completed должен быть true или false.');
    }
    filters.completed = completed === 'true';
  }

  const priority = searchParams.get('priority');
  if (priority !== null) {
    if (!PRIORITIES.includes(priority)) throw invalidQuery('priority должен быть low, medium или high.');
    filters.priority = priority;
  }

  const categoryId = searchParams.get('categoryId');
  if (categoryId !== null) {
    const parsed = parsePositiveId(categoryId);
    if (parsed === null) throw invalidQuery('categoryId должен быть положительным целым числом без ведущих нулей.');
    filters.categoryId = parsed;
  }

  const q = searchParams.get('q');
  if (q !== null) {
    const trimmed = q.trim();
    if (trimmed.length > MAX_Q_LENGTH) throw invalidQuery(`q должен быть не длиннее ${MAX_Q_LENGTH} символов.`);
    filters.q = trimmed;
  }

  // 4. Новый объект со всеми четырьмя полями.
  return filters;
}
