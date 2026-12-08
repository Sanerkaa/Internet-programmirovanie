# АвтоДеталь 2.0 — платформа магазина автозапчастей

Итоговый проект трека 0 (React + Django REST). Студент: Чуприна Полина.
Вариант **Д11-М4**: домен Д11 «Автозапчасти», модуль М4 «Отчёты для менеджера» —
тот же шифр, что в итоговом задании лабораторной №0.3. Её проект стал бэкендом.

```
backend/    Django 6.1 + Django REST Framework, SimpleJWT, SQLite
frontend/   Vite 8 + React 19 + React Router 8, Recharts
```

Покупатели работают на витрине React, менеджеры — в рабочем месте React (`/staff`).
Все правила проверяет сервер: остатки, правило гаража (Д11), период отчёта (М4), переходы
статусов, права. Интерфейс только подсказывает и не даёт ошибиться.

## Роли

| Роль | Кто это | Где работает |
|---|---|---|
| Гость | не вошёл | каталог, карточка запчасти, корзина |
| Покупатель | зарегистрированный пользователь | + гараж, оформление заказа, мои заказы, профиль |
| Менеджер | группа «Менеджеры» или суперпользователь (`is_manager: true` в `/api/auth/me/`) | рабочее место `/staff`: заказы, запчасти, отчёты |
| Администратор | суперпользователь | всё, что может менеджер, плюс admin panel Django для справочников |

## Сценарии

1. Покупатель может найти запчасть по названию, артикулу или описанию без учёта регистра (в том числе кириллицей), отфильтровать по категории, по автомобилю (марка → модель → год) и по наличию, выбрать сортировку. Все условия хранятся в адресе, ссылку можно открыть в новой вкладке.
2. Покупатель может сохранить свои машины в «гараж» (год проверяется по годам выпуска модели) и отобрать каталог по любой из них в один клик.
3. Покупатель видит на карточке запчасти, подходит ли она к каждой машине из его гаража.
4. Покупатель может положить запчасти в корзину (не больше остатка). Корзина сохраняется в браузере, а неподходящие к гаражу позиции помечены уже в корзине.
5. Покупатель может оформить заказ. Если в заказе есть запчасти, которые не подходят ни к одной его машине, сервер требует явного подтверждения (правило Д11). Остатки списываются в одной транзакции.
6. Покупатель может посмотреть историю заказов, открыть заказ и отменить его, пока он «Новый». Товары при этом возвращаются на склад.
7. Покупатель может изменить в профиле имя, фамилию и почту.
8. Менеджер может отфильтровать заказы по статусу и перевести заказ только в допустимый следующий статус.
9. Менеджер может добавить или изменить запчасть: фото с предпросмотром, совместимые модели, скрытие с витрины. Новая запчасть сразу видна в каталоге.
10. Менеджер может открыть отчёт за период (по умолчанию 30 дней): выручка по дням, заказы по статусам, топ-10 запчастей с сортировкой по столбцам. Отчёт можно скачать в CSV (модуль М4).
11. Покупатель, открывший `/staff`, видит «Нет доступа». API рабочего места с его токеном отвечает 403.

### Модели

| Модель | Поля | Связи |
|---|---|---|
| `accounts.User` | стандартные поля `AbstractUser` | — |
| `catalog.Category` | name, slug | — |
| `catalog.Manufacturer` | name, country | — |
| `catalog.CarMake` | name | — |
| `catalog.CarModel` | name, year_from, year_to | FK → CarMake |
| `catalog.Part` | name, slug, article, description, price, stock, image, is_universal, is_active, search_index | FK → Category, FK → Manufacturer, M2M → CarModel |
| `garage.GarageCar` | year | FK → User, FK → CarModel |
| `orders.Order` | status (choices), full_name, phone, address, comment, created_at | FK → User |
| `orders.OrderItem` | price (снимок цены), quantity | FK → Order, FK → Part |

