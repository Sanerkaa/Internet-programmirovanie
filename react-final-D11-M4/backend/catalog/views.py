from django.core.paginator import Paginator
from django.db.models import Q
from django.shortcuts import get_object_or_404, render

from .forms import SORT_OPTIONS, CarFilterForm
from .models import Category, Part

PARTS_PER_PAGE = 8


def part_list(request, category_slug=None):
    category = None
    parts = Part.objects.filter(is_active=True).select_related("category", "manufacturer")
    if category_slug:
        category = get_object_or_404(Category, slug=category_slug)
        parts = parts.filter(category=category)

    query = request.GET.get("q", "").strip()
    if query:
        parts = parts.filter(search_index__contains=query.lower())

    car_form = CarFilterForm(request.GET)
    car_models = car_form.car_models()
    if car_models is not None:
        parts = parts.filter(Q(is_universal=True) | Q(compatible_models__in=car_models)).distinct()

    sort = request.GET.get("sort", "name")
    if sort not in SORT_OPTIONS:
        sort = "name"
    parts = parts.order_by(SORT_OPTIONS[sort][0])

    page = Paginator(parts, PARTS_PER_PAGE).get_page(request.GET.get("page"))
    garage = []
    if request.user.is_authenticated:
        garage = request.user.garage_cars.select_related("car_model__make")
    context = {
        "category": category,
        "page": page,
        "query": query,
        "sort": sort,
        "sort_options": SORT_OPTIONS,
        "car_form": car_form,
        "garage": garage,
    }
    return render(request, "catalog/part_list.html", context)


def part_detail(request, slug):
    part = get_object_or_404(
        Part.objects.select_related("category", "manufacturer").prefetch_related(
            "compatible_models__make"
        ),
        slug=slug,
        is_active=True,
    )
    garage_fit = []
    if request.user.is_authenticated:
        garage_fit = [
            (car, part.fits(car.car_model, car.year))
            for car in request.user.garage_cars.select_related("car_model__make")
        ]
    return render(
        request, "catalog/part_detail.html", {"part": part, "garage_fit": garage_fit}
    )
