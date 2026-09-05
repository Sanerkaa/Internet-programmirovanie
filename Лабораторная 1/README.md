# Лабораторная работа № 1 — «Знакомство с Django»

**Вариант 1 — «Библиотека»** (модель `Book`: `title`, `author`, `year`, `genre`, `is_available`)
НГУЭУ «НИНХ», дисциплина «Интернет-программирование».

## Что реализовано

| Этап | Что сделано | Где смотреть |
|---|---|---|
| Пара 1 | Проект `mysite`, приложение `core`, view `home` → «Hello, Django!», маршрутизация через `include()` | [`core/views.py`](core/views.py), [`core/urls.py`](core/urls.py), [`mysite/urls.py`](mysite/urls.py) |
| Пара 1 | `ALLOWED_HOSTS` и `CSRF_TRUSTED_ORIGINS` для домена Replit | [`mysite/settings.py`](mysite/settings.py) |
| Пара 2 | Модель `Book`, миграция, админ-панель, 8 записей в фикстуре | [`core/models.py`](core/models.py), [`core/admin.py`](core/admin.py), [`core/fixtures/books.json`](core/fixtures/books.json) |
| Пара 3 | `base.html` + наследование шаблонов, `ListView`, `DetailView`, статический CSS | [`core/templates/core/`](core/templates/core), [`static/css/style.css`](static/css/style.css) |
| Доп. задание | `ModelForm` + `CreateView` — добавление книги с сайта | [`core/forms.py`](core/forms.py), [`core/templates/core/book_form.html`](core/templates/core/book_form.html) |

## Маршруты

| URL | View | Назначение |
|---|---|---|
| `/` | `home` | Страница «Hello, Django!» из п. 5.2 |
| `/books/` | `BookListView` | Список книг + поиск по названию |
| `/books/<pk>/` | `BookDetailView` | Карточка книги |
| `/books/add/` | `BookCreateView` | Форма добавления книги (доп. задание) |
| `/admin/` | `admin.site.urls` | Административная панель |

## Запуск в Replit

1. Создать Repl по шаблону **Python**, загрузить в него файлы этой папки.
2. В Shell установить зависимости и подготовить БД:

```bash
pip install -r requirements.txt
python manage.py migrate
python manage.py loaddata books
DJANGO_SUPERUSER_USERNAME=admin \
DJANGO_SUPERUSER_PASSWORD=admin12345 \
DJANGO_SUPERUSER_EMAIL=admin@example.com \
python manage.py createsuperuser --noinput
```

3. Запустить сервер:

```bash
python manage.py runserver 0.0.0.0:8000
```

4. Открыть webview. Главная страница — «Hello, Django!», каталог — `/books/`, админка — `/admin/` (логин `admin`, пароль `admin12345`).

## Запуск локально

Django 5.2 требует Python 3.10+. Локально проект проверялся на Django 4.2 (совместим по используемому API) — код одинаков для обеих веток.

```bash
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
python manage.py migrate && python manage.py loaddata books
python manage.py runserver
```

## Учебные упрощения

* `ALLOWED_HOSTS = ["*"]` — только для лабораторной работы; в реальном проекте список хостов задаётся явно.
* `DEBUG = True` и `SECRET_KEY` в открытом виде — так генерирует `django-admin startproject`; для продакшена выносятся в переменные окружения.
* `db.sqlite3` не хранится в репозитории (см. `.gitignore`) — база восстанавливается командами `migrate` + `loaddata books`.
