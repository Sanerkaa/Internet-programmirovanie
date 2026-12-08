from django.contrib import admin

from .models import GarageCar


@admin.register(GarageCar)
class GarageCarAdmin(admin.ModelAdmin):
    list_display = ("user", "car_model", "year", "created_at")
    list_filter = ("car_model__make",)
    search_fields = ("user__username", "car_model__name")
    list_select_related = ("user", "car_model__make")
