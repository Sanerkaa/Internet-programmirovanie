import io
import tempfile
from decimal import Decimal

from django.core.management import call_command
from django.db import IntegrityError
from django.test import TestCase, override_settings
from django.urls import reverse

from .models import CarMake, CarModel, Category, Manufacturer, Part


class CatalogTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.brakes = Category.objects.create(name="Тормозная система", slug="brakes")
        cls.oils = Category.objects.create(name="Масла", slug="oils")
        bosch = Manufacturer.objects.create(name="Bosch")
        lada = CarMake.objects.create(name="Lada")
        kia = CarMake.objects.create(name="Kia")
        cls.vesta = CarModel.objects.create(make=lada, name="Vesta", year_from=2015, year_to=2026)
        cls.rio = CarModel.objects.create(make=kia, name="Rio", year_from=2017, year_to=2023)

        cls.pads = Part.objects.create(
            category=cls.brakes, manufacturer=bosch, name="Колодки тормозные Vesta",
            slug="pads-vesta", article="BP-1", price=Decimal("2890"), stock=5,
        )
        cls.pads.compatible_models.add(cls.vesta)
        cls.rio_pads = Part.objects.create(
            category=cls.brakes, manufacturer=bosch, name="Колодки тормозные Rio",
            slug="pads-rio", article="BP-2", price=Decimal("3790"), stock=5,
        )
        cls.rio_pads.compatible_models.add(cls.rio)
        cls.oil = Part.objects.create(
            category=cls.oils, manufacturer=bosch, name="Масло моторное 5W-40",
            slug="oil", article="OIL-1", price=Decimal("2490"), stock=0, is_universal=True,
        )
        cls.hidden = Part.objects.create(
            category=cls.brakes, manufacturer=bosch, name="Снятая с продажи деталь",
            slug="hidden", article="X-1", price=Decimal("100"), is_active=False,
        )

    def get_list(self, **params):
        return self.client.get(reverse("catalog:part_list"), params)

    def test_inactive_part_is_hidden(self):
        self.assertNotContains(self.get_list(), self.hidden.name)
        response = self.client.get(self.hidden.get_absolute_url())
        self.assertEqual(response.status_code, 404)

    def test_search_ignores_case_for_cyrillic_and_article(self):
        response = self.get_list(q="КОЛОДКИ")
        self.assertContains(response, self.pads.name)
        self.assertNotContains(response, self.oil.name)
        self.assertContains(self.get_list(q="bp-2"), self.rio_pads.name)

    def test_category_filter(self):
        response = self.client.get(self.oils.get_absolute_url())
        self.assertContains(response, self.oil.name)
        self.assertNotContains(response, self.pads.name)

    def test_car_filter_by_model_and_year_keeps_universal_parts(self):
        response = self.get_list(model=self.vesta.pk, year=2019)
        self.assertContains(response, self.pads.name)
        self.assertContains(response, self.oil.name)
        self.assertNotContains(response, self.rio_pads.name)

    def test_year_outside_model_range_finds_only_universal(self):
        response = self.get_list(model=self.rio.pk, year=2010)
        self.assertNotContains(response, self.rio_pads.name)
        self.assertContains(response, self.oil.name)

    def test_bad_parameters_do_not_break_catalog(self):
        response = self.get_list(make="abc", model="999", year="двадцать", sort="password", page="x")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.context["page"].paginator.count, 3)

    def test_sorting_by_price(self):
        response = self.get_list(sort="expensive")
        names = [part.name for part in response.context["page"]]
        self.assertEqual(names[0], self.rio_pads.name)

    def test_price_must_be_positive(self):
        with self.assertRaises(IntegrityError):
            Part.objects.create(
                category=self.oils, manufacturer=self.pads.manufacturer, name="Даром",
                slug="free", article="FREE", price=Decimal("0"),
            )


@override_settings(MEDIA_ROOT=tempfile.mkdtemp())
class SeedDemoTests(TestCase):
    def test_seed_demo_is_idempotent(self):
        call_command("seed_demo", stdout=io.StringIO())
        count = Part.objects.count()
        call_command("seed_demo", stdout=io.StringIO())
        self.assertGreaterEqual(count, 20)
        self.assertEqual(Part.objects.count(), count)
