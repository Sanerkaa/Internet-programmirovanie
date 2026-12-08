from datetime import timedelta
from decimal import Decimal

from django.contrib.auth.models import Group
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone

from accounts.models import User
from catalog.models import Category, Manufacturer, Part
from orders.models import Order, OrderItem

from .access import MANAGERS_GROUP


class ReportTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        category = Category.objects.create(name="Фильтры", slug="filters")
        manufacturer = Manufacturer.objects.create(name="Mann-Filter")
        cls.filter = Part.objects.create(
            category=category, manufacturer=manufacturer, name="Фильтр масляный",
            slug="oil-filter", article="W-1", price=Decimal("500"), stock=50,
        )
        cls.battery = Part.objects.create(
            category=category, manufacturer=manufacturer, name="Аккумулятор",
            slug="battery", article="B-1", price=Decimal("9000"), stock=5,
        )
        cls.buyer = User.objects.create_user("anna", password="test-pass-123")
        cls.manager = User.objects.create_user("manager", password="test-pass-123", is_staff=True)
        cls.manager.groups.add(Group.objects.create(name=MANAGERS_GROUP))

        cls.make_order(days_ago=1, status=Order.Status.DONE, lines=[(cls.filter, 2)])
        cls.make_order(days_ago=1, status=Order.Status.NEW, lines=[(cls.filter, 1)])
        cls.make_order(days_ago=3, status=Order.Status.CANCELLED, lines=[(cls.battery, 1)])
        cls.make_order(days_ago=60, status=Order.Status.DONE, lines=[(cls.battery, 1)])

    @classmethod
    def make_order(cls, days_ago, status, lines):
        order = Order.objects.create(
            user=cls.buyer, status=status, full_name="Анна", phone="1", address="Новосибирск"
        )
        for part, quantity in lines:
            OrderItem.objects.create(order=order, part=part, price=part.price, quantity=quantity)
        Order.objects.filter(pk=order.pk).update(
            created_at=timezone.now() - timedelta(days=days_ago)
        )

    def test_buyer_gets_403_and_anonymous_goes_to_login(self):
        response = self.client.get(reverse("reports:index"))
        self.assertRedirects(response, f"{reverse('login')}?next={reverse('reports:index')}")
        self.client.force_login(self.buyer)
        self.assertEqual(self.client.get(reverse("reports:index")).status_code, 403)

    def test_revenue_for_default_period_excludes_cancelled_and_old_orders(self):
        self.client.force_login(self.manager)
        response = self.client.get(reverse("reports:index"))
        self.assertEqual(response.context["totals"]["revenue"], Decimal("1500"))
        self.assertEqual(response.context["totals"]["orders"], 2)
        by_status = dict(response.context["orders_by_status"])
        self.assertEqual(by_status["Отменён"], 1)
        self.assertEqual(by_status["Выполнен"], 1)

    def test_top_parts_are_ordered_by_revenue(self):
        self.client.force_login(self.manager)
        today = timezone.localdate()
        response = self.client.get(
            reverse("reports:index"),
            {"date_from": today - timedelta(days=90), "date_to": today},
        )
        top = response.context["top_parts"]
        self.assertEqual(top[0]["part__name"], "Аккумулятор")
        self.assertEqual(top[0]["revenue"], Decimal("9000"))
        self.assertEqual(top[1]["quantity"], 3)

    def test_invalid_period_shows_error(self):
        self.client.force_login(self.manager)
        response = self.client.get(
            reverse("reports:index"), {"date_from": "2026-10-20", "date_to": "2026-10-01"}
        )
        self.assertContains(response, "не может быть позже")
        self.assertNotIn("totals", response.context)

    def test_csv_export(self):
        self.client.force_login(self.manager)
        response = self.client.get(reverse("reports:index"), {"export": "csv"})
        self.assertEqual(response["Content-Type"], "text/csv; charset=utf-8")
        content = response.content.decode("utf-8-sig")
        self.assertIn("Фильтр масляный;3;1500", content)
