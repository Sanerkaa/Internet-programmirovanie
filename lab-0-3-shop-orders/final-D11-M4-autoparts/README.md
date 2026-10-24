# АвтоДеталь — интернет-магазин автозапчастей

Итоговое самостоятельное задание к лабораторной №0.3. Студент: Чуприна Полина.
Вариант **Д11-М4**: домен Д11 «Автозапчасти» (первая буква фамилии «Ч»),
модуль М4 «Отчёты для менеджера» (первая буква имени «П»).

Django 6.1, SQLite, шаблоны Django + Bootstrap 5. Работает локально без Docker.

## О проекте

### Роли

| Роль | Кто это | Где работает |
|---|---|---|
| Покупатель | зарегистрированный пользователь | сайт: каталог, гараж, корзина, заказы |
| Менеджер | «Статус персонала» + группа «Менеджеры» | admin panel (заказы, запчасти) и страница отчётов `/reports/` |
| Администратор | суперпользователь | admin panel целиком: пользователи, справочники, права |

### Сценарии

1. Покупатель может найти запчасть по названию или артикулу без учёта регистра (в том числе кириллицей).
2. Покупатель может отфильтровать каталог по категории и по автомобилю: марка → модель → год выпуска.
3. Покупатель может сохранить свои автомобили в «гараж» и фильтровать каталог по ним в один клик.
4. Покупатель может положить запчасти в корзину (не больше остатка) и оформить заказ; остатки списываются в одной транзакции.
5. Покупатель получает предупреждение при оформлении, если запчасть не подходит ни к одному автомобилю из его гаража.
6. Покупатель может посмотреть историю своих заказов и отменить заказ, пока он «Новый».
7. Менеджер может подтвердить заказ, передать его в доставку, отметить выполненным или отменить (с возвратом на склад) — только допустимыми переходами.
8. Менеджер может открыть отчёт за период: выручка по дням, заказы по статусам, топ-10 запчастей по выручке — и выгрузить его в CSV.
9. Администратор ведёт справочники: категории, производители, марки и модели автомобилей.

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

### Модуль М4 «Отчёты для менеджера»

`/reports/` — только группа «Менеджеры» и администратор, остальным 403. Период «с — по»
(по умолчанию последние 30 дней) с проверкой дат. Выручка по дням без отменённых заказов,
число заказов по статусам, топ-10 запчастей по выручке — всё агрегатами в базе
(`annotate`, `aggregate`, `Sum`, `Count`, `TruncDate`). Выгрузка в CSV.

## Запуск

Нужен Python 3.12+. Команды для Windows (PowerShell); на Linux/macOS — `python3 -m venv venv` и `source venv/bin/activate`.

```powershell
git clone <адрес репозитория> autoparts
cd autoparts
py -m venv venv
venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

Открыть http://127.0.0.1:8000/.

`seed_demo` создаёт 6 категорий, 10 производителей, 7 моделей автомобилей, 24 запчасти с картинками,
группу «Менеджеры» с правами, демо-пользователей и 6 демо-заказов за последние 25 дней (для отчётов).
Повторный запуск дублей не создаёт.

### Демо-пользователи

| Логин | Пароль | Роль |
|---|---|---|
| `buyer` | `Buyer-2026` | покупатель, в гараже Lada Vesta 2019, есть история заказов |
| `manager` | `Manager-2026` | менеджер: admin panel (заказы, запчасти) и `/reports/` |
| `admin` | `Admin-2026` | администратор |

### Проверки

```powershell
python manage.py check
python manage.py makemigrations --check
python manage.py test        # 26 тестов
```

## Соответствие требованиям (п. 11.3)

| № | Где в проекте |
|---|---|
| 1 | этот README, `requirements.txt`, `.gitignore` |
| 2 | `accounts.User` — первая миграция `accounts/0001_initial` |
| 3 | 8 моделей, 8 ForeignKey + M2M, `Order.Status` (choices), Check/UniqueConstraint |
| 4 | `catalog/views.py`: страницы по 8, категория, марка → модель → год, поиск `search_index`, 4 сортировки, фото |
| 5 | `cart/cart.py` — корзина в сессии, не больше остатка |
| 6 | `orders/services.py: place_order` — `transaction.atomic`, `select_for_update`, `F()`, снимок цены |
| 7 | `accounts`, `orders/views.py` — история, страница, отмена «Нового»; чужой заказ — 404 |
| 8 | `orders/admin.py` — list_display, фильтры, поиск, inline, 4 действия по допустимым переходам; статус только для чтения |
| 9 | `python manage.py seed_demo` |
| 10 | `templates/base.html`, `static/css/shop.css`, messages |
| 11 | 26 тестов: права доступа, оформление, правило домена, отчёты |
| 12 | `orders/services.py: incompatible_parts`, `Part.fits`, предупреждение в `checkout.html` |
| 13 | приложение `reports` |
