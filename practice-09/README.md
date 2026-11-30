# Практическая работа № 9 — отчёт

**Тема:** Создание собственного HTTP API

- ФИО: Бурый Александр Евгеньевич
- Группа: ЭФБО-14-25
- Вариант: 7 (`?q=ПРОВЕР`)
- Node.js / npm: v24.16.0 / 11.13.0
- Express: 5.1.0 (из `package-lock.json` заготовки)
- ОС: macOS 27.0.1

## Цель и результат

**Цель:** разобраться, как сервер на Node.js и Express принимает HTTP-запрос, выбирает обработчик, проверяет параметры, получает данные и формирует ответ.

**Результат:** собственный Express-сервер чтения отдаёт состояние сервиса, категории, список задач с фильтрами (статус, приоритет, категория, поиск) и отдельную задачу. Некорректные, повторяющиеся и неизвестные параметры отклоняются `400 INVALID_QUERY`; неверный id — `400 INVALID_ID`, отсутствующая задача — `404 TASK_NOT_FOUND`, неизвестный путь — `404 ROUTE_NOT_FOUND`, изменяющие методы — `405` с `Allow`. HEAD и OPTIONS работают, исходные данные при чтении не меняются. Все 90 автоматических проверок пройдены.

## Установка и запуск

Команды выполняются из папки `practice-09`:

```bash
npm ci
npm start
```

API: http://127.0.0.1:5505/api. Проверка окружения: `/api/health` → `{"data":{"status":"ok"}}`.

Другой порт: `npm start -- 5515`. Режим разработки: `npm run dev`. Использовался порт по умолчанию; `.env` не создавался. Перед запуском остановлен API ПР8 на том же порту.

## Реализация

| Модуль | Обязанность |
|---|---|
| `validation.js` | `parsePositiveId(raw)` и `parseFilters(searchParams)`: проверка и преобразование строк запроса, `ApiError(400, 'INVALID_QUERY')`. Не читает `req` и не отправляет `res`. |
| `task-service.js` | `selectTasks(tasks, filters)` — выборка через `filter` (условия по И), `findTask(tasks, id)` — поиск по полю `id`, `null` при отсутствии. HTTP-статусов не знает. |
| `store.js` | Копии исходных данных для конкретного экземпляра приложения (готовый). |
| `routes.js` | Связь HTTP и логики: разбор параметров, вызов `store`, формат `{ data, meta }`, ошибки 400/404/405. Глобального массива нет — источник данных `store`. |
| `app.js` | Сборка: общие заголовки и ранний OPTIONS → Router `/api` → 404 → обработчик ошибок (готовый). |
| `server.js` | Порт и запуск `createApp().listen(...)` (готовый). |

**Значение `false`.** `completed` принимается только как строки `'true'` / `'false'` и превращается в boolean через `completed === 'true'` (не `Boolean(...)`: `Boolean('false') === true`). Отсутствие ограничения обозначается `null`, поэтому в `selectTasks` условие `filters.completed !== null`, а не `if (filters.completed)` — иначе `false` пропускался бы.

**Дубликаты query.** Список разбирается из `new URL(req.originalUrl, 'http://localhost').searchParams` без перевода в объект. Сначала проверяются все имена (только `completed`, `priority`, `categoryId`, `q`, с учётом регистра), затем `searchParams.getAll(name).length > 1` для каждого — повтор отклоняется даже при одинаковых значениях. Отсутствие параметра (`get` → `null`) и пустое значение (`''`) различаются: `completed=` — ошибка, `q=` — допустимо.

**id.** `parsePositiveId` проверяет всю строку регулярным выражением `/^[1-9]\d*$/`, затем `Number.isSafeInteger`. Поэтому `0`, `01`, `1.5`, `1e2`, `4abc`, `" 4 "` и `9007199254740992` дают `null`. Тот же разбор используется для `categoryId`.

**Порядок middleware.** OPTIONS отвечает 204 раньше маршрутов (в том числе для неизвестного пути). В Router сначала GET-маршруты, **затем** `router.all` для четырёх известных путей (405 + `Allow: GET, HEAD, OPTIONS`) — если бы `router.all` стоял раньше, он перехватил бы и чтение. После Router — 404 `ROUTE_NOT_FOUND`, последним — обработчик ошибок с четырьмя параметрами. Ожидаемые ошибки выбрасываются как `ApiError`, Express 5 передаёт их обработчику ошибок; любое другое исключение превращается в `500 INTERNAL_ERROR` без служебного текста.