Ограничения в базе: `part_price_positive`, `car_model_years_order` (CheckConstraint),
`car_model_unique`, `garage_car_unique` (UniqueConstraint), `order_item_quantity_positive`.

### Схема базы данных

```mermaid
erDiagram
    User ||--o{ GarageCar : "гараж"
    User ||--o{ Order : "заказы"
    CarMake ||--o{ CarModel : "модели"
    CarModel ||--o{ GarageCar : ""
    CarModel }o--o{ Part : "совместимость"
    Category ||--o{ Part : ""
    Manufacturer ||--o{ Part : ""
    Order ||--|{ OrderItem : "позиции"
    Part ||--o{ OrderItem : ""
```

### Бизнес-правило домена (Д11)

У покупателя есть «гараж» — сохранённые автомобили (модель + год). Каталог фильтруется по
любому из них в один клик. При оформлении заказа покупатель получает предупреждение, если
запчасть не совместима ни с одним автомобилем из гаража (универсальные запчасти — масло, щётки
и т.п. — подходят ко всем). Предупреждение не запрещает покупку: запчасть могут брать «для другой машины».

В версии 2.0 правило проверяет API. Если заказ содержит такие запчасти, `POST /api/orders/`
без `"confirm_incompatible": true` получает 400 со списком запчастей. React заранее помечает
их в корзине и на странице оформления и показывает флажок подтверждения.
Год машины в гараже должен попадать в годы выпуска модели, иначе 400 по полю `year`.

Переходы статусов описаны один раз, словарём `ALLOWED_TRANSITIONS` в `backend/orders/services.py`:
`new → confirmed | cancelled`, `confirmed → shipped | cancelled`, `shipped → done`.
API заказа менеджера отдаёт поле `allowed_transitions`: React рисует только эти кнопки, а сервер
проверяет переход по тому же словарю.

### Модуль М4 «Отчёты для менеджера»

В API адрес `GET /api/manager/reports/?date_from=&date_to=` доступен только менеджеру, остальным 403.
Без дат отчёт строится за последние 30 дней. Если «с» позже «по», сервер отвечает 400.
Выручка по дням считается без отменённых заказов. Отчёт содержит число заказов по статусам и
топ-10 запчастей. Агрегаты считает база данных. CSV формирует сервер (`/csv/`).

В React отчёт открывается на странице `/staff/reports`:
- период хранится в адресе;
- графики Recharts: линия выручки по дням и столбцы по статусам;
- топ-10 сортируется щелчком по заголовку на клиенте;
- CSV скачивается через `fetch` с токеном и `Blob`.

## Адреса API

Все адреса под `/api/`. По умолчанию нужен вход (`IsAuthenticated`); открытые адреса разрешены явно.
Ошибки — в формате DRF: `{"поле": ["…"]}` или `{"detail": "…"}`.
Полная схема с параметрами: Swagger UI на http://127.0.0.1:8000/api/docs/ (Р7).

