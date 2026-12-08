from datetime import timedelta

from django.utils import timezone
from rest_framework.test import APITestCase

from config.api_test_data import create_shop
from orders.models import Order, OrderItem


class ReportApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        create_shop(cls)
        for status, part, quantity in [
            ("done", cls.vesta_pads, 2),
            ("new", cls.rio_disc, 1),
            ("cancelled", cls.vesta_pads, 5),
        ]:
            order = Order.objects.create(
                user=cls.buyer, status=status, full_name="Анна", phone="1", address="Нск"
            )
            OrderItem.objects.create(order=order, part=part, price=part.price, quantity=quantity)

    def setUp(self):
        self.client.force_authenticate(self.manager)

    def test_report_for_default_period(self):
        data = self.client.get("/api/manager/reports/").data
        self.assertEqual(data["date_to"], timezone.localdate())
        self.assertEqual(data["date_from"], timezone.localdate() - timedelta(days=29))
        self.assertEqual(data["totals"], {"revenue": 9000, "orders": 2})
        self.assertEqual(data["top_parts"][0]["name"], "Колодки тормозные Vesta")
        statuses = {row["label"]: row["count"] for row in data["orders_by_status"]}
        self.assertEqual(statuses["Отменён"], 1)

    def test_module_rule_invalid_period_is_400(self):
        response = self.client.get(
            "/api/manager/reports/", {"date_from": "2026-10-20", "date_to": "2026-10-01"}
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("не может быть позже", response.data["non_field_errors"][0])
        response = self.client.get("/api/manager/reports/csv/", {"date_from": "вчера"})
        self.assertEqual(response.status_code, 400)

    def test_csv_is_built_on_server(self):
        response = self.client.get("/api/manager/reports/csv/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "text/csv; charset=utf-8")
        self.assertIn("Колодки тормозные Vesta", response.content.decode("utf-8"))