## Контракт

| Метод и путь | Статус | Тело |
|---|---:|---|
| `GET /api/health` | 200 | `{ data: { status: "ok" } }` |
| `GET /api/categories` | 200 | `{ data: category[], meta: { total } }` |
| `GET /api/tasks` | 200 | `{ data: task[], meta: { total, filters } }` |
| `GET /api/tasks/:id` | 200 | `{ data: task }` |
| `HEAD` тех же путей | как у GET | без тела |
| `OPTIONS` любого пути | 204 | без тела, CORS-заголовки |
| `POST/PUT/PATCH/DELETE` известного пути | 405 | ошибка + `Allow: GET, HEAD, OPTIONS` |

Успешный ответ (`GET /api/tasks?completed=false&priority=high&categoryId=2`):

```text
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"data":[{"id":4,"title":"Подготовить модель задач","completed":false,"priority":"high","categoryId":2},{"id":34,"title":"Провести рефакторинг клиента","completed":false,"priority":"high","categoryId":2}],"meta":{"total":2,"filters":{"completed":false,"priority":"high","categoryId":2,"q":""}}}
```

Ошибки:

```text
GET /api/tasks?sort=id      → 400 {"error":{"code":"INVALID_QUERY","message":"Неизвестный параметр: sort."}}
GET /api/tasks/4abc         → 400 {"error":{"code":"INVALID_ID","message":"Идентификатор задачи должен быть положительным целым числом."}}
GET /api/tasks/2            → 404 {"error":{"code":"TASK_NOT_FOUND","message":"Задача не найдена.","details":{"id":2}}}
POST /api/tasks             → 405 Allow: GET, HEAD, OPTIONS
                                  {"error":{"code":"METHOD_NOT_ALLOWED","message":"Метод POST не поддерживается для /api/tasks."}}
```

**`meta.total`** — размер полученной выборки, а не всего хранилища: без фильтров 12, с фильтрами выше — 2, без совпадений — `200` и `data: []`, `total: 0`.

**Граница ПР9 и ПР10.** В ПР9 сервер только читает; создание, редактирование и удаление возвращают 405. В ПР10 к этим путям добавятся `POST`, `PATCH`, `DELETE` с проверкой тела, и список `Allow` расширится.

## Индивидуальный вариант

Вариант 7: запрос `/api/tasks?q=ПРОВЕР`. Кириллица закодирована через `curl -G --data-urlencode` (URL: `/api/tasks?q=%D0%9F%D0%A0%D0%9E%D0%92%D0%95%D0%A0`).

| Запрос | Ожидаемые статус и данные | Фактический результат |
|---|---|---|
| Основной фильтр `GET /api/tasks?q=ПРОВЕР` | 200, id 7 и 16, `total: 2` | 200; `data`: 7 «Проверить методы массивов», 16 «Проверить учебный API»; `meta: { total: 2, filters: { completed: null, priority: null, categoryId: null, q: "ПРОВЕР" } }` |
| Отрицательный сценарий `?q=ПРОВЕР&q=провер` | 400 `INVALID_QUERY` | 400 `{"error":{"code":"INVALID_QUERY","message":"Параметр q указан несколько раз."}}` |
| Отдельная задача из выборки `GET /api/tasks/7` | 200, задача 7 | 200 `{"data":{"id":7,"title":"Проверить методы массивов","completed":false,"priority":"low","categoryId":1}}` |
| Отсутствующий id `GET /api/tasks/999` | 404 `TASK_NOT_FOUND` | 404 `{"error":{"code":"TASK_NOT_FOUND","message":"Задача не найдена.","details":{"id":999}}}` |

Поиск регистронезависимый: и запрос, и названия приводятся `toLocaleLowerCase('ru-RU')`, поэтому «ПРОВЕР» находит «Проверить…». Повтор `q` отклоняется до поиска — сервер не выбирает «первое» или «последнее» значение молча.

Замечание из ручной проверки: если передать кириллицу в URL **без кодирования** (`curl "…?q=ПРОВЕР&q=провер"`), запрос отклоняет ещё HTTP-парсер Node.js — ответ `400 Bad Request` без JSON, до Express он не доходит. Поэтому для ручных запросов использовалось кодирование `--data-urlencode`.

