from rest_framework.test import APITestCase

from catalog.models import Part
from config.api_test_data import PASSWORD, create_shop
from orders.models import Order

ORDER = {"full_name": "Анна Смирнова", "phone": "+7 913 000-00-00", "address": "Новосибирск"}


class AuthApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        create_shop(cls)

    def test_token_and_me_with_role(self):
        tokens = self.client.post(
            "/api/auth/token/", {"username": "manager", "password": PASSWORD}
        ).data
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
        me = self.client.get("/api/auth/me/").data
        self.assertEqual(me["username"], "manager")
        self.assertTrue(me["is_manager"])

    def test_register_validates_password_in_drf_format(self):
        response = self.client.post("/api/auth/register/", {"username": "ivan", "password": "123"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("password", response.data)

    def test_anonymous_gets_401_on_closed_addresses(self):
        for url in ("/api/orders/", "/api/garage/", "/api/manager/orders/", "/api/auth/me/"):
            self.assertEqual(self.client.get(url).status_code, 401, url)


class OrderApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        create_shop(cls)

    def setUp(self):
        self.client.force_authenticate(self.buyer)

    def order(self, items, **extra):
        return self.client.post("/api/orders/", {**ORDER, "items": items, **extra}, format="json")

    def test_order_takes_price_from_server_and_writes_off_stock(self):
        response = self.order(
            [{"part_id": self.vesta_pads.pk, "quantity": 2, "price": 1}], total_price=1, status="done"
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["total_price"], 5000)
        self.assertEqual(response.data["status"], "new")
        self.assertEqual(response.data["items"][0]["price"], 2500)
        self.vesta_pads.refresh_from_db()
        self.assertEqual(self.vesta_pads.stock, 8)

    def test_out_of_stock_rolls_back_whole_order(self):
        response = self.order(
            [
                {"part_id": self.vesta_pads.pk, "quantity": 1},
                {"part_id": self.oil.pk, "quantity": 1},
            ]
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("на складе 0", response.data["items"][0])
        self.assertFalse(Order.objects.exists())
        self.assertEqual(Part.objects.get(pk=self.vesta_pads.pk).stock, 10)

    def test_domain_rule_incompatible_part_needs_confirmation(self):
        response = self.order([{"part_id": self.rio_disc.pk, "quantity": 1}])
        self.assertEqual(response.status_code, 400)
        self.assertIn("Диск тормозной Rio", response.data["confirm_incompatible"][0])
        self.assertFalse(Order.objects.exists())
        response = self.order(
            [{"part_id": self.rio_disc.pk, "quantity": 1}], confirm_incompatible=True
        )
        self.assertEqual(response.status_code, 201)

    def test_universal_part_needs_no_confirmation(self):
        Part.objects.filter(pk=self.oil.pk).update(stock=5)
        response = self.order([{"part_id": self.oil.pk, "quantity": 1}])
        self.assertEqual(response.status_code, 201)

    def test_foreign_order_is_404_and_cancel_only_new(self):
        order = self.order([{"part_id": self.vesta_pads.pk, "quantity": 1}]).data
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(f"/api/orders/{order['id']}/").status_code, 404)
        self.assertEqual(self.client.post(f"/api/orders/{order['id']}/cancel/").status_code, 404)

        self.client.force_authenticate(self.buyer)
        response = self.client.post(f"/api/orders/{order['id']}/cancel/")
        self.assertEqual(response.data["status"], "cancelled")
        self.assertEqual(Part.objects.get(pk=self.vesta_pads.pk).stock, 10)
        response = self.client.post(f"/api/orders/{order['id']}/cancel/")
        self.assertEqual(response.status_code, 400)


class ManagerApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        create_shop(cls)

    def setUp(self):
        self.client.force_authenticate(self.buyer)
        self.order_id = self.client.post(
            "/api/orders/",
            {**ORDER, "items": [{"part_id": self.vesta_pads.pk, "quantity": 3}]},
            format="json",
        ).data["id"]

    def test_buyer_gets_403_in_manager_workspace(self):
        for url in ("/api/manager/orders/", "/api/manager/parts/", "/api/manager/reports/"):
            self.assertEqual(self.client.get(url).status_code, 403, url)
        response = self.client.post(
            f"/api/manager/orders/{self.order_id}/transition/", {"status": "done"}
        )
        self.assertEqual(response.status_code, 403)

    def test_manager_filters_orders_and_sees_allowed_transitions(self):
        self.client.force_authenticate(self.manager)
        orders = self.client.get("/api/manager/orders/", {"status": "new"}).data
        self.assertEqual([o["id"] for o in orders], [self.order_id])
        self.assertEqual(
            [t["status"] for t in orders[0]["allowed_transitions"]], ["confirmed", "cancelled"]
        )
        self.assertEqual(self.client.get("/api/manager/orders/", {"status": "done"}).data, [])

    def test_invalid_transition_is_400_and_changes_nothing(self):
        self.client.force_authenticate(self.manager)
        url = f"/api/manager/orders/{self.order_id}/transition/"
        response = self.client.post(url, {"status": "done"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("нельзя перевести", response.data["status"][0])
        self.assertEqual(Order.objects.get(pk=self.order_id).status, "new")

        self.assertEqual(self.client.post(url, {"status": "confirmed"}).data["status"], "confirmed")
        response = self.client.post(url, {"status": "cancelled"})
        self.assertEqual(response.data["status"], "cancelled")
        self.assertEqual(Part.objects.get(pk=self.vesta_pads.pk).stock, 10)

    def test_manager_creates_and_edits_part(self):
        self.client.force_authenticate(self.manager)
        data = {
            "name": "Фильтр масляный", "article": "W-712", "price": "650", "stock": 5,
            "category": self.vesta_pads.category_id, "manufacturer": self.vesta_pads.manufacturer_id,
            "compatible_models": [self.vesta.pk],
        }
        response = self.client.post("/api/manager/parts/", data)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["slug"], "w-712")
        part_id = response.data["id"]
        response = self.client.patch(f"/api/manager/parts/{part_id}/", {"price": "0"})
        self.assertEqual(response.status_code, 400)
        self.assertIn("price", response.data)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(f"/api/catalog/parts/{part_id}/").status_code, 200)
