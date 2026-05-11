# Boteke: что уже реализовано в проекте

Документ описывает текущее состояние проекта: backend, frontend, Telegram-интеграцию, графовый builder, данные, ограничения и технические детали. Это инвентаризация уже сделанной работы, не roadmap.

## 1. Общая архитектура

Проект состоит из трех основных сервисов:

- `frontend` - React/Vite приложение на порту `5173`.
- `backend` - FastAPI приложение на порту `8000`.
- `db` - PostgreSQL 16.

Запуск локально идет через `docker-compose.yml`.

Backend стартует командой:

```bash
alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

То есть миграции применяются автоматически при старте backend-контейнера.

Frontend использует Vite и проксирует API на backend через `/api`.

## 2. Backend

### 2.1 FastAPI приложение

Точка входа:

- `backend/app/main.py`

Подключенные роутеры:

- `/auth` - регистрация, логин, текущий пользователь.
- `/bots` - CRUD ботов, Telegram connect/disconnect.
- `/buttons` - legacy-кнопки старого конструктора.
- `/forms` - формы и вопросы.
- `/leads` - заявки.
- `/bots/{bot_id}/scenario` - графовые сценарии.
- `/webhook/{secret}` - Telegram webhook.
- `/bots/{bot_id}/admin-code` - код привязки администратора.
- `/admin` - platform admin endpoints.

Root endpoint:

- `GET /` возвращает `{"status": "ok", "service": "Boteke API"}`.

### 2.2 Авторизация

Файлы:

- `backend/app/api/auth.py`
- `backend/app/core/security.py`
- `backend/app/core/deps.py`
- `backend/app/models/user.py`
- `backend/app/schemas/user.py`

Реализовано:

- Регистрация пользователя.
- Логин пользователя.
- JWT access token.
- Получение текущего пользователя через `GET /auth/me`.
- Проверка пользователя в protected endpoints через `get_current_user`.
- Хеширование паролей.

Frontend хранит токен в `localStorage`.

### 2.3 Боты

Файлы:

- `backend/app/api/bots.py`
- `backend/app/models/bot.py`
- `backend/app/schemas/bot.py`

Реализовано:

- `GET /bots` - список ботов текущего пользователя.
- `POST /bots` - создать бота.
- `GET /bots/{bot_id}` - получить бота.
- `PUT /bots/{bot_id}` - обновить бота.
- `DELETE /bots/{bot_id}` - удалить бота.
- `POST /bots/{bot_id}/connect` - подключить Telegram-бота по токену.
- `POST /bots/{bot_id}/disconnect` - отключить Telegram-бота.

Модель `Bot` хранит:

- владельца `user_id`;
- название;
- описание;
- тип бизнеса;
- язык;
- приветственный текст legacy-логики;
- зашифрованный Telegram token;
- Telegram username;
- webhook secret;
- статус активности;
- дату создания.

### 2.4 Подключение Telegram

Файл:

- `backend/app/api/bots.py`

При подключении:

1. Backend проверяет токен через Telegram `getMe`.
2. Генерирует `webhook_secret`.
3. Собирает URL вида:

```text
{APP_URL}/webhook/{webhook_secret}
```

4. Вызывает Telegram `setWebhook`.
5. Шифрует и сохраняет токен.
6. Сохраняет username Telegram-бота.
7. Переводит бота в `is_active = True`.

При отключении:

1. Backend вызывает Telegram `deleteWebhook`.
2. Очищает token, username и webhook secret.
3. Переводит бота в `is_active = False`.

### 2.5 Формы

Файлы:

- `backend/app/api/forms.py`
- `backend/app/models/form.py`
- `backend/app/schemas/form.py`

Реализовано:

- `GET /bots/{bot_id}/forms` - список форм бота.
- `POST /bots/{bot_id}/forms` - создать форму.
- `GET /forms/{form_id}` - получить форму.
- `PUT /forms/{form_id}` - обновить форму.
- `DELETE /forms/{form_id}` - удалить форму.
- `GET /forms/{form_id}/questions` - список вопросов.
- `POST /forms/{form_id}/questions` - создать вопрос.
- `PUT /questions/{question_id}` - обновить вопрос.
- `DELETE /questions/{question_id}` - удалить вопрос.

Модель `Form` хранит:

- `bot_id`;
- название;
- описание;
- intro message;
- success message;
- дату создания.

Модель `FormQuestion` хранит:

- `form_id`;
- текст вопроса;
- тип вопроса;
- варианты выбора в JSON;
- обязательность;
- порядок сортировки.

### 2.6 Заявки

Файлы:

- `backend/app/api/leads.py`
- `backend/app/models/lead.py`
- `backend/app/schemas/lead.py`

Реализовано:

- `GET /bots/{bot_id}/leads` - список заявок бота.
- Фильтрация заявок по статусу через query param `status`.
- `GET /leads/{lead_id}` - получить заявку.
- `PUT /leads/{lead_id}/status` - обновить статус заявки и комментарий.

Статусы:

- `new`;
- `in_progress`;
- `completed`;
- `cancelled`.

Модель `Lead` хранит:

- `bot_id`;
- `form_id`;
- Telegram user id;
- Telegram username;
- Telegram first name;
- ответы формы в JSON;
- статус;
- комментарий;
- дату создания.

### 2.7 Администраторы и уведомления

Файлы:

- `backend/app/api/admin.py`
- `backend/app/models/admin.py`
- `backend/app/api/webhook.py`

Реализовано:

- Генерация одноразового кода для привязки Telegram-администратора.
- Команда `/admin <code>` внутри Telegram-бота.
- Сохранение администратора бота.
- Уведомления администраторам о новых заявках.

Когда форма завершена, backend создает заявку и отправляет уведомление активным администраторам.

### 2.8 Legacy-кнопки

Файлы:

- `backend/app/api/buttons.py`
- `backend/app/models/button.py`
- `backend/app/schemas/button.py`

Реализованы старые endpoints кнопок:

- `GET /bots/{bot_id}/buttons`;
- `POST /bots/{bot_id}/buttons`;
- `PUT /buttons/{button_id}`;
- `DELETE /buttons/{button_id}`.

Legacy-кнопки сохранены для:

- обратной совместимости;
- автоконвертации старых данных в новый граф;
- fallback-логики Telegram, если опубликованного графа нет.

Поддерживаемые action types:

- `open_form`;
- `show_text`;
- `show_cards`;
- `open_url`;
- `back_to_menu`.

## 3. Графовые сценарии

### 3.1 Модель сценария

Файлы:

- `backend/app/models/scenario.py`
- `backend/app/schemas/scenario.py`
- `backend/app/api/scenarios.py`
- `backend/alembic/versions/9f4f8e0a2c7d_add_bot_scenarios.py`

Модель `BotScenario` хранит:

- `bot_id`;
- draft nodes JSON;
- draft edges JSON;
- draft viewport JSON;
- published nodes JSON;
- published edges JSON;
- `published_at`;
- `updated_at`.

Также в `BotSession` добавлено поле:

- `current_node_id`.

Это нужно, чтобы Telegram runtime понимал, на каком узле графа сейчас находится пользователь.

### 3.2 API сценариев

Реализовано:

- `GET /bots/{bot_id}/scenario`;
- `PUT /bots/{bot_id}/scenario`;
- `POST /bots/{bot_id}/scenario/publish`.

`GET scenario`:

- возвращает draft-сценарий;
- если сценария еще нет, автоматически конвертирует legacy-кнопки и формы в граф.

`PUT scenario`:

- сохраняет draft nodes;
- сохраняет draft edges;
- сохраняет viewport.

`POST publish`:

- валидирует draft;
- при успехе копирует draft в published;
- проставляет `published_at`;
- возвращает результат публикации.

### 3.3 Автоконвертация legacy-данных

Файл:

- `backend/app/api/scenarios.py`

Реализована автоконвертация:

- `start -> welcome text -> menu`;
- каждая старая кнопка становится edge из `menu`;
- `open_form` становится `form` node;
- `open_url` становится `link` node;
- остальные кнопки становятся `text` node;
- `back_to_menu` ведет обратно в `menu`;
- если кнопок нет, создается `end` node.

### 3.4 Валидация сценариев

Файл:

- `backend/app/api/scenarios.py`

Backend проверяет:

- должен быть ровно один `start`;
- все edges должны вести между существующими nodes;
- не должно быть unreachable nodes;
- у `menu`, `buttons`, `reply_keyboard` должен быть хотя бы один переход;
- у каждого перехода из меню должна быть подпись;
- у `form` должен быть валидный `form_id`;
- у `link` должен быть корректный URL;
- у `photo` и `file` должен быть корректный URL;
- у `card` должен быть заголовок;
- у `condition` должно быть минимум два выхода.

Frontend также имеет свою валидацию перед публикацией.

## 4. Telegram webhook runtime

Файл:

- `backend/app/api/webhook.py`

Webhook endpoint:

- `POST /webhook/{secret}`.

Runtime умеет:

- принимать Telegram message updates;
- принимать callback query updates;
- запускать опубликованный граф по `/start`;
- использовать legacy fallback, если опубликованного графа нет;
- вести пользователя по текущему состоянию `BotSession`;
- сохранять ответы формы;
- создавать заявки;
- уведомлять администраторов.

### 4.1 Поддерживаемые graph nodes

Реализованы узлы:

- `start`;
- `text`;
- `menu`;
- `buttons`;
- `reply_keyboard`;
- `form`;
- `link`;
- `photo`;
- `file`;
- `card`;
- `delay`;
- `condition`;
- `end`.

### 4.2 Поведение узлов

`start`:

- техническая точка входа;
- автоматически переходит к первому target.

`text`:

- отправляет текстовое сообщение;
- автоматически идет дальше по первому переходу.

`menu` / `buttons`:

- отправляет inline keyboard;
- edge label становится текстом кнопки;
- callback data имеет формат `graph:{edge_id}`;
- runtime ждет callback.

`reply_keyboard`:

- отправляет Telegram reply keyboard внизу поля ввода;
- пользователь нажимает кнопку, Telegram присылает обычный text message;
- runtime ищет edge с совпадающим label;
- если label найден, идет в target edge.

`form`:

- загружает форму и вопросы;
- отправляет intro message, если он есть;
- задает вопросы по порядку;
- сохраняет ответы в session;
- после последнего вопроса создает Lead;
- отправляет success message;
- уведомляет администраторов;
- продолжает граф по следующему переходу.

`link`:

- отправляет сообщение с inline URL-кнопкой;
- затем продолжает сценарий по первому переходу.

`photo`:

- отправляет фото по URL;
- поддерживает caption;
- затем продолжает сценарий.

`file`:

- отправляет документ по URL;
- поддерживает caption;
- затем продолжает сценарий.

`card`:

- отправляет карточку как текст или фото с caption;
- поддерживает title, body, price, image URL;
- если есть исходящие edges, показывает inline-кнопки и ждет callback;
- если edges нет, продолжает сценарий.

`delay`:

- делает паузу;
- максимальная пауза ограничена 30 секундами;
- затем продолжает сценарий.

`condition`:

- смотрит последний ответ пользователя из формы;
- сравнивает его с `condition_value` на исходящих edges;
- если совпадения нет, использует default edge или первый edge.

`end`:

- очищает текущий node/session state;
- завершает ветку.

### 4.3 Legacy fallback

Если опубликованного графа нет:

- `/start` показывает legacy main menu из `bot_buttons`;
- старые inline callbacks обрабатываются через `btn:{id}`;
- поддерживается показ текста;
- поддерживается ссылка;
- поддерживается возврат в меню.

## 5. Frontend

### 5.1 Стек

Файлы:

- `frontend/package.json`

Используется:

- React 18;
- Vite;
- Tailwind CSS;
- React Router;
- Zustand;
- Axios;
- `@xyflow/react` для canvas/graph editor;
- `lucide-react` для иконок.

### 5.2 API слой

Файлы:

- `frontend/src/api/client.js`;
- `frontend/src/api/auth.js`;
- `frontend/src/api/bots.js`;
- `frontend/src/api/buttons.js`;
- `frontend/src/api/forms.js`;
- `frontend/src/api/leads.js`;
- `frontend/src/api/scenarios.js`.

`client.js`:

- создает Axios client с `baseURL: /api`;
- добавляет Bearer token из `localStorage`;
- при `401` очищает token и отправляет на `/login`.

### 5.3 Auth store

Файл:

- `frontend/src/store/authStore.js`

Реализовано:

- хранение user;
- хранение token;
- login;
- logout;
- setUser.

Token хранится в `localStorage`.

### 5.4 Routing

Файл:

- `frontend/src/router.jsx`

Реализованы routes:

- `/` - landing;
- `/login` - login;
- `/register` - register;
- `/dashboard` - dashboard;
- `/bots/:id/builder` - новый builder;
- `/bots/:id/leads` - redirect в builder с modal `leads`;
- `/bots/:id/connect` - redirect в builder с modal `connect`;
- `/bots/:id/settings` - redirect в builder с modal `settings`.

Есть guards:

- `RequireAuth`;
- `RequireGuest`.

## 6. Dashboard

Файл:

- `frontend/src/pages/DashboardPage.jsx`

Реализовано:

- список ботов пользователя;
- создание нового бота;
- переход в builder;
- отображение кратких метрик/состояния;
- logout;
- UI для пустого состояния.

При создании бота пользователь переводится в:

```text
/bots/{bot.id}/builder
```

## 7. Builder

Файл:

- `frontend/src/pages/BuilderPage.jsx`

Это основной frontend-экран конструктора.

### 7.1 Общий режим

Builder сейчас работает как полноэкранный редактор:

- перекрывает старый `BotLayout`;
- показывает верхнюю панель;
- холст занимает почти весь экран;
- палитра блоков открывается слева через drawer;
- inspector открывается справа при выборе node или edge;
- заявки, подключение и настройки открываются как modal overlay.

### 7.2 Canvas

Используется `@xyflow/react`.

Реализовано:

- отображение nodes;
- отображение edges;
- drag nodes;
- connect nodes;
- minimap;
- controls;
- background grid;
- fit view;
- zoom/pan.

### 7.3 Узлы builder

Frontend знает типы:

- `start`;
- `text`;
- `menu`;
- `buttons`;
- `reply_keyboard`;
- `form`;
- `link`;
- `photo`;
- `file`;
- `card`;
- `delay`;
- `condition`;
- `end`.

Для каждого типа есть:

- label;
- hint;
- icon;
- accent color;
- background color;
- default data.

### 7.4 Палитра блоков

Палитра разделена на группы:

- базовые;
- контент;
- логика.

В палитре есть:

- текст;
- меню;
- нижнее меню;
- форма;
- карточка;
- фото;
- файл;
- ссылка;
- условие;
- задержка;
- финал.

Блок можно:

- добавить кликом;
- перетащить на canvas.

### 7.5 Шаблоны

Реализованы шаблоны:

- `Заявка + контакты`;
- `Каталог услуг`.

Шаблон создает готовые nodes и edges.

### 7.6 Inspector

Inspector справа позволяет редактировать:

- выбранный node;
- выбранный edge.

Для edge:

- label кнопки/перехода;
- row;
- order;
- condition value;
- удаление edge.

Для `text`:

- текст сообщения.

Для `menu` и `reply_keyboard`:

- текст перед кнопками;
- список исходящих кнопок;
- добавление новой кнопки;
- переход к редактированию edge.

Для `form`:

- выбор существующей формы;
- создание базовой формы.

Для `link`:

- текст сообщения;
- текст кнопки;
- URL.

Для `photo`:

- URL изображения;
- подпись.

Для `file`:

- URL файла;
- подпись.

Для `card`:

- описание;
- цена/подпись;
- URL изображения.

Для `delay`:

- пауза в секундах.

Для `condition`:

- показана подсказка по работе условий.

### 7.7 Autosave

Реализовано автосохранение draft:

- с debounce примерно 700 мс;
- сохраняет nodes;
- сохраняет edges;
- сохраняет viewport.

В верхней панели показывается состояние:

- draft сохраняется;
- draft сохранен;
- ошибка сохранения.

### 7.8 Publish

Кнопка публикации:

- запускает frontend validation;
- сохраняет draft;
- вызывает backend publish;
- показывает success/error notification;
- обновляет `published_at`.

Черновик не влияет на Telegram до публикации.

### 7.9 Undo/redo

Реализована базовая история изменений:

- undo;
- redo;
- хранение последних состояний nodes/edges.

### 7.10 Desktop-first

На маленьких экранах builder не показывает полный редактор.

Вместо этого отображается сообщение:

- открыть конструктор на компьютере.

## 8. Модалки внутри builder

### 8.1 Заявки

Открывается через верхнюю кнопку `Заявки`.

Реализовано:

- modal overlay поверх canvas;
- загрузка списка заявок;
- фильтр по статусу;
- таблица заявок;
- открытие заявки;
- просмотр ответов;
- комментарий;
- смена статуса.

### 8.2 Telegram

Открывается через верхнюю кнопку `Telegram`.

Реализовано:

- отображение статуса подключения;
- отображение Telegram username;
- ввод токена;
- подключение бота;
- отключение бота;
- генерация кода привязки администратора;
- подсказка команды `/admin <code>`.

### 8.3 Настройки

Открывается через верхнюю кнопку `Настройки`.

Реализовано:

- редактирование названия бота;
- редактирование описания;
- редактирование legacy welcome text;
- сохранение настроек;
- удаление бота с подтверждением.

### 8.4 Redirect старых страниц

Старые страницы:

- `LeadsPage.jsx`;
- `ConnectPage.jsx`;
- `SettingsPage.jsx`;

теперь являются redirect-страницами:

- `/bots/:id/leads` -> `/bots/:id/builder?panel=leads`;
- `/bots/:id/connect` -> `/bots/:id/builder?panel=connect`;
- `/bots/:id/settings` -> `/bots/:id/builder?panel=settings`.

## 9. UI и стили

Файл:

- `frontend/src/index.css`

Реализовано:

- Tailwind base/components/utilities;
- глобальный шрифт Inter;
- общие кнопки;
- общие input стили;
- card styles;
- builder-specific input/button styles;
- React Flow background;
- React Flow edge label styles;
- React Flow controls styles;
- React Flow minimap styles;
- анимации modal/toast/inspector/drawer.

## 10. Landing, login, register

Файлы:

- `frontend/src/pages/LandingPage.jsx`;
- `frontend/src/pages/LoginPage.jsx`;
- `frontend/src/pages/RegisterPage.jsx`.

Реализовано:

- публичная landing page;
- login page;
- register page;
- переходы после авторизации;
- визуальные секции маркетинговой страницы.

## 11. Миграции и база данных

Alembic настроен в:

- `backend/alembic.ini`;
- `backend/alembic/env.py`;
- `backend/alembic/versions`.

Миграции:

- `1706141ec566_initial.py` - базовая структура.
- `9f4f8e0a2c7d_add_bot_scenarios.py` - сценарии и `current_node_id`.

Таблицы проекта:

- users;
- bots;
- bot_buttons;
- forms;
- form_questions;
- leads;
- bot_sessions;
- bot_admins;
- admin_connect_codes;
- bot_scenarios.

## 12. Локальная разработка и webhook

Для локальной разработки Telegram webhook нужен публичный HTTPS URL.

Сейчас используется подход:

- backend локально на `localhost:8000`;
- ngrok пробрасывает порт 8000;
- `APP_URL` в `.env` должен быть HTTPS ngrok URL.

Telegram требует HTTPS webhook URL.

Пример:

```text
APP_URL=https://your-ngrok-domain.ngrok-free.dev
```

После изменения `.env` backend-контейнер нужно пересоздать или перезапустить так, чтобы он перечитал env.

## 13. Что уже проверялось

В процессе разработки запускались:

```bash
python -m compileall backend\app
npm run build
docker compose restart backend frontend
docker compose restart frontend
```

Frontend build проходит.

Backend Python-компиляция проходила после изменений webhook/scenarios.

## 14. Текущие ограничения

### 14.1 Builder

- `BuilderPage.jsx` сейчас слишком большой и содержит много ответственностей.
- Модалки заявок, Telegram и настроек находятся прямо в builder-файле.
- Валидация дублируется на frontend и backend.
- Нет полноценного preview сценария в виде Telegram-чата.
- Нет визуальных ошибок прямо на node cards.
- Нет copy/paste/duplicate nodes.
- Нет auto-layout.
- Нет полноценной библиотеки шаблонов.

### 14.2 Backend runtime

- `webhook.py` содержит Telegram client, runtime, forms flow, legacy fallback и endpoint в одном файле.
- Нет автоматических тестов runtime.
- Нет отдельной typed-схемы graph nodes.
- Graph хранится как JSON без строгой database-нормализации.
- Telegram API ошибки почти не логируются и не прокидываются в аналитический слой.

### 14.3 Медиа

- Фото и файлы сейчас отправляются по URL.
- Нет upload media в систему.
- Нет media storage.
- Нет проверки, что URL является прямой ссылкой на изображение/файл.

### 14.4 Legacy

- Старые buttons endpoints еще существуют.
- Legacy fallback нужен для совместимости, но усложняет runtime.
- Часть legacy form callback логики может быть неполной и требует отдельной проверки перед production.

### 14.5 UI-код

- В некоторых старых файлах остались mojibake-строки.
- Новый builder частично исправлен, но не весь проект приведен к чистой UTF-8 кириллице.
- `BotLayout` все еще содержит старый sidebar, хотя builder теперь перекрывает его fullscreen-режимом.

## 15. Ключевые файлы

Backend:

- `backend/app/main.py`
- `backend/app/api/auth.py`
- `backend/app/api/bots.py`
- `backend/app/api/forms.py`
- `backend/app/api/leads.py`
- `backend/app/api/buttons.py`
- `backend/app/api/scenarios.py`
- `backend/app/api/webhook.py`
- `backend/app/api/admin.py`
- `backend/app/models/*`
- `backend/app/schemas/*`
- `backend/alembic/versions/*`

Frontend:

- `frontend/src/pages/BuilderPage.jsx`
- `frontend/src/pages/DashboardPage.jsx`
- `frontend/src/pages/LandingPage.jsx`
- `frontend/src/pages/LoginPage.jsx`
- `frontend/src/pages/RegisterPage.jsx`
- `frontend/src/pages/LeadsPage.jsx`
- `frontend/src/pages/ConnectPage.jsx`
- `frontend/src/pages/SettingsPage.jsx`
- `frontend/src/api/*`
- `frontend/src/router.jsx`
- `frontend/src/store/authStore.js`
- `frontend/src/index.css`

Docs:

- `docs/saas-builder-roadmap.md`
- `docs/implemented-features.md`

## 16. Итоговое состояние

На текущий момент проект реализует рабочий MVP+:

- пользователи могут регистрироваться и входить;
- могут создавать ботов;
- могут подключать Telegram-бота через токен;
- могут собирать графовый сценарий;
- draft сохраняется отдельно от published;
- published graph реально исполняется Telegram webhook;
- формы собирают ответы;
- заявки сохраняются;
- администраторы могут получать уведомления;
- заявки, Telegram и настройки доступны из builder через модальные панели.

Проект уже имеет правильное продуктовое направление, но перед дальнейшим ростом ему нужен технический рефакторинг:

- разделить большой builder-файл;
- вынести backend runtime в сервисы;
- добавить тесты;
- ввести строгий контракт graph node types;
- очистить старые mojibake-строки;
- добавить media upload и preview.

