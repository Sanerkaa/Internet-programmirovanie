import csv

from django.contrib.auth.decorators import login_required
from django.core.exceptions import PermissionDenied
from django.http import HttpResponse
from django.shortcuts import render

from . import services
from .access import can_view_reports
from .forms import PeriodForm


@login_required
def index(request):
    if not can_view_reports(request.user):
        raise PermissionDenied
    form = PeriodForm(request.GET)
    context = {"form": form}
    if form.is_valid():
        date_from, date_to = form.cleaned_data["date_from"], form.cleaned_data["date_to"]
        report = {
            "revenue_by_day": list(services.revenue_by_day(date_from, date_to)),
            "orders_by_status": services.orders_by_status(date_from, date_to),
            "top_parts": list(services.top_parts(date_from, date_to)),
            "totals": services.totals(date_from, date_to),
        }
        if request.GET.get("export") == "csv":
            return report_csv(report, date_from, date_to)
        max_revenue = max((row["revenue"] for row in report["revenue_by_day"]), default=0)
        for row in report["revenue_by_day"]:
            row["percent"] = round(row["revenue"] * 100 / max_revenue) if max_revenue else 0
        context.update(report)
    return render(request, "reports/index.html", context)


def report_csv(report, date_from, date_to):
    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = (
        f'attachment; filename="report_{date_from:%Y-%m-%d}_{date_to:%Y-%m-%d}.csv"'
    )
    response.write("﻿")  # BOM: Excel откроет файл в UTF-8
    writer = csv.writer(response, delimiter=";")
    writer.writerow(["Отчёт за период", f"{date_from:%d.%m.%Y}", f"{date_to:%d.%m.%Y}"])
    writer.writerow([])
    writer.writerow(["Выручка по дням"])
    writer.writerow(["Дата", "Заказов", "Выручка, ₽"])
    for row in report["revenue_by_day"]:
        writer.writerow([f"{row['day']:%d.%m.%Y}", row["orders"], row["revenue"]])
    writer.writerow(["Итого", report["totals"]["orders"], report["totals"]["revenue"] or 0])
    writer.writerow([])
    writer.writerow(["Заказы по статусам"])
    for label, count in report["orders_by_status"]:
        writer.writerow([label, count])
    writer.writerow([])
    writer.writerow(["Топ-10 запчастей по выручке"])
    writer.writerow(["Артикул", "Название", "Продано, шт.", "Выручка, ₽"])
    for row in report["top_parts"]:
        writer.writerow([row["part__article"], row["part__name"], row["quantity"], row["revenue"]])
    return response