| Метод | Адрес | Доступ | Что делает |
|---|---|---|---|
| POST | `/api/auth/token/` | все | вход: пара токенов access (15 мин) и refresh (7 дней) |
| POST | `/api/auth/token/refresh/` | все | новый access по refresh |
| POST | `/api/auth/register/` | все | регистрация покупателя (пароль проверяется валидаторами Django) |
| GET, PATCH | `/api/auth/me/` | вошедший | профиль и роль (`is_manager`); изменение имени и почты |
| GET | `/api/catalog/parts/` | все | каталог по 8 на страницу: `search`, `category`, `manufacturer`, `make`, `model`, `year`, `garage`, `in_stock`, `ordering`, `page` |
| GET | `/api/catalog/parts/{id}/` | все | карточка: описание, совместимые модели, `garage_fit` для вошедшего |
| GET | `/api/catalog/categories/` | все | категории |
| GET | `/api/catalog/manufacturers/` | все | производители |
| GET | `/api/catalog/car-models/` | все | модели автомобилей с маркой и годами выпуска |
| GET, POST | `/api/garage/` | вошедший | мои машины; добавить машину (год проверяется) |
| DELETE | `/api/garage/{id}/` | владелец | убрать машину (чужая — 404) |
| POST | `/api/garage/check/` | вошедший | какие из `part_ids` не подходят к гаражу |
| GET, POST | `/api/orders/` | вошедший | мои заказы; оформить заказ |
| GET | `/api/orders/{id}/` | владелец | заказ (чужой — 404) |
| POST | `/api/orders/{id}/cancel/` | владелец | отменить «Новый» заказ, остатки возвращаются |
| GET | `/api/manager/orders/?status=` | менеджер | все заказы с фильтром по статусу |
| GET | `/api/manager/orders/{id}/` | менеджер | заказ с покупателем и `allowed_transitions` |
| POST | `/api/manager/orders/{id}/transition/` | менеджер | сменить статус (недопустимый переход — 400) |
| GET, POST | `/api/manager/parts/` | менеджер | все запчасти, включая скрытые; добавить (multipart с фото) |
| GET, PATCH | `/api/manager/parts/{id}/` | менеджер | запчасть; изменить, загрузить фото |
| GET | `/api/manager/reports/?date_from=&date_to=` | менеджер | отчёт М4 за период |
| GET | `/api/manager/reports/csv/?date_from=&date_to=` | менеджер | тот же отчёт файлом CSV |
| GET | `/api/schema/`, `/api/docs/` | все | схема OpenAPI и Swagger UI |

### Примеры

**Вход** — `POST /api/auth/token/`

```json
{"username": "buyer", "password": "Buyer-2026"}
```
```json
{"refresh": "eyJhbGciOiJIUzI1NiIs…", "access": "eyJhbGciOiJIUzI1NiIs…"}
```

**Каталог по машине из гаража** — `GET /api/catalog/parts/?search=колод&garage=1&page_size=1`

```json
{
  "count": 1, "next": null, "previous": null,
  "results": [{
    "id": 1, "name": "Колодки тормозные передние", "slug": "pads-front-vesta",
    "article": "BP-8450", "category": "Тормозная система", "category_slug": "brakes",
    "manufacturer": "TRW", "price": 2890.0, "stock": 14,
    "image": "http://127.0.0.1:8000/media/parts/pads-front-vesta.jpg", "is_universal": false
  }]
}
```

**Оформление заказа** — `POST /api/orders/`. Клиент присылает только выбор: запчасти,
количество и получателя. Цену, если её прислать, сервер игнорирует.

```json
{
  "full_name": "Анна Смирнова", "phone": "+7 900 123-45-67", "address": "Самара, ул. Ленина, 1",
  "comment": "", "confirm_incompatible": false,
  "items": [{"part_id": 16, "quantity": 1}, {"part_id": 19, "quantity": 1}]
}
```

Запчасть не подходит к машинам из гаража (Д11) — `400`:

```json
{"confirm_incompatible": ["Не подходят ни к одному автомобилю из вашего гаража: «Амортизатор задний». Подтвердите, что заказываете их сознательно."]}
```

Больше остатка — `400`, данные не изменились:

```json
{"items": ["Запчасти «Колодки тормозные передние» на складе 14 шт., а в корзине 99."]}
```

С `"confirm_incompatible": true` — `201`, в ответе заказ с ценами из базы, `total_price` и `status: "new"`.

**Смена статуса** — `POST /api/manager/orders/7/transition/`, тело `{"status": "new"}`, ответ `400`:

```json
{"status": ["Заказ №7 нельзя перевести из статуса «Подтверждён» в «Новый»."]}
```

**Отчёт М4** — `GET /api/manager/reports/?date_from=2026-12-01&date_to=2026-12-08`

