import io
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth.models import Group, Permission
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from PIL import Image, ImageDraw, ImageFont

from accounts.models import User
from catalog.models import CarMake, CarModel, Category, Manufacturer, Part
from garage.models import GarageCar
from orders.models import Order, OrderItem

CATEGORIES = {
    "brakes": ("Тормозная система", (200, 60, 50)),
    "filters": ("Фильтры", (40, 120, 200)),
    "engine": ("Двигатель", (90, 90, 100)),
    "suspension": ("Подвеска", (60, 150, 90)),
    "electric": ("Электрика", (230, 170, 20)),
    "oils": ("Масла и жидкости", (150, 90, 30)),
}

MANUFACTURERS = {
    "Bosch": "Германия",
    "Mann-Filter": "Германия",
    "Brembo": "Италия",
    "TRW": "Германия",
    "Sachs": "Германия",
    "Lemförder": "Германия",
    "NGK": "Япония",
    "Lukoil": "Россия",
    "Varta": "Германия",
    "Lada Original": "Россия",
}

# (марка, модель, выпуск с, выпуск по)
CAR_MODELS = [
    ("Lada", "Vesta", 2015, 2026),
    ("Lada", "Granta", 2011, 2026),
    ("Kia", "Rio IV", 2017, 2023),
    ("Hyundai", "Solaris II", 2017, 2023),
    ("Toyota", "Camry XV70", 2017, 2024),
    ("Volkswagen", "Polo VI", 2020, 2026),
    ("Renault", "Logan II", 2014, 2022),
]

VESTA, GRANTA, RIO, SOLARIS, CAMRY, POLO, LOGAN = range(7)

# (slug, название, артикул, категория, производитель, цена, остаток, совместимость; None — универсальная)
PARTS = [
    ("pads-front-vesta", "Колодки тормозные передние", "BP-8450", "brakes", "TRW", "2890", 14, [VESTA, GRANTA]),
    ("pads-front-rio", "Колодки тормозные передние", "BP-1022", "brakes", "Brembo", "3790", 9, [RIO, SOLARIS]),
    ("disc-front-camry", "Диск тормозной передний", "BD-7070", "brakes", "Brembo", "7490", 4, [CAMRY]),
    ("disc-front-polo", "Диск тормозной передний", "BD-6120", "brakes", "TRW", "4590", 6, [POLO]),
    ("brake-fluid-dot4", "Тормозная жидкость DOT 4, 1 л", "BF-DOT4", "oils", "Bosch", "690", 40, None),
    ("oil-filter-vesta", "Фильтр масляный", "W-712/75", "filters", "Mann-Filter", "590", 35, [VESTA, GRANTA, LOGAN]),
    ("oil-filter-rio", "Фильтр масляный", "W-811/80", "filters", "Mann-Filter", "640", 28, [RIO, SOLARIS]),
    ("air-filter-camry", "Фильтр воздушный", "C-26003", "filters", "Mann-Filter", "1290", 12, [CAMRY]),
    ("air-filter-polo", "Фильтр воздушный", "C-27009", "filters", "Bosch", "990", 0, [POLO]),
    ("cabin-filter-solaris", "Фильтр салона угольный", "CUK-2450", "filters", "Mann-Filter", "1190", 17, [RIO, SOLARIS]),
    ("spark-plugs-vesta", "Свечи зажигания, комплект 4 шт.", "NGK-BKR6E", "engine", "NGK", "1960", 20, [VESTA, GRANTA, LOGAN]),
    ("spark-plugs-camry", "Свечи зажигания иридиевые, 4 шт.", "NGK-ILKAR7", "engine", "NGK", "6400", 5, [CAMRY]),
    ("timing-belt-granta", "Ремень ГРМ", "LO-21126", "engine", "Lada Original", "1450", 11, [GRANTA, VESTA]),
    ("water-pump-polo", "Помпа водяная", "WP-0311", "engine", "Bosch", "5290", 3, [POLO]),
    ("shock-front-vesta", "Амортизатор передний", "SA-3150", "suspension", "Sachs", "4390", 8, [VESTA]),
    ("shock-rear-rio", "Амортизатор задний", "SA-4410", "suspension", "Sachs", "3990", 7, [RIO, SOLARIS]),
    ("stabilizer-link-logan", "Стойка стабилизатора", "LF-3762", "suspension", "Lemförder", "1190", 15, [LOGAN, GRANTA]),
    ("ball-joint-camry", "Шаровая опора", "LF-7701", "suspension", "Lemförder", "3290", 2, [CAMRY]),
    ("battery-60", "Аккумулятор 60 А·ч", "VA-D59", "electric", "Varta", "8990", 6, None),
    ("bulb-h7", "Лампа H7 12 В 55 Вт", "BO-H7", "electric", "Bosch", "450", 60, None),
    ("wipers-600", "Щётка стеклоочистителя 600 мм", "BO-AR600", "electric", "Bosch", "890", 25, None),
    ("generator-vesta", "Генератор 120 А", "LO-GEN120", "electric", "Lada Original", "15990", 1, [VESTA]),
    ("oil-5w40", "Масло моторное 5W-40, 4 л", "LU-5W40", "oils", "Lukoil", "2490", 30, None),
    ("antifreeze-g12", "Антифриз G12, 5 кг", "LU-G12", "oils", "Lukoil", "1290", 0, None),
]

