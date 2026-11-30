const PRIORITY_LABELS = { low: 'Низкий', medium: 'Средний', high: 'Высокий' };

// Карточка не хранит копию задачи в своём состоянии: всё берётся из props.
// {task.title} вставляется как текст — JSX экранирует разметку.
export default function TaskItem({ task, categoryName, onToggle, onEdit, onDelete }) {
  return (
    <li className={task.completed ? 'task-card is-completed' : 'task-card'} data-task-id={task.id}>
      <h3 className="task-title">{task.title}</h3>
      <p className="task-meta">
        <span className="task-status">{task.completed ? 'Выполнена' : 'В работе'}</span>
        {' · '}
        <span className="task-priority">{PRIORITY_LABELS[task.priority]}</span>
        {' · '}
        <span className="task-category">{categoryName}</span>
      </p>
      <div className="actions">
        <button type="button" aria-pressed={task.completed} onClick={() => onToggle(task.id)}>
          {task.completed ? 'Вернуть в работу' : 'Выполнена'}
        </button>
        <button type="button" onClick={() => onEdit(task.id)}>Редактировать</button>
        <button type="button" onClick={() => onDelete(task.id)}>Удалить</button>
      </div>
    </li>
  );
}
