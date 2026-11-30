const EMPTY_FILTERS = { q: '', completed: '', priority: '', categoryId: '' };

// Кнопки статуса — то же управляемое значение filters.completed: '' | 'false' | 'true'.
const STATUS_OPTIONS = [
  { value: '', label: 'Все' },
  { value: 'false', label: 'В работе' },
  { value: 'true', label: 'Завершенные' },
];

export default function TaskFilters({ filters, categories, onChange }) {
  // Каждое изменение создаёт новый объект фильтров; App хранит его в состоянии.
  const update = (name, value) => onChange({ ...filters, [name]: value });

  return (
    <section aria-label="Фильтры">
      <h2>Фильтры</h2>
      <div className="status-filters" role="group" aria-label="Статус">
        {STATUS_OPTIONS.map(option => {
          const active = filters.completed === option.value;
          return (
            <button
              key={option.label}
              type="button"
              className={active ? 'filter-button is-active' : 'filter-button'}
              aria-pressed={active}
              onClick={() => update('completed', option.value)}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <div className="filter-grid">
        <label htmlFor="filter-q">Поиск по названию
          <input id="filter-q" type="search" value={filters.q} onChange={event => update('q', event.target.value)} />
        </label>
        <label htmlFor="filter-priority">Приоритет
          <select id="filter-priority" value={filters.priority} onChange={event => update('priority', event.target.value)}>
            <option value="">Любой</option>
            <option value="low">Низкий</option>
            <option value="medium">Средний</option>
            <option value="high">Высокий</option>
          </select>
        </label>
        <label htmlFor="filter-category">Категория
          <select id="filter-category" value={filters.categoryId} onChange={event => update('categoryId', event.target.value)}>
            <option value="">Все категории</option>
            {categories.map(category => (
              <option key={category.id} value={String(category.id)}>{category.name}</option>
            ))}
          </select>
        </label>
      </div>
      <button type="button" onClick={() => onChange({ ...EMPTY_FILTERS })}>Сбросить фильтры</button>
    </section>
  );
}
