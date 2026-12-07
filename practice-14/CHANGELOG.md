# История изменений

## 1.0.0

- Добавлены liveness, readiness, метрики API, JSON-логи и request id.
- Добавлено завершение сервера и пула PostgreSQL по SIGINT или SIGTERM.
- Настроены контейнеры, общий CI, проверка восстановления доступа после перезапуска API.
- Origin React-клиента задаётся конфигурацией. Запрещены wildcard CORS и debug reset в production.
