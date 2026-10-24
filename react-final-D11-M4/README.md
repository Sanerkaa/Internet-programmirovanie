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

`seed_demo` создаёт 6 категорий, 10 производителей, 7 моделей автомобилей, 24 запчасти с фотографиями
(берутся из `catalog/management/commands/seed_photos/`),
группу «Менеджеры» с правами, демо-пользователей и 6 демо-заказов за последние 25 дней (для отчётов).
Повторный запуск дублей не создаёт.

### Демо-пользователи

| Логин | Пароль | Роль |
|---|---|---|
| `buyer` | `Buyer-2026` | покупатель, в гараже Lada Vesta 2019, есть история заказов |
| `manager` | `Manager-2026` | менеджер: admin panel (заказы, запчасти) и `/reports/` |
| `admin` | `Admin-2026` | администратор |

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
