"""Общие данные для тестов API: справочники, запчасти, покупатели и менеджер."""
from decimal import Decimal

from django.contrib.auth.models import Group

from accounts.models import User
from accounts.permissions import MANAGERS_GROUP
from catalog.models import CarMake, CarModel, Category, Manufacturer, Part
from garage.models import GarageCar

PASSWORD = "test-pass-123"


def create_shop(test_case):
    cls = test_case
    brakes = Category.objects.create(name="Тормоза", slug="brakes")
    oils = Category.objects.create(name="Масла", slug="oils")
    bosch = Manufacturer.objects.create(name="Bosch", country="Германия")
    lada = CarMake.objects.create(name="Lada")
    kia = CarMake.objects.create(name="Kia")
    cls.vesta = CarModel.objects.create(make=lada, name="Vesta", year_from=2015, year_to=2025)
    cls.rio = CarModel.objects.create(make=kia, name="Rio", year_from=2017, year_to=2023)

    cls.vesta_pads = Part.objects.create(
        category=brakes, manufacturer=bosch, name="Колодки тормозные Vesta", slug="pads-vesta",
        article="BP-1", price=Decimal("2500"), stock=10,
    )
    cls.vesta_pads.compatible_models.add(cls.vesta)
    cls.rio_disc = Part.objects.create(
        category=brakes, manufacturer=bosch, name="Диск тормозной Rio", slug="disc-rio",
        article="BD-2", price=Decimal("4000"), stock=2,
    )
    cls.rio_disc.compatible_models.add(cls.rio)
    cls.oil = Part.objects.create(
        category=oils, manufacturer=bosch, name="Масло моторное 5W-40", slug="oil",
        article="OIL-5W40", price=Decimal("3200"), stock=0, is_universal=True,
    )
    cls.hidden = Part.objects.create(
        category=oils, manufacturer=bosch, name="Снятое с продажи", slug="hidden",
        article="H-1", price=Decimal("100"), stock=5, is_active=False,
    )

    cls.buyer = User.objects.create_user("buyer", password=PASSWORD, first_name="Анна")
    GarageCar.objects.create(user=cls.buyer, car_model=cls.vesta, year=2019)
    cls.other = User.objects.create_user("other", password=PASSWORD)
    cls.manager = User.objects.create_user("manager", password=PASSWORD, is_staff=True)
    cls.manager.groups.add(Group.objects.create(name=MANAGERS_GROUP))
