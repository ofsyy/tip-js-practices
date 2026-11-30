// Статистика всегда по полному набору задач, а не по выборке.
export default function TaskStats({ stats }) {
  return (
    <section aria-label="Статистика">
      <h2>Статистика</h2>
      <dl className="stats">
        <div><dt>Всего</dt><dd data-stat="total">{stats.total}</dd></div>
        <div><dt>Выполнено</dt><dd data-stat="completed">{stats.completed}</dd></div>
        <div><dt>В работе</dt><dd data-stat="active">{stats.active}</dd></div>
      </dl>
    </section>
  );
}
