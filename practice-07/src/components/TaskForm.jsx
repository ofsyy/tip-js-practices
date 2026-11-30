import { useState } from 'react';
import { validateTaskDraft } from '../domain/task-service.js';

function createDraft(initialTask, categories) {
  if (initialTask) {
    return {
      title: initialTask.title,
      priority: initialTask.priority,
      categoryId: String(initialTask.categoryId), // select работает со строками
    };
  }
  return { title: '', priority: 'medium', categoryId: categories.length > 0 ? String(categories[0].id) : '' };
}

// Форма пересоздаётся через key в App при смене редактируемой задачи,
// поэтому начальное значение useState берётся из актуального initialTask.
export default function TaskForm({ categories, initialTask = null, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => createDraft(initialTask, categories));
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('');
  const [saveError, setSaveError] = useState('');
  const editing = initialTask !== null;

  const change = name => event => {
    const value = event.target.value;
    setDraft(previous => ({ ...previous, [name]: value }));
    setErrors(previous => {
      if (!previous[name]) return previous;
      const next = { ...previous };
      delete next[name];
      return next;
    });
  };

  const handleSubmit = event => {
    event.preventDefault();
    const result = validateTaskDraft(draft, categories);
    setErrors(result.errors);
    setStatus('');
    setSaveError('');
    if (!result.valid) return; // введённые значения сохраняются

    const saved = onSave(result.value);
    if (saved) {
      setStatus(editing ? 'Изменения сохранены.' : 'Задача добавлена.');
      if (!editing) setDraft(createDraft(null, categories)); // при редактировании форму сбросит смена key
    } else {
      setSaveError('Не удалось сохранить: задача уже отсутствует. Черновик сохранён.');
    }
  };

  const fieldProps = name => ({
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `task-${name}-error` : undefined,
  });

  return (
    <section aria-label="Форма задачи">
      <h2>{editing ? `Редактирование задачи № ${initialTask.id}` : 'Новая задача'}</h2>
      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="task-title">Название</label>
        <input id="task-title" type="text" value={draft.title} onChange={change('title')} {...fieldProps('title')} />
        {errors.title && <p id="task-title-error" className="error">{errors.title}</p>}

        <label htmlFor="task-priority">Приоритет</label>
        <select id="task-priority" value={draft.priority} onChange={change('priority')} {...fieldProps('priority')}>
          <option value="low">Низкий</option>
          <option value="medium">Средний</option>
          <option value="high">Высокий</option>
        </select>
        {errors.priority && <p id="task-priority-error" className="error">{errors.priority}</p>}

        <label htmlFor="task-categoryId">Категория</label>
        <select id="task-categoryId" value={draft.categoryId} onChange={change('categoryId')} {...fieldProps('categoryId')}>
          {categories.map(category => (
            <option key={category.id} value={String(category.id)}>{category.name}</option>
          ))}
        </select>
        {errors.categoryId && <p id="task-categoryId-error" className="error">{errors.categoryId}</p>}

        <div className="actions">
          <button type="submit">{editing ? 'Сохранить изменения' : 'Добавить задачу'}</button>
          {editing && <button type="button" onClick={onCancel}>Отменить редактирование</button>}
        </div>
        <p role="status">{status}</p>
        {saveError && <p role="alert">{saveError}</p>}
      </form>
    </section>
  );
}