```json
{
  "date_from": "2026-12-01", "date_to": "2026-12-08",
  "totals": {"revenue": 26610.0, "orders": 3},
  "revenue_by_day": [{"day": "2026-12-02", "revenue": 9890.0, "orders": 1}, …],
  "orders_by_status": [{"label": "Новый", "count": 1}, {"label": "Подтверждён", "count": 2}, …],
  "top_parts": [{"article": "VA-D59", "name": "Аккумулятор 60 А·ч", "quantity": 2, "revenue": 17980.0}, …]
}
```

Неверный период — `400`: `{"non_field_errors": ["Дата «с» не может быть позже даты «по»."]}`.
С токеном покупателя — `403`: `{"detail": "Раздел доступен только менеджерам магазина."}`.

## Запуск

Нужны Python 3.12+ и Node.js 20+. Команды для Windows (PowerShell); на Linux/macOS —
`python3 -m venv venv` и `source venv/bin/activate`.

### Бэкенд (терминал 1)

```powershell
git clone https://github.com/Sanerkaa/autodetal.git autodetal
cd autodetal\backend
py -m venv venv
venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

API: http://127.0.0.1:8000/api/, документация: http://127.0.0.1:8000/api/docs/.

`seed_demo` создаёт:
- 6 категорий, 10 производителей, 7 моделей автомобилей;
- 24 запчасти с фотографиями;
- группу «Менеджеры»;
- демо-пользователей;
- 6 демо-заказов за последние 25 дней, чтобы отчёт не был пустым.

Повторный запуск дублей не создаёт.

### Фронтенд (терминал 2)

```powershell
cd autodetal\frontend
npm ci
npm run dev
```

Открыть http://localhost:5173/. При разработке Vite проксирует `/api` и `/media` на Django
(`vite.config.js`). Для другого адреса API скопируйте `.env.example` в `.env` и задайте `VITE_API_URL`.

### Демо-пользователи

| Логин | Пароль | Роль |
|---|---|---|
| `buyer` | `Buyer-2026` | покупатель, в гараже Lada Vesta 2019, есть история заказов |
| `manager` | `Manager-2026` | менеджер: рабочее место `/staff` |
| `admin` | `Admin-2026` | администратор (менеджер + admin panel Django) |

## Маршруты React

| Адрес | Страница | Доступ |
|---|---|---|
| `/` | каталог: фильтры, поиск, сортировка, страницы — в адресе | все |
| `/parts/:id` | карточка запчасти, совместимость с гаражом | все |
| `/cart` | корзина (localStorage), пометки «не подходит» | все |
| `/login`, `/register` | вход и регистрация | все |
| `/checkout` | оформление заказа | покупатель |
| `/orders`, `/orders/:id` | мои заказы, заказ и отмена | покупатель |
| `/garage` | мой гараж | покупатель |
| `/profile` | профиль | покупатель |
| `/staff` | заказы с фильтром по статусу | менеджер |
| `/staff/orders/:id` | заказ и смена статуса | менеджер |
| `/staff/parts`, `/staff/parts/new`, `/staff/parts/:id` | запчасти, добавление и редактирование с фото | менеджер |
| `/staff/reports` | отчёты М4 | менеджер |
| `*` | страница 404 | все |

Витрина и рабочее место — отдельные каркасы (`ShopLayout`, `StaffLayout`) с границей ошибок.

## Выбранные расширения

| № | Расширение | Где |
|---|---|---|
| Р6 | Разбиение кода | `frontend/src/App.jsx`: рабочее место менеджера (и Recharts) загружается через `React.lazy` и `Suspense` |
| Р7 | Документация API | drf-spectacular: `/api/schema/`, Swagger UI `/api/docs/`, описания на русском (`extend_schema` во всех `api.py`) |
| Р10 | Тёмная тема | `frontend/src/index.css`: цвета в CSS-переменных, тема по `prefers-color-scheme`, переключатель ☾/☀ в шапке, выбор хранится в `localStorage` (`autodetal-theme`); контраст текста ≥ 4,5:1 в обеих темах |

### Р6: размеры `npm run build`

| Файл | До (всё в одном файле) | После (ленивая загрузка) |
|---|---|---|
| `index-*.js` (витрина) | 756,39 КБ (gzip 221,56 КБ) | 299,27 КБ (gzip 93,67 КБ) |
| `ReportsPage-*.js` (отчёты + Recharts) | — | 447,57 КБ (gzip 126,56 КБ) |
| `StaffPartFormPage-*.js` | — | 6,00 КБ |
| `StaffPartsPage`, `StaffOrdersPage`, `StaffOrderPage`, `StaffLayout` | — | 1–2 КБ каждый |

Покупатель скачивает в 2,4 раза меньше кода. Тяжёлый Recharts загружается только при открытии отчётов.

## Проверки

```powershell
cd backend
python manage.py check
python manage.py makemigrations --check
python manage.py test
```

```powershell
cd frontend
npm run lint
npm run build
```

Тесты API — `APITestCase` в `backend/*/test_api.py` (плюс тесты сайта на шаблонах из №0.3). Они проверяют:
- права: аноним, покупатель, менеджер, чужой заказ и чужая машина;
- оформление заказа и откат при нехватке остатка;
- правило гаража Д11;
- недопустимый переход статуса;
- подмену цены клиентом;
- отчёты М4: период, 403, CSV.

Как повторить негативные проверки вручную:

| Проверка | Как повторить | Результат |
|---|---|---|
| Чужой заказ | `/orders/1` под другим покупателем; `GET /api/orders/1/` с его токеном | 404 |
| Рабочее место с токеном покупателя | `/staff` в React; `GET /api/manager/orders/` | «Нет доступа»; 403 |
| Заказ сверх остатка, нарушение Д11, неверный период отчёта, недопустимый переход | запрос напрямую в API (примеры выше) | 400 с понятным сообщением |
| Истёкший access | испортить `autodetal-access` в localStorage и обновить страницу | один запрос `token/refresh/` на все 401, работа продолжается |
| Django остановлен | остановить `runserver` | «Сервер недоступен. Проверьте, что Django запущен…» |

Шаблоны Django из №0.3 оставлены и работают на тех же адресах (`/`, `/cart/`, `/reports/`).
Персонал теперь работает в React.

### Фотографии запчастей

Реальные фото со свободными лицензиями с Wikimedia Commons и Flickr (CC0, Public domain, CC BY, CC BY-SA).

| Запчасть | Автор | Лицензия | Ссылка |
|---|---|---|---|
| Колодки тормозные передние (BP-8450) | selkovjr | CC BY 2.0 | [источник](https://www.flickr.com/photos/14192663@N07/4651876562) |
| Колодки тормозные передние (BP-1022) | A7N8X | CC BY-SA 3.0 | [источник](https://commons.wikimedia.org/wiki/File:Brake_pad.jpg) |
| Диск тормозной передний (BD-7070) | Atharv Chandel | CC BY 4.0 | [источник](https://commons.wikimedia.org/wiki/File:Ventilated_2-Piece_Floating_Disc_Curved_Drilled_%26_Slotted_Brake_Rotor.jpg) |
| Диск тормозной передний (BD-6120) | Atharv Chandel | CC BY 4.0 | [источник](https://commons.wikimedia.org/wiki/File:CAD_Model_of_Disc_Brake.jpg) |
| Тормозная жидкость DOT 4 (BF-DOT4) | Alf van Beem | CC0 | [источник](https://commons.wikimedia.org/wiki/File:Delco_brake_fluid_can_pic1.JPG) |
| Фильтр масляный (W-712/75) | Schumi4ever | CC BY-SA 4.0 | [источник](https://commons.wikimedia.org/wiki/File:Bosch_Oil_Filter.JPG) |
| Фильтр масляный (W-811/80) | Beemwej | CC BY-SA 3.0 | [источник](https://commons.wikimedia.org/wiki/File:Wk%C5%82ad_filtra_PL.JPG) |
| Фильтр воздушный (C-26003) | Newone | CC BY-SA 4.0 | [источник](https://commons.wikimedia.org/wiki/File:NewOne_-_Air_filtration_paper_003.jpg) |
| Фильтр воздушный (C-27009) | Dinkun Chen | CC BY-SA 4.0 | [источник](https://commons.wikimedia.org/wiki/File:Panasonic_AIR_PURIFIER_FILTER_FOR_Panasonic_F-ZXFP35C,_F-ZXFP35X,_F-ZXFP35W_AIR_PURIFIER_(2).jpg) |
| Фильтр салона угольный (CUK-2450) | Qurren | CC BY-SA 3.0 | [источник](https://commons.wikimedia.org/wiki/File:Autobacs_Pro_Air_conditioner_filter_H-0001.jpg) |
| Свечи зажигания (NGK-BKR6E) | Slcreza | CC BY-SA 4.0 | [источник](https://commons.wikimedia.org/wiki/File:Spark_Plug_20180205_110413.jpg) |
| Свечи зажигания иридиевые (NGK-ILKAR7) | NGK SPARKPLUG | CC BY-SA 4.0 | [источник](https://commons.wikimedia.org/wiki/File:SparkPlug_ILZKBR7A.jpg) |
| Ремень ГРМ (LO-21126) | Riccardo Nicola | Public domain | [источник](https://commons.wikimedia.org/wiki/File:Cinghia_distribuzione.JPG) |
| Помпа водяная (WP-0311) | Maly LOLek | CC BY-SA 3.0 | [источник](https://commons.wikimedia.org/wiki/File:Pompa_wody2.jpg) |
| Амортизатор передний (SA-3150) | Dietmar Rabich | CC BY-SA 4.0 | [источник](https://commons.wikimedia.org/wiki/File:D%C3%BClmen,_Wiesmann_Sports_Cars,_Wiesmann_Spyder_Concept_--_2018_--_9574.jpg) |
| Амортизатор задний (SA-4410) | R. Henrik Nilsson | CC BY 4.0 | [источник](https://commons.wikimedia.org/wiki/File:Shock_absorber_demonstration_example_SDVN_12_50_0_0_N_by_Forkardt_Gefttech_GmbH_Ekarth_Germany.jpg) |
| Стойка стабилизатора (LF-3762) | Mike Peel | CC BY-SA 4.0 | [источник](https://commons.wikimedia.org/wiki/File:At_Tenerife_2023_1602.jpg) |
| Шаровая опора (LF-7701) | Hardcast65 | CC BY 2.0 | [источник](https://www.flickr.com/photos/66958833@N05/6674055343) |
| Аккумулятор 60 А·ч (VA-D59) | Rombat france | CC BY-SA 4.0 | [источник](https://commons.wikimedia.org/wiki/File:Batterie_TUNDRA_EFB.jpg) |
| Лампа H7 (BO-H7) | Polizei2 | CC BY 2.0 | [источник](https://www.flickr.com/photos/48073874@N06/4980797415) |
| Щётка стеклоочистителя (BO-AR600) | Jacek Rużyczka | CC BY-SA 4.0 | [источник](https://commons.wikimedia.org/wiki/File:Used_Michelin_8019_windshield_wiper_blade_tip.jpg) |
| Генератор 120 А (LO-GEN120) | Shixart1985 | CC BY 2.0 | [источник](https://commons.wikimedia.org/wiki/File:Car_alternator_on_a_workbench_surrounded_by_various_auto_parts_in_a_garage_setting.jpg) |
| Масло моторное 5W-40 (LU-5W40) | Myke2020 | Public domain | [источник](https://commons.wikimedia.org/wiki/File:Petro-canada_oil_bottle_products_7355.jpg) |
| Антифриз G12 (LU-G12) | Robineero | CC BY-SA 4.0 | [источник](https://commons.wikimedia.org/wiki/File:Robert-laursoo-m-cTm7EWlGI-unsplash.jpg) |
