import { useCallback, useEffect, useRef, useState } from 'react';

const EMPTY_SNAPSHOT = { tasks: [], categories: [], meta: { total: 0 } };

// Связывает React-интерфейс с HTTP API.
// api передаётся зависимостью, поэтому хук проверяется без настоящей сети.
export function useTaskData({ api, filters }) {
  const [snapshot, setSnapshot] = useState(EMPTY_SNAPSHOT);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [mutationError, setMutationError] = useState(null);
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0); // счётчик обновлений: его изменение запускает новый GET

  const mountedRef = useRef(false);  // признак монтирования (служебный, не отображается)
  const mutationRef = useRef(null);  // AbortController текущей мутации — немедленная блокировка

  // Примитивы вместо объекта filters: новый объект с теми же значениями не перезапускает эффект.
  const { q, completed, priority, categoryId } = filters;

  // Служебный эффект монтирования. В StrictMode: setup → cleanup → setup,
  // поэтому признак восстанавливается в setup, а cleanup отменяет текущую мутацию.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      mutationRef.current?.abort();
    };
  }, []);

  // Загрузка: у каждого запуска свой контроллер и свой признак актуальности.
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setStatus('loading');
    setError(null); // старый снимок сохраняется до прихода нового

    async function load() {
      try {
        const result = await api.loadInitialData(
          { q, completed, priority, categoryId },
          { signal: controller.signal },
        );
        if (!active) return; // запоздавший успех игнорируется
        setSnapshot(result);
        setStatus('ready');
      } catch (loadError) {
        // Запоздавшая ошибка и отмена не меняют пользовательское состояние.
        if (!active || controller.signal.aborted) return;
        setError(loadError);
        setStatus('error');
      }
    }
    void load();

    return () => {
      active = false;        // сначала помечаем запрос неактуальным,
      controller.abort();    // затем отменяем его
    };
  }, [api, q, completed, priority, categoryId, revision]);

  const refresh = useCallback(() => {
    setRevision(previous => previous + 1);
  }, []);

  // Общая схема изменения: блокировка → запрос → (успех) новый GET → разблокировка.
  const mutate = useCallback(async operation => {
    if (!mountedRef.current || mutationRef.current !== null) return false;
    const controller = new AbortController();
    mutationRef.current = controller; // до первого await: второй синхронный вызов увидит блокировку
    setPending(true);
    setMutationError(null);
    try {
      await operation(controller.signal);
      if (!mountedRef.current || controller.signal.aborted) return false;
      // Новый GET выполнит эффект загрузки с АКТУАЛЬНЫМИ фильтрами.
      setRevision(previous => previous + 1);
      return true;
    } catch (operationError) {
      if (mountedRef.current && !controller.signal.aborted) setMutationError(operationError);
      return false;
    } finally {
      // Освобождаем только свою операцию.
      if (mutationRef.current === controller) mutationRef.current = null;
      if (mountedRef.current) setPending(false);
    }
  }, []);

  const saveTask = useCallback((id, value) => mutate(signal => (id === null
    ? api.createTask(value, { signal })
    : api.updateTask(id, value, { signal }))), [api, mutate]);

  const toggleTask = useCallback(task => mutate(
    signal => api.setTaskCompleted(task.id, !task.completed, { signal }),
  ), [api, mutate]);

  const deleteTask = useCallback(id => mutate(signal => api.deleteTask(id, { signal })), [api, mutate]);

  const resetData = useCallback(() => mutate(signal => api.resetDemoData({ signal })), [api, mutate]);

  return {
    snapshot, status, error, mutationError, pending,
    refresh, saveTask, toggleTask, deleteTask, resetData,
  };
}