![Вариант 7](./screenshots/pr9/вариант/пр9%20вариант%207.png)

## Автоматические проверки

```bash
npm run check:unit
npm run check:api
npm test
```

| Набор | Успешно | Неуспешно | Примечание |
|---|---|---|---|
| Модульные (`check:unit`) | 38 | 0 | id, фильтры, границы, AND, поиск, отсутствие мутаций |
| HTTP (`check:api`) | 52 | 0 | статусы, JSON, HEAD, OPTIONS, 405/Allow, 404, 500 без утечки |

Фактический вывод `npm test`:

```text
✔ Health: 200 и согласованный JSON
✔ Категории: исходные данные и total
✔ Задачи: исходный массив, total и нормализованные filters
✔ Выборка completed=false
✔ Выборка completed=true
✔ Выборка priority=high
✔ Выборка priority=medium
✔ Выборка priority=low
✔ Выборка categoryId=1
✔ Выборка categoryId=2
✔ Выборка q=%20%20%D0%9F%D0%A0%D0%9E%D0%92%D0%95%D0%A0%20%20
✔ Выборка completed=false&priority=high&categoryId=2
✔ Выборка categoryId=999
✔ Выборка q=not-found-xyz
✔ Выборка q=
✔ GET одной задачи: id не равен индексу
✔ Некорректный id 0
✔ Некорректный id 01
✔ Некорректный id -1
✔ Некорректный id 4abc
✔ Некорректный id 1.5
✔ Некорректный id 1e2
✔ Некорректный id 9007199254740992
✔ Некорректный id %ZZ
✔ Отсутствующий id: 404 TASK_NOT_FOUND с details.id
✔ HTTP INVALID_QUERY completed=0
✔ HTTP INVALID_QUERY completed=
✔ HTTP INVALID_QUERY priority=HIGH
✔ HTTP INVALID_QUERY categoryId=01
✔ HTTP INVALID_QUERY categoryId=2abc
✔ HTTP INVALID_QUERY q=a&q=b
✔ HTTP INVALID_QUERY priority=low&priority=high
✔ HTTP INVALID_QUERY categoryId=1&categoryId=2
✔ HTTP INVALID_QUERY completed=false&completed=true
✔ HTTP INVALID_QUERY sort=id
✔ HTTP INVALID_QUERY q=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
✔ HEAD /api/health: статус и заголовки без тела
✔ HEAD /api/categories: статус и заголовки без тела
✔ HEAD /api/tasks: статус и заголовки без тела
✔ HEAD /api/tasks/4: статус и заголовки без тела
✔ HEAD отсутствующей задачи: 404 без тела
✔ OPTIONS: 204 без тела и CORS чтения
✔ POST /api/tasks: 405 и Allow
✔ PATCH /api/tasks/4: 405 и Allow
✔ DELETE /api/tasks/4: 405 и Allow
✔ PUT /api/categories: 405 и Allow
✔ POST /api/health: 405 и Allow
✔ Неизвестный путь /missing
✔ Неизвестный путь /api/missing
✔ Неизвестный путь /api/tasks/4/extra
✔ Фильтрация и запрещённое удаление не изменяют исходный набор
✔ Неожиданное исключение: 500 без утечки служебного текста
✔ id принимает 1
✔ id принимает 4
✔ id принимает 9007199254740991
✔ id отклоняет ""
✔ id отклоняет "0"
✔ id отклоняет "-1"
✔ id отклоняет "01"
✔ id отклоняет "1.5"
✔ id отклоняет "1e2"
✔ id отклоняет "4abc"
✔ id отклоняет " 4 "
✔ id отклоняет "9007199254740992"
✔ Пустой запрос возвращает все значения по умолчанию
✔ Нормализация false, категории и пробелов поиска
✔ true преобразуется в boolean
✔ INVALID_QUERY: unknown=1
✔ INVALID_QUERY: q=a&q=b
✔ INVALID_QUERY: completed=false&completed=true
✔ INVALID_QUERY: priority=low&priority=high
✔ INVALID_QUERY: categoryId=1&categoryId=2
✔ INVALID_QUERY: completed=
✔ INVALID_QUERY: completed=0
✔ INVALID_QUERY: completed=False
✔ INVALID_QUERY: priority=
✔ INVALID_QUERY: priority=HIGH
✔ INVALID_QUERY: categoryId=0
✔ INVALID_QUERY: categoryId=01
✔ INVALID_QUERY: categoryId=2abc
✔ INVALID_QUERY: categoryId=9007199254740992
✔ INVALID_QUERY: q=яяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяяя
✔ Граница q: 100 после trim и пустая строка разрешены
✔ Неизвестная положительная категория допустима как фильтр
✔ Фильтры отсутствуют: все задачи без мутации исходных данных
✔ AND: false, high, категория 2
✔ Поиск без учёта регистра и без изменения порядка
✔ Пустая выборка — массив, не ошибка
✔ Поиск по id, отсутствующая задача и разреженные id
✔ Логика работает с другим массивом, без жёстко заданных id
ℹ tests 90
ℹ pass 90
ℹ fail 0
```

