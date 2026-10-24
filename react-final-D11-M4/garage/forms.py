from django import forms

from catalog.models import CarModel
from config.forms import BootstrapFormMixin

from .models import GarageCar


class GarageCarForm(BootstrapFormMixin, forms.ModelForm):
    class Meta:
        model = GarageCar
        fields = ["car_model", "year"]

    def __init__(self, *args, user, **kwargs):
        super().__init__(*args, **kwargs)
        self.instance.user = user
        self.fields["car_model"].queryset = CarModel.objects.select_related("make")
        self.fields["car_model"].empty_label = "— выберите модель —"

    def clean(self):
        cleaned_data = super().clean()
        duplicate = GarageCar.objects.filter(
            user=self.instance.user,
            car_model=cleaned_data.get("car_model"),
            year=cleaned_data.get("year"),
        )
        if duplicate.exists():
            raise forms.ValidationError("Этот автомобиль уже есть в гараже.")
        return cleaned_data
