from django.urls import path
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.views import APIView
from rest_framework.response import Response

from accounts.permissions import IsManager

from . import services
from .forms import PeriodForm
from .views import report_csv

PERIOD_PARAMS = [
    OpenApiParameter("date_from", OpenApiTypes.DATE, description="начало периода, ГГГГ-ММ-ДД"),
    OpenApiParameter("date_to", OpenApiTypes.DATE, description="конец периода, ГГГГ-ММ-ДД"),
]


def build_report(query_params):
    """Отчёт за период из параметров запроса; по умолчанию — последние 30 дней.
    Неверный период — 400 в формате DRF (правило модуля М4)."""
    form = PeriodForm(query_params)
    if not form.is_valid():
        errors = {
            ("non_field_errors" if field == "__all__" else field): messages
            for field, messages in form.errors.items()
        }
        raise serializers.ValidationError(errors)
    date_from, date_to = form.cleaned_data["date_from"], form.cleaned_data["date_to"]
    report = {
        "revenue_by_day": list(services.revenue_by_day(date_from, date_to)),
        "orders_by_status": services.orders_by_status(date_from, date_to),
        "top_parts": list(services.top_parts(date_from, date_to)),
        "totals": services.totals(date_from, date_to),
    }
    return date_from, date_to, report


class ReportView(APIView):
    permission_classes = [IsManager]

    @extend_schema(
        summary="Отчёт за период: выручка по дням, статусы, топ-10",
        parameters=PERIOD_PARAMS,
        responses=OpenApiTypes.OBJECT,
    )
    def get(self, request):
        date_from, date_to, report = build_report(request.query_params)
        totals = report["totals"]
        return Response(
            {
                "date_from": date_from,
                "date_to": date_to,
                "totals": {"revenue": totals["revenue"] or 0, "orders": totals["orders"]},
                "revenue_by_day": report["revenue_by_day"],
                "orders_by_status": [
                    {"label": label, "count": count} for label, count in report["orders_by_status"]
                ],
                "top_parts": [
                    {
                        "article": row["part__article"],
                        "name": row["part__name"],
                        "quantity": row["quantity"],
                        "revenue": row["revenue"],
                    }
                    for row in report["top_parts"]
                ],
            }
        )


class ReportCsvView(APIView):
    permission_classes = [IsManager]

    @extend_schema(
        summary="Отчёт за период в CSV (файл формирует сервер)",
        parameters=PERIOD_PARAMS,
        responses={(200, "text/csv"): OpenApiTypes.BINARY},
    )
    def get(self, request):
        date_from, date_to, report = build_report(request.query_params)
        return report_csv(report, date_from, date_to)


urlpatterns = [
    path("", ReportView.as_view(), name="report"),
    path("csv/", ReportCsvView.as_view(), name="report-csv"),
]