![npm test](./screenshots/pr9/проверки/пр9%20npm%20test%20итог.png)

## Ручной протокол

Сервер запущен `npm start`, запросы — `curl -i` во втором терминале (заголовки `Date`, `Connection`, `Content-Length` опущены).

| № | Запрос | Ожидаемый результат | Фактический результат |
|---:|---|---|---|
| 1 | `GET /api/health` | 200, `ok` | 200 `{"data":{"status":"ok"}}`, `Content-Type: application/json; charset=utf-8`, `Cache-Control: no-store`, CORS |
| 2 | `GET /api/categories` | 200, три категории | 200, Учёба / Проект / Организация, `meta.total: 3` |
| 3 | `GET /api/tasks` | 200, 12 задач, фильтры по умолчанию | 200, id `[1, 4, 7, …, 34]`, `meta: { total: 12, filters: { completed: null, priority: null, categoryId: null, q: "" } }` |
| 4 | `GET /api/tasks?q=ПРОВЕР` (вариант) | id 7, 16; total 2 | Совпало (см. «Индивидуальный вариант») |
| 5 | `GET /api/tasks?q=xyz` | 200, `[]`, total 0 | 200 `{"data":[],"meta":{"total":0,…,"q":"xyz"}}` |
| 6 | `GET /api/tasks/4` | Задача с id 4 | 200, «Подготовить модель задач» (а не элемент с индексом 4) |
| 7 | `GET /api/tasks/2` и `/api/tasks/4abc` | 404 и 400, разные коды | 404 `TASK_NOT_FOUND` + `details: { id: 2 }`; 400 `INVALID_ID` |
| 8 | `?sort=id` и `?priority=high&priority=high` | 400 `INVALID_QUERY` | 400 «Неизвестный параметр: sort.»; 400 «Параметр priority указан несколько раз.» |
| 9 | `POST /api/tasks` | 405, Allow; число задач прежнее | 405, `Allow: GET, HEAD, OPTIONS`, `METHOD_NOT_ALLOWED`; затем `GET /api/tasks` → `total: 12` |
| 10 | `GET /api/unknown` | 404 `ROUTE_NOT_FOUND` в JSON | 404 `{"error":{"code":"ROUTE_NOT_FOUND","message":"Маршрут не найден."}}` |
| 11 | `HEAD /api/tasks` (`curl -I`) | 200, JSON-заголовки, без тела | 200, `Content-Type: application/json; charset=utf-8`, тела нет |
| 12 | `OPTIONS /api/tasks` | 204, CORS, без тела | 204, `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Methods: GET, HEAD, OPTIONS`, тела нет |
| 13 | Остановить и запустить сервер | Исходные данные доступны | После перезапуска `GET /api/tasks` → 12 задач `[1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34]` |

Дополнительно `GET /api/tasks?completed=true` открыт в браузере — 200 и задачи 1, 10, 16, 25, 31. Чтение из клиента ПР8 через этот сервер не выполнялось (не входит в обязательную часть).

![Ошибки и методы](./screenshots/pr9/ручные/пр9%20ошибки%20и%20методы.png)
![completed=true в браузере](./screenshots/pr9/ручные/пр9%20браузер%20completed=true.png)

## Исправленный дефект

**Симптом.** При первой, «упрощённой» реализации `parsePositiveId` через `Number.parseInt(raw, 10)` с проверкой `> 0` запрос `GET /api/tasks/4abc` возвращал задачу 4 вместо ошибки, `categoryId=01` и `categoryId=2abc` принимались как фильтры. Прогон `npm test` с этой версией:

