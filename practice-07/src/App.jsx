import { useState } from 'react';
import { tasks as initialTasks, categories } from './data.js';
import { createInitialFilters, variant } from './variant.js';
import {
  addTask, getTaskStats, nextTaskId, removeTask, selectTasks, toggleTask, updateTask,
} from './domain/task-service.js';
import TaskForm from './components/TaskForm.jsx';
import TaskFilters from './components/TaskFilters.jsx';
import TaskList from './components/TaskList.jsx';
import TaskStats from './components/TaskStats.jsx';

export default function App() {
  // Владелец общего состояния: полный массив задач, фильтры и id редактируемой задачи.
  const [tasks, setTasks] = useState(() => initialTasks.map(task => ({ ...task })));
  const [filters, setFilters] = useState(createInitialFilters);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState('');

  // Производные данные вычисляются на каждом рендере — отдельное состояние не нужно.
  const visibleTasks = selectTasks(tasks, filters);
  const stats = getTaskStats(tasks);
  const editingTask = editingId === null ? null : tasks.find(task => task.id === editingId) ?? null;

  const handleToggle = id => {
    setTasks(previous => toggleTask(previous, id));
    setMessage(`Статус задачи № ${id} изменён.`);
  };

  const handleDelete = id => {
    // Подтверждение — побочное действие, поэтому оно выполняется до setTasks.
    if (!window.confirm('Удалить задачу?')) return;
    setTasks(previous => removeTask(previous, id));
    if (editingId === id) setEditingId(null);
    setMessage(`Задача № ${id} удалена.`);
  };

  const handleSave = value => {
    if (editingId === null) {
      // id = максимум полного массива + 1, вычисляется внутри чистого обновления.
      setTasks(previous => addTask(previous, value, nextTaskId(previous)));
      setMessage('Задача добавлена.');
      return true;
    }
    if (!tasks.some(task => task.id === editingId)) return false; // запись уже удалена
    const id = editingId;
    setTasks(previous => updateTask(previous, id, value));
    setEditingId(null);
    setMessage(`Задача № ${id} изменена.`);
    return true;
  };

  return (
    <main>
      <h1>Задачи на React</h1>
      <p>ПР7: данные в памяти. Обновление страницы восстанавливает исходный набор. Вариант {variant}.</p>
      <p role="status" className="app-message">{message}</p>
      <TaskStats stats={stats} />
      <TaskFilters filters={filters} categories={categories} onChange={setFilters} />
      <TaskForm
        key={editingId ?? 'new'}
        categories={categories}
        initialTask={editingTask}
        onSave={handleSave}
        onCancel={() => setEditingId(null)}
      />
      <TaskList
        tasks={visibleTasks}
        totalCount={tasks.length}
        categories={categories}
        onToggle={handleToggle}
        onEdit={setEditingId}
        onDelete={handleDelete}
      />
    </main>
  );
}
