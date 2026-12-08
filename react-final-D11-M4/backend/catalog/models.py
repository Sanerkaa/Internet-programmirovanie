from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models
from django.urls import reverse


class Category(models.Model):
    name = models.CharField("Название", max_length=100, unique=True)
    slug = models.SlugField("Адрес (slug)", max_length=100, unique=True)

    class Meta:
        verbose_name = "категория"
        verbose_name_plural = "категории"
        ordering = ["name"]

    def __str__(self):
        return self.name

    def get_absolute_url(self):
        return reverse("catalog:part_list_by_category", args=[self.slug])


class Manufacturer(models.Model):
    name = models.CharField("Название", max_length=100, unique=True)
    country = models.CharField("Страна", max_length=60, blank=True)

    class Meta:
        verbose_name = "производитель"
        verbose_name_plural = "производители"
        ordering = ["name"]

    def __str__(self):
        return self.name


class CarMake(models.Model):
    name = models.CharField("Марка", max_length=60, unique=True)

    class Meta:
        verbose_name = "марка автомобиля"
        verbose_name_plural = "марки автомобилей"
        ordering = ["name"]

    def __str__(self):
        return self.name


class CarModel(models.Model):
    make = models.ForeignKey(
        CarMake, verbose_name="Марка", on_delete=models.PROTECT, related_name="models"
    )
    name = models.CharField("Модель", max_length=60)
    year_from = models.PositiveSmallIntegerField("Выпуск с")
    year_to = models.PositiveSmallIntegerField("Выпуск по")

    class Meta:
        verbose_name = "модель автомобиля"
        verbose_name_plural = "модели автомобилей"
        ordering = ["make__name", "name", "year_from"]
        constraints = [
            models.UniqueConstraint(
                fields=["make", "name", "year_from"], name="car_model_unique"
            ),
            models.CheckConstraint(
                condition=models.Q(year_to__gte=models.F("year_from")),
                name="car_model_years_order",
            ),
        ]

    def __str__(self):
        return f"{self.make} {self.name} ({self.year_from}–{self.year_to})"

    def covers_year(self, year):
        return self.year_from <= year <= self.year_to


class Part(models.Model):
    category = models.ForeignKey(
        Category, verbose_name="Категория", on_delete=models.PROTECT, related_name="parts"
    )
    manufacturer = models.ForeignKey(
        Manufacturer,
        verbose_name="Производитель",
        on_delete=models.PROTECT,
        related_name="parts",
    )
    name = models.CharField("Название", max_length=200)
    slug = models.SlugField("Адрес (slug)", max_length=200, unique=True)
    article = models.CharField("Артикул", max_length=40, unique=True)
    description = models.TextField("Описание", blank=True)
    price = models.DecimalField(
        "Цена, ₽",
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )
    stock = models.PositiveIntegerField("Остаток на складе", default=0)
    image = models.ImageField("Фото", upload_to="parts/", blank=True)
    is_universal = models.BooleanField(
        "Универсальная", default=False, help_text="подходит к любому автомобилю"
    )
    compatible_models = models.ManyToManyField(
        CarModel, verbose_name="Совместимые модели", related_name="parts", blank=True
    )
    is_active = models.BooleanField("Показывать в каталоге", default=True)
    search_index = models.TextField(editable=False, blank=True)
    created_at = models.DateTimeField("Добавлена", auto_now_add=True)
    updated_at = models.DateTimeField("Изменена", auto_now=True)

    class Meta:
        verbose_name = "запчасть"
        verbose_name_plural = "запчасти"
        ordering = ["name"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(price__gt=0), name="part_price_positive"
            ),
        ]

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        self.search_index = f"{self.name} {self.article} {self.description}".lower()
        super().save(*args, **kwargs)

    def get_absolute_url(self):
        return reverse("catalog:part_detail", args=[self.slug])

    @property
    def in_stock(self):
        return self.stock > 0

    def fits(self, car_model, year):
        """Подходит ли запчасть к автомобилю данной модели и года выпуска."""
        if self.is_universal:
            return True
        return car_model.covers_year(year) and self.compatible_models.filter(
            pk=car_model.pk
        ).exists()