```text
✖ Некорректный id 01
✖ Некорректный id 4abc
✖ Некорректный id 1.5
✖ Некорректный id 1e2
✖ Некорректный id 9007199254740992
✖ HTTP INVALID_QUERY categoryId=01
✖ HTTP INVALID_QUERY categoryId=2abc
✖ id отклоняет "01"
✖ id отклоняет "1.5"
✖ id отклоняет "1e2"
✖ id отклоняет "4abc"
✖ id отклоняет " 4 "
✖ id отклоняет "9007199254740992"
✖ INVALID_QUERY: categoryId=01
✖ INVALID_QUERY: categoryId=2abc
✖ INVALID_QUERY: categoryId=9007199254740992
ℹ pass 74
ℹ fail 16
✖ failing tests:
✖ Некорректный id 01
```

**Причина.** `parseInt` читает число с начала строки и молча отбрасывает остаток (`'4abc'` → 4, `'1e2'` → 1, `'1.5'` → 1), ведущий ноль не мешает (`'01'` → 1), а превышение безопасного диапазона не проверяется.

**Исправление.** Проверка всей строки `/^[1-9]\d*$/` (исключает знак, ноль, ведущие нули, точку, экспоненту, пробелы и буквы), затем `Number(raw)` и `Number.isSafeInteger`.

**Повторная проверка.** `npm test` — 90 из 90; `curl -i /api/tasks/4abc` → `400 INVALID_ID`.

## Контрольные вопросы

1. **Node.js и браузер.** В Node.js нет DOM, `window`, `localStorage`; есть доступ к сети как сервер, файловой системе и процессу. Язык тот же.
2. **Выбор маршрута** определяют метод и путь; query в путь не входит (`/tasks?q=API` → маршрут `/tasks`).
3. **`req.params` и query.** `params` — часть пути (`/tasks/:id`), query — параметры после `?`, необязательные и могут повторяться.
4. **`'false'`** — непустая строка, `Boolean('false') === true`; нужно явное сравнение со строками.
5. **Вся строка и `isSafeInteger`.** Иначе `4abc` превратится в 4, а очень большие числа потеряют точность и будут указывать на другую запись.
6. **200 для пустой выборки, 404 для задачи.** Коллекция существует и просто пуста; отдельный ресурс с этим id отсутствует.
7. **`TASK_NOT_FOUND` и `ROUTE_NOT_FOUND`.** Первый — маршрут верный, но записи нет; второй — такого адреса API нет вовсе.
8. **405 и 404.** 405 — ресурс есть, метод не поддерживается; `Allow` сообщает допустимые методы.
9. **`meta.total`** при фильтрах — число задач в выборке, а не во всём хранилище.
10. **Порядок middleware.** Обработчики выполняются в порядке регистрации: ранний 404 или `router.all` перехватили бы запросы раньше нужных маршрутов.
11. **Четыре параметра** `(error, req, res, next)` — по ним Express отличает обработчик ошибок от обычного middleware.
12. **Фабрика отдельно от порта** — тесты создают приложение, открывают его на свободном порту и закрывают; импорт не запускает сервер.
13. **При внутренней ошибке** — только общий код `INTERNAL_ERROR` и нейтральное сообщение, без стека и внутренних данных.
14. **CORS не авторизация** — это правило браузера о доступе JavaScript к ответу; прямой запрос `curl` CORS не ограничивает.
15. **ПР10:** добавить `POST`, `PATCH`, `DELETE` с проверкой тела (название, приоритет, существующая категория), расширить `Allow` и CORS-методы, `debug/reset` для клиента ПР8.

## Вывод

Реализованы `validation.js`, `task-service.js` и `routes.js`: собственный Express-API чтения с фильтрами, строгим разбором id и параметров, едиными JSON-ошибками и корректными 400/404/405, HEAD и OPTIONS. Подтверждено 90 автоматическими проверками (38 модульных + 52 HTTP), ручным протоколом из 13 запросов и сценарием варианта 7. Разобран дефект с `parseInt`, из-за которого `4abc` принимался как id 4. Ограничения этапа: данные только в памяти процесса, операции записи отсутствуют (405) — они будут добавлены в ПР10.
