from django.test import TestCase
from django.urls import reverse

from accounts.models import User
from catalog.models import CarMake, CarModel

from .models import GarageCar


class GarageTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        make = CarMake.objects.create(name="Kia")
        cls.rio = CarModel.objects.create(make=make, name="Rio", year_from=2017, year_to=2023)
        cls.user = User.objects.create_user("anna", password="test-pass-123")
        cls.other = User.objects.create_user("boris", password="test-pass-123")

    def setUp(self):
        self.client.force_login(self.user)

    def add(self, year):
        return self.client.post(reverse("garage:list"), {"car_model": self.rio.pk, "year": year})

    def test_year_outside_model_range_is_rejected(self):
        response = self.add(2010)
        self.assertContains(response, "выпускалась с 2017 по 2023 год")
        self.assertFalse(GarageCar.objects.exists())

    def test_duplicate_car_is_rejected_without_error_500(self):
        self.add(2019)
        response = self.add(2019)
        self.assertContains(response, "уже есть в гараже")
        self.assertEqual(GarageCar.objects.count(), 1)

    def test_cannot_remove_foreign_car(self):
        car = GarageCar.objects.create(user=self.other, car_model=self.rio, year=2020)
        response = self.client.post(reverse("garage:remove", args=[car.pk]))
        self.assertEqual(response.status_code, 404)
        self.assertTrue(GarageCar.objects.filter(pk=car.pk).exists())
