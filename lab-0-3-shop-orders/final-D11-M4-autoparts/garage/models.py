from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models

from catalog.models import CarModel


class GarageCar(models.Model):
    """Автомобиль, сохранённый покупателем в «гараже»."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="Владелец",
        on_delete=models.CASCADE,
        related_name="garage_cars",
    )
    car_model = models.ForeignKey(
        CarModel, verbose_name="Модель", on_delete=models.PROTECT, related_name="garage_cars"
    )
    year = models.PositiveSmallIntegerField("Год выпуска")
    created_at = models.DateTimeField("Добавлен", auto_now_add=True)

    class Meta:
        verbose_name = "автомобиль в гараже"
        verbose_name_plural = "автомобили в гаражах"
        ordering = ["created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "car_model", "year"], name="garage_car_unique"
            ),
        ]

    def __str__(self):
        return f"{self.car_model.make} {self.car_model.name}, {self.year}"

    def clean(self):
        if self.car_model_id and self.year and not self.car_model.covers_year(self.year):
            raise ValidationError(
                {
                    "year": f"{self.car_model.make} {self.car_model.name} выпускалась "
                    f"с {self.car_model.year_from} по {self.car_model.year_to} год."
                }
            )
