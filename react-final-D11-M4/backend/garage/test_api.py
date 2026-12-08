from rest_framework.test import APITestCase

from config.api_test_data import create_shop


class GarageApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        create_shop(cls)

    def setUp(self):
        self.client.force_authenticate(self.buyer)

    def test_year_outside_model_years_is_400(self):
        response = self.client.post("/api/garage/", {"car_model": self.rio.pk, "year": 2010})
        self.assertEqual(response.status_code, 400)
        self.assertIn("выпускалась с 2017 по 2023", response.data["year"][0])
        response = self.client.post("/api/garage/", {"car_model": self.rio.pk, "year": 2020})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["title"], "Kia Rio, 2020")

    def test_duplicate_car_and_foreign_car(self):
        response = self.client.post("/api/garage/", {"car_model": self.vesta.pk, "year": 2019})
        self.assertEqual(response.status_code, 400)
        car_id = self.buyer.garage_cars.get().pk
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.delete(f"/api/garage/{car_id}/").status_code, 404)

    def test_check_lists_incompatible_parts(self):
        response = self.client.post(
            "/api/garage/check/",
            {"part_ids": [self.vesta_pads.pk, self.rio_disc.pk, self.oil.pk]},
            format="json",
        )
        self.assertEqual(response.data, {"has_garage": True, "incompatible": [self.rio_disc.pk]})
