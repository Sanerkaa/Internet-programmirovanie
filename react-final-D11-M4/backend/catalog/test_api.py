from rest_framework.test import APITestCase

from config.api_test_data import create_shop


class CatalogApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        create_shop(cls)

    def names(self, response):
        return [part["name"] for part in response.data["results"]]

    def test_catalog_is_open_and_hides_inactive_parts(self):
        response = self.client.get("/api/catalog/parts/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 3)
        self.assertNotIn("Снятое с продажи", self.names(response))

    def test_search_ignores_case_including_cyrillic_and_article(self):
        response = self.client.get("/api/catalog/parts/", {"search": "КОЛОДКИ"})
        self.assertEqual(self.names(response), ["Колодки тормозные Vesta"])
        response = self.client.get("/api/catalog/parts/", {"search": "bd-2"})
        self.assertEqual(self.names(response), ["Диск тормозной Rio"])

    def test_filter_by_car_keeps_compatible_and_universal_parts(self):
        response = self.client.get(
            "/api/catalog/parts/", {"model": self.vesta.pk, "year": 2019, "ordering": "-price"}
        )
        self.assertEqual(self.names(response), ["Масло моторное 5W-40", "Колодки тормозные Vesta"])

    def test_filter_by_category_stock_and_garage(self):
        response = self.client.get("/api/catalog/parts/", {"category": "brakes", "in_stock": "1"})
        self.assertEqual(response.data["count"], 2)
        self.client.force_authenticate(self.buyer)
        car = self.buyer.garage_cars.get()
        response = self.client.get("/api/catalog/parts/", {"garage": car.pk, "category": "brakes"})
        self.assertEqual(self.names(response), ["Колодки тормозные Vesta"])

    def test_part_detail_checks_buyer_garage(self):
        self.client.force_authenticate(self.buyer)
        response = self.client.get(f"/api/catalog/parts/{self.rio_disc.pk}/")
        self.assertEqual(response.data["garage_fit"][0]["fits"], False)
        self.assertEqual(response.data["compatible_models"], [str(self.rio)])
