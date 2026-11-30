import TaskItem from './TaskItem.jsx';

// tasks — уже отфильтрованная выборка; totalCount — размер полного набора,
// чтобы отличать «задач нет совсем» от «нет совпадений по фильтрам».
export default function TaskList({ tasks, totalCount = tasks.length, categories, onToggle, onEdit, onDelete }) {
  const categoryNames = new Map(categories.map(category => [category.id, category.name]));

  return (
    <section aria-label="Список задач">
      <h2>Задачи</h2>
      <p role="status">Найдено: <strong data-stat="visible">{tasks.length}</strong></p>
      {tasks.length === 0 ? (
        <p className="empty-state">
          {totalCount === 0 ? 'Список задач пуст' : 'Нет задач, подходящих под выбранные фильтры'}
        </p>
      ) : (
        <ul className="task-list">
          {tasks.map(task => (
            <TaskItem
              key={task.id}
              task={task}
              categoryName={categoryNames.get(task.categoryId) ?? 'Неизвестная категория'}
              onToggle={onToggle}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