DEMO_PASSWORDS = {"buyer": "Buyer-2026", "manager": "Manager-2026", "admin": "Admin-2026"}

MANAGER_PERMISSIONS = [
    ("orders", "view_order"),
    ("orders", "change_order"),
    ("orders", "view_orderitem"),
    ("catalog", "view_part"),
    ("catalog", "change_part"),
]

# (дней назад, статус, [(slug, количество), ...])
DEMO_ORDERS = [
    (24, Order.Status.DONE, [("pads-front-vesta", 1), ("brake-fluid-dot4", 2)]),
    (19, Order.Status.DONE, [("oil-5w40", 2), ("oil-filter-vesta", 1)]),
    (15, Order.Status.CANCELLED, [("generator-vesta", 1)]),
    (11, Order.Status.SHIPPED, [("shock-front-vesta", 2)]),
    (6, Order.Status.CONFIRMED, [("battery-60", 1), ("bulb-h7", 2)]),
    (2, Order.Status.NEW, [("spark-plugs-vesta", 1), ("wipers-600", 2)]),
]


def draw_part_image(part, color):
    """Рисует простую картинку-карточку запчасти: цветная плашка, артикул и производитель."""
    image = Image.new("RGB", (600, 400), (248, 249, 250))
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle([40, 40, 560, 360], 24, fill=color)
    draw.ellipse([230, 80, 370, 220], outline="white", width=14)
    draw.ellipse([280, 130, 320, 170], fill="white")
    font = ImageFont.load_default(size=40)
    small = ImageFont.load_default(size=26)
    draw.text((300, 265), part.article, fill="white", font=font, anchor="mm")
    draw.text((300, 315), part.manufacturer.name, fill="white", font=small, anchor="mm")
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return ContentFile(buffer.getvalue(), name=f"{part.slug}.png")


class Command(BaseCommand):
    help = "Заполняет магазин демонстрационными данными; повторный запуск дублей не создаёт"

    @transaction.atomic
    def handle(self, *args, **options):
        categories = {}
        for slug, (name, color) in CATEGORIES.items():
            categories[slug], _ = Category.objects.get_or_create(slug=slug, defaults={"name": name})

        manufacturers = {}
        for name, country in MANUFACTURERS.items():
            manufacturers[name], _ = Manufacturer.objects.get_or_create(
                name=name, defaults={"country": country}
            )

        car_models = []
        for make_name, model_name, year_from, year_to in CAR_MODELS:
            make, _ = CarMake.objects.get_or_create(name=make_name)
            car_model, _ = CarModel.objects.get_or_create(
                make=make, name=model_name, year_from=year_from, defaults={"year_to": year_to}
            )
            car_models.append(car_model)

        created_parts = 0
        for slug, name, article, category, manufacturer, price, stock, fits in PARTS:
            part, is_new = Part.objects.get_or_create(
                slug=slug,
                defaults={
                    "name": name,
                    "article": article,
                    "category": categories[category],
                    "manufacturer": manufacturers[manufacturer],
                    "price": Decimal(price),
                    "stock": stock,
                    "is_universal": fits is None,
                    "description": f"{name}. Производитель {manufacturer}, артикул {article}.",
                },
            )
            if is_new:
                created_parts += 1
                if fits:
                    part.compatible_models.set(car_models[index] for index in fits)
            if not part.image:
                part.image.save(
                    f"{slug}.png", draw_part_image(part, CATEGORIES[category][1]), save=True
                )

        managers, _ = Group.objects.get_or_create(name="Менеджеры")
        managers.permissions.set(
            Permission.objects.get(content_type__app_label=app, codename=codename)
            for app, codename in MANAGER_PERMISSIONS
        )

        buyer = self.demo_user(
            "buyer", first_name="Анна", last_name="Смирнова", email="buyer@example.com"
        )
        GarageCar.objects.get_or_create(user=buyer, car_model=car_models[VESTA], year=2019)
        manager = self.demo_user(
            "manager", first_name="Мария", last_name="Менеджерова", is_staff=True
        )
        manager.groups.add(managers)
        self.demo_user("admin", is_staff=True, is_superuser=True)

        created_orders = 0
        if not buyer.orders.exists():
            created_orders = self.create_demo_orders(buyer)

        self.stdout.write(
            self.style.SUCCESS(
                f"Готово. Новых запчастей: {created_parts}, новых демо-заказов: {created_orders}"
            )
        )

    def demo_user(self, username, **fields):
        user, is_new = User.objects.get_or_create(username=username, defaults=fields)
        if is_new:
            user.set_password(DEMO_PASSWORDS[username])
            user.save()
        return user

    def create_demo_orders(self, buyer):
        now = timezone.now()
        for days_ago, status, lines in DEMO_ORDERS:
            order = Order.objects.create(
                user=buyer,
                status=status,
                full_name="Анна Смирнова",
                phone="+7 913 000-00-00",
                address="Новосибирск, ул. Ленина, 1",
            )
            for slug, quantity in lines:
                part = Part.objects.get(slug=slug)
                OrderItem.objects.create(order=order, part=part, price=part.price, quantity=quantity)
            Order.objects.filter(pk=order.pk).update(created_at=now - timedelta(days=days_ago))
        return len(DEMO_ORDERS)
